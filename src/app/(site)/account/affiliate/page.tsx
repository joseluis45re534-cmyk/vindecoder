import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { affiliateOf, dashboardOf, notDue, type Affiliate } from '@/lib/affiliate-program';
import { BANNERS, DISCLOSURES, DONT_SAY, DO_SAY, TEXTS } from '@/lib/affiliate-kit';
import { AFFILIATE, leastFor } from '@/lib/affiliate-terms';
import { getEnv } from '@/lib/cf';
import { formatPrice, getPlan, planName } from '@/lib/pricing';
import { shortError } from '@/lib/short-error';
import { signedInUser } from '@/lib/signed-in';
import { SITE_URL, SUPPORT_EMAIL } from '@/lib/site';
import ApplyForm from '@/components/affiliate/ApplyForm';
import CopyText from '@/components/affiliate/CopyText';
import DayBars from '@/components/affiliate/DayBars';
import LinkBuilder from '@/components/affiliate/LinkBuilder';
import PayoutForm from '@/components/affiliate/PayoutForm';

export const runtime = 'edge';

export const metadata: Metadata = { title: 'Affiliate dashboard · CarVinLookup', robots: { index: false, follow: false } };

const RANGES = [7, 30, 90];
const date = (at: string) => at.slice(0, 10);
const TH = 'py-2 pr-4 font-semibold';
const TD = 'py-2.5 pr-4';

function Card({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
    return (
        <section id={id} className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-7 scroll-mt-20">
            <h2 className="font-display text-lg font-bold text-slate-900 mb-4">{title}</h2>
            {children}
        </section>
    );
}

export default async function AffiliatePage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
    const user = await signedInUser();
    if (!user?.email) redirect('/login?notice=password&next=/account/affiliate');
    const env = await getEnv();
    const asked = Number((await searchParams).days);
    const range = RANGES.includes(asked) ? asked : 30;

    let me: Affiliate | null | undefined;
    let data: Awaited<ReturnType<typeof dashboardOf>> | undefined;
    try {
        me = await affiliateOf(env, user.email);
        if (me && (me.status === 'approved' || me.status === 'paused')) data = await dashboardOf(env, me.id, range);
    } catch (err) {
        console.error('[affiliate] the dashboard failed to load:', shortError(err));
        me = undefined;
    }

    return (
        <div className="min-h-[70vh] bg-slate-50 py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
            <div className="max-w-5xl mx-auto space-y-6">
                <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">{me === null ? 'Become an affiliate' : 'Affiliate dashboard'}</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        {user.email} · <Link href="/account" className="text-primary font-semibold hover:underline">Your account</Link>
                        {' · '}<Link href="/affiliates/terms" className="text-primary font-semibold hover:underline">Affiliate terms</Link>
                    </p>
                </div>

                {me === undefined && (
                    <Card title="We couldn't load this page">
                        <p className="text-slate-600">Nothing is lost. Please reload the page in a moment, or write to {SUPPORT_EMAIL}.</p>
                    </Card>
                )}
                {me === null && (
                    <Card title="Your application">
                        <p className="text-sm text-slate-600 mb-6">
                            We read every application ourselves. The answer will be on this page. The offer and its limits are on the{' '}
                            <Link href="/affiliates" className="font-semibold text-primary hover:underline">affiliate page</Link>.
                        </p>
                        <ApplyForm site={SITE_URL} />
                    </Card>
                )}
                {me?.status === 'applied' && (
                    <Card title="We have your application">
                        <p className="text-slate-600">
                            We read every application ourselves, and the answer will be on this page. Your link{' '}
                            <strong className="font-semibold text-slate-800 break-all">{SITE_URL}/?ref={me.code}</strong> doesn&apos;t count anything yet, so
                            please don&apos;t share it before we approve it.
                        </p>
                    </Card>
                )}
                {me?.status === 'declined' && (
                    <Card title="We can't take you on at the moment">
                        <p className="text-slate-600">If you think we missed something, write to {SUPPORT_EMAIL} from this address.</p>
                    </Card>
                )}
                {me?.status === 'paused' && (
                    <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
                        <strong>Your links are paused.</strong> New clicks and payments don&apos;t earn a commission right now. What you earned before stays yours, and we still pay it. Questions? Write to {SUPPORT_EMAIL}.
                    </p>
                )}
                {me && data && <Dashboard me={me} data={data} range={range} />}
            </div>
        </div>
    );
}

function Dashboard({ me, data, range }: { me: Affiliate; data: Awaited<ReturnType<typeof dashboardOf>>; range: number }) {
    const { all, line, bySub, sales, payouts, corrections } = data;
    const total = (of: 'clicks' | 'sales' | 'cents' | 'checkouts') => line.reduce((n, d) => n + d[of], 0);
    const [once, monthly] = [me.once_percent ?? AFFILIATE.oncePercent, me.monthly_percent ?? AFFILIATE.monthlyPercent];
    const money = [
        { label: 'Waiting', value: formatPrice(all.waiting), note: `Each commission waits ${AFFILIATE.holdDays} days, in case of a refund.` },
        {
            label: 'Ready to be paid',
            value: formatPrice(all.ready),
            note: all.ready < 0
                ? 'More was taken back than has come in since, for example a refund after we paid you. Your next commissions make up for it.'
                : all.ready === 0 || (all.ready < leastFor(me.payout_method) && me.status !== 'paused')
                    ? `We pay from ${formatPrice(leastFor(me.payout_method))}${me.payout_method === 'swift' ? ' by SWIFT' : ''}.`
                    : !me.payout_email || !me.payout_method ? 'Choose below how we pay you.' : notDue(me, all.ready) ? `You changed your payout email: we wait ${AFFILIATE.payoutHoldDays} days.` : 'Part of our next monthly payment run.',
        },
        { label: 'Paid so far', value: formatPrice(all.paid), note: payouts[0] ? `Last on ${date(payouts[0].at)}.` : 'No payouts yet.' },
    ];

    return (
        <>
            <dl className="grid sm:grid-cols-3 gap-4">
                {money.map((m) => (
                    <div key={m.label} className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
                        <dt className="text-sm font-semibold text-slate-600">{m.label}</dt>
                        <dd className="font-display text-3xl font-bold text-slate-900 mt-1">{m.value}</dd>
                        <dd className="text-xs text-slate-500 mt-2">{m.note}</dd>
                    </div>
                ))}
            </dl>

            <Card title="Your link">
                <p className="text-sm text-slate-600 mb-4">
                    You earn {once}% of packs paid once, and {monthly}% of each payment of a monthly plan, up to {AFFILIATE.monthlyPayments} payments. A sale counts for{' '}
                    {AFFILIATE.cookieDays} days after the click.
                </p>
                <LinkBuilder site={SITE_URL} code={me.code} />
            </Card>

            <Card title={`Last ${range} days`}>
                <nav aria-label="Time range" className="flex gap-1 bg-slate-100 rounded-xl p-1 w-fit mb-6">
                    {RANGES.map((d) => (
                        <Link key={d} href={`/account/affiliate?days=${d}`} aria-current={d === range ? 'page' : undefined}
                            className={`text-sm font-semibold px-3.5 py-2 rounded-lg ${d === range ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                            {d} days
                        </Link>
                    ))}
                </nav>
                <p className="text-sm text-slate-600 mb-6">
                    {total('clicks')} clicks, {total('checkouts')} opened the payment page, {total('sales')} payments. We count a click about once per visitor and campaign; visitors who block cookies can count more often.
                </p>
                <div className="grid sm:grid-cols-2 gap-8">
                    <DayBars title="Clicks" total={String(total('clicks'))} days={line.map((d) => ({ day: d.day, value: d.clicks, label: String(d.clicks) }))} />
                    <DayBars title="Commission" total={formatPrice(total('cents'))} days={line.map((d) => ({ day: d.day, value: d.cents, label: formatPrice(d.cents) }))} />
                </div>
                <details className="mt-6">
                    <summary className="text-sm font-semibold text-primary cursor-pointer">Show as a table</summary>
                    <div className="overflow-x-auto mt-3">
                        <table className="w-full text-sm text-left tabular-nums">
                            <thead className="text-slate-500"><tr>{['Day (UTC)', 'Clicks', 'Payment page', 'Payments', 'Commission'].map((h) => <th key={h} className={TH}>{h}</th>)}</tr></thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {line.filter((d) => d.clicks || d.checkouts || d.sales).reverse().map((d) => (
                                    <tr key={d.day}><td className={TD}>{d.day}</td><td className={TD}>{d.clicks}</td><td className={TD}>{d.checkouts}</td><td className={TD}>{d.sales}</td><td className={TD}>{formatPrice(d.cents)}</td></tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </details>
                {bySub.some((s) => s.sub) && (
                    <div className="overflow-x-auto mt-6">
                        <table className="w-full text-sm text-left">
                            <thead className="text-slate-500"><tr>{['Campaign', 'Clicks', 'Payment page'].map((h) => <th key={h} className={TH}>{h}</th>)}</tr></thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {bySub.map((s) => <tr key={s.sub}><td className={TD}>{s.sub || 'No name'}</td><td className={TD}>{s.clicks}</td><td className={TD}>{s.checkouts}</td></tr>)}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            <Card title="Commissions">
                {sales.length === 0 ? <p className="text-sm text-slate-600">None yet. A commission shows up here within minutes of a payment.</p> : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left min-w-[640px]">
                            <thead className="text-slate-500"><tr>{['Day (UTC)', 'Bought', 'Campaign', 'Commission', 'Status'].map((h) => <th key={h} className={TH}>{h}</th>)}</tr></thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {sales.map((s, i) => {
                                    const plan = getPlan(s.plan);
                                    return (
                                        <tr key={i}>
                                            <td className={TD}>{date(s.at)}</td>
                                            <td className={TD}>{plan ? planName(plan) : s.plan}</td>
                                            <td className={TD}>{s.sub || '–'}</td>
                                            <td className={`${TD} font-semibold text-slate-900`}>{formatPrice(s.cents - s.back)} <span className="font-normal text-slate-500">({s.percent}%)</span></td>
                                            <td className={TD}>
                                                {s.back >= s.cents ? 'Paid back to the buyer' : `${s.ready ? 'Cleared' : `Waiting until ${date(s.payableAt)}`}${s.back ? `, ${formatPrice(s.back)} taken back for a refund or dispute` : ''}`}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                        <p className="text-xs text-slate-500 mt-3">Cleared means the {AFFILIATE.holdDays} days are over and the amount went into your balance. What we paid you is listed below.</p>
                        {sales.length === 100 && <p className="text-xs text-slate-500 mt-3">These are the latest 100. The amounts at the top count all of them.</p>}
                    </div>
                )}
            </Card>

            {corrections.length > 0 && (
                <Card title="Corrections">
                    <ul className="divide-y divide-slate-100 text-sm text-slate-700">
                        {corrections.map((c, i) => <li key={i} className="py-2.5"><strong className="font-semibold">{c.cents > 0 ? '+' : ''}{formatPrice(c.cents)}</strong> on {date(c.at)}: {c.reason}</li>)}
                    </ul>
                </Card>
            )}

            <Card title="Payouts" id="payouts">
                {payouts.length > 0 && (
                    <div className="overflow-x-auto mb-6">
                        <table className="w-full text-sm text-left">
                            <thead className="text-slate-500"><tr>{['Day (UTC)', 'Amount', 'To', 'Transfer number'].map((h) => <th key={h} className={TH}>{h}</th>)}</tr></thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {payouts.map((p) => <tr key={p.reference}><td className={TD}>{date(p.at)}</td><td className={`${TD} font-semibold`}>{formatPrice(p.cents)}</td><td className={TD}>{p.to}</td><td className={`${TD} font-mono text-xs`}>{p.reference}</td></tr>)}
                            </tbody>
                        </table>
                    </div>
                )}
                <PayoutForm email={me.payout_email ?? ''} method={me.payout_method ?? ''} holdDays={AFFILIATE.payoutHoldDays} />
                <p className="text-xs text-slate-500 mt-4">Before the first payout we may ask you for a tax form. Never send us tax numbers or bank details by email.</p>
            </Card>

            <Card title="Texts and banners">
                <h3 className="font-semibold text-slate-900 mb-1">Say that you are paid</h3>
                <p className="text-sm text-slate-600 mb-3">US law asks for it, close to the link and easy to see. &ldquo;Affiliate link&rdquo; alone is not clear enough.</p>
                <div className="space-y-3 mb-8">
                    {DISCLOSURES.map((d) => <div key={d.where}><p className="text-xs font-semibold text-slate-500 mb-1">{d.where}</p><CopyText what="this wording" text={d.text} /></div>)}
                </div>
                <h3 className="font-semibold text-slate-900 mb-3">About our reports</h3>
                <div className="space-y-3 mb-6">{TEXTS.map((t) => <CopyText key={t} what="this text" text={t} />)}</div>
                <div className="grid sm:grid-cols-2 gap-6 text-sm text-slate-700 mb-8">
                    <div><p className="font-semibold text-slate-900 mb-2">You can say</p><ul className="list-disc pl-5 space-y-1.5">{DO_SAY.map((t) => <li key={t}>{t}</li>)}</ul></div>
                    <div><p className="font-semibold text-slate-900 mb-2">Please don&apos;t say</p><ul className="list-disc pl-5 space-y-1.5">{DONT_SAY.map((t) => <li key={t}>{t}</li>)}</ul></div>
                </div>
                <h3 className="font-semibold text-slate-900 mb-3">Banners</h3>
                <div className="space-y-6">
                    {BANNERS.map((b) => (
                        <div key={b.file} className="space-y-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={b.file} width={b.width} height={b.height} alt={`Banner, ${b.width} by ${b.height}`} loading="lazy" className="max-w-full h-auto" />
                            <CopyText what="the banner's code" mono text={`<a href="${SITE_URL}/?ref=${me.code}&amp;sub=banner" rel="sponsored"><img src="${SITE_URL}${b.file}" width="${b.width}" height="${b.height}" alt="Check a car's history by VIN with CarVinLookup"></a> (paid link)`} />
                        </div>
                    ))}
                </div>
            </Card>
        </>
    );
}
