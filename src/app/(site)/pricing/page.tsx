import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { Check } from 'lucide-react';
import {
  formatPrice, lowestPrice, PACK_NOTE, PACK_SIZES, perReport, planFor, REFUND_DAYS, REPORT_INCLUDES, SAVE_PERCENT, singlePrice,
} from '@/lib/pricing';
import { SUPPORT_EMAIL } from '@/lib/site';
import { SAMPLE_REPORTS } from '@/lib/sample-reports';
import { SRC } from '@/lib/sources';
import { faqPageLd, topLevelBreadcrumbLd } from '@/lib/structured-data';
import JsonLd from '@/components/JsonLd';
import PricingCard from '@/components/checkout/PricingCard';

export const runtime = 'edge';

export const metadata: Metadata = pageMetadata({
  title: `Pricing: ${singlePrice()} a Report, Less in a Pack`,
  description: `A full vehicle history report costs ${singlePrice()}, or ${lowestPrice()} each with a monthly plan of 5. Free preview first. Unused reports don't expire.`,
  path: '/pricing',
});

const [three, five] = [planFor(3, false), planFor(5, false)];
const monthly = planFor(3, true);

// Single source for the visible Q&A and its FAQPage JSON-LD.
const FAQ = [
  {
    q: 'What does the free preview include?',
    a: 'The year, make, model, and decoded factory details for the VIN you enter, so you can confirm it is the right car before you pay anything.',
  },
  {
    q: 'How much is one vehicle history report?',
    a: `One report costs ${singlePrice()} as a one-time payment. A pack brings the price per report down: ${three.reports} reports cost ${formatPrice(three.cents)} (${perReport(three)} each) and ${five.reports} cost ${formatPrice(five.cents)} (${perReport(five)} each).`,
  },
  {
    q: 'Do I have to subscribe?',
    a: 'No. Turn off Subscribe & Save and you pay once: your card is charged one time and nothing renews.',
  },
  {
    q: 'How does Subscribe & Save work?',
    a: `You pay ${SAVE_PERCENT}% less than for the same pack bought once, and the plan renews every month until you cancel. For example, ${monthly.reports} reports a month cost ${formatPrice(monthly.cents)} today and ${formatPrice(monthly.cents)} every month after that, and each payment adds ${monthly.reports} reports to your account.`,
  },
  {
    q: 'Do unused reports expire?',
    a: 'No. They stay in your account until you use them, also after you cancel a monthly plan. One report covers one vehicle, and you can open it again as often as you like.',
  },
  {
    q: 'How do I use the other reports of a pack?',
    a: 'Sign in with the email you paid with (we email you a link, no password needed), look up the next VIN and open its full report. There is nothing more to pay.',
  },
  {
    q: 'How do I cancel a monthly plan?',
    a: `Sign in and use "Cancel subscription" in your account, or email ${SUPPORT_EMAIL}. There is no cancellation fee, and you keep the reports you already paid for.`,
  },
  {
    q: 'Can I get a refund?',
    a: `Yes, for reports you haven't used, within ${REFUND_DAYS} days of the payment. A report we couldn't deliver doesn't count: it stays in your account, or we refund its price if you ask. If you were charged twice, we refund that charge in full. A report you have opened can't be returned.`,
  },
];

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={[topLevelBreadcrumbLd('Pricing', '/pricing'), faqPageLd(FAQ)]} />

      <section className="bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 pt-20 pb-32 px-4 text-center">
        <h1 className="text-4xl sm:text-5xl font-extrabold text-white tracking-tight mb-4">
          Vehicle history report pricing
        </h1>
        <p className="text-lg text-slate-300 max-w-2xl mx-auto">
          One report is {singlePrice()}. In a pack or with a monthly plan you pay less for each. The vehicle preview is always free.
        </p>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-20 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-6 items-start">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-900/5 p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-slate-900 mb-5">Choose your reports</h2>
            <PricingCard />
          </div>
          <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-900/5 p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-slate-900 mb-5">In every full report</h2>
            <ul className="space-y-3 text-sm text-slate-700">
              {REPORT_INCLUDES.map((f) => (
                <li key={f} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" aria-hidden="true" />
                  {f}
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t border-slate-100 pt-5 text-sm text-slate-600 leading-relaxed">
              Sample reports:{' '}
              {SAMPLE_REPORTS.map((r, i) => (
                <span key={r.vin}>
                  <Link href={`/report/${r.vin}`} className="font-semibold text-blue-600 hover:underline">{r.statusLabel.toLowerCase()}</Link>
                  {i < SAMPLE_REPORTS.length - 1 && '\u00a0· '}
                </span>
              ))}
            </p>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">{PACK_NOTE}</p>
          </div>
        </div>

        <h2 className="font-display text-2xl font-bold text-slate-900 mt-14 mb-4">All prices</h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th scope="col" className="px-3 sm:px-5 py-3 font-semibold">Reports</th>
                <th scope="col" className="px-3 sm:px-5 py-3 font-semibold">Pay once</th>
                <th scope="col" className="px-3 sm:px-5 py-3 font-semibold">Subscribe &amp; Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PACK_SIZES.map((n) => {
                const [once, month] = [planFor(n, false), planFor(n, true)];
                return (
                  <tr key={n}>
                    <th scope="row" className="px-3 sm:px-5 py-4 text-base font-bold text-slate-900">{n}</th>
                    <td className="px-3 sm:px-5 py-4">
                      <span className="block font-bold text-slate-900">{formatPrice(once.cents)}</span>
                      <span className="text-slate-600">{perReport(once)} each</span>
                    </td>
                    <td className="px-3 sm:px-5 py-4">
                      <span className="block font-bold text-slate-900">{formatPrice(month.cents)} a month</span>
                      <span className="text-slate-600">{perReport(month)} each</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-slate-600 mt-4">
          Prices are in U.S. dollars. Payment goes through Stripe, and you need no account to buy. Monthly plans renew until you
          cancel them.
        </p>
      </section>

      {/* What you get + Q&A — crawlable detail behind the cards */}
      <section className="bg-white border-t border-slate-100 py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto prose-content">
          <h2>Where the records come from</h2>
          <ul>
            <li><strong>Title brands</strong>: salvage, rebuilt, junk, and flood brands from <a href={SRC.nmvtis.href} target="_blank" rel="noopener noreferrer">NMVTIS</a>, across every state</li>
            <li><strong>Total-loss and salvage records</strong> reported by insurers and salvage yards</li>
            <li><strong>Salvage-auction records</strong> with damage type and photos, where available</li>
            <li><strong>Theft check, lien records, and odometer readings</strong> over time</li>
            <li><strong>Safety recall campaigns</strong> from <a href={SRC.nhtsaRecalls.href} target="_blank" rel="noopener noreferrer">NHTSA</a> for the make, model, and year</li>
            <li><strong>Factory specs</strong> decoded from the VIN</li>
          </ul>
          <p>
            A report shows what was reported to these sources. See our <Link href="/data-sources">data sources</Link> for the
            honest limits, and get an independent inspection before you buy. Compare us with{' '}
            <Link href="/compare">other report providers</Link>.
          </p>

          <h2>Pricing questions</h2>
          {FAQ.map(({ q, a }) => (
            <div key={q}>
              <h3>{q}</h3>
              <p>{a}</p>
            </div>
          ))}
          <p>
            Read the full <Link href="/refund">refund &amp; cancellation policy</Link> or{' '}
            <Link href="/contact">contact support</Link>.
          </p>
        </div>
      </section>
    </main>
  );
}
