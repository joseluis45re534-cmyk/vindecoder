import type { Metadata } from 'next';
import Link from 'next/link';
import { AFFILIATE, commissionOn, PAYOUT_FROM, PAYOUT_WAYS } from '@/lib/affiliate-terms';
import { formatPrice, PLANS, planName, REFUND_DAYS } from '@/lib/pricing';
import { pageMetadata } from '@/lib/seo';
import { SITE_URL, SUPPORT_EMAIL } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { breadcrumbLd, faqPageLd } from '@/lib/structured-data';
import JsonLd from '@/components/JsonLd';

export const runtime = 'edge';

const { oncePercent, monthlyPercent, monthlyPayments, cookieDays, holdDays, payoutHoldDays } = AFFILIATE;
const least = formatPrice(AFFILIATE.minPayoutCents);

export const metadata: Metadata = pageMetadata({
  title: 'VIN Check Affiliate Program',
  description: `Earn ${oncePercent}% of report packs and ${monthlyPercent}% of monthly plans you refer to CarVinLookup. ${cookieDays}-day tracking, paid monthly from ${least}.`,
  path: '/affiliates',
});

const STEPS = [
  { title: 'Apply', text: 'Sign in with a link we email you, and tell us where you would mention us. We read every application ourselves.' },
  { title: 'Share your link', text: 'Add your link name to any page of ours. Your dashboard has a link builder, texts and banners.' },
  { title: 'See what you earn', text: `Clicks, payments and commissions show up in your dashboard. Each commission waits ${holdDays} days, then it can be paid.` },
  { title: 'Get paid', text: `Once a month, by ${PAYOUT_WAYS}, when at least ${PAYOUT_FROM} is ready. Less stays yours and waits for the next month.` },
];

const NOT_COUNTED = [
  'The buyer has bought from us before.',
  'You buy a report yourself.',
  'The buyer clicked on one device and paid on another, blocks or deletes cookies, or declined them on our site.',
  "The buyer clicked another affiliate's link after yours. The last click counts.",
  `The payment comes more than ${cookieDays} days after the click.`,
];

// Single source for the visible Q&A and its FAQPage JSON-LD.
const FAQ = [
  {
    q: 'How much can I earn?',
    a: `${oncePercent}% of a pack that is paid once and ${monthlyPercent}% of each payment of a monthly plan, for up to ${monthlyPayments} payments. We started the program in December 2026 and have no figures yet on how many visitors buy, so we can't tell you what to expect in a month.`,
  },
  {
    q: 'What happens when a buyer gets a refund?',
    a: `The same share of your commission goes back. That is why a commission waits ${holdDays} days: buyers can return unused reports for ${REFUND_DAYS} days. If a refund or a bank dispute comes after we paid you, your next commissions make up for it. We never ask you to send money back.`,
  },
  {
    q: 'When and how do you pay?',
    a: `Once a month, when at least ${PAYOUT_FROM} is ready, by ${PAYOUT_WAYS}. You choose one in your dashboard and give us an email address for payouts, never your bank details: you enter those on the secure page of the service we pay with. After you change your payout email we wait ${payoutHoldDays} days, to protect you. Before your first payout we may ask you for a tax form.`,
  },
  {
    q: 'Does it cost anything to join?',
    a: 'No. There is no fee, and nothing to buy.',
  },
  {
    q: 'Can I use Google Ads?',
    a: 'Yes, but not on our name or misspellings of it, and an ad may not look as if it came from us. The affiliate terms have the full list.',
  },
  {
    q: 'What do I see about the buyers?',
    a: 'The day, what was bought and your commission. Never who bought or which vehicle: that stays between us and the buyer.',
  },
];

export default function AffiliatesPage() {
  const apply = (
    <Link href="/account/affiliate" className="inline-flex items-center justify-center bg-accent text-white font-bold px-7 py-3.5 rounded-full shadow-md shadow-accent/25 hover:brightness-110 transition">
      Apply, or open your dashboard
    </Link>
  );
  return (
    <main className="min-h-screen bg-white">
      <JsonLd data={[faqPageLd(FAQ), breadcrumbLd([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Affiliate program', url: `${SITE_URL}/affiliates` }])]} />

      <section className="bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 py-20 px-4 text-center">
        <h1 className="text-4xl sm:text-5xl font-extrabold text-white tracking-tight mb-4">VIN check affiliate program</h1>
        <p className="text-lg text-slate-300 max-w-2xl mx-auto mb-8">
          Do your readers or viewers buy used cars? Send them to CarVinLookup and earn {oncePercent}% of report packs and {monthlyPercent}% of monthly plans.
        </p>
        {apply}
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16 text-slate-700">
        <section>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">What you earn</h2>
          <p className="mb-6">These are our prices and your commission on each payment.</p>
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-sm min-w-[520px]">
              <thead className="bg-slate-50 text-slate-600">
                <tr><th className="px-5 py-3 font-semibold">The buyer pays for</th><th className="px-5 py-3 font-semibold">Price</th><th className="px-5 py-3 font-semibold">You earn</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PLANS.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3">{planName(p)}</td>
                    <td className="px-5 py-3">{formatPrice(p.cents)}{p.monthly ? ' a month' : ' once'}</td>
                    <td className="px-5 py-3 font-bold text-slate-900">{formatPrice(commissionOn(p))}{p.monthly ? ` per payment, up to ${monthlyPayments} payments` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-slate-500 mt-3">Buyers can cancel a monthly plan at any time. You earn on the payments they really make.</p>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-slate-900 mb-6">How it works</h2>
          <ol className="grid sm:grid-cols-2 gap-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-slate-200 p-6">
                <h3 className="font-bold text-slate-900 mb-1">{i + 1}. {s.title}</h3>
                <p className="text-sm leading-relaxed">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">When a sale doesn&apos;t count</h2>
          <p className="mb-4">You should know this before you start:</p>
          <ul className="list-disc pl-6 space-y-2">{NOT_COUNTED.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">What we ask of you</h2>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              Say clearly, next to your link, that you earn a commission. The{' '}
              <a href={SRC.ftcEndorsements.href} className="font-semibold text-primary underline" target="_blank" rel="noopener">Federal Trade Commission</a> asks for this.
            </li>
            <li>Say only what our reports really contain. They have no accident reports, and they are not official or government reports.</li>
            <li>No spam, no invented reviews, no made-up discounts, and no ads on our name.</li>
          </ul>
          <p className="mt-4">
            The full rules are in the <Link href="/affiliates/terms" className="font-semibold text-primary underline">affiliate terms</Link>.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-slate-900 mb-6">Questions</h2>
          <dl className="space-y-6">
            {FAQ.map((f) => <div key={f.q}><dt className="font-bold text-slate-900">{f.q}</dt><dd className="mt-1 leading-relaxed">{f.a}</dd></div>)}
          </dl>
          <p className="mt-8">Something else? Write to <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary underline">{SUPPORT_EMAIL}</a>.</p>
        </section>

        <div className="text-center">{apply}</div>
      </div>
    </main>
  );
}
