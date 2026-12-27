// The reports a buyer has paid for and not used yet.
//
// Every payment adds a pack (D1 `report_packs`): the checkout itself, and each renewal of a monthly
// plan. Opening a vehicle takes one report out of a pack by writing a paid order for that VIN with
// the pack's id. Nothing counts down anywhere, so nothing can drift: what is left is worked out
// from those rows each time. Packs belong to the account email our server wrote into the payment.
//
// Every step is one SQL statement or one batch, so two requests at the same moment can't spend a
// report twice, and Stripe repeating an event changes nothing.

import type Stripe from 'stripe';
import { eq, inArray, sql, type SQL } from 'drizzle-orm';
import { getDb, type Env } from '@/db';
import { orders, reportPacks } from '@/db/schema';
import { emailOwnsReport, recordPaidOrder } from '@/lib/account';
import { getPlan, PLANS, type Plan } from '@/lib/pricing';

const db = (env: Partial<Env>) => (env.DB ? getDb(env as Env) : null);
const norm = (email: string) => email.trim().toLowerCase();

/** Reports left in one row of report_packs. A refund can take back more than is left, hence the
 *  max(). Plain names: in a select, drizzle would drop the table in front of a column. */
const left = sql.raw(
    `max(0, report_packs.reports - report_packs.refunded - (SELECT count(*) FROM orders u WHERE u.pack_id = report_packs.id AND u.status = 'paid'))`,
);

/** How many reports this account can still open. */
export async function reportsLeft(env: Partial<Env>, email: string): Promise<number> {
    const [row] = (await db(env)?.select({ n: sql<number>`coalesce(sum(${left}), 0)` }).from(reportPacks).where(eq(reportPacks.email, norm(email)))) ?? [];
    return row?.n ?? 0;
}

/** Takes one report for this vehicle from the account's oldest pack. 'none' when there is none left,
 *  'owned' when the account has the vehicle already, which costs nothing. */
export async function spendReport(env: Partial<Env>, email: string, vin: string): Promise<'taken' | 'owned' | 'none'> {
    const d = db(env);
    if (!d) return 'none';
    const me = norm(email);
    const id = `credit_${crypto.randomUUID()}`;
    const taken = await d.all(sql`
        INSERT INTO orders (id, email, report_id, plan_id, provider, provider_ref, amount_cents, currency, status, pack_id)
        SELECT ${id}, ${me}, ${vin}, report_packs.plan_id, 'stripe', ${id}, 0, 'usd', 'paid', report_packs.id
        FROM report_packs
        WHERE report_packs.email = ${me} AND ${left} > 0
          AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.email = ${me} AND o.report_id = ${vin} AND o.status = 'paid')
        ORDER BY report_packs.created_at, report_packs.id LIMIT 1
        RETURNING id`);
    if (taken.length) return 'taken';
    return (await emailOwnsReport(env, me, vin)) ? 'owned' : 'none';
}

/** No report can be made for this vehicle, so it must not use one up. Answers how many reports the
 *  buyer can use for other vehicles now, or null when there was nothing to give back. `sessionId`
 *  names the purchase of a buyer who isn't signed in: they only hear about that one payment.
 *
 *  A vehicle opened from the balance is closed again: opening it later takes a report again. The one
 *  a payment was made from stays open, because the address Stripe sent the buyer back to opens it.
 *  So does every vehicle with `keepOpen`: when we gave up on unclear orders, a new one could be
 *  billed to us once more.
 *  A report that was made and shown before counts, whatever the provider says today. */
export async function returnReport(
    env: Partial<Env>, vin: string, email: string | null, sessionId?: string, keepOpen = false,
): Promise<number | null> {
    const d = db(env);
    if (!d || (!email && !sessionId)) return null;
    const theirs = sql`report_id = ${vin} AND status = 'paid' AND (email = ${email ? norm(email) : null} OR provider_ref = ${sessionId ?? null})
        AND NOT EXISTS (SELECT 1 FROM clearvin_reports c WHERE c.order_ref = orders.provider_ref AND c.report_id IS NOT NULL)`;
    const [closed, , uncounted] = await d.batch([
        d.delete(orders).where(sql`${theirs} AND pack_id IS NOT NULL AND substr(id, 1, 7) = 'credit_' AND ${keepOpen ? 0 : 1}`).returning({ id: orders.id }),
        d.update(orders).set({ pack_id: null }).where(sql`${theirs} AND pack_id IS NOT NULL`),
        // Also true when it was given back the last time this page was open.
        d.select({ id: orders.id }).from(orders).where(sql`${theirs} AND pack_id IS NULL AND ${inArray(orders.plan_id, PLANS.map((p) => p.id))}`).limit(1),
    ]);
    if (!closed.length && !uncounted.length) return null;
    if (email) return reportsLeft(env, email);
    const [pack] = await d.select({ n: sql<number>`${left}` }).from(reportPacks).where(eq(reportPacks.id, sessionId ?? ''));
    return pack?.n ?? 0;
}

// ---------- What Stripe tells us ----------

/** A paid checkout: its pack, and the vehicle it was opened from, which uses up the first report. */
export async function recordCheckout(env: Partial<Env>, session: Stripe.Checkout.Session, signedIn?: string | null): Promise<void> {
    // The account that opened the checkout. The customer's own e-mail can be changed at Stripe.
    const email = session.metadata?.email || session.customer_details?.email || session.customer_email || signedIn || null;
    const vin = String(session.metadata?.reportId || '').toUpperCase();
    const planId = String(session.metadata?.planId || 'trial');
    const amount = session.amount_total ?? 0;
    const plan = getPlan(planId);
    const d = db(env);
    if (!plan || !email || !d) {
        // A trial, sold until December 2026: one vehicle and no pack.
        return recordPaidOrder(env, { email, reportVin: vin, planId, provider: 'stripe', providerRef: session.id, amountCents: amount });
    }
    const me = norm(email);
    await d.batch([
        addPack(d, session.id, me, plan, amount),
        d
            .insert(orders)
            .values({
                id: session.id, provider_ref: session.id, email: me, report_id: vin, plan_id: plan.id,
                provider: 'stripe', amount_cents: amount, status: 'paid',
                // Bought twice, say in two tabs: the second payment keeps all of its reports.
                pack_id: sql`CASE WHEN EXISTS (SELECT 1 FROM orders o WHERE o.email = ${me} AND o.report_id = ${vin} AND o.status = 'paid') THEN NULL ELSE ${session.id} END`,
            })
            .onConflictDoNothing(),
    ]);
}

type Db = ReturnType<typeof getDb>;
const addPack = (d: Db, id: string, email: string, plan: Plan, amount: number) =>
    d.insert(reportPacks).values({ id, email, plan_id: plan.id, reports: plan.reports, amount_cents: amount }).onConflictDoNothing();

/** A paid invoice: a renewal of a monthly plan adds that month's reports. The first invoice of a
 *  plan belongs to its checkout, and a trial of before has no reports to add. */
export async function recordRenewal(env: Partial<Env>, invoice: Stripe.Invoice): Promise<boolean> {
    const about = invoice.parent?.subscription_details?.metadata;
    const plan = getPlan(about?.planId);
    const d = db(env);
    if (invoice.billing_reason !== 'subscription_cycle' || invoice.status !== 'paid' || !invoice.id || !plan?.monthly || !about?.email || !d) return false;
    const me = norm(about.email);
    await d.batch([
        addPack(d, invoice.id, me, plan, invoice.amount_paid),
        // The payment, for the list of payments in the admin panel. It opens no vehicle.
        d
            .insert(orders)
            .values({ id: invoice.id, provider_ref: invoice.id, email: me, plan_id: plan.id, provider: 'stripe', amount_cents: invoice.amount_paid, status: 'paid' })
            .onConflictDoNothing(),
    ]);
    return true;
}

/** Which of these payments have no pack yet. */
async function withoutPack(d: Db, ids: string[]): Promise<Set<string>> {
    const known = ids.length ? await d.select({ id: reportPacks.id }).from(reportPacks).where(inArray(reportPacks.id, ids)) : [];
    return new Set(ids.filter((id) => !known.some((k) => k.id === id)));
}

/** Adds the renewals the webhook missed. */
export async function catchUpRenewals(env: Partial<Env>, stripe: Stripe, subscriptions: Stripe.Subscription[]): Promise<void> {
    const d = db(env);
    if (!d) return;
    const renewed = subscriptions.filter((s) => getPlan(s.metadata.planId)?.monthly && (s.items.data[0]?.current_period_start ?? 0) > s.start_date);
    for (const sub of renewed) {
        const paid = (await stripe.invoices.list({ subscription: sub.id, status: 'paid', limit: 12 })).data.filter(
            (i) => i.billing_reason === 'subscription_cycle',
        );
        const missing = await withoutPack(d, paid.map((i) => i.id ?? ''));
        for (const invoice of paid) if (missing.has(invoice.id ?? '')) await recordRenewal(env, invoice);
    }
}

/** Longer than Stripe repeats an event that we couldn't save. */
const CHECKOUTS_BACK_S = 7 * 86_400;

/** Adds this buyer's recent payments that never got here: webhook down, and the tab closed before
 *  the return page. Without it they would be asked to pay again. `email` is the one of the sale. */
export async function catchUpCheckouts(env: Partial<Env>, stripe: Stripe, email: string, customer?: string): Promise<void> {
    const d = db(env);
    if (!d) return;
    const recent = { status: 'complete', created: { gte: Math.floor(Date.now() / 1000) - CHECKOUTS_BACK_S }, limit: 20 } as const;
    const found = await Promise.all([
        stripe.checkout.sessions.list({ ...recent, customer_details: { email } }),
        ...(customer ? [stripe.checkout.sessions.list({ ...recent, customer })] : []),
    ]);
    const paid = found
        .flatMap((list) => list.data)
        .filter((s) => getPlan(s.metadata?.planId) && s.payment_status !== 'unpaid' && norm(s.metadata?.email ?? '') === norm(email));
    const missing = await withoutPack(d, paid.map((s) => s.id));
    for (const session of paid) if (missing.has(session.id)) await recordCheckout(env, session);
}

/** A refund takes back as many reports of its pack as it pays for, used ones last. Vehicles that
 *  were opened stay open. `charge.amount_refunded` is the total so far, so repeats are harmless. */
export async function takeBackRefunded(env: Partial<Env>, stripe: Stripe, charge: Stripe.Charge): Promise<void> {
    if (!charge.amount_refunded) return;
    const back = reportsFor(charge);
    // An older event that arrives late must not give reports back.
    await setRefunded(env, stripe, charge.payment_intent, sql`max(refunded, ${back})`);
}

/** The bank took a disputed payment back (or, `returned`, gave it to us again): the pack's unused
 *  reports go with the money. */
export async function takeBackDisputed(env: Partial<Env>, stripe: Stripe, dispute: Stripe.Dispute, returned = false): Promise<void> {
    if (!returned) return setRefunded(env, stripe, dispute.payment_intent, sql`reports`);
    const charge = typeof dispute.charge === 'string' ? await stripe.charges.retrieve(dispute.charge) : dispute.charge;
    await setRefunded(env, stripe, dispute.payment_intent, reportsFor(charge));
}

const reportsFor = (charge: Stripe.Charge) => sql`min(reports, CAST(round(reports * ${charge.amount_refunded / charge.amount}) AS INTEGER))`;

async function setRefunded(env: Partial<Env>, stripe: Stripe, intent: string | Stripe.PaymentIntent | null, refunded: SQL): Promise<void> {
    const d = db(env);
    const paidBy = typeof intent === 'string' ? intent : intent?.id;
    if (!d || !paidBy) return;
    const { session, invoice } = await paymentOf(stripe, paidBy);
    // First the pack itself, in case its own event hasn't got here: added later, it would come
    // without the refund. A trial of before has none.
    if (session && getPlan(session.metadata?.planId) && session.payment_status !== 'unpaid') await recordCheckout(env, session);
    if (invoice) await recordRenewal(env, invoice);
    const id = session?.id ?? invoice?.id;
    if (id) await d.update(reportPacks).set({ refunded }).where(eq(reportPacks.id, id));
}

/** What a payment was for: its checkout, or its invoice when it was a renewal. */
async function paymentOf(stripe: Stripe, intent: string): Promise<{ session?: Stripe.Checkout.Session; invoice?: Stripe.Invoice }> {
    const [session] = (await stripe.checkout.sessions.list({ payment_intent: intent, limit: 1 })).data;
    if (session) return { session };
    const [payment] = (
        await stripe.invoicePayments.list({ payment: { type: 'payment_intent', payment_intent: intent }, limit: 1, expand: ['data.invoice'] })
    ).data;
    const invoice = payment?.invoice;
    if (!invoice || typeof invoice === 'string' || invoice.deleted) return {};
    if (invoice.billing_reason === 'subscription_cycle') return { invoice };
    const sub = invoice.parent?.subscription_details?.subscription;
    if (!sub) return {};
    const [first] = (await stripe.checkout.sessions.list({ subscription: typeof sub === 'string' ? sub : sub.id, limit: 1 })).data;
    return { session: first };
}
