// Buys a ClearVin report once per purchase and remembers its Report ID.
//
// ClearVin bills every new order and has no idempotency key, but re-opening a report by
// its ID is free. So each paid order (orders.provider_ref, the Stripe session) gets one
// row in D1 `clearvin_reports`. The first request that opens the report claims the row
// with a single atomic UPDATE and places the order; any other request waits for its ID.

import { and, desc, eq, inArray, isNull, lt, sql } from 'drizzle-orm';
import { getDb, type DB, type Env } from '@/db';
import { clearvinReports, orders } from '@/db/schema';
import { BUY_TIMEOUT_MS, buyReport, clearvinAccess, ClearvinError, type ClearvinProblem } from '@/lib/clearvin';
import { getCachedReport } from '@/lib/report-cache';
import { getReportProvider } from '@/lib/settings';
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

function ageDays(sqlTime: string | null): number {
  const t = Date.parse(`${(sqlTime || '').replace(' ', 'T').replace(/Z?$/, 'Z')}`);
  return Number.isNaN(t) ? Infinity : (Date.now() - t) / 86_400_000;
}

/**
 * The Report ID for a purchase, ordering the report if nobody has opened it yet. Null
 * means ClearVin doesn't supply this purchase and the caller should use VinCheck.
 * Call only after verifyReportEntitlement(). Throws ClearvinError.
 */
export async function clearvinReportFor(
  env: Partial<Env>,
  vin: string,
  buyer: { email: string | null; sessionId?: string },
): Promise<{ reportId: string; isNew: boolean } | null> {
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
  if (fits) return { reportId: fits.report_id as string, isNew: false };

  // Switched back to VinCheck: customers keep the ClearVin report they already have.
  if ((await getReportProvider(env)) !== 'clearvin') {
    return made.length ? { reportId: made[0].report_id as string, isNew: false } : null;
  }
  try {
    return { reportId: await buyOnce(env, d, vin, newest), isNew: true };
  } catch (err) {
    // Someone who bought before the switch has a stored VinCheck report. When ClearVin
    // can't supply the VIN, that report is better than an error.
    const waiting = err instanceof ClearvinError && err.problem === 'in_progress';
    if (waiting || !(await getCachedReport(env, vin))) throw err;
    console.error('[clearvin] showing the stored VinCheck report instead:', vin, err instanceof Error ? err.message : err);
    return null;
  }
}

async function buyOnce(env: Partial<Env>, d: DB, vin: string, purchase: Purchase): Promise<string> {
  const mine = eq(clearvinReports.order_ref, purchase.ref);
  await d.insert(clearvinReports).values({ order_ref: purchase.ref, vin, email: purchase.email }).onConflictDoNothing();

  for (let i = 0; ; i++) {
    const [claim] = await d
      .update(clearvinReports)
      .set({ claimed_at: Date.now() })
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
    if (row && row.unclear_attempts >= MAX_UNCLEAR) {
      throw new ClearvinError('gave_up', `${MAX_UNCLEAR} orders for ${vin} ended without a Report ID (order ${purchase.ref})`);
    }
    if (i >= WAIT_STEPS) throw new ClearvinError('in_progress', 'the report is still being made');
    await sleep(WAIT_STEP_MS);
  }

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
  await d.update(clearvinReports).set({ report_id: reportId, created_at: new Date().toISOString() }).where(mine);
  return reportId;
}

/** What a paying customer is told. They keep their access in every case. */
export function clearvinFailure(err: unknown, vin: string): { status: number; error: string; retryable?: boolean; notFound?: boolean } {
  const problem = err instanceof ClearvinError ? err.problem : 'bad_answer';
  console.error('[clearvin] a paid report could not be shown:', vin, err instanceof Error ? err.message : err);
  switch (problem) {
    case 'not_found':
    case 'invalid_vin':
      return { status: 404, notFound: true, error: `No report could be made for this VIN. Email ${SUPPORT_EMAIL} with the VIN and we'll help.` };
    case 'gave_up':
      return { status: 503, error: `We couldn't prepare this report automatically. Email ${SUPPORT_EMAIL} with the VIN and we'll help.` };
    case 'setup':
    case 'limit':
      // Ours to fix (credentials, package or monthly limit), never the customer's.
      console.error('[clearvin] ⚠ ACTION NEEDED: ClearVin refuses new reports. Check the account, its credentials and its monthly limit.');
      return { status: 503, retryable: true, error: 'Your report is being finalized. Please retry in a few minutes.' };
    default:
      return { status: 503, retryable: true, error: "We're still preparing your report. Please retry in a moment." };
  }
}
