// Buys a ClearVin report once per purchase and remembers its Report ID.
//
// ClearVin bills every new order and has no idempotency key, but re-opening a report by
// its ID is free. So each paid order (orders.provider_ref, the Stripe session) gets one
// row in D1 `clearvin_reports`. The first request that opens the report claims the row
// with a single atomic UPDATE and places the order; any other request waits for its ID.

import { and, desc, eq, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import { getDb, type DB, type Env } from '@/db';
import { clearvinReports, orders } from '@/db/schema';
import { BUY_TIMEOUT_MS, buyReport, clearvinAccess, ClearvinError, type ClearvinProblem } from '@/lib/clearvin';
import { easternDay } from '@/lib/eastern-time';
import { getCachedReport } from '@/lib/report-cache';
import { getReportProvider, readSettingOrThrow } from '@/lib/settings';
import { shortError } from '@/lib/short-error';
import { SUPPORT_EMAIL } from '@/lib/site';

/** An unfinished claim may be taken over after this long (longer than any order takes). */
const CLAIM_MS = BUY_TIMEOUT_MS + 30_000;
/** Orders whose outcome we never learned may have been billed: stop after this many. */
const MAX_UNCLEAR = 3;
/** A customer who pays twice for one VIN gets the same report, unless it is older than this. */
const REUSE_DAYS = 30;

// D1's Free plan allows 50 queries per request, and each wait step uses two.
const WAIT_STEP_MS = 4_000;
const WAIT_STEPS = 12;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** These answers mean no report was made, so the next attempt may order at once. */
const NOT_BOUGHT: ClearvinProblem[] = ['setup', 'invalid_vin', 'not_found', 'busy', 'limit', 'outage'];

interface Purchase {
  ref: string;
  email: string | null;
}

/** This buyer's paid orders for the VIN, newest first: by account email, else by the
 *  Stripe session in the address (a buyer who isn't signed in on this browser). */
async function purchasesOf(d: DB, vin: string, email: string | null, sessionId?: string): Promise<Purchase[]> {
  const find = (whose: ReturnType<typeof eq>) =>
    d
      .select({ id: orders.id, ref: orders.provider_ref, email: orders.email })
      .from(orders)
      .where(and(eq(orders.report_id, vin), eq(orders.status, 'paid'), whose))
      .orderBy(desc(orders.created_at))
      .limit(20);
  let rows = email ? await find(eq(orders.email, email.trim().toLowerCase())) : [];
  if (!rows.length && sessionId) rows = await find(eq(orders.provider_ref, sessionId));
  return rows.map((r) => ({ ref: r.ref ?? r.id, email: r.email }));
}

const timeOf = (sqlTime: string | null): number => Date.parse(`${(sqlTime || '').replace(' ', 'T').replace(/Z?$/, 'Z')}`);
function ageDays(sqlTime: string | null): number {
  const t = timeOf(sqlTime);
  return Number.isNaN(t) ? Infinity : (Date.now() - t) / 86_400_000;
}

/** A bought report. `madeOn` is the day it was ordered (US Eastern time, "2026-12-25"). */
export interface ReportOrder {
  reportId: string;
  isNew: boolean;
  madeOn: string;
}
const bought = (row: { report_id: string | null; created_at: string | null }): ReportOrder => {
  const t = timeOf(row.created_at);
  return { reportId: row.report_id as string, isNew: false, madeOn: Number.isNaN(t) ? '' : easternDay(t) };
};

/**
 * The report of a purchase, ordered now if nobody has opened it yet. Null
 * means ClearVin doesn't supply this purchase and the caller should use VinCheck.
 * Call only after verifyReportEntitlement(). Throws ClearvinError.
 */
export async function clearvinReportFor(
  env: Partial<Env>,
  vin: string,
  buyer: { email: string | null; sessionId?: string },
): Promise<ReportOrder | null> {
  if (!env.DB || !clearvinAccess(env)) return null;
  const d = getDb(env as Env);
  const purchases = await purchasesOf(d, vin, buyer.email, buyer.sessionId);
  if (!purchases.length) return null;

  const made = (
    await d
      .select()
      .from(clearvinReports)
      .where(inArray(clearvinReports.order_ref, purchases.map((p) => p.ref)))
      .orderBy(desc(clearvinReports.created_at))
  ).filter((r) => r.report_id);
  const newest = purchases[0];
  const fits = made.find((r) => r.order_ref === newest.ref) ?? made.find((r) => ageDays(r.created_at) < REUSE_DAYS);
  if (fits) return bought(fits);

  // Switched back to VinCheck: customers keep the ClearVin report they already have.
  if ((await getReportProvider(env, readSettingOrThrow)) !== 'clearvin') {
    return made.length ? bought(made[0]) : null;
  }
  try {
    return { reportId: await buyOnce(env, d, vin, newest), isNew: true, madeOn: easternDay(Date.now()) };
  } catch (err) {
    // Someone who bought before the switch has a stored VinCheck report. When ClearVin
    // can't supply the VIN, that report is better than an error.
    const waiting = err instanceof ClearvinError && err.problem === 'in_progress';
    if (waiting || !(await getCachedReport(env, vin))) throw err;
    console.error('[clearvin] showing the stored VinCheck report instead:', vin, shortError(err));
    return null;
  }
}

/** The report that was bought last, by anybody: something real to try our own design on. */
export async function lastBoughtReport(env: Partial<Env>): Promise<(ReportOrder & { vin: string }) | null> {
  if (!env.DB) return null;
  const [row] = await getDb(env as Env)
    .select()
    .from(clearvinReports)
    .where(isNotNull(clearvinReports.report_id))
    .orderBy(desc(clearvinReports.created_at))
    .limit(1);
  return row ? { vin: row.vin, ...bought(row) } : null;
}

async function buyOnce(env: Partial<Env>, d: DB, vin: string, purchase: Purchase): Promise<string> {
  const mine = eq(clearvinReports.order_ref, purchase.ref);
  await d.insert(clearvinReports).values({ order_ref: purchase.ref, vin, email: purchase.email }).onConflictDoNothing();

  for (let i = 0; ; i++) {
    const [claim] = await d
      .update(clearvinReports)
      // Still set from before: that request ended without a word, and its order may have been billed. So it counts as unclear.
      .set({ claimed_at: Date.now(), unclear_attempts: sql`${clearvinReports.unclear_attempts} + (${clearvinReports.claimed_at} > 0)` })
      .where(
        and(
          mine,
          isNull(clearvinReports.report_id),
          lt(clearvinReports.claimed_at, Date.now() - CLAIM_MS),
          lt(clearvinReports.unclear_attempts, MAX_UNCLEAR),
        ),
      )
      .returning();
    if (claim) break;

    const [row] = await d.select().from(clearvinReports).where(mine).limit(1);
    if (row?.report_id) return row.report_id;
    // Not while the last one is still running: it may bring the report.
    if (row && row.unclear_attempts >= MAX_UNCLEAR && row.claimed_at < Date.now() - CLAIM_MS) {
      throw new ClearvinError('gave_up', `${MAX_UNCLEAR} orders for ${vin} ended without a Report ID (order ${purchase.ref})`);
    }
    if (i >= WAIT_STEPS) throw new ClearvinError('in_progress', 'the report is still being made');
    await sleep(WAIT_STEP_MS);
  }

  return keepGoing(placeOrder(env, d, vin, mine));
}

/** Cloudflare ends a request whose visitor is gone (a reload, a closed tab). The order was placed and billed by then, so its work goes
 *  on and the ID is stored: the reloaded page finds it instead of ordering again. */
async function keepGoing<T>(work: Promise<T>): Promise<T> {
  const quiet = work.catch(() => {});
  try {
    const { getRequestContext } = await import('@cloudflare/next-on-pages');
    getRequestContext().ctx.waitUntil(quiet);
  } catch {
    /* not on Cloudflare (next dev) */
  }
  return work;
}

async function placeOrder(env: Partial<Env>, d: DB, vin: string, mine: ReturnType<typeof eq>): Promise<string> {
  let reportId: string;
  try {
    reportId = await buyReport(env, vin);
  } catch (err) {
    const unclear = !(err instanceof ClearvinError && NOT_BOUGHT.includes(err.problem));
    await d
      .update(clearvinReports)
      .set({ claimed_at: 0, unclear_attempts: sql`${clearvinReports.unclear_attempts} + ${unclear ? 1 : 0}` })
      .where(mine);
    throw err;
  }
  // Billed now: without its ID the next opening would order it again.
  for (let i = 0; ; i++) {
    try {
      await d.update(clearvinReports).set({ report_id: reportId, created_at: new Date().toISOString() }).where(mine);
      return reportId;
    } catch (err) {
      if (i >= 3) throw err;
      await sleep(500 * 2 ** i);
    }
  }
}

/** What a paying customer is told. `notFound`: there will be no report, so it must not count as one
 *  of theirs (returnReport). `keepOpen`: never order this one again. */
export function clearvinFailure(
  err: unknown,
  vin: string,
): { status: number; error: string; retryable?: boolean; notFound?: boolean; keepOpen?: boolean } {
  const problem = err instanceof ClearvinError ? err.problem : 'bad_answer';
  console.error('[clearvin] a paid report could not be shown:', vin, shortError(err));
  switch (problem) {
    case 'not_found':
    case 'invalid_vin':
      return { status: 404, notFound: true, error: `No report could be made for this VIN. Email ${SUPPORT_EMAIL} with the VIN and we'll help.` };
    case 'gave_up':
      return { status: 404, notFound: true, keepOpen: true, error: `We couldn't prepare this report automatically. Email ${SUPPORT_EMAIL} with the VIN and we'll help.` };
    case 'setup':
    case 'limit':
      // Ours to fix (credentials, package or monthly limit), never the customer's.
      console.error('[clearvin] ⚠ ACTION NEEDED: ClearVin refuses new reports. Check the account, its credentials, its monthly limit and the message above.');
      return { status: 503, retryable: true, error: `Your report isn't ready yet. Please try again later. If it isn't here in an hour, email ${SUPPORT_EMAIL} with the VIN and we'll help.` };
    default:
      return { status: 503, retryable: true, error: "We're still preparing your report. Please retry in a moment." };
  }
}
