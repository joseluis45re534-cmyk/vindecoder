import type { Plan } from '@/lib/pricing';

// What an affiliate earns, and for how long: the one place that holds these numbers. An affiliate
// can have rates of their own (once_percent and monthly_percent in D1 `affiliates`).

export const AFFILIATE = {
    /** Commission on a pack that is paid once, in percent of the payment. */
    oncePercent: 30,
    /** Commission on every payment of a monthly plan… */
    monthlyPercent: 20,
    /** …up to this many payments of one plan, the first one included. */
    monthlyPayments: 12,
    /** A sale counts for this long after the click. The last link clicked wins. */
    cookieDays: 60,
    /** A commission can be paid out after this many days: unused reports can be returned for 30. */
    holdDays: 45,
    /** We pay once a month, from this amount. Less waits for the next month. */
    minPayoutCents: 5000,
    /** Nothing is paid for this long after a PayPal address was changed. */
    paypalHoldDays: 7,
    /** The date of the terms on /affiliates/terms. Set by hand when they change. */
    terms: '2026-12-29',
};

/** The usual commission on one payment of this plan. */
export const commissionOn = (plan: Plan): number =>
    Math.round((plan.cents * (plan.monthly ? AFFILIATE.monthlyPercent : AFFILIATE.oncePercent)) / 100);
