// What we sell at Stripe, and the terms a buyer reads there: a pack of reports, paid once or every
// month. The prices come from src/lib/pricing.ts.
//
// Until December 2026 a report cost $1 for 3 days and then $29 a month, for one vehicle. Whoever
// bought that keeps those terms until they cancel: TRIAL and convertToTrialSchedule() are for them.

import type Stripe from 'stripe';
import { CURRENCY, countReports, formatPrice, OFFER_PERCENT, planName, type Plan } from '@/lib/pricing';
import { SITE_URL, SUPPORT_EMAIL } from '@/lib/site';

/** The old offer. Nobody can buy it any more. */
export const TRIAL = { feeCents: 100, days: 3, recurringCents: 2900, currency: CURRENCY };

// Stable lookup key so the $29/month Price is created once and reused across
// requests without needing D1 persistence.
const MONTHLY_LOOKUP_KEY = 'carvin_report_monthly';

/** What is charged, when, for how long and how to stop it, as plain text. PackCheckout.tsx says the
 *  same next to our own button. */
export function planTerms(plan: Plan): string {
    const price = formatPrice(plan.cents);
    return plan.monthly
        ? `You pay ${price} today. This renews automatically at ${price} every month until you cancel, and each payment adds ` +
              `${countReports(plan.reports)} to your account. Cancel anytime in your account or by emailing ${SUPPORT_EMAIL}. ` +
              `Reports you haven't used stay in your account.`
        : `You pay ${price} once for ${countReports(plan.reports)}. Nothing renews.${plan.reports > 1 ? " Reports you don't use now stay in your account." : ''}`;
}

/** The text on Stripe's payment page, next to its final pay button (Markdown links, 1,200
 *  characters at most). Stripe's own summary shows the price, but not what it adds or how to
 *  cancel. Then the same agreement line as in PackCheckout.tsx. */
export function payPageAgreement(plan: Plan): string {
    return (
        `${planTerms(plan)} ` +
        `By paying you agree to our [Terms of Service](${SITE_URL}/terms) and the ` +
        `[NMVTIS disclaimer](${SITE_URL}/terms#nmvtis-disclaimer). ` +
        `After the payment you will be redirected to your vehicle report.`
    );
}

/** The one line a checkout sells. `offer`: the plan has the price of our follow-up emails. */
export function planLineItems(plan: Plan, offer = false): Stripe.Checkout.SessionCreateParams.LineItem[] {
    return [
        {
            quantity: 1,
            price_data: {
                currency: CURRENCY,
                unit_amount: plan.cents,
                ...(plan.monthly && { recurring: { interval: 'month' as const } }),
                product_data: {
                    name: `CarVinLookup: ${planName(plan)}`,
                    description: `${offer ? `With your ${OFFER_PERCENT}% off. ` : ''}One report covers one vehicle. Unused reports stay in your account.`,
                },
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
