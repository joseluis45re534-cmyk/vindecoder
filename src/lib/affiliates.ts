// Affiliates: who sent a buyer, and what they earn for it.
//
// An affiliate shares any page of ours with ?ref=<code>, and &sub=<campaign> if they like. The page
// reports it to /api/ref, which counts the click and sets the cookie `cvl_ref`. The checkout writes
// the affiliate into the payment at Stripe (a monthly plan carries it to its renewals), and
// src/lib/packs.ts saves the commission together with the paid order.
//
// Nothing here may cost a sale: without a cookie, an approved affiliate or an answer from the
// database, the buyer simply pays as if they had come alone.

import { and, eq, sql } from 'drizzle-orm';
import { getDb, type DB, type Env } from '@/db';
import { affiliateCommissions, affiliates, orders } from '@/db/schema';
import { AFFILIATE } from '@/lib/affiliate-terms';
import { CURRENCY, type Plan } from '@/lib/pricing';
import { shortError } from '@/lib/short-error';

const db = (env: Partial<Env>) => (env.DB ? getDb(env as Env) : null);

// ---------- The link and the cookie ----------

export const REF_COOKIE = 'cvl_ref';

/** Which affiliate's link, and the campaign they named in it ('' for none). */
export interface Ref {
    code: string;
    sub: string;
}

/** What a link or a cookie says, or null when it can't be one of ours. */
export function cleanRef(code: unknown, sub: unknown): Ref | null {
    const c = typeof code === 'string' ? code.trim().toLowerCase() : '';
    const s = typeof sub === 'string' ? sub.trim().toLowerCase() : '';
    if (!/^[a-z0-9-]{3,30}$/.test(c)) return null;
    return { code: c, sub: /^[a-z0-9_-]{1,40}$/.test(s) ? s : '' };
}

const cookie = (request: Request, name: string): string =>
    (request.headers.get('cookie') ?? '').split('; ').find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1) ?? '';

/** The visitor said no in the cookie banner: we neither set the cookie nor use one from before. */
export const declinedCookies = (request: Request): boolean => cookie(request, 'cvl_consent') === 'denied';

export function readRef(request: Request): Ref | null {
    if (declinedCookies(request)) return null;
    const [code, sub] = cookie(request, REF_COOKIE).split('.');
    return cleanRef(code, sub);
}

/** The Set-Cookie line. Set by the server, because Safari drops a script's cookie after a week.
 *  Scripts can read it, so that the banner can delete it; it holds nothing secret. */
export const refCookie = ({ code, sub }: Ref, secure: boolean): string =>
    `${REF_COOKIE}=${code}.${sub}; Path=/; Max-Age=${AFFILIATE.cookieDays * 86_400}; SameSite=Lax${secure ? '; Secure' : ''}`;

// ---------- Clicks and checkouts ----------

/** The approved affiliate with this code. */
export async function findAffiliate(env: Partial<Env>, code: string): Promise<{ id: string; email: string } | null> {
    const [row] =
        (await db(env)
            ?.select({ id: affiliates.id, email: affiliates.email })
            .from(affiliates)
            .where(and(eq(affiliates.code, code), eq(affiliates.status, 'approved')))
            .limit(1)) ?? [];
    return row ?? null;
}

export const anyAffiliate = async (d: DB): Promise<boolean> =>
    (await d.select({ id: affiliates.id }).from(affiliates).where(eq(affiliates.status, 'approved')).limit(1)).length > 0;

/** Campaign names an affiliate can use in a day. Anybody can make up links, and each name is a row:
 *  further ones are counted without their name. */
const SUBS_PER_DAY = 50;

/** Adds one to today's clicks or checkouts of an affiliate. */
export async function countDay(env: Partial<Env>, affiliateId: string, sub: string, what: 'clicks' | 'checkouts'): Promise<void> {
    const [click, checkout] = what === 'clicks' ? [1, 0] : [0, 1];
    await db(env)?.run(sql`
        INSERT INTO affiliate_days (affiliate_id, day, sub, clicks, checkouts)
        SELECT ${affiliateId}, date('now'),
            CASE WHEN (SELECT count(*) FROM affiliate_days d WHERE d.affiliate_id = ${affiliateId} AND d.day = date('now') AND d.sub <> ${sub}) < ${SUBS_PER_DAY}
                THEN ${sub} ELSE '' END,
            ${click}, ${checkout}
        WHERE true
        ON CONFLICT (affiliate_id, day, sub) DO UPDATE SET clicks = clicks + excluded.clicks, checkouts = checkouts + excluded.checkouts`);
}

// ---------- The checkout ----------

/** One mailbox, however it is written: name+shop@… is name@…, and Gmail ignores dots. */
function mailbox(email: string): string {
    const [name, host = ''] = email.trim().toLowerCase().split('@');
    const plain = name.split('+')[0];
    return /^(?:gmail|googlemail)\.com$/.test(host) ? `${plain.replaceAll('.', '')}@gmail.com` : `${plain}@${host}`;
}

/** What goes into the payment's metadata at Stripe when an affiliate sent this buyer: nothing for
 *  somebody who bought from us before, and nothing for an affiliate's own purchase. Never throws. */
export async function soldBy(env: Partial<Env>, request: Request, buyer: string): Promise<{ affiliate?: string; campaign?: string }> {
    try {
        const ref = readRef(request);
        const d = db(env);
        if (!ref || !d) return {};
        const affiliate = await findAffiliate(env, ref.code);
        if (!affiliate || mailbox(affiliate.email) === mailbox(buyer)) return {};
        const [before] = await d
            .select({ id: orders.id })
            .from(orders)
            .where(and(eq(orders.email, buyer.trim().toLowerCase()), eq(orders.status, 'paid')))
            .limit(1);
        return before ? {} : { affiliate: affiliate.id, ...(ref.sub && { campaign: ref.sub }) };
    } catch (err) {
        console.error('The affiliate of a sale could not be read:', shortError(err));
        return {};
    }
}

// ---------- Commissions ----------

export interface Sale {
    /** The payment: the Checkout session, or the invoice of a renewal. */
    id: string;
    metadata: Record<string, string> | null | undefined;
    plan: Plan;
    amountCents: number;
    currency: string | null;
    /** Of a monthly plan. */
    subscription?: string;
}

/** The statement that saves the commission of a payment, to run in one batch with its order. Empty
 *  when no affiliate sent the buyer. It adds nothing for a payment it has seen, for an affiliate who
 *  isn't approved now, or once a monthly plan has earned its last commission. It goes before the pack
 *  in the batch: a payment that has its pack was looked at when it was made, and earns nothing later,
 *  say when its affiliate is no longer paused. */
export function commissionFor(d: DB, { id, metadata, plan, amountCents, currency, subscription }: Sale) {
    if (!metadata?.affiliate) return [];
    // Our prices are in dollars. What a buyer pays in another currency is worth the plan's price.
    const amount = currency === CURRENCY ? amountCents : plan.cents;
    const [own, usual] = plan.monthly
        ? [sql.raw('a.monthly_percent'), AFFILIATE.monthlyPercent]
        : [sql.raw('a.once_percent'), AFFILIATE.oncePercent];
    const sub = subscription ?? null;
    // A plan keeps the rate it was sold at.
    const percent = sql`coalesce((SELECT c.percent FROM affiliate_commissions c WHERE c.subscription = ${sub} ORDER BY c.created_at LIMIT 1), ${own}, ${usual})`;
    return [
        d
            .insert(affiliateCommissions)
            // One value for every column of the table, in its order.
            .select(sql`
                SELECT ${id}, a.id, ${plan.id}, ${amount}, ${percent}, CAST(round(${amount} * ${percent} / 100.0) AS INTEGER), 0,
                    ${metadata.campaign ?? ''}, ${sub}, datetime('now', ${`+${AFFILIATE.holdDays} days`}), datetime('now')
                FROM affiliates a
                WHERE a.id = ${metadata.affiliate} AND a.status = 'approved'
                    AND NOT EXISTS (SELECT 1 FROM report_packs p WHERE p.id = ${id})
                    AND (SELECT count(*) FROM affiliate_commissions c WHERE c.subscription = ${sub}) < ${AFFILIATE.monthlyPayments}`)
            .onConflictDoNothing(),
    ];
}
