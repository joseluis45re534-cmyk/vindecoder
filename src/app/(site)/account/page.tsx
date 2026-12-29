import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import Stripe from 'stripe';
import { FileText, Car, ArrowRight, CheckCircle2, CreditCard, Clock } from 'lucide-react';
import { affiliateOf } from '@/lib/affiliate-program';
import { getEnv } from '@/lib/cf';
import { getPaymentConfig } from '@/lib/settings';
import { shortError } from '@/lib/short-error';
import { signedInUser } from '@/lib/signed-in';
import { listReportsForEmail } from '@/lib/account';
import { catchUpCheckouts, catchUpRenewals, reportsLeft } from '@/lib/packs';
import { countReports, formatPrice } from '@/lib/pricing';
import { SUPPORT_EMAIL } from '@/lib/site';
import { TRIAL } from '@/lib/stripe-billing';
import { buyerBilling, planOf, vinOf, type BuyerBilling } from '@/lib/subscriptions';
import LogoutButton from '@/components/account/LogoutButton';
import ManageSubscriptionButton from '@/components/checkout/ManageSubscriptionButton';

export const runtime = 'edge';

export const metadata: Metadata = {
    title: 'My account · CarVinLookup',
    robots: { index: false, follow: false },
};

const SUB_LABELS: Record<string, { label: string; cls: string }> = {
    trialing: { label: 'Trial active', cls: 'text-emerald-700 bg-emerald-50' },
    active: { label: 'Active', cls: 'text-emerald-700 bg-emerald-50' },
    past_due: { label: 'Payment due', cls: 'text-amber-700 bg-amber-50' },
    canceled: { label: 'Canceled', cls: 'text-slate-600 bg-slate-100' },
    unpaid: { label: 'Unpaid', cls: 'text-rose-700 bg-rose-50' },
    incomplete: { label: 'Incomplete', cls: 'text-amber-700 bg-amber-50' },
};

/** Stripe charges at an exact minute, so say which one. A date alone, worked out in UTC, came out
 *  a day late for people who bought in the evening. */
const when = (t: number) =>
    `${new Date(t * 1000).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' })} ET`;

/** What a subscription's row says: its state, and the date that matters in that state. */
function describe(s: Stripe.Subscription) {
    // Until its last day Stripe keeps a cancelled plan 'trialing' or 'active'.
    const over = s.ended_at ?? s.cancel_at;
    const status = over ? 'canceled' : s.status;
    return {
        ...(SUB_LABELS[status] ?? { label: status, cls: 'text-slate-600 bg-slate-100' }),
        dateLabel: s.ended_at ? 'Ended' : over ? 'Ends' : status === 'trialing' ? 'First monthly charge' : 'Renews',
        date: over ?? s.items.data[0]?.current_period_end ?? null,
        over: Boolean(over),
    };
}

export default async function AccountPage() {
    // The middleware already turned away everyone without a session. What is left is a session
    // that doesn't prove the address (see signed-in.ts).
    const user = await signedInUser();
    if (!user?.email) redirect('/login?notice=password&next=/account');

    const email = user.email;
    const name = (user.user_metadata?.name as string) || '';

    const env = await getEnv();

    // Every subscription of this account: a monthly plan, or trials of before, one per vehicle. When Stripe can't show us all of them
    // the page still renders, and says so instead of claiming there is nothing to cancel.
    let billing: BuyerBilling = { subscriptions: [], complete: false };
    try {
        const cfg = await getPaymentConfig(env);
        if (cfg.stripeSecret) {
            const stripe = new Stripe(cfg.stripeSecret, { httpClient: Stripe.createFetchHttpClient() });
            billing = await buyerBilling(stripe, email);
            await catchUpRenewals(env, stripe, billing.subscriptions);
            await catchUpCheckouts(env, stripe, email, billing.customerId);
        }
    } catch (err) {
        console.error('[account] subscriptions failed to load:', shortError(err));
    }
    const { subscriptions: subs, complete } = billing;
    const [reports, left, affiliate] = await Promise.all([
        listReportsForEmail(env, email),
        reportsLeft(env, email),
        affiliateOf(env, email).catch(() => null), // only shows a link
    ]);

    const memberSince = user.created_at ? new Date(user.created_at) : null;
    const vehicleName = (vin: string) => {
        const r = reports.find((x) => x.vin === vin);
        return [r?.year, r?.make, r?.model].filter(Boolean).join(' ') || 'Vehicle report';
    };

    return (
        <div className="min-h-[70vh] bg-slate-50 py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
            <div className="max-w-5xl mx-auto">
                {/* Header */}
                <div className="flex items-center justify-between gap-4 mb-8">
                    <div>
                        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                            {name ? `Hi, ${name}` : 'Your account'}
                        </h1>
                        <p className="text-sm text-slate-500 mt-1">{email}</p>
                    </div>
                    <LogoutButton />
                </div>

                <div className="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
                    <div className="space-y-6">
                    {left > 0 && (
                        <section className="bg-blue-50 rounded-3xl border border-blue-200 p-6 sm:p-7 flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <h2 className="font-display text-xl font-bold text-slate-900">{countReports(left)} left to use</h2>
                                <p className="text-sm text-slate-600 mt-1">Look up a VIN, then open its full report. They don&apos;t expire.</p>
                            </div>
                            <Link
                                href="/#vin-search"
                                className="inline-flex items-center gap-2 bg-accent text-white font-bold px-5 py-3 rounded-full shadow-md shadow-accent/25 hover:brightness-110 transition"
                            >
                                Check a VIN <ArrowRight className="w-4 h-4" aria-hidden="true" />
                            </Link>
                        </section>
                    )}
                    {/* Reports */}
                    <section className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-7">
                        <div className="flex items-center justify-between mb-5">
                            <h2 className="font-display font-bold text-slate-900">Your reports</h2>
                            <span className="text-xs font-semibold text-slate-400">{reports.length} total</span>
                        </div>

                        {reports.length === 0 ? (
                            <div className="text-center py-10">
                                <span className="inline-flex w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 items-center justify-center mb-3">
                                    <FileText className="w-6 h-6" aria-hidden="true" />
                                </span>
                                <p className="font-semibold text-slate-700">No reports yet</p>
                                <p className="text-sm text-slate-500 mt-1 mb-5">Run a VIN to pull a full vehicle history report.</p>
                                <Link
                                    href="/#vin-search"
                                    className="inline-flex items-center gap-2 bg-accent text-white font-bold px-5 py-3 rounded-full shadow-md shadow-accent/25 hover:brightness-110 transition"
                                >
                                    Check a VIN <ArrowRight className="w-4 h-4" aria-hidden="true" />
                                </Link>
                            </div>
                        ) : (
                            <ul className="space-y-3">
                                {reports.map((r) => {
                                    const title = [r.year || '', r.make || '', r.model || ''].filter(Boolean).join(' ') || 'Vehicle report';
                                    return (
                                        <li key={r.vin}>
                                            <Link
                                                href={`/report/${r.vin}`}
                                                className="group flex items-center gap-4 bg-slate-50 hover:bg-slate-100 rounded-2xl border border-slate-100 p-4 transition-colors"
                                            >
                                                <span className="inline-flex w-11 h-11 rounded-xl bg-primary/10 text-primary items-center justify-center shrink-0">
                                                    <Car className="w-5 h-5" aria-hidden="true" />
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="font-bold text-slate-900 text-sm truncate">{title}</p>
                                                    <p className="font-mono text-[11px] text-slate-400">VIN {r.vin}</p>
                                                </div>
                                                {r.isUnlocked && (
                                                    <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                                                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Unlocked
                                                    </span>
                                                )}
                                                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" aria-hidden="true" />
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>
                    </div>

                    {/* Subscription + account */}
                    <aside className="space-y-6">
                        <section className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
                            <div className="flex items-center gap-2 mb-4">
                                <CreditCard className="w-4 h-4 text-primary" aria-hidden="true" />
                                <h2 className="font-display font-bold text-slate-900 text-sm">
                                    {subs.length > 1 ? 'Subscriptions' : 'Subscription'}
                                </h2>
                            </div>

                            {subs.length > 0 && (
                                <ul className="divide-y divide-slate-100">
                                    {subs.map((s) => {
                                        const plan = planOf(s);
                                        const vin = plan ? '' : vinOf(s); // a plan isn't tied to its first vehicle
                                        const name = plan ? `${countReports(plan.reports)} a month` : vehicleName(vin);
                                        const price = plan ? (s.items.data[0]?.price.unit_amount ?? plan.cents) : TRIAL.recurringCents;
                                        const d = describe(s);
                                        const vehicle = vin ? `${name}, VIN ${vin}` : name;
                                        return (
                                            <li key={s.id} className="py-4 first:pt-0 last:pb-0">
                                                <p className="font-bold text-slate-900 text-sm">{name}</p>
                                                {vin && <p className="font-mono text-[11px] text-slate-500">VIN {vin}</p>}
                                                <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full mt-2 ${d.cls}`}>
                                                    {d.label}
                                                </span>
                                                {!d.over && (
                                                    <p className="text-sm text-slate-500 mt-2">
                                                        {formatPrice(price)} a month{plan ? '. Unused reports stay in your account, also after you cancel.' : ' for this vehicle.'}
                                                    </p>
                                                )}
                                                {d.date && (
                                                    <p className="flex gap-1.5 text-xs text-slate-500 mt-2">
                                                        <Clock className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden="true" />
                                                        <span>
                                                            {d.dateLabel} <span className="whitespace-nowrap">{when(d.date)}</span>
                                                        </span>
                                                    </p>
                                                )}
                                                <div className="flex flex-wrap gap-x-5 mt-2">
                                                    {!d.over && (
                                                        <ManageSubscriptionButton subscriptionId={s.id} cancel label="Cancel subscription" vehicle={vehicle} />
                                                    )}
                                                    <ManageSubscriptionButton subscriptionId={s.id} label="Card and invoices" vehicle={vehicle} />
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                            {complete && !subs.length && (
                                <>
                                    <p className="text-sm text-slate-500">No active subscription.</p>
                                    <Link href="/#vin-search" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline mt-3">
                                        Run a VIN check <ArrowRight className="w-4 h-4" aria-hidden="true" />
                                    </Link>
                                </>
                            )}
                            {!complete && (
                                <p className={`text-sm text-slate-500 ${subs.length ? 'mt-4 pt-4 border-t border-slate-100' : ''}`}>
                                    We couldn&apos;t load {subs.length ? 'all of your' : 'your'} subscriptions right now. Please reload the page, or email{' '}
                                    <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary hover:underline">{SUPPORT_EMAIL}</a>{' '}
                                    and we&apos;ll cancel for you.
                                </p>
                            )}
                            {complete && (
                                <p className="text-xs text-slate-500 mt-4 pt-4 border-t border-slate-100">
                                    Can&apos;t find or cancel one? Email{' '}
                                    <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary hover:underline">{SUPPORT_EMAIL}</a>{' '}
                                    with the VIN.
                                </p>
                            )}
                        </section>

                        <section className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
                            <h2 className="font-display font-bold text-slate-900 text-sm mb-4">Account</h2>
                            <dl className="space-y-3 text-sm">
                                <div>
                                    <dt className="text-[11px] text-slate-400 uppercase tracking-wide">Email</dt>
                                    <dd className="text-slate-800 font-medium truncate">{email}</dd>
                                </div>
                                {memberSince && (
                                    <div>
                                        <dt className="text-[11px] text-slate-400 uppercase tracking-wide">Member since</dt>
                                        <dd className="text-slate-800 font-medium">{memberSince.toLocaleDateString()}</dd>
                                    </div>
                                )}
                            </dl>
                            {affiliate && (
                                <Link href="/account/affiliate" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline mt-4">
                                    Affiliate dashboard <ArrowRight className="w-4 h-4" aria-hidden="true" />
                                </Link>
                            )}
                        </section>
                    </aside>
                </div>
            </div>
        </div>
    );
}
