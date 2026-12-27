import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getEnv } from '@/lib/cf';
import { getPaymentConfig } from '@/lib/settings';
import { convertToTrialSchedule } from '@/lib/stripe-billing';
import { markVinUnlocked } from '@/lib/report-cache';
import { recordCheckout, recordRenewal, takeBackDisputed, takeBackRefunded } from '@/lib/packs';
import { emailsAfterPurchase } from '@/lib/order-email';
import { shortError } from '@/lib/short-error';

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
        console.error('Stripe signature verification failed:', shortError(err));
        return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    switch (event.type) {
        // The second one is the money of a delayed payment method arriving. Add it to the
        // webhook's events in Stripe before switching such a method on.
        case 'checkout.session.completed':
        case 'checkout.session.async_payment_succeeded': {
            const session = event.data.object as Stripe.Checkout.Session;
            let orderSaved = true;
            // Without the session id and the buyer's address: the id opens the report.
            console.log('✓ Checkout completed:', session.metadata?.reportId);

            // Entitlement: unlock the paid VIN so /api/report serves it (and so
            // re-views skip Stripe verification). reportId carries the VIN.
            const reportVin = String(session.metadata?.reportId || '').toUpperCase();
            if (reportVin && session.payment_status !== 'unpaid') {
                try {
                    await markVinUnlocked(env, reportVin, session.id);
                    console.log('✓ Report unlocked:', reportVin);
                } catch (err) {
                    console.error('Failed to unlock report (will rely on session_id fallback):', shortError(err));
                }

                // Record the purchase: the vehicle for the buyer's dashboard, and the reports
                // they have left. Links to an existing account by email; otherwise stays
                // claimable when they sign up with the same email. Idempotent on session id.
                try {
                    await recordCheckout(env, session);
                } catch (err) {
                    console.error('Failed to record order (will retry):', shortError(err));
                    orderSaved = false;
                }
            }

            // Only a trial bought on a checkout page opened before 21 Dec 2026 still needs a
            // schedule, or it would re-bill $1 every 3 days. Idempotent, so retries are safe.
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
                    console.error('Trial schedule conversion failed (will retry):', shortError(err));
                    return NextResponse.json({ error: 'schedule_conversion_failed' }, { status: 500 });
                }
            }

            // Without the order the buyer's account doesn't show the report. An error makes Stripe
            // send the event again, and every step above can run twice.
            if (!orderSaved) return NextResponse.json({ error: 'order_not_saved' }, { status: 500 });

            // The buyer's emails, once per order. This never throws, and Cloudflare sends them
            // after our answer has gone out.
            await emailsAfterPurchase(env, stripe, session);
            break;
        }
        // A monthly plan renewed: add this month's reports. /account also looks for renewals that
        // never got here (catchUpRenewals).
        case 'invoice.paid':
            try {
                let invoice = event.data.object as Stripe.Invoice;
                // An endpoint with an older API version sends an invoice without the plan in this place.
                if (invoice.billing_reason === 'subscription_cycle' && !invoice.parent && invoice.id) invoice = await stripe.invoices.retrieve(invoice.id);
                if (await recordRenewal(env, invoice)) console.log('✓ Plan renewed');
            } catch (err) {
                console.error('Failed to add the reports of a renewal (will retry):', shortError(err));
                return NextResponse.json({ error: 'renewal_not_saved' }, { status: 500 });
            }
            break;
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
            console.log('✗ Subscription canceled:', sub.id, sub.metadata?.reportId);
            break;
        }
        // Reports that were paid back, by us or by the bank after a dispute, can't be used any more.
        // Vehicles opened before stay open.
        case 'charge.refunded':
        case 'charge.dispute.funds_withdrawn':
        case 'charge.dispute.funds_reinstated':
            try {
                if (event.type === 'charge.refunded') await takeBackRefunded(env, stripe, event.data.object);
                else await takeBackDisputed(env, stripe, event.data.object, event.type === 'charge.dispute.funds_reinstated');
            } catch (err) {
                console.error('Failed to take back refunded reports (will retry):', shortError(err));
                return NextResponse.json({ error: 'refund_not_saved' }, { status: 500 });
            }
            break;
        default:
            break;
    }

    return NextResponse.json({ received: true });
}
