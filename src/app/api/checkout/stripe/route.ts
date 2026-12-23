import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getEnv, siteUrl } from '@/lib/cf';
import { getPlan, isTrialPlan } from '@/lib/pricing';
import { getPricing, getPaymentConfig } from '@/lib/settings';
import { emailOwnsReport } from '@/lib/account';
import { getCachedDecode } from '@/lib/report-cache';
import { isValidVin, normalizeVin } from '@/lib/vincheck';
import { TRIAL, payPageAgreement, trialLineItems } from '@/lib/stripe-billing';
import { buyerBilling, vinOf, type BuyerBilling } from '@/lib/subscriptions';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'edge';

export async function POST(request: Request) {
    const env = await getEnv();
    const body = (await request.json().catch(() => ({}))) as { planId?: string; reportId?: string };

    // ── ACCOUNT-FIRST: require a signed-in user, and bill THEIR account email.
    // This ties every purchase to an account (retention) and is what makes
    // per-user report entitlement work. We use the session email, never a
    // client-supplied one. Guarded so a missing Supabase config fails clearly.
    let email: string | undefined;
    try {
        if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
            const supabase = await createClient();
            email = (await supabase.auth.getUser()).data.user?.email ?? undefined;
        }
    } catch {
        /* treated as not-signed-in below */
    }
    if (!email) {
        return NextResponse.json({ error: 'Please create an account to continue.', requiresAuth: true }, { status: 401 });
    }

    // Access is per VIN, so a payment without a real one would unlock nothing.
    const vin = normalizeVin(typeof body.reportId === 'string' ? body.reportId : '');
    if (!isValidVin(vin)) {
        return NextResponse.json({ error: 'Start from a VIN: look up the vehicle first, then unlock its report.' }, { status: 400 });
    }

    const plans = await getPricing(env);
    const plan = getPlan(body.planId || 'single', plans);
    if (!plan) {
        return NextResponse.json({ error: 'Unknown plan' }, { status: 400 });
    }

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
    const success = `${base}/report/${vin}?paid=1&session_id={CHECKOUT_SESSION_ID}`;

    const metadata = { planId: plan.id, reportId: vin, email };

    try {
        // Already unlocked: open the buyer's report instead of selling it again.
        if (await emailOwnsReport(env, email, vin)) {
            return NextResponse.json({ url: `${base}/report/${vin}` });
        }

        // One Stripe customer per buyer. If Stripe can't say who they are, sell anyway: the
        // account page also finds a subscription that landed on a new customer.
        const billing = await buyerBilling(stripe, email).catch((err): BuyerBilling => {
            console.error('Stripe customer lookup failed:', err);
            return { subscriptions: [], complete: false };
        });
        const buyer = billing.customerId ? { customer: billing.customerId } : { customer_email: email };

        // Still paying for this vehicle, but the order never reached us (webhook down and the
        // tab closed): that checkout's own return address opens the report and records the order.
        const paidFor = billing.subscriptions.find((s) => vinOf(s) === vin && !s.ended_at);
        if (paidFor) {
            const [paid] = (await stripe.checkout.sessions.list({ subscription: paidFor.id, limit: 1 })).data;
            if (paid) return NextResponse.json({ url: success.replace('{CHECKOUT_SESSION_ID}', paid.id) });
        }

        // Trial subscription: $1 today, then Stripe charges $29/month by itself
        // when the 3-day trial ends (see src/lib/stripe-billing.ts).
        if (isTrialPlan(plan)) {
            // Stripe's billing page prints this under the plan, so a buyer can tell vehicles apart.
            const car = await getCachedDecode(env, vin).catch(() => null);
            const name = [car?.year, car?.make, car?.model].filter(Boolean).join(' ');
            const description = `${name && `${name}, `}VIN ${vin}`;
            const session = await stripe.checkout.sessions.create({
                mode: 'subscription',
                line_items: trialLineItems(),
                ...buyer,
                success_url: success,
                cancel_url: `${base}/?canceled=1`,
                custom_text: { submit: { message: payPageAgreement() } },
                metadata,
                // Mirror metadata onto the subscription so the webhook can unlock
                // the right report from subscription/invoice events too.
                subscription_data: { trial_period_days: TRIAL.days, description, metadata },
            });
            return NextResponse.json({ url: session.url, id: session.id });
        }

        const session = await stripe.checkout.sessions.create({
            mode: plan.interval === 'month' ? 'subscription' : 'payment',
            line_items: [
                {
                    price_data: {
                        currency: plan.currency,
                        product_data: { name: `${plan.name} — CarVinLookup` },
                        unit_amount: plan.priceCents,
                        ...(plan.interval === 'month' ? { recurring: { interval: 'month' as const } } : {}),
                    },
                    quantity: 1,
                },
            ],
            ...buyer,
            success_url: success,
            cancel_url: `${base}/?canceled=1`,
            metadata,
        });

        return NextResponse.json({ url: session.url, id: session.id });
    } catch (err) {
        console.error('Stripe checkout error:', err);
        return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 });
    }
}
