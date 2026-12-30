// What a report costs: the one place that holds our prices. The checkout, Stripe's page, the
// emails, the pricing page, schema, llms.txt and the chat bot all read it, so change a price here
// and nowhere else.
//
// Reports are sold in packs, paid once or as a monthly plan ("Subscribe & Save"). One report
// covers one VIN. What isn't used stays in the buyer's account and doesn't expire
// (src/lib/packs.ts keeps the balance).

export interface Plan {
    /** Written into Stripe's metadata and into our orders: never reuse one for something else. */
    id: string;
    reports: number;
    /** The whole price of one payment. */
    cents: number;
    /** Paid every month until the buyer cancels, instead of once. */
    monthly: boolean;
}

export const CURRENCY = 'usd';

export const PLANS: Plan[] = [
    { id: 'report-1', reports: 1, cents: 1999, monthly: false },
    { id: 'report-3', reports: 3, cents: 2799, monthly: false },
    { id: 'report-5', reports: 5, cents: 3499, monthly: false },
    { id: 'monthly-1', reports: 1, cents: 1299, monthly: true },
    { id: 'monthly-3', reports: 3, cents: 1819, monthly: true },
    { id: 'monthly-5', reports: 5, cents: 2274, monthly: true },
];

/** How many reports a buyer can choose from. */
export const PACK_SIZES = [1, 3, 5];

/** What a monthly plan costs less than the same pack paid once. */
export const SAVE_PERCENT = 35;

export const getPlan = (id?: string | null): Plan | undefined => PLANS.find((p) => p.id === id);

export const planFor = (reports: number, monthly: boolean): Plan =>
    PLANS.find((p) => p.reports === reports && p.monthly === monthly) ?? PLANS[0];

/** What the checkout and the pricing page show first. */
export const FIRST_CHOICE: Plan = planFor(3, true);

export function formatPrice(cents: number, currency = CURRENCY): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency.toUpperCase(),
        minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    }).format(cents / 100);
}

/** The discount in our follow-up emails (src/lib/followups.ts). Only on packs paid once: a monthly plan
 *  is cheaper anyway, and its price would come back every month. */
export const OFFER_PERCENT = 10;

/** The plan at the price of that offer. Everything that shows or charges the price takes it from here. */
export const withOffer = (plan: Plan): Plan =>
    plan.monthly ? plan : { ...plan, cents: plan.cents - Math.round((plan.cents * OFFER_PERCENT) / 100) };

/** "$9.33", the price of one report in this plan. Always with cents, so a row of them lines up. */
export const perReport = (plan: Plan): string => `$${(plan.cents / plan.reports / 100).toFixed(2)}`;

/** "1 report", "3 reports". */
export const countReports = (n: number): string => `${n} report${n === 1 ? '' : 's'}`;

/** "3 vehicle history reports", "3 vehicle history reports a month". */
export const planName = (plan: Plan): string =>
    `${plan.reports} vehicle history report${plan.reports === 1 ? '' : 's'}${plan.monthly ? ' a month' : ''}`;

/** "$19.99", one report paid once. */
export const singlePrice = (): string => formatPrice(planFor(1, false).cents);

/** "$4.55", the lowest price of a report: the largest monthly plan. Say so wherever it is shown. */
export const lowestPrice = (): string => perReport(planFor(5, true));

/**
 * The ONE honest description of what a report costs. Use it wherever a price is mentioned (pages,
 * schema, llms.txt, chat). Both styles fit after "A full report costs …".
 */
export function reportPriceLine(style: 'long' | 'short' = 'long'): string {
    if (style === 'short') return `${singlePrice()}, or ${lowestPrice()} each with a monthly plan of 5`;
    const [three, five] = [planFor(3, false), planFor(5, false)];
    return (
        `${singlePrice()} as a one-time payment, or less per report in a pack ` +
        `(${three.reports} for ${formatPrice(three.cents)}, ${five.reports} for ${formatPrice(five.cents)}) ` +
        `or with a monthly plan (${lowestPrice()} each with 5 a month)`
    );
}

export const PACK_NOTE = "One report covers one vehicle. Reports you don't use stay in your account and don't expire.";

/** Unused reports can be returned for this many days (/refund). */
export const REFUND_DAYS = 30;

/** What is in a full report. Only what the report provider actually returns (see
 *  lib/clearvin-report.ts). It has no accident reports. */
export const REPORT_INCLUDES = [
    'NMVTIS title-brand history',
    'Salvage, junk & flood records',
    'Odometer readings over time',
    'Theft and impound records',
    'Lien & loan records',
    'Auction history with listed damage',
    'Vehicle photos when on file',
    'Owners and market value when on record',
    'Safety recalls (NHTSA data)',
    'Decoded vehicle specs',
    'Downloadable PDF report',
];
