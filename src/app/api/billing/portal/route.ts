import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getEnv, siteUrl } from '@/lib/cf';
import { getPaymentConfig } from '@/lib/settings';
import { SUPPORT_EMAIL } from '@/lib/site';
import { buyerBilling, customerOf, vinOf } from '@/lib/subscriptions';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'edge';

// Stripe Customer Portal — the "cancel anytime / manage subscription" path.
// `cancel: true` opens the cancel step of that one subscription; otherwise the portal's
// overview (card, invoices, every plan on that Stripe customer). The portal itself (and
// cancellation) must be enabled once in the Stripe Dashboard → Settings → Billing.
export async function POST(request: Request) {
    const env = await getEnv();
    const body = (await request.json().catch(() => ({}))) as { subscriptionId?: string; reportId?: string; cancel?: boolean };

    const cfg = await getPaymentConfig(env);
    if (!cfg.stripeSecret) {
        return NextResponse.json(
            { error: 'Stripe is not configured. Add a secret key in Admin → Settings.', configured: false },
            { status: 503 }
        );
    }

    const stripe = new Stripe(cfg.stripeSecret, {
        httpClient: Stripe.createFetchHttpClient(),
    });

    const base = siteUrl(env);

    // AUTHORIZATION: subscriptions are looked up ONLY from the authenticated user's
    // own email — never from a client-supplied email, customer or session_id. A checkout
    // session_id leaks (it's in the post-checkout URL / Referer / history), and possessing
    // it is NOT proof of identity; trusting it let anyone open another customer's
    // billing portal (view card/last4, cancel their subscription). Managing
    // billing requires signing in. The ids in the request only pick one of the
    // account's own subscriptions; anyone else's is simply not in the list.
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) {
        return NextResponse.json({ error: 'Please sign in to manage your subscription.' }, { status: 401 });
    }

    try {
        const { subscriptions, complete } = await buyerBilling(stripe, user.email);
        const vin = (body.reportId || '').toUpperCase();
        // For a VIN that was sold twice this is the plan that still bills: those come first.
        const sub = subscriptions.find((s) => (body.subscriptionId ? s.id === body.subscriptionId : vinOf(s) === vin));
        if (!sub) {
            // Never say "you have none" when Stripe couldn't show us everything.
            if (!complete) throw new Error('Not every subscription could be loaded');
            return NextResponse.json(
                { error: `We couldn't find that subscription on your account. Email ${SUPPORT_EMAIL} with the VIN and we'll help you.` },
                { status: 404 }
            );
        }

        const customer = customerOf(sub);
        const account = `${base}/account`;
        if (body.cancel && !sub.cancel_at && !sub.ended_at) {
            try {
                const portal = await stripe.billingPortal.sessions.create({
                    customer,
                    return_url: account,
                    flow_data: {
                        type: 'subscription_cancel',
                        subscription_cancel: { subscription: sub.id },
                        after_completion: { type: 'redirect', redirect: { return_url: account } },
                    },
                });
                return NextResponse.json({ url: portal.url });
            } catch (err) {
                // For example, cancelling is switched off in the portal's settings. The overview
                // below still shows the plan and the card.
                console.error('Stripe cancel link failed, opening the overview:', err);
            }
        }

        const portal = await stripe.billingPortal.sessions.create({
            customer,
            return_url: body.reportId ? `${base}/report/${vinOf(sub)}` : account,
        });
        return NextResponse.json({ url: portal.url });
    } catch (err) {
        console.error('Stripe portal error:', err);
        return NextResponse.json(
            { error: `Stripe's billing page didn't open. Please try again, or email ${SUPPORT_EMAIL} with the VIN and we'll cancel it for you.` },
            { status: 500 }
        );
    }
}
