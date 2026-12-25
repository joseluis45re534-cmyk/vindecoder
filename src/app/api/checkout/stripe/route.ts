import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getEnv, returnUrl } from '@/lib/cf';
import { getPlan, isTrialPlan } from '@/lib/pricing';
import { getPricing, getPaymentConfig } from '@/lib/settings';
import { signedInUser } from '@/lib/signed-in';
import { emailOwnsReport } from '@/lib/account';
import { clientIp, ipBucket } from '@/lib/ip';
import { allowRequestAtomic } from '@/lib/rate-limit';
import { getCachedDecode } from '@/lib/report-cache';
import { verifyReportEntitlement } from '@/lib/report-entitlement';
import { isValidVin, normalizeVin } from '@/lib/vincheck';
import { TRIAL, payPageAgreement, trialLineItems } from '@/lib/stripe-billing';
import { buyerBilling, vinOf, type BuyerBilling } from '@/lib/subscriptions';
import { isEmail } from '@/lib/visitor';

export const runtime = 'edge';

/** Payment pages one network may open per hour without signing in. */
const GUEST_CHECKOUTS_PER_HOUR = 20;

export async function POST(request: Request) {
    const env = await getEnv();
    const body = (await request.json().catch(() => ({}))) as { planId?: string; reportId?: string; email?: string };

    // ── WHO IS BUYING ──
    // Signed in: the account's email, whatever the browser sends. Otherwise the buyer pays first,
    // as a guest, under the email they typed, and can save the report to an account afterwards.
    // (Until Dec 2026 an account with a confirmed email came first: of 19 vehicles sent through
    // that, 11 were never paid for.) Nobody has checked a typed email, so it may be somebody
    // else's: a guest never gets that person's Stripe customer, saved card or report.
    const account = (await signedInUser())?.email;
    const guest = !account;
    const email = account ?? (typeof body.email === 'string' ? body.email.trim().toLowerCase() : '');
    if (!email) {
        return NextResponse.json({ error: 'Please enter your email address.', requiresAuth: true }, { status: 401 });
    }
    if (guest && !isEmail(email)) return badEmail();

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

    const base = returnUrl(request, env);
    const success = `${base}/report/${vin}?paid=1&session_id={CHECKOUT_SESSION_ID}`;
    const back = `${base}/report/${vin}`; // Stripe's own back link

    const metadata = { planId: plan.id, reportId: vin, email, ...(guest && { guest: '1' }) };

    try {
        // Every payment page costs Stripe calls. A counter that fails must not stop a sale.
        if (guest && !(await allowRequestAtomic(env, 'checkout', ipBucket(clientIp(request)), GUEST_CHECKOUTS_PER_HOUR).catch(() => true))) {
            return NextResponse.json({ error: 'Too many checkouts from your network. Please try again in an hour.' }, { status: 429 });
        }

        // Already unlocked: open the buyer's report instead of selling it again. A guest has to
        // sign in for it.
        if (await emailOwnsReport(env, email, vin)) {
            return guest ? alreadyUnlocked() : NextResponse.json({ url: `${base}/report/${vin}` });
        }

        // One Stripe customer per account. If Stripe can't say who they are, sell anyway: the
        // account page also finds a subscription that landed on a new customer.
        const billing = await buyerBilling(stripe, email).catch((err): BuyerBilling => {
            console.error('Stripe customer lookup failed:', err);
            return { subscriptions: [], complete: false };
        });
        const buyer = !guest && billing.customerId ? { customer: billing.customerId } : { customer_email: email };

        // Still paying for this vehicle, but the order never reached us (webhook down and the
        // tab closed): that checkout's own return address opens the report and records the order.
        const paidFor = billing.subscriptions.find((s) => vinOf(s) === vin && !s.ended_at);
        if (paidFor) {
            const [paid] = (await stripe.checkout.sessions.list({ subscription: paidFor.id, limit: 1 })).data;
            if (guest) {
                // A guest never gets that address, so record the order here. Without it the report
                // asks for $1 again once they have signed in.
                if (paid) await verifyReportEntitlement(env, vin, paid.id);
                return alreadyUnlocked();
            }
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
                cancel_url: back,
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
            cancel_url: back,
            metadata,
        });

        return NextResponse.json({ url: session.url, id: session.id });
    } catch (err) {
        if ((err as { code?: string }).code === 'email_invalid') return badEmail();
        console.error('Stripe checkout error:', err);
        return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 });
    }
}

const badEmail = () =>
    NextResponse.json({ error: 'Please check your email address.', field: 'email' }, { status: 400 });

/** For a guest: neither the report nor the payment that opens it, only the way to sign in. */
const alreadyUnlocked = () =>
    NextResponse.json({ error: 'This email already unlocked this vehicle.', signIn: true }, { status: 409 });
