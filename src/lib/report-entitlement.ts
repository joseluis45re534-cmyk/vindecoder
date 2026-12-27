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
import { shortError } from '@/lib/short-error';
import { whoIsSignedIn } from '@/lib/signed-in';
import { emailOwnsReport } from '@/lib/account';
import { recordCheckout } from '@/lib/packs';

/** For a request whose payment we couldn't confirm or deny just now. */
export const PAYMENT_UNCHECKED = "We couldn't check your payment just now. Please try again in a moment.";

/** May this visitor open the full report, and which account is signed in? Use this email from here on: asked a second time, Supabase
 *  can fail, and a buyer without an address got a report of the other provider. `may` is undefined when Stripe, Supabase or the database couldn't be
 *  asked: a buyer who then reads "payment required" pays twice, so answer PAYMENT_UNCHECKED instead. */
export async function verifyReportEntitlement(
    env: Awaited<ReturnType<typeof getEnv>>,
    vin: string,
    sessionId?: string,
): Promise<{ may: boolean | undefined; email: string | null }> {
    // 1. The account that bought it owns it.
    const user = await whoIsSignedIn();
    const email = user?.email ?? null;
    let no: false | undefined = user === undefined ? undefined : false;
    try {
        if (email && (await emailOwnsReport(env, email, vin))) return { may: true, email };
    } catch (err) {
        console.error('[report] the orders could not be read:', shortError(err));
        no = undefined;
    }

    // 2. Fresh purchase — prove it with a paid Stripe session for this VIN.
    if (typeof sessionId !== 'string' || !/^cs_(?:live|test)_[A-Za-z0-9]+$/.test(sessionId)) return { may: no, email };
    const cfg = await getPaymentConfig(env);
    if (!cfg.stripeSecret) return { may: undefined, email }; // the key can be in D1, which may be down right now
    try {
        const stripe = new Stripe(cfg.stripeSecret, { httpClient: Stripe.createFetchHttpClient() });
        const session = await stripe.checkout.sessions.retrieve(sessionId, undefined, { timeout: 10_000, maxNetworkRetries: 1 });
        // "complete" alone is not proof: with a delayed payment method (a bank debit) Stripe
        // completes the checkout first and the money arrives, or fails, days later.
        const paid = session.status === 'complete' && session.payment_status !== 'unpaid';
        const matchesVin = String(session.metadata?.reportId || '').toUpperCase() === vin;
        if (paid && matchesVin) {
            // Persist the order (idempotent on session id) so the buyer owns this
            // report going forward, independent of webhook timing.
            await recordCheckout(env, session, email);
            return { may: true, email };
        }
    } catch (err) {
        // Only this answer means that there is no such payment.
        if ((err as { code?: string }).code === 'resource_missing') return { may: no, email };
        console.error('[report] entitlement verify failed:', shortError(err));
        return { may: undefined, email };
    }
    return { may: no, email };
}
