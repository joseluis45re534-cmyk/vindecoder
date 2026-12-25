// Shared PER-USER entitlement gate for the paid full report — used by BOTH
// /api/report (JSON) and /api/report/pdf so the access check can never drift.
//
// A report is viewable only by the account that bought it. Two accepted proofs:
//   1. The logged-in Supabase user has a paid order for this VIN (D1 orders,
//      matched by the account email — the normal re-view / dashboard path).
//   2. A valid, paid Stripe Checkout session_id whose metadata.reportId matches
//      the VIN (the immediate post-payment redirect, before/if the webhook has
//      recorded the order). This path also records the order so the buyer owns
//      it for future re-views even if the webhook lags.
//
// There is deliberately NO anonymous/global unlock: knowing a VIN is not enough.

import Stripe from 'stripe';
import type { getEnv } from '@/lib/cf';
import { getPaymentConfig } from '@/lib/settings';
import { signedInUser } from '@/lib/signed-in';
import { emailOwnsReport, recordPaidOrder } from '@/lib/account';

/** For a request whose payment Stripe couldn't confirm or deny just now. */
export const PAYMENT_UNCHECKED = "We couldn't check your payment just now. Please try again in a moment.";

/** May this visitor open the full report? `undefined` when Stripe couldn't be asked: a buyer who
 *  then reads "payment required" pays twice, so answer PAYMENT_UNCHECKED instead. */
export async function verifyReportEntitlement(
    env: Awaited<ReturnType<typeof getEnv>>,
    vin: string,
    sessionId?: string,
): Promise<boolean | undefined> {
    // 1. The account that bought it owns it.
    const email = (await signedInUser())?.email ?? null;
    if (email && (await emailOwnsReport(env, email, vin))) return true;

    // 2. Fresh purchase — prove it with a paid Stripe session for this VIN.
    if (typeof sessionId !== 'string' || !/^cs_(?:live|test)_[A-Za-z0-9]+$/.test(sessionId)) return false;
    const cfg = await getPaymentConfig(env);
    if (!cfg.stripeSecret) return undefined; // the key can be in D1, which may be down right now
    try {
        const stripe = new Stripe(cfg.stripeSecret, { httpClient: Stripe.createFetchHttpClient() });
        const session = await stripe.checkout.sessions.retrieve(sessionId);
        // "complete" alone is not proof: with a delayed payment method (a bank debit) Stripe
        // completes the checkout first and the money arrives, or fails, days later.
        const paid = session.status === 'complete' && session.payment_status !== 'unpaid';
        const matchesVin = String(session.metadata?.reportId || '').toUpperCase() === vin;
        if (paid && matchesVin) {
            // Persist the order (idempotent on session id) so the buyer owns this
            // report going forward, independent of webhook timing.
            await recordPaidOrder(env, {
                // The account that opened the checkout. The customer's own e-mail can be changed at Stripe.
                email: session.metadata?.email || session.customer_details?.email || session.customer_email || email || null,
                reportVin: vin,
                planId: String(session.metadata?.planId || 'trial'),
                provider: 'stripe',
                providerRef: session.id,
                amountCents: session.amount_total ?? 0,
            });
            return true;
        }
    } catch (err) {
        // Only this answer means that there is no such payment.
        if ((err as { code?: string }).code === 'resource_missing') return false;
        console.error('[report] entitlement verify failed:', err);
        return undefined;
    }
    return false;
}
