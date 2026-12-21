// Trial-subscription billing helpers — the single source of truth for the
// "$1 today → 3-day window → $29/month" model. Shared by the checkout route,
// the Stripe webhook, and the UI disclosure copy so the numbers never drift.
//
// How it works: one Checkout session sells a $29/month price with a 3-day trial, plus a
// one-time $1 line. Stripe takes the $1 today, prints "$1.00, then $29.00 per month" on
// its page, and charges the $29 by itself when the trial ends. Cancel before day 3 → only
// $1 ever charged.
//
// Until Dec 2026 we sold a "$1 every 3 days" price. Stripe printed exactly that, and the
// webhook had to turn every subscription into a $29/month schedule; had it failed, $1
// would have been billed every 3 days. convertToTrialSchedule() is what is left of that.

import type Stripe from 'stripe';
import { TRIAL_PLAN, formatPrice } from '@/lib/pricing';
import { SITE_URL, SUPPORT_EMAIL } from '@/lib/site';

export const TRIAL = {
    feeCents: TRIAL_PLAN.trialFeeCents ?? 100,
    days: TRIAL_PLAN.trialDays ?? 3,
    recurringCents: TRIAL_PLAN.recurringCents ?? 2900,
    currency: TRIAL_PLAN.currency,
};

// Stable lookup key so the $29/month Price is created once and reused across
// requests without needing D1 persistence.
const MONTHLY_LOOKUP_KEY = 'carvin_report_monthly';

/** The renewal terms as plain text: what is charged, when, for how long and how to stop it.
 *  Same terms as the consent box in TrialCheckout.tsx. Numbers come from TRIAL so copy and
 *  billing stay in lockstep. */
export function trialDisclosure(): string {
    return (
        `You pay ${formatPrice(TRIAL.feeCents, TRIAL.currency)} today. After ${TRIAL.days} days this renews automatically at ` +
        `${formatPrice(TRIAL.recurringCents, TRIAL.currency)} every month, for this vehicle only, until you cancel. ` +
        `Cancel anytime in your account or by emailing ${SUPPORT_EMAIL}.`
    );
}

/** The text on Stripe's payment page, next to its final pay button (Markdown links, 1,200
 *  characters at most). The renewal terms come first: Stripe's own summary shows the prices,
 *  but not that they cover one vehicle or how to cancel. Then the same agreement line as in
 *  TrialCheckout.tsx. */
export function payPageAgreement(): string {
    return (
        `${trialDisclosure()} ` +
        `By paying you agree to our [Terms of Service](${SITE_URL}/terms) and the ` +
        `[NMVTIS disclaimer](${SITE_URL}/terms#nmvtis-disclaimer). ` +
        `After the payment you will be redirected to your vehicle report.`
    );
}

/** What one trial checkout sells. The session's `trial_period_days` (TRIAL.days) delays the
 *  monthly price; Stripe puts the one-time line on the first invoice, which is paid today. */
export function trialLineItems(): Stripe.Checkout.SessionCreateParams.LineItem[] {
    return [
        {
            quantity: 1,
            price_data: {
                currency: TRIAL.currency,
                unit_amount: TRIAL.recurringCents,
                recurring: { interval: 'month' },
                product_data: { name: 'CarVinLookup vehicle report', description: 'Full history report for one vehicle' },
            },
        },
        {
            quantity: 1,
            price_data: {
                currency: TRIAL.currency,
                unit_amount: TRIAL.feeCents,
                // Not "First 3 days": Stripe labels the line above "3 days free".
                product_data: { name: 'One-time unlock fee' },
            },
        },
    ];
}

/** Find-or-create the reusable $29/month Price, keyed by lookup_key. Only used by
 *  convertToTrialSchedule(). */
export async function ensureMonthlyPrice(stripe: Stripe): Promise<string> {
    const existing = await stripe.prices.list({ lookup_keys: [MONTHLY_LOOKUP_KEY], active: true, limit: 1 });
    if (existing.data[0]) return existing.data[0].id;

    const price = await stripe.prices.create({
        currency: TRIAL.currency,
        unit_amount: TRIAL.recurringCents,
        recurring: { interval: 'month' },
        lookup_key: MONTHLY_LOOKUP_KEY,
        product_data: { name: 'CarVinLookup — Full Vehicle History (monthly)' },
    });
    return price.id;
}

/**
 * Only for checkouts opened before the switch to Stripe's own trial: turn their "$1 every
 * 3 days" subscription into a two-phase schedule, so it flips to $29/month after the 3-day
 * window instead of re-billing $1. Returns true when it attached a schedule.
 *
 * Such a checkout page stays payable for 24 hours and Stripe retries webhooks for up to
 * 3 days, so this and ensureMonthlyPrice() can be deleted a week after the switch is live.
 */
export async function convertToTrialSchedule(stripe: Stripe, subscriptionId: string): Promise<boolean> {
    const sub = await stripe.subscriptions.retrieve(subscriptionId);
    if (sub.schedule) return false; // already converted (webhook retry)
    if (sub.items.data[0]?.price.recurring?.interval !== 'day') return false; // billed monthly: nothing to convert

    const monthlyPriceId = await ensureMonthlyPrice(stripe);

    // Creating from_subscription pre-fills phase[0] with the current ($1/3-day)
    // cycle and its exact start/end timestamps — reuse them verbatim so we don't
    // depend on where current_period_* lives in this API version.
    const schedule = await stripe.subscriptionSchedules.create({ from_subscription: subscriptionId });
    const phase0 = schedule.phases[0];
    const phase0Price =
        typeof phase0.items[0].price === 'string' ? phase0.items[0].price : phase0.items[0].price.id;

    await stripe.subscriptionSchedules.update(schedule.id, {
        end_behavior: 'release', // after the schedule ends, leave a normal subscription
        phases: [
            {
                items: [{ price: phase0Price, quantity: 1 }],
                start_date: phase0.start_date,
                end_date: phase0.end_date, // ends after one 3-day cycle
            },
            {
                items: [{ price: monthlyPriceId, quantity: 1 }], // $29/mo, ongoing
                // Start the monthly billing on day 3. Without these two, Stripe charged nothing
                // that day and $55.19 a month after the purchase: the rest of the first month on
                // top of the next $29 (seen on a Stripe test clock, 17 Dec 2026).
                billing_cycle_anchor: 'phase_start',
                proration_behavior: 'none',
            },
        ],
    });
    return true;
}
