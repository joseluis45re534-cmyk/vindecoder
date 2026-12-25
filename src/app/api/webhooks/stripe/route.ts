import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getEnv } from '@/lib/cf';
import { getPaymentConfig } from '@/lib/settings';
import { convertToTrialSchedule } from '@/lib/stripe-billing';
import { markVinUnlocked } from '@/lib/report-cache';
import { recordPaidOrder } from '@/lib/account';

export const runtime = 'edge';

export async function POST(request: Request) {
    const env = await getEnv();
    const cfg = await getPaymentConfig(env);
    if (!cfg.stripeSecret || !cfg.stripeWebhookSecret) {
        return NextResponse.json({ error: 'Stripe webhook not configured' }, { status: 503 });
    }

    const stripe = new Stripe(cfg.stripeSecret, {
        httpClient: Stripe.createFetchHttpClient(),
    });

    const sig = request.headers.get('stripe-signature') || '';
    const payload = await request.text();

    let event: Stripe.Event;
    try {
        // Async variant uses Web Crypto (required on edge/workers).
        event = await stripe.webhooks.constructEventAsync(payload, sig, cfg.stripeWebhookSecret);
    } catch (err) {
        console.error('Stripe signature verification failed:', err);
        return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    switch (event.type) {
        // The second one is the money of a delayed payment method arriving. Add it to the
        // webhook's events in Stripe before switching such a method on.
        case 'checkout.session.completed':
        case 'checkout.session.async_payment_succeeded': {
            const session = event.data.object as Stripe.Checkout.Session;
            let orderSaved = true;
            console.log('✓ Checkout completed:', session.id, session.metadata);

            // Entitlement: unlock the paid VIN so /api/report serves it (and so
            // re-views skip Stripe verification). reportId carries the VIN.
            const reportVin = String(session.metadata?.reportId || '').toUpperCase();
            if (reportVin && session.payment_status !== 'unpaid') {
                try {
                    await markVinUnlocked(env, reportVin, session.id);
                    console.log('✓ Report unlocked:', reportVin);
                } catch (err) {
                    console.error('Failed to unlock report (will rely on session_id fallback):', err);
                }

                // Record the purchase as an order so it shows in the buyer's
                // dashboard. Links to an existing account by email; otherwise stays
                // claimable when they sign up with the same email. Idempotent on session id.
                try {
                    await recordPaidOrder(env, {
                        // The account that opened the checkout. The customer's own e-mail can be changed at Stripe.
                        email: session.metadata?.email || session.customer_details?.email || session.customer_email || null,
                        reportVin,
                        planId: String(session.metadata?.planId || 'trial'),
                        provider: 'stripe',
                        providerRef: session.id,
                        amountCents: session.amount_total ?? 0,
                    });
                } catch (err) {
                    console.error('Failed to record order (will retry):', err);
                    orderSaved = false;
                }
            }

            // Trial subscriptions go to $29/month by themselves. Only one bought on a
            // checkout page opened before that change still needs a schedule, or it would
            // re-bill $1 every 3 days. Idempotent, so retries are safe.
            if (session.mode === 'subscription' && session.subscription) {
                const subId =
                    typeof session.subscription === 'string' ? session.subscription : session.subscription.id;
                try {
                    if (await convertToTrialSchedule(stripe, subId)) {
                        console.log('✓ Trial schedule attached:', subId);
                    }
                } catch (err) {
                    // Return 500 so Stripe retries — leaving it un-converted would
                    // re-bill $1 every 3 days instead of $29/month.
                    console.error('Trial schedule conversion failed (will retry):', err);
                    return NextResponse.json({ error: 'schedule_conversion_failed' }, { status: 500 });
                }
            }

            // Without the order the buyer's account doesn't show the report. An error makes Stripe
            // send the event again, and every step above can run twice.
            if (!orderSaved) return NextResponse.json({ error: 'order_not_saved' }, { status: 500 });
            break;
        }
        case 'invoice.payment_failed': {
            const invoice = event.data.object as Stripe.Invoice;
            // Stripe Smart Retries / dunning re-attempt automatically.
            // TODO(persist): flag the order past_due and gate report access in D1.
            console.warn('⚠ Payment failed:', invoice.id, invoice.customer);
            break;
        }
        case 'customer.subscription.deleted': {
            const sub = event.data.object as Stripe.Subscription;
            // TODO(persist): revoke report access for this subscription in D1.
            console.log('✗ Subscription canceled:', sub.id, sub.metadata);
            break;
        }
        case 'charge.refunded':
            // TODO(persist): revoke access for the refunded order in D1.
            console.log('↩ Refund:', (event.data.object as Stripe.Charge).id);
            break;
        default:
            break;
    }

    return NextResponse.json({ received: true });
}
