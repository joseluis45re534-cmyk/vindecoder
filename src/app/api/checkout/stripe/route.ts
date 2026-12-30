import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getEnv, returnUrl } from '@/lib/cf';
import { checkoutOpened, followedAs, offerOf, type Offer } from '@/lib/followups';
import { countReports, getPlan, planName, withOffer } from '@/lib/pricing';
import { getPaymentConfig } from '@/lib/settings';
import { whoIsSignedIn } from '@/lib/signed-in';
import { emailOwnsReport } from '@/lib/account';
import { countDay, soldBy } from '@/lib/affiliates';
import { clientIp, ipBucket, isUuid } from '@/lib/ip';
import { allowRequestAtomic } from '@/lib/rate-limit';
import { catchUpCheckouts, catchUpRenewals, reportsLeft } from '@/lib/packs';
import { verifyReportEntitlement } from '@/lib/report-entitlement';
import { isValidVin, normalizeVin } from '@/lib/vincheck';
import { payPageAgreement, planLineItems } from '@/lib/stripe-billing';
import { buyerBilling, runningPlan, vinOf, type BuyerBilling } from '@/lib/subscriptions';
import { isEmail } from '@/lib/visitor';
import { shortError } from '@/lib/short-error';

export const runtime = 'edge';

/** Payment pages one network may open per hour without signing in. */
const GUEST_CHECKOUTS_PER_HOUR = 20;

export async function POST(request: Request) {
    const env = await getEnv();
    const body = (await request.json().catch(() => ({}))) as { planId?: string; reportId?: string; email?: string; m?: string; offer?: boolean; agreed?: unknown };

    // ── WHO IS BUYING ──
    // Signed in: the account's email, whatever the browser sends. Otherwise the buyer pays first,
    // as a guest, under the email they typed, and can save the report to an account afterwards.
    // (Until Dec 2026 an account with a confirmed email came first: of 19 vehicles sent through
    // that, 11 were never paid for.) Nobody has checked a typed email, so it may be somebody
    // else's: a guest never gets that person's Stripe customer, saved card or report.
    const user = await whoIsSignedIn();
    // Nobody could say. Sold to as a guest, a customer would pay for reports they still have.
    if (user === undefined) {
        return NextResponse.json({ error: "We couldn't check your account just now. Please try again in a moment." }, { status: 503 });
    }
    const account = user?.email;
    const guest = !account;
    const email = account ?? (typeof body.email === 'string' ? body.email.trim().toLowerCase() : '');
    if (!email) {
        return NextResponse.json({ error: 'Please enter your email address.', requiresAuth: true }, { status: 401 });
    }
    if (guest && !isEmail(email)) return badEmail();

    // Every sale opens a vehicle at once, so it starts from a real VIN.
    const vin = normalizeVin(typeof body.reportId === 'string' ? body.reportId : '');
    if (!isValidVin(vin)) {
        return NextResponse.json({ error: 'Start from a VIN: look up the vehicle first, then unlock its report.' }, { status: 400 });
    }

    // Also what a page opened before a price change sends: it must not sell at a price nobody saw.
    const plan = getPlan(body.planId);
    if (!plan) {
        return NextResponse.json({ error: 'Our prices have changed. Please reload this page to see them.' }, { status: 409 });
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

    // The email of ours that brought them here, and whether the page showed its discount.
    const mailId = isUuid(body.m) ? body.m : null;
    const discounted = body.offer === true && !plan.monthly;

    const base = returnUrl(request, env);
    const opens = `${base}/report/${vin}?paid=1&plan=${plan.id}${discounted ? '&offer=1' : ''}&session_id=`;
    const back = `${base}/report/${vin}${mailId ? `?m=${mailId}&back=1` : ''}`; // Stripe's own back link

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
            console.error('Stripe customer lookup failed:', shortError(err));
            return { subscriptions: [], complete: false };
        });
        // A payment of the last days that never reached us: it may have opened this vehicle, or left
        // reports to use. When Stripe can't list them, sell anyway.
        await catchUpCheckouts(env, stripe, email, billing.customerId).catch((err) => console.error('Recent payments could not be checked:', shortError(err)));
        if (await emailOwnsReport(env, email, vin)) {
            return guest ? alreadyUnlocked() : NextResponse.json({ url: `${base}/report/${vin}` });
        }
        const buyer = !guest && billing.customerId ? { customer: billing.customerId } : { customer_email: email };

        // Still paying for this vehicle, but the order never reached us (webhook down and the
        // tab closed): that checkout's own return address opens the report and records the order.
        const paidFor = billing.subscriptions.find((s) => vinOf(s) === vin && !s.ended_at);
        if (paidFor) {
            const [paid] = (await stripe.checkout.sessions.list({ subscription: paidFor.id, limit: 1 })).data;
            if (guest) {
                // A guest never gets that address, so record the order here. Without it the report
                // asks for money again once they have signed in.
                if (paid) await verifyReportEntitlement(env, vin, paid.id);
                return alreadyUnlocked();
            }
            // Without the plan and `paid`: this isn't a new purchase.
            if (paid) return NextResponse.json({ url: `${base}/report/${vin}?session_id=${paid.id}` });
        }

        // Somebody who still has reports uses one instead of paying again. A guest isn't told: that
        // would show anybody who bought what under an email address.
        if (account) {
            let left = await reportsLeft(env, account);
            if (!left) {
                await catchUpRenewals(env, stripe, billing.subscriptions);
                left = await reportsLeft(env, account);
            }
            if (left) {
                return NextResponse.json({ error: `You still have ${countReports(left)} to use.`, left }, { status: 409 });
            }
            const running = plan.monthly && runningPlan(billing.subscriptions);
            if (running) {
                return NextResponse.json(
                    { error: `You already have a monthly plan (${countReports(running.reports)} a month). If you need more before it renews, buy them once.`, hasPlan: true },
                    { status: 409 },
                );
            }
        }

        // The discount of our email: only for the address it went to, and only until it ends. When
        // it doesn't count, the page first shows the full price and nothing is sold yet.
        let offer: Offer | null = null;
        if (discounted) {
            offer = mailId ? await offerOf(env, mailId) : null;
            if (offer?.email !== email) {
                return NextResponse.json(
                    offer
                        ? { error: 'This discount works only for the address we sent it to.', offerOff: 'address' }
                        : { error: 'This discount has ended.', offerOff: 'ended' },
                    { status: 409 },
                );
            }
        }
        // Another address agreed to our emails in this browser: they stop with this purchase too.
        const agreed = typeof body.agreed === 'string' ? body.agreed.trim().toLowerCase() : '';
        const follower = isEmail(agreed) && agreed !== email ? await followedAs(env, agreed) : undefined;
        const sold = offer ? withOffer(plan) : plan;

        // Who sent this buyer, if an affiliate did. Renewals read it from the subscription.
        const from = await soldBy(env, request, email);
        const metadata = { planId: plan.id, reportId: vin, email, ...(guest && { guest: '1' }), ...(mailId && { followup: mailId }), ...(follower && { follower }), ...from };
        const session = await stripe.checkout.sessions.create({
            line_items: planLineItems(sold, Boolean(offer)),
            ...(offer && { expires_at: closesAt(offer.until) }),
            ...buyer,
            success_url: `${opens}{CHECKOUT_SESSION_ID}`,
            cancel_url: back,
            custom_text: { submit: { message: payPageAgreement(sold) } },
            metadata,
            // The same metadata on what stays at Stripe after the checkout: the account page and the
            // renewals read it there. Stripe's billing page and receipt print the description.
            ...(plan.monthly
                ? { mode: 'subscription', subscription_data: { description: planName(plan), metadata } }
                : { mode: 'payment', payment_intent_data: { description: `CarVinLookup: ${planName(plan)}`, metadata } }),
        });

        if (from.affiliate) {
            await countDay(env, from.affiliate, from.campaign ?? '', 'checkouts').catch((err) => console.error('A checkout could not be counted:', shortError(err)));
        }
        await checkoutOpened(env, email, vin, plan.id); // it never throws
        return NextResponse.json({ url: session.url, id: session.id });
    } catch (err) {
        if ((err as { code?: string }).code === 'email_invalid') return badEmail();
        console.error('Stripe checkout error:', shortError(err));
        return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 });
    }
}

/** When a payment page with a discount closes (Unix seconds): with the discount. Stripe takes 30 minutes
 *  to 24 hours, so a page opened right at the end stays open a little longer. */
function closesAt(until: number): number {
    const now = Date.now();
    const minute = 60_000;
    return Math.floor(Math.max(now + 31 * minute, Math.min(until, now + 23.9 * 60 * minute)) / 1000);
}

const badEmail = () =>
    NextResponse.json({ error: 'Please check your email address.', field: 'email' }, { status: 400 });

/** For a guest: neither the report nor the payment that opens it, only the way to sign in. */
const alreadyUnlocked = () =>
    NextResponse.json({ error: 'This email already unlocked this vehicle.', signIn: true }, { status: 409 });
