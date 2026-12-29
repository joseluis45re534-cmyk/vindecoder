// The affiliate program around the sales: applying, what is owed, paying it out, and the figures for
// the affiliate's dashboard and the admin panel. How a sale finds its affiliate: src/lib/affiliates.ts.
//
// A balance is never stored. It is the commissions that can be paid by now, less what was taken back
// and what we paid, and our corrections. It can fall below zero, when a refund comes after the payout: the next
// commissions make up for it.

import { desc, eq, sql } from 'drizzle-orm';
import { getDb, type Env } from '@/db';
import { affiliateCommissions, affiliateCorrections, affiliateDays, affiliatePayouts, affiliates } from '@/db/schema';
import { AFFILIATE, isPayoutMethod, leastFor, payoutMethodName } from '@/lib/affiliate-terms';
import { cleanRef } from '@/lib/affiliates';
import { siteUrl } from '@/lib/cf';
import { getSender, sendMail } from '@/lib/mail';
import { formatPrice } from '@/lib/pricing';
import { shortError } from '@/lib/short-error';
import { SITE_NAME, SUPPORT_EMAIL } from '@/lib/site';
import { isEmail } from '@/lib/visitor';

export type Affiliate = typeof affiliates.$inferSelect;

/** Throws without a database: "no affiliate" or "nothing owed" would be the wrong answer. */
function db(env: Partial<Env>) {
    if (!env.DB) throw new Error('no database');
    return getDb(env as Env);
}
const norm = (email: string) => email.trim().toLowerCase();
/** SQLite's own form of "now", which our created_at columns use. */
const now = sql`datetime('now')`;

// ---------- Applying ----------

export async function affiliateOf(env: Partial<Env>, email: string): Promise<Affiliate | null> {
    const [row] = await db(env).select().from(affiliates).where(eq(affiliates.email, norm(email))).limit(1);
    return row ?? null;
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Saves an application. Answers what is wrong with it, or null. `email` is the signed-in one. */
export async function apply(env: Partial<Env>, email: string, form: Record<string, unknown>): Promise<string | null> {
    const code = cleanRef(form.code, '')?.code;
    const [name, website, promotes, country] = [text(form.name, 80), text(form.website, 200), text(form.promotes, 1000), text(form.country, 60)];
    const payoutEmail = text(form.payout_email, 200).toLowerCase();
    if (!name || !website || !promotes || !country) return 'Please fill in every field that is not marked optional.';
    if (!code) return 'Your link name needs 3 to 30 letters, digits or hyphens.';
    if (payoutEmail && !isEmail(payoutEmail)) return 'Please check the payout email.';
    const payout_method = isPayoutMethod(form.payout_method) ? form.payout_method : null;
    if (form.agree !== true) return 'Please read the affiliate terms and tick the box.';
    const [saved] = await db(env)
        .insert(affiliates)
        .values({ id: crypto.randomUUID(), email: norm(email), code, name, website, promotes, country, payout_email: payoutEmail || null, payout_method, terms_version: AFFILIATE.terms })
        .onConflictDoNothing()
        .returning({ id: affiliates.id });
    if (saved || (await affiliateOf(env, email))) return null; // sent twice
    return `The link name "${code}" is taken. Please choose another one.`;
}

/** Changes where an affiliate's money goes. Answers what is wrong, or null. */
export async function changePayout(env: Partial<Env>, email: string, typed: unknown, payout_method: unknown): Promise<string | null> {
    const payout_email = text(typed, 200).toLowerCase();
    if (!isPayoutMethod(payout_method)) return 'Please choose how we pay you.';
    if (!isEmail(payout_email)) return 'Please check the payout email.';
    const before = (await affiliateOf(env, email))?.payout_email;
    // Nothing waits when there was no address before, or the same one.
    const [changed] = await db(env)
        .update(affiliates)
        .set({ payout_email, payout_method, payout_changed_at: sql`CASE WHEN paypal IS NULL THEN NULL WHEN paypal = ${payout_email} THEN paypal_changed_at ELSE ${now} END` })
        .where(eq(affiliates.email, norm(email)))
        .returning({ id: affiliates.id });
    if (!changed) return 'You have not applied yet.';
    if (before && before !== payout_email) {
        await tell(env, email, 'Your payout email was changed', [
            `The payout email for your ${SITE_NAME} commissions was changed. We pay nothing for ${AFFILIATE.payoutHoldDays} days after such a change.`,
            `Wasn't it you? Write to ${SUPPORT_EMAIL} now, from this address.`,
        ]);
    }
    return null;
}

// ---------- What is owed ----------

export interface Totals {
    clicks: number;
    checkouts: number;
    sales: number;
    /** Payments of which something was taken back. */
    refunded: number;
    /** Can't be paid yet. */
    waiting: number;
    /** Can be paid. Below zero when more was taken back than has come in since. */
    ready: number;
    paid: number;
}

const sum = (of: string, from: string, where = '') => sql.raw(`(SELECT coalesce(sum(${of}), 0) FROM ${from} x WHERE x.affiliate_id = affiliates.id ${where})`);
const commissions = 'affiliate_commissions';
const totals = {
    clicks: sql<number>`${sum('x.clicks', 'affiliate_days')}`,
    checkouts: sql<number>`${sum('x.checkouts', 'affiliate_days')}`,
    sales: sql<number>`${sum('1', commissions)}`,
    refunded: sql<number>`${sum('x.back_cents > 0', commissions)}`,
    waiting: sql<number>`${sum('x.cents - x.back_cents', commissions, "AND x.payable_at > datetime('now')")}`,
    ready: sql<number>`${sum('x.cents - x.back_cents', commissions, "AND x.payable_at <= datetime('now')")} - ${sum('x.cents', 'affiliate_payouts')} + ${sum('x.cents', 'affiliate_corrections')}`,
    paid: sql<number>`${sum('x.cents', 'affiliate_payouts')}`,
};

export async function totalsOf(env: Partial<Env>, id: string): Promise<Totals> {
    const [row] = await db(env).select(totals).from(affiliates).where(eq(affiliates.id, id));
    return row;
}

/** Why somebody isn't paid this month, or null when they are. A paused affiliate is paid any amount:
 *  the terms promise it for the end of a partnership. */
export function notDue(a: Affiliate, ready: number): string | null {
    if (ready <= 0) return 'nothing ready';
    const least = leastFor(a.payout_method);
    if (ready < least && a.status !== 'paused') return `less than ${formatPrice(least)}`;
    if (!a.payout_email) return 'no payout email';
    if (!isPayoutMethod(a.payout_method)) return 'no way to pay chosen';
    const until = a.payout_changed_at ? Date.parse(`${a.payout_changed_at.replace(' ', 'T')}Z`) + AFFILIATE.payoutHoldDays * 86_400_000 : 0;
    return until > Date.now() ? `payout email changed, wait until ${new Date(until).toISOString().slice(0, 10)}` : null;
}

// ---------- The dashboard ----------

/** Everything an affiliate sees of their own. Never the id of a commission (a Checkout session opens
 *  the buyer's report), nor who bought or which vehicle. */
export async function dashboardOf(env: Partial<Env>, id: string, days: number) {
    const d = db(env);
    const since = sql`date('now', ${`-${days - 1} days`})`;
    const [[all], byDay, earnedByDay, bySub, sales, payouts, corrections] = await d.batch([
        d.select(totals).from(affiliates).where(eq(affiliates.id, id)),
        d
            .select({ day: affiliateDays.day, clicks: sql<number>`sum(${affiliateDays.clicks})`, checkouts: sql<number>`sum(${affiliateDays.checkouts})` })
            .from(affiliateDays)
            .where(sql`${affiliateDays.affiliate_id} = ${id} AND ${affiliateDays.day} >= ${since}`)
            .groupBy(affiliateDays.day),
        d
            .select({ day: sql<string>`date(${affiliateCommissions.created_at})`, sales: sql<number>`count(*)`, cents: sql<number>`sum(${affiliateCommissions.cents} - ${affiliateCommissions.back_cents})` })
            .from(affiliateCommissions)
            .where(sql`${affiliateCommissions.affiliate_id} = ${id} AND date(${affiliateCommissions.created_at}) >= ${since}`)
            .groupBy(sql`date(${affiliateCommissions.created_at})`),
        d
            .select({ sub: affiliateDays.sub, clicks: sql<number>`sum(${affiliateDays.clicks})`, checkouts: sql<number>`sum(${affiliateDays.checkouts})` })
            .from(affiliateDays)
            .where(sql`${affiliateDays.affiliate_id} = ${id} AND ${affiliateDays.day} >= ${since}`)
            .groupBy(affiliateDays.sub)
            .orderBy(sql`sum(${affiliateDays.clicks}) DESC`)
            .limit(20),
        d
            .select({
                at: affiliateCommissions.created_at, plan: affiliateCommissions.plan_id, sub: affiliateCommissions.sub, percent: affiliateCommissions.percent,
                cents: affiliateCommissions.cents, back: affiliateCommissions.back_cents, payableAt: affiliateCommissions.payable_at,
                ready: sql<number>`${affiliateCommissions.payable_at} <= ${now}`,
            })
            .from(affiliateCommissions)
            .where(eq(affiliateCommissions.affiliate_id, id))
            .orderBy(desc(affiliateCommissions.created_at))
            .limit(100),
        d
            .select({ at: affiliatePayouts.created_at, cents: affiliatePayouts.cents, reference: affiliatePayouts.reference, to: affiliatePayouts.paid_to })
            .from(affiliatePayouts)
            .where(eq(affiliatePayouts.affiliate_id, id))
            .orderBy(desc(affiliatePayouts.created_at))
            .limit(60),
        d
            .select({ at: affiliateCorrections.created_at, cents: affiliateCorrections.cents, reason: affiliateCorrections.reason })
            .from(affiliateCorrections)
            .where(eq(affiliateCorrections.affiliate_id, id))
            .orderBy(desc(affiliateCorrections.created_at))
            .limit(60),
    ]);
    // One entry per day, also for days on which nothing happened.
    const line = Array.from({ length: days }, (_, i) => {
        const day = new Date(Date.now() - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
        const c = byDay.find((x) => x.day === day);
        const e = earnedByDay.find((x) => x.day === day);
        return { day, clicks: c?.clicks ?? 0, checkouts: c?.checkouts ?? 0, sales: e?.sales ?? 0, cents: e?.cents ?? 0 };
    });
    return { all, line, bySub, sales, payouts, corrections };
}

// ---------- The admin panel ----------

export type AdminRow = Affiliate & Totals;

export async function allAffiliates(env: Partial<Env>): Promise<{ rows: AdminRow[]; payouts: (typeof affiliatePayouts.$inferSelect & { code: string | null })[] }> {
    const d = db(env);
    const [rows, payouts] = await d.batch([
        d.select().from(affiliates).orderBy(desc(affiliates.created_at)).limit(1000),
        d
            .select({
                reference: affiliatePayouts.reference, affiliate_id: affiliatePayouts.affiliate_id, cents: affiliatePayouts.cents,
                paid_to: affiliatePayouts.paid_to, created_at: affiliatePayouts.created_at, code: affiliates.code,
            })
            .from(affiliatePayouts)
            .leftJoin(affiliates, eq(affiliates.id, affiliatePayouts.affiliate_id))
            .orderBy(desc(affiliatePayouts.created_at))
            .limit(100),
    ]);
    const sums = await d.select({ id: affiliates.id, ...totals }).from(affiliates);
    const byId = new Map(sums.map(({ id, ...t }) => [id, t]));
    return { rows: rows.map((a) => ({ ...a, ...byId.get(a.id)! })), payouts };
}

const percent = (v: unknown): number | null | undefined =>
    v === null || v === '' ? null : Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 90 ? Number(v) : undefined;

/** One admin action on an affiliate. Answers what to tell the admin. */
export async function adminAction(env: Partial<Env>, id: string, action: string, body: Record<string, unknown>): Promise<{ message?: string; error?: string }> {
    const d = db(env);
    const [a] = await d.select().from(affiliates).where(eq(affiliates.id, id)).limit(1);
    if (!a) return { error: 'This affiliate no longer exists.' };
    const set = (change: Partial<typeof affiliates.$inferInsert> | Record<string, unknown>) => d.update(affiliates).set(change).where(eq(affiliates.id, id));
    const dashboard = `${siteUrl(env)}/account/affiliate`;
    const mailed = (ok: boolean) => (ok ? ' We mailed them.' : ` No mail went out: tell them yourself at ${a.email}.`);

    if (action === 'approve') {
        await set({ status: 'approved' });
        if (a.status === 'paused') return { message: 'Active again.' };
        const ok = await tell(env, a.email, 'You are in: your affiliate link works', [
            `Welcome to the ${SITE_NAME} affiliate program. Your link is ${siteUrl(env)}/?ref=${a.code}, and you can add ?ref=${a.code} to any other page of ours.`,
            `Your clicks, sales and payouts, and texts and banners you can use: ${dashboard}`,
            'Please say next to your link that you earn a commission. The words "paid link" are enough.',
        ]);
        return { message: `Approved.${mailed(ok)}` };
    }
    if (action === 'decline') {
        if (a.status !== 'applied') return { error: 'Only an open application can be declined. Pause them instead.' };
        await set({ status: 'declined' });
        const ok = await tell(env, a.email, 'Your affiliate application', [
            `Thank you for applying to the ${SITE_NAME} affiliate program. We can't take you on at the moment.`,
            `If you think we missed something, answer this mail.`,
        ]);
        return { message: `Declined.${mailed(ok)}` };
    }
    if (action === 'pause') {
        await set({ status: 'paused' });
        return { message: 'Paused: no new clicks or commissions. What they earned stays theirs and is still on the payment list.' };
    }
    if (action === 'details') {
        const [once, monthly] = [percent(body.once), percent(body.monthly)];
        if (once === undefined || monthly === undefined) return { error: 'A rate is a whole number from 0 to 90, or empty for the usual one.' };
        const less = (to: number | null, from: number | null, usual: number) => (to ?? usual) < (from ?? usual);
        if (body.sure !== true && (less(once, a.once_percent, AFFILIATE.oncePercent) || less(monthly, a.monthly_percent, AFFILIATE.monthlyPercent))) {
            return { error: `This lowers a rate. The terms promise an email 30 days before. If you sent ${a.email} one, tick the box and save again.` };
        }
        await set({ once_percent: once, monthly_percent: monthly, note: text(body.note, 1000) || null });
        return { message: 'Saved. New rates count for new sales.' };
    }
    if (action === 'checked') {
        await set({ checked_at: now });
        return { message: 'Noted: you looked at their pages today.' };
    }
    if (action === 'tax-form') {
        await set({ tax_form_at: a.tax_form_at ? null : now });
        return { message: a.tax_form_at ? 'Tax form: not received.' : 'Tax form: received.' };
    }
    if (action === 'paid') {
        const cents = Number(body.cents);
        const reference = text(body.reference, 60).toUpperCase().replace(/^#/, ''); // Wise shows its numbers as #123…
        if (!Number.isInteger(cents) || cents < 1 || cents > 1_000_000) return { error: 'Please check the amount.' };
        if (!/^[A-Z0-9-]{6,60}$/.test(reference)) return { error: "Please enter the transfer's number: 6 or more letters, digits or hyphens." };
        if (!a.payout_email) return { error: 'They have no payout email.' };
        const { ready } = await totalsOf(env, id);
        if (cents > ready && body.sure !== true) return { error: `Only ${formatPrice(Math.max(0, ready))} is ready to be paid. If you did send ${formatPrice(cents)}, tick the box and save again.` };
        const [saved] = await d
            .insert(affiliatePayouts)
            .values({ reference, affiliate_id: id, cents, paid_to: `${a.payout_email}, ${payoutMethodName(a.payout_method)}` })
            .onConflictDoNothing()
            .returning({ reference: affiliatePayouts.reference });
        if (!saved) return { error: 'A payout with this transfer number is written down already.' };
        const ok = await tell(env, a.email, `We paid you ${formatPrice(cents)}`, [
            `We sent you ${formatPrice(cents)}. Way of payment: ${payoutMethodName(a.payout_method)}. The transfer number is ${reference}. It can take a few days to arrive.`,
            'If the service we paid with emails you and asks for details, please answer soon (Wise waits 7 days): otherwise the money comes back to us. Never send bank details to anybody by email.',
            `All your commissions and payouts: ${dashboard}`,
        ]);
        return { message: `Written down.${mailed(ok)}` };
    }
    if (action === 'unpaid') {
        const [gone] = await d
            .delete(affiliatePayouts)
            .where(sql`${affiliatePayouts.reference} = ${text(body.reference, 60)} AND ${affiliatePayouts.affiliate_id} = ${id}`)
            .returning({ cents: affiliatePayouts.cents, reference: affiliatePayouts.reference });
        if (!gone) return { error: 'This payout is no longer in the list.' };
        const ok = await tell(env, a.email, 'A payout was taken off your list', [
            `The payout of ${formatPrice(gone.cents)} with the transfer number ${gone.reference} did not reach you, or was written down by mistake. The amount is back in your balance.`,
            `All your commissions and payouts: ${dashboard}`,
        ]);
        return { message: `Taken off: ${formatPrice(gone.cents)} is back in the balance of ${a.code}.${mailed(ok)}` };
    }
    if (action === 'correct') {
        const cents = Number(body.cents);
        const reason = text(body.reason, 300);
        if (!Number.isInteger(cents) || !cents || Math.abs(cents) > 1_000_000) return { error: 'Please check the amount. With a minus it takes money away.' };
        if (reason.length < 5) return { error: 'Please write the reason. They will read it.' };
        await d.insert(affiliateCorrections).values({ id: crypto.randomUUID(), affiliate_id: id, cents, reason });
        const ok = await tell(env, a.email, 'We corrected your affiliate balance', [
            `We ${cents > 0 ? 'added' : 'took'} ${formatPrice(Math.abs(cents))} ${cents > 0 ? 'to' : 'from'} your balance. The reason: ${reason}`,
            `All your commissions and payouts: ${dashboard}`,
        ]);
        return { message: `Corrected.${mailed(ok)}` };
    }
    return { error: 'Unknown request' };
}

/** What is due now, as a list for the admin's payment run. */
export async function dueCsv(env: Partial<Env>): Promise<string> {
    const { rows } = await allAffiliates(env);
    // Addresses and codes are checked when they are saved. A cell that begins like a formula still
    // must not run in a spreadsheet.
    const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`;
    const due = rows.filter((a) => !notDue(a, a.ready));
    return ['Name,Pay by,Payout email,Amount,Currency,Country,Reference']
        .concat(due.map((a) => [cell(a.name ?? ''), cell(payoutMethodName(a.payout_method)), cell(a.payout_email ?? ''), (a.ready / 100).toFixed(2), 'USD', cell(a.country ?? ''), cell(`${SITE_NAME} commission ${a.code}`)].join(',')))
        .join('\r\n');
}

// ---------- Mail ----------

/** Sends an affiliate a short mail about their account. False when none went out. Never throws. */
async function tell(env: Partial<Env>, to: string, subject: string, paragraphs: string[]): Promise<boolean> {
    try {
        const sender = await getSender(env);
        if (!sender) return false;
        const lines = [...paragraphs, `${SITE_NAME}, ${SUPPORT_EMAIL}`];
        const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
        const html = lines.map((p) => `<p style="font:16px/24px Arial,sans-serif">${esc(p).replace(/https?:\/\/[^\s,]+/g, (u) => `<a href="${u}">${u}</a>`)}</p>`).join('');
        await sendMail(sender, { to, subject, html, text: lines.join('\n\n') }, `affiliate/${crypto.randomUUID()}`);
        return true;
    } catch (err) {
        console.error('A mail to an affiliate failed:', shortError(err));
        return false;
    }
}
