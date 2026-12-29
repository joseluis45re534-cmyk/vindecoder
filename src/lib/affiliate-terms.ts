import { formatPrice, type Plan } from '@/lib/pricing';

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
    /** The same for an international SWIFT transfer, whose fee we pay. */
    minSwiftCents: 20_000,
    /** Nothing is paid for this long after a payout email was changed. */
    payoutHoldDays: 7,
    /** The date of the terms on /affiliates/terms. Set by hand when they change. */
    terms: '2026-12-29',
};

/** How we pay affiliates; they choose one. */
export const PAYOUT_METHODS = {
    ach: 'ACH (US bank account)',
    wire: 'Wire transfer (US bank account)',
    swift: 'International wire (SWIFT)',
    wise: 'Wise',
    payoneer: 'Payoneer',
} as const;
export type PayoutMethod = keyof typeof PAYOUT_METHODS;
export const isPayoutMethod = (v: unknown): v is PayoutMethod => typeof v === 'string' && Object.hasOwn(PAYOUT_METHODS, v);
export const payoutMethodName = (v: string | null): string => (isPayoutMethod(v) ? PAYOUT_METHODS[v] : 'not chosen yet');

/** From which amount we pay this way. */
export const leastFor = (method: string | null): number => (method === 'swift' ? AFFILIATE.minSwiftCents : AFFILIATE.minPayoutCents);
/** Both amounts in a sentence. */
export const PAYOUT_FROM = `${formatPrice(AFFILIATE.minPayoutCents)} (${formatPrice(AFFILIATE.minSwiftCents)} for SWIFT)`;

/** The same ways in a sentence. */
export const PAYOUT_WAYS = 'ACH, wire transfer, international SWIFT transfer, Wise or Payoneer';
/** What an affiliate reads wherever we ask for the payout email. */
export const PAYOUT_NOTE =
    'When a payout is due, we or the service we pay with (Wise, Mercury or Payoneer) email you at this address and ask for what is needed. Enter bank details only on their secure page, never in an email. Our site never stores them.';

/** The usual commission on one payment of this plan. */
export const commissionOn = (plan: Plan): number =>
    Math.round((plan.cents * (plan.monthly ? AFFILIATE.monthlyPercent : AFFILIATE.oncePercent)) / 100);
