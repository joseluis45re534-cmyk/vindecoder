// The emails after a purchase. Every paid order gets Stripe's own receipt. With a mail key
// (src/lib/mail.ts) the buyer also gets our confirmation: the link to the report, what was paid,
// what comes next and how to cancel. Without a key, somebody who bought without an account gets
// the sign-in link that saves the report, the one the page's "Email me the link" sends.
//
// Every order gets them once. A row in D1 `settings`, "order_email:<Stripe session id>", is
// claimed before anything goes out. The Stripe webhook does the work right after a payment, and
// /api/cron/blog repeats every hour what failed. No email may cost a sale or a report, so the two
// entry points never throw. Rows and logs hold no email address.

import type Stripe from 'stripe';
import { and, desc, eq, gte, like, lte, sql } from 'drizzle-orm';
import { getDb, type DB, type Env } from '@/db';
import { orders, settings } from '@/db/schema';
import { OTHER_HOSTS, siteUrl } from '@/lib/cf';
import { getSender, MailError, noAnswer, sendMail, senderStatus, type Sender } from '@/lib/mail';
import { orderMail } from '@/lib/order-email-template';
import { shortError } from '@/lib/short-error';
import { getCachedDecode } from '@/lib/report-cache';
import { getPaymentConfig } from '@/lib/settings';
import { getPlan } from '@/lib/pricing';
import { TRIAL } from '@/lib/stripe-billing';
import { isEmail } from '@/lib/visitor';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MAX_TRIES = 5;
/** A try that began longer ago than this died halfway: somebody else may take over. */
const CLAIM_MS = 10 * MINUTE;
/** The hourly run looks this far back. The first minutes after a purchase belong to the webhook. */
const LOOK_BACK_MS = 2 * DAY;
const HANDS_OFF_MS = 3 * MINUTE;
const ORDERS_PER_RUN = 5;
/** These emails exist since this day. An older order has none; a later one without a row was never tried. */
const LIVE_SINCE = '2026-12-27';
/** The hourly run starts no further order after START_MS, and the blog's work waits WAIT_MS at most. */
const START_MS = 12_000;
const WAIT_MS = 20_000;
/** For every request to Stripe. What fails is repeated in the next hour, so don't repeat it here. */
const ONE_TRY = { timeout: 8_000, maxNetworkRetries: 0 };

type Session = Stripe.Checkout.Session;

// ---------- Once per order ----------

/** What the row of an order holds. */
interface Progress {
  state: 'sending' | 'sent' | 'failed';
  /** Stripe's receipt: we asked for it, it was on its way without us, or no money moved. */
  receipt?: 'sent' | 'had' | 'none';
  /** Ours: the confirmation, the sign-in link, or neither (no mail key, and the buyer has an account). */
  mail?: 'sent' | 'link' | 'none';
  tries: number;
  /** When the last try began. */
  at: number;
  error?: string;
  /** How often the mail service said no. Each time the mail gets a new Idempotency-Key. */
  refused?: number;
}

const PREFIX = 'order_email:';
const state = sql`json_extract(${settings.value}, '$.state')`;
const tries = sql`json_extract(${settings.value}, '$.tries')`;
const at = sql`json_extract(${settings.value}, '$.at')`;

/** True for a row that may be tried again: it failed, or its try died halfway. */
const canRetry = (now: number) =>
  sql`(${tries} < ${MAX_TRIES} AND (${state} = 'failed' OR (${state} = 'sending' AND ${at} < ${now - CLAIM_MS})))`;

/** Takes an order, in one statement, so two calls at the same moment can't both have it. Null when
 *  it is done, somebody else is at it, or it failed too often. */
async function claim(d: DB, sessionId: string): Promise<Progress | null> {
  const now = Date.now();
  const updated_at = new Date(now).toISOString();
  const [row] = await d
    .insert(settings)
    .values({ key: PREFIX + sessionId, value: { state: 'sending', tries: 1, at: now } satisfies Progress, updated_at })
    .onConflictDoUpdate({
      target: settings.key,
      // SQLite reads the old row here, so this is one try more.
      set: { value: sql`json_set(${settings.value}, '$.state', 'sending', '$.tries', ${tries} + 1, '$.at', ${now})`, updated_at },
      setWhere: canRetry(now),
    })
    .returning({ value: settings.value });
  return row ? (row.value as Progress) : null;
}

/** Writes down how a try ended, unless somebody else has taken the order over since. */
async function finish(d: DB, sessionId: string, claimed: Progress, value: Progress): Promise<void> {
  // The mails are out: without this note the next hour sends a sign-in link a second time.
  for (let i = 0; ; i++) {
    try {
      await d
        .update(settings)
        .set({ value, updated_at: new Date().toISOString() })
        .where(and(eq(settings.key, PREFIX + sessionId), sql`${at} = ${claimed.at}`));
      return;
    } catch (err) {
      if (i >= 3) throw err;
      await new Promise((r) => setTimeout(r, 300 * 2 ** i));
    }
  }
}

// ---------- Stripe ----------

const idOf = (x: string | { id: string } | null | undefined): string | null => (typeof x === 'string' ? x : (x?.id ?? null));

/** The charge of a paid checkout and the number of its invoice. Null for a checkout that had
 *  nothing to pay. */
export async function paymentOf(stripe: Stripe, session: Session): Promise<{ charge: Stripe.Charge; invoice: string | null } | null> {
  let number: string | null = null;
  let intent = session.payment_intent;
  const invoiceId = idOf(session.invoice);
  if (invoiceId) {
    // An invoice lists its payments apart. This asks for everything in one request (Stripe
    // follows at most four steps, "data" included).
    const list = await stripe.invoicePayments.list(
      { invoice: invoiceId, expand: ['data.invoice', 'data.payment.payment_intent.latest_charge'] },
      ONE_TRY,
    );
    const paid = list.data.find((p) => p.status === 'paid');
    if (paid && typeof paid.invoice !== 'string' && !paid.invoice.deleted) number = paid.invoice.number;
    intent = paid?.payment.payment_intent ?? null;
  }
  if (typeof intent === 'string') intent = await stripe.paymentIntents.retrieve(intent, { expand: ['latest_charge'] }, ONE_TRY);
  let charge = intent?.latest_charge;
  if (typeof charge === 'string') charge = await stripe.charges.retrieve(charge, undefined, ONE_TRY);
  if (charge?.paid) return { charge, invoice: number };
  if (!session.amount_total) return null;
  throw new Error('Stripe shows no finished payment for this order yet.');
}

/** Has Stripe send its receipt: it goes out when a charge gets an address. A charge that has one
 *  already was mailed by Stripe itself or in an earlier try of ours. */
export async function sendReceipt(stripe: Stripe, charge: Stripe.Charge, email: string): Promise<'sent' | 'had'> {
  if (charge.receipt_email || charge.receipt_number) return 'had';
  await stripe.charges.update(charge.id, { receipt_email: email }, ONE_TRY);
  return 'sent';
}

const BRANDS: Record<string, string> = {
  amex: 'American Express', diners: 'Diners Club', discover: 'Discover', jcb: 'JCB', mastercard: 'Mastercard', unionpay: 'UnionPay', visa: 'Visa',
};
function cardName(charge: Stripe.Charge | undefined): string | undefined {
  const card = charge?.payment_method_details?.card;
  return card?.last4 ? `${BRANDS[card.brand ?? ''] ?? 'Card'} ending in ${card.last4}` : undefined;
}

/** The subscription's next payment. Its dates come from Stripe, never from our own counting. */
function nextPayment(sub: Stripe.Subscription) {
  const item = sub.items.data[0];
  // Once the trial is over, trial_end keeps its old date and the period's end is the next payment.
  const trial = sub.trial_end !== null && sub.trial_end * 1000 > Date.now();
  const from = trial ? sub.trial_end : item?.current_period_end;
  if (!from) throw new Error('Stripe names no date for the next payment.');
  const price = item.price;
  // A $1 price is what we sold until December 2026: it turns into the monthly one.
  const monthly = price.recurring?.interval === 'month' && price.unit_amount !== null;
  const ends = sub.ended_at ?? sub.cancel_at;
  return {
    cents: monthly ? (price.unit_amount as number) : TRIAL.recurringCents,
    currency: price.currency,
    from: from * 1000,
    first: trial || !monthly,
    canceled: ends !== null && ends <= from,
  };
}

// ---------- The mails ----------

interface Order {
  env: Partial<Env>;
  stripe: Stripe;
  session: Session;
  vin: string;
  email: string;
  /** Asks Stripe once, however often it is called. */
  payment: () => ReturnType<typeof paymentOf>;
}

async function mailConfirmation({ env, stripe, session, vin, email, payment }: Order, sender: Sender, once: string): Promise<'sent'> {
  const [car, paid, sub] = await Promise.all([
    getCachedDecode(env, vin).catch(() => null),
    payment().catch(() => null), // the card and the order number can be missing; the dates can't
    typeof session.subscription === 'string'
      ? stripe.subscriptions.retrieve(session.subscription, undefined, ONE_TRY)
      : session.subscription,
  ]);
  const paidAt = paid?.charge.created ?? sub?.start_date;
  // The address the buyer came from, as in returnUrl(): their sign-in and saved payment belong to it.
  const { protocol, host } = new URL(session.success_url || siteUrl(env));
  const origin = protocol === 'https:' && OTHER_HOSTS.includes(host) ? `https://${host}` : siteUrl(env);
  const mail = orderMail({
    vin,
    vehicle: [car?.year, car?.make, car?.model].filter(Boolean).join(' '),
    reportUrl: `${origin}/report/${encodeURIComponent(vin)}?session_id=${encodeURIComponent(session.id)}`,
    site: siteUrl(env),
    plan: getPlan(session.metadata?.planId),
    soldOn: new URL(origin).host,
    paid: {
      cents: session.amount_total ?? 0,
      currency: session.currency ?? TRIAL.currency,
      at: paidAt && paidAt * 1000,
      card: cardName(paid?.charge),
      order: paid?.invoice ?? undefined,
      // Set when Stripe let the buyer pay in their own currency (Adaptive Pricing).
      local: session.presentment_details && { cents: session.presentment_details.presentment_amount, currency: session.presentment_details.presentment_currency },
    },
    monthly: sub ? nextPayment(sub) : undefined,
  });
  await sendMail(sender, { to: email, ...mail }, once);
  return 'sent';
}

/** Has Supabase mail its sign-in link, as sendSignInLink() in src/lib/sign-in.ts does in the browser. */
async function mailSignInLink({ env, vin, email }: Order): Promise<'link'> {
  const url = env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase is not set up.');
  // siteUrl(), wherever the sale was made: Supabase returns only to addresses on its list.
  const back = `${siteUrl(env)}/auth/link?next=${encodeURIComponent(`/report/${vin}`)}`;
  const res = await fetch(`${url}/auth/v1/otp?redirect_to=${encodeURIComponent(back)}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, create_user: true }),
    signal: AbortSignal.timeout(10_000),
  }).catch((err) => {
    throw new MailError(noAnswer('Supabase', err));
  });
  if (res.ok) return 'link';
  const { msg, message = msg } = (await res.json().catch(() => ({}))) as { msg?: string; message?: string };
  // Supabase mailed this address a link less than a minute ago: the buyer asked for it on the page.
  if (res.status === 429 && /only request this after/i.test(message ?? '')) return 'link';
  // 429: so many links an hour for the whole site.
  throw new MailError(`Supabase answered ${res.status}${message ? `: ${message}` : '.'}`, { later: res.status === 429 });
}

/** Sends what an order hasn't got yet and writes down how it went. Null when there was nothing to
 *  do. Throws only when the database doesn't answer. */
async function sendOnce(env: Partial<Env>, stripe: Stripe, sessionId: string, load: () => Promise<Session>, sender: Sender | null): Promise<'sent' | 'failed' | null> {
  const d = getDb(env as Env);
  const claimed = await claim(d, sessionId);
  if (!claimed) return null;

  const done: Progress = { ...claimed, error: undefined };
  const problems: unknown[] = [];
  /** One of the two mails. When it fails, the other one still goes out. */
  const part = async (name: string, work: () => Promise<void>) => {
    try {
      await work();
    } catch (err) {
      problems.push(err);
      done.error = `${done.error ? `${done.error} ` : ''}${name}: ${shortError(err)}`;
      if (err instanceof MailError && err.refused) done.refused = (claimed.refused ?? 0) + 1;
    }
  };

  await part('Order', async () => {
    const session = await load();
    // The address the checkout was opened with. The one on the Stripe customer can be changed later.
    const email = (session.metadata?.email || session.customer_details?.email || session.customer_email || '').trim();
    if (!isEmail(email)) throw new Error('It has no email address.');
    let asked: ReturnType<typeof paymentOf> | undefined;
    const order: Order = {
      env, stripe, session, email,
      vin: String(session.metadata?.reportId || '').toUpperCase(),
      payment: () => (asked ??= paymentOf(stripe, session)),
    };
    await Promise.all([
      claimed.receipt ||
        part('Stripe receipt', async () => {
          const paid = await order.payment();
          done.receipt = paid ? await sendReceipt(stripe, paid.charge, email) : 'none';
        }),
      claimed.mail ||
        part(sender ? 'Confirmation' : 'Sign-in link', async () => {
          if (sender) done.mail = await mailConfirmation(order, sender, `order/${sessionId}${claimed.refused ? `/${claimed.refused}` : ''}`);
          else done.mail = session.metadata?.guest === '1' ? await mailSignInLink(order) : 'none';
        }),
    ]);
  });

  done.state = problems.length ? 'failed' : 'sent';
  // A limit that was reached doesn't count as a try.
  if (problems.length && problems.every((p) => p instanceof MailError && p.later)) done.tries--;
  if (done.error) console.error(`[order-email] order …${sessionId.slice(-6)}, try ${claimed.tries}: ${done.error}`);
  await finish(d, sessionId, claimed, done);
  return done.state;
}

// ---------- Entry points ----------

/** For the Stripe webhook, once the order is saved. Cloudflare does the work after our answer to
 *  Stripe has gone out. */
export async function emailsAfterPurchase(env: Partial<Env>, stripe: Stripe, session: Session): Promise<void> {
  if (!env.DB || !session.metadata?.reportId || session.payment_status === 'unpaid') return;
  const work = getSender(env)
    .then((sender) => sendOnce(env, stripe, session.id, async () => session, sender))
    .catch((err) => console.error('[order-email] failed:', shortError(err)));
  try {
    const { getRequestContext } = await import('@cloudflare/next-on-pages');
    getRequestContext().ctx.waitUntil(work);
  } catch {
    await work; // not on Cloudflare (next dev)
  }
}

export interface CatchUp {
  due: number;
  sent: number;
  failed: number;
  error?: string;
}

const sqlTime = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace('T', ' '); // as D1 writes it
const rowOfOrder = sql`${settings.key} = ${PREFIX} || ${orders.provider_ref}`;
const paidAtStripe = and(eq(orders.provider, 'stripe'), eq(orders.status, 'paid'), like(orders.provider_ref, 'cs_%'));

/** For the hourly run: orders of the last two days whose emails didn't go out. */
export async function catchUpOrderEmails(env: Partial<Env>): Promise<CatchUp> {
  const result: CatchUp = { due: 0, sent: 0, failed: 0 };
  const run = async () => {
    const started = Date.now();
    const due = await getDb(env as Env)
      .select({ ref: orders.provider_ref })
      .from(orders)
      .leftJoin(settings, rowOfOrder)
      .where(
        and(
          paidAtStripe,
          gte(orders.created_at, sqlTime(started - LOOK_BACK_MS)),
          lte(orders.created_at, sqlTime(started - HANDS_OFF_MS)),
          sql`(${settings.key} IS NULL OR ${canRetry(started)})`,
        ),
      )
      .orderBy(at) // never tried first, then the longest ago
      .limit(ORDERS_PER_RUN);
    result.due = due.length;
    if (!due.length) return;

    const { stripeSecret } = await getPaymentConfig(env);
    if (!stripeSecret) throw new Error('There is no Stripe key.');
    const { default: StripeClient } = await import('stripe'); // heavy: only when there is something to send
    const stripe = new StripeClient(stripeSecret, { httpClient: StripeClient.createFetchHttpClient() });
    const sender = await getSender(env);
    for (const { ref } of due) {
      if (Date.now() - started > START_MS) return;
      const id = ref as string;
      const how = await sendOnce(env, stripe, id, () => stripe.checkout.sessions.retrieve(id, { expand: ['subscription'] }, ONE_TRY), sender);
      if (how) result[how]++;
    }
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    run().catch((err) => {
      result.error = shortError(err);
      console.error('[order-email] catching up failed:', result.error);
    }),
    new Promise((resolve) => {
      timer = setTimeout(resolve, WAIT_MS);
    }),
  ]);
  clearTimeout(timer);
  return result;
}

// ---------- For the admin box ----------

export interface EmailStatus {
  sender: Awaited<ReturnType<typeof senderStatus>>;
  /** How the emails of the last 7 days' orders went. */
  week: { sent: number; waiting: number; failed: number; lastError?: string };
}

/** Null when the database doesn't answer. */
export async function emailStatus(env: Partial<Env>): Promise<EmailStatus | null> {
  if (!env.DB) return null;
  try {
    const now = Date.now();
    const rows = await getDb(env as Env)
      .select({ created: orders.created_at, value: settings.value })
      .from(orders)
      .leftJoin(settings, rowOfOrder)
      .where(and(paidAtStripe, gte(orders.created_at, sqlTime(now - 7 * DAY))))
      .orderBy(desc(at))
      .limit(2000);
    const week: EmailStatus['week'] = { sent: 0, waiting: 0, failed: 0 };
    for (const row of rows) {
      const p = row.value as Progress | null;
      const retried = (row.created ?? '') > sqlTime(now - LOOK_BACK_MS) && (p?.tries ?? 0) < MAX_TRIES;
      if (p?.state === 'sent') week.sent++;
      else if (retried) week.waiting++;
      else if (p || (row.created ?? '') >= LIVE_SINCE) week.failed++;
      week.lastError ??= p?.error;
    }
    return { sender: await senderStatus(env), week };
  } catch (err) {
    console.error('[order-email] reading the status failed:', shortError(err));
    return null;
  }
}
