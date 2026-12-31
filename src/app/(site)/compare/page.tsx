import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import {
  COMPETITORS, comparisonSlug, HUB_ANSWER, HUB_QUESTIONS, onePrice, OUR_FACTS, PROVIDERS_BY_PRICE, PROVIDERS_CHECKED, SITES_COMPARED,
} from '@/lib/comparisons';
import { SITE_URL, formatRevised } from '@/lib/site';
import { reportPriceLine, singlePrice } from '@/lib/pricing';
import { SRC } from '@/lib/sources';
import JsonLd from '@/components/JsonLd';
import VinBox from '@/components/VinBox';
import { RelatedPosts } from '@/components/RelatedPosts';
import { breadcrumbLd, faqPageLd } from '@/lib/structured-data';

export const runtime = 'edge';

const TITLE = 'VIN Check Sites Compared: Prices and Free Checks';

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: `What ${SITES_COMPARED} VIN check sites charge for one report, what you see for free and who has federal title data: Carfax, AutoCheck, EpicVIN, Bumper and more.`,
  path: '/compare',
});

const ROWS = [
  { slug: 'carvinlookup', name: 'CarVinLookup', href: '', one: OUR_FACTS.one, ...pick(OUR_FACTS) },
  ...PROVIDERS_BY_PRICE.map((p) => ({
    slug: p.slug,
    name: p.name,
    href: COMPETITORS.some((c) => c.slug === p.slug) ? `/compare/${comparisonSlug(p.slug)}` : '',
    one: onePrice(p.facts),
    ...pick(p.facts),
  })),
];

function pick({ more, nmvtis, unused, free }: { more: string; nmvtis: string; unused: string; free: string }) {
  return { more, nmvtis, unused, free };
}

export default function CompareHub() {
  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': `${SITE_URL}/compare`,
      name: TITLE,
      url: `${SITE_URL}/compare`,
      description: `Prices, free checks and federal title data of ${SITES_COMPARED} VIN check sites.`,
      dateModified: PROVIDERS_CHECKED,
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
    breadcrumbLd([
      { name: 'Home', url: SITE_URL },
      { name: 'Compare', url: `${SITE_URL}/compare` },
    ]),
    faqPageLd(HUB_QUESTIONS.map(({ q, a }) => ({ q, a }))),
  ];
  const checked = <time dateTime={PROVIDERS_CHECKED}>{formatRevised(PROVIDERS_CHECKED)}</time>;
  const cell = 'px-4 py-3 align-top';

  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={schema} />

      <section className="bg-white border-b border-slate-100 pt-14 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mb-4">
            VIN check sites compared
          </h1>
          <p className="text-lg text-slate-500">
            What one report costs, what you see for free, and who has federal title data. Checked on {checked}.
          </p>
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6 sm:p-7 mt-8 text-left">
            <h2 className="text-xs font-bold uppercase tracking-wide text-blue-700 mb-2">Quick answer</h2>
            <p className="text-slate-800 leading-relaxed">{HUB_ANSWER}</p>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
        <h2 id="prices" className="text-2xl font-extrabold text-slate-900 mb-2">Prices and free checks of {SITES_COMPARED} sites</h2>
        <p className="text-slate-600 mb-6">
          CarVinLookup first, then the others by the price of one report.<span className="lg:hidden"> Swipe the table to see every column.</span>
        </p>
        <div role="region" aria-labelledby="prices" tabIndex={0} className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[60rem] text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-700">
                <th scope="col" className={`${cell} sticky left-0 bg-slate-50 font-semibold`}>Site</th>
                <th scope="col" className={`${cell} font-semibold`}>One report</th>
                <th scope="col" className={`${cell} font-semibold`}>More reports</th>
                <th scope="col" className={`${cell} font-semibold`}>Federal title data (NMVTIS)</th>
                <th scope="col" className={`${cell} font-semibold`}>Unused reports</th>
                <th scope="col" className={`${cell} font-semibold`}>Free before you pay</th>
              </tr>
            </thead>
            <tbody>
              {/* The ids are link targets: old articles about a site forward to its row (retired-blog-slugs.ts). */}
              {ROWS.map((r, i) => (
                <tr key={r.slug} id={r.slug} className={`border-b border-slate-100 last:border-0 scroll-mt-32 text-slate-700 target:bg-amber-100 [&:target>th]:bg-amber-100 ${i === 0 ? 'bg-blue-50' : ''}`}>
                  <th scope="row" className={`${cell} sticky left-0 text-left font-bold text-slate-900 ${i === 0 ? 'bg-blue-50' : 'bg-white'}`}>
                    {r.href ? <Link href={r.href} className="text-blue-600 hover:underline">{r.name}</Link> : r.name}
                  </th>
                  <td className={`${cell} font-semibold text-slate-900`}>{r.one}</td>
                  <td className={cell}>{r.more}</td>
                  <td className={cell}>{r.nmvtis}</td>
                  <td className={cell}>{r.unused}</td>
                  <td className={cell}>{r.free}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500 mt-4 leading-relaxed">
          Prices are in U.S. dollars before tax and can change: each site&apos;s checkout shows today&apos;s. &ldquo;Not stated&rdquo; means that we
          found nothing about it on the site&apos;s own pages.
        </p>
        <details className="mt-3 text-sm text-slate-600">
          <summary className="cursor-pointer font-semibold text-blue-600 hover:text-blue-700">Where we checked this</summary>
          <ul className="mt-3 space-y-1.5 text-xs leading-relaxed">
            {PROVIDERS_BY_PRICE.map((p) => (
              <li key={p.slug}>
                {p.facts.sources.map((s, i) => (
                  <span key={s.href}>
                    {i > 0 && '; '}
                    <a href={s.href} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2 hover:text-blue-600">{s.label}</a>
                  </span>
                ))}
                {p.facts.priceSource && `. ${p.facts.priceSource}`}
              </li>
            ))}
            <li>
              <a href={SRC.nmvtisProviders.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-blue-600">
                U.S. Justice Department: approved NMVTIS providers
              </a>
            </li>
          </ul>
        </details>
        <div className="max-w-3xl mx-auto mt-10">
          <VinBox title="Try CarVinLookup with your VIN" />
        </div>
      </section>

      <section className="render-later [--later:138rem] md:[--later:81rem] max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 prose-content">
        <h2>Questions about VIN check sites</h2>
        {HUB_QUESTIONS.map(({ q, a, links }) => (
          <div key={q}>
            <h3>{q}</h3>
            <p>{a}</p>
            {links && (
              <ul>
                {links.map((l) => (
                  <li key={l.href}><a href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a></li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>

      <section className="render-later [--later:68rem] md:[--later:40rem] bg-white border-y border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-extrabold text-slate-900 mb-6">One-to-one comparisons</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
            {COMPETITORS.map((c) => (
              <Link
                key={c.slug}
                href={`/compare/${comparisonSlug(c.slug)}`}
                className="group flex items-center justify-between bg-white rounded-2xl border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all p-5"
              >
                <span>
                  <span className="block font-bold text-slate-900">CarVinLookup vs. {c.name}</span>
                  <span className="block text-sm text-slate-500 mt-1">One report: {onePrice(c.facts)} there, {singlePrice()} here</span>
                </span>
                <ArrowRight className="w-5 h-5 text-blue-600 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
              </Link>
            ))}
          </div>

          <h2 className="text-xl font-extrabold text-slate-900 mb-4">Looking for an alternative?</h2>
          <div className="flex flex-wrap gap-2.5">
            {COMPETITORS.map((c) => (
              <Link
                key={c.slug}
                href={`/${c.slug}-alternative`}
                className="text-sm font-medium bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-600 text-slate-600 px-4 py-2 rounded-full transition-colors"
              >
                {c.name} alternative
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="render-later [--later:91rem] md:[--later:56rem] max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="prose-content">
          <h2>How vehicle history reports differ</h2>
          <p>
            Many U.S. reports start from the same backbone, the federal title database{' '}
            <a href={SRC.nmvtis.href} target="_blank" rel="noopener noreferrer">NMVTIS</a>: titles and title brands from state agencies, and
            total losses and salvage records from insurers and salvage yards. Each site then adds records of its own. Before you pay, look at:
          </p>
          <ul>
            <li><strong>Records:</strong> title brands only, or also salvage auctions, theft, liens, accidents or service visits.</li>
            <li><strong>Preview:</strong> whether you can see that it is the right car before you buy anything.</li>
            <li><strong>Renewal:</strong> one payment, or a plan that goes on until you cancel it.</li>
            <li><strong>Time limit:</strong> how long a pack stays valid, and how long you can open a report.</li>
            <li><strong>Country:</strong> an imported car also has a history in the country it came from.</li>
          </ul>
          <p>
            At CarVinLookup you see the car for free first. A full report costs {reportPriceLine()}. Our{' '}
            <Link href="/data-sources">data sources</Link> page says where every record comes from.
          </p>
        </div>
        <RelatedPosts path="/compare" className="mt-12" />
      </section>
    </main>
  );
}
