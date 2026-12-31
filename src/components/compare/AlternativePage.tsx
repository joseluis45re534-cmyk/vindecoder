import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Check, ShieldCheck, Search } from 'lucide-react';
import { getCompetitor, comparisonSlug, onePrice, OUR_ADVANTAGES, OUR_FACTS, pricesAsOf, COMPETITORS, PROVIDERS_CHECKED } from '@/lib/comparisons';
import { SITE_URL } from '@/lib/site';
import { reportPriceLine, singlePrice } from '@/lib/pricing';
import JsonLd from '@/components/JsonLd';
import { CheckedOn, FactTable, Questions } from '@/components/compare/parts';
import { breadcrumbLd, faqPageLd } from '@/lib/structured-data';
import SearchForm from '@/components/SearchForm';


/** Static Metadata for a /{slug}-alternative page. */
export function altMetadata(slug: string): Metadata {
  const c = getCompetitor(slug);
  if (!c) return { title: 'Alternative not found' };
  return pageMetadata({
    title: `${c.name} Alternative for VIN History Reports`,
    description: `Looking for a ${c.name} alternative? One ${c.name} report costs ${onePrice(c.facts)}, ours ${singlePrice()}. Compare prices, NMVTIS title data and what is free.`,
    path: `/${c.slug}-alternative`,
    ogAlt: `${c.name} alternative`,
  });
}

export function AlternativePage({ slug }: { slug: string }) {
  const c = getCompetitor(slug);
  if (!c) notFound();

  const others = COMPETITORS.filter((x) => x.slug !== c.slug).slice(0, 6);
  const url = `${SITE_URL}/${c.slug}-alternative`;

  const rows = [
    { feature: 'One report', us: OUR_FACTS.one, them: onePrice(c.facts) },
    { feature: 'More reports', us: OUR_FACTS.more, them: c.facts.more },
    { feature: 'Federal title data (NMVTIS)', us: OUR_FACTS.nmvtis, them: c.facts.nmvtis },
    { feature: 'Unused reports', us: OUR_FACTS.unused, them: c.facts.unused },
  ];

  const faq = [
    {
      q: `How much is one ${c.name} report?`,
      a: `One ${c.name} report costs ${onePrice(c.facts)}, before tax. ${c.packs} ${pricesAsOf(c.facts)} One CarVinLookup report costs ${singlePrice()}.`,
    },
    {
      q: `Is CarVinLookup a good ${c.name} alternative?`,
      a: `Yes, unless ${c.unless}. You get NMVTIS title brands, insurance and salvage records, salvage-auction damage, theft, liens, odometer readings and recall campaigns in one report, and you see the car's details before you pay.`,
    },
    {
      q: 'Can I check a car by license plate?',
      a: "Not yet at CarVinLookup: license-plate search is launching soon. For now, enter the 17-character VIN. It's on the windshield, the driver-side door jamb, and the title or registration.",
    },
  ];

  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': url,
      name: `${c.name} Alternative for VIN History Reports`,
      url,
      description: `What ${c.name} and CarVinLookup charge, who has NMVTIS title data, and when each one fits.`,
      dateModified: PROVIDERS_CHECKED,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      about: { '@id': `${SITE_URL}/#service` },
    },
    breadcrumbLd([
      { name: 'Home', url: SITE_URL },
      { name: 'Compare', url: `${SITE_URL}/compare` },
      { name: `${c.name} alternative`, url },
    ]),
    faqPageLd(faq),
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={schema} />

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 pt-12 sm:pt-16 pb-20 px-4 sm:px-6 lg:px-8">
        <div aria-hidden="true" className="animate-float pointer-events-none absolute -top-40 left-1/2 w-[600px] h-[400px] rounded-full bg-blue-600/20 blur-3xl" />
        <div className="relative max-w-3xl mx-auto text-center">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center justify-center gap-1.5 text-xs sm:text-sm text-blue-200/70">
              <li><Link href="/" className="hover:text-white">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href="/compare" className="hover:text-white">Compare</Link></li>
              <li aria-hidden="true">/</li>
              <li className="text-blue-100 font-medium">{c.name} alternative</li>
            </ol>
          </nav>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-5 leading-tight">
            A <span className="bg-gradient-to-r from-blue-400 to-sky-300 bg-clip-text text-transparent">{c.name} alternative</span> for VIN history reports
          </h1>
          <p className="text-base sm:text-lg text-slate-300 mb-8 max-w-2xl mx-auto">
            {c.known} CarVinLookup shows you the car for free first, then the title, salvage, theft, lien and odometer records.
          </p>
          <SearchForm />
          <p className="mt-5 text-sm text-slate-400">Free preview · Full report {reportPriceLine('short')} · All 50 states</p>
        </div>
      </section>

      {/* Quick answer + prices */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6 sm:p-7 mb-12">
          <h2 className="text-xs font-bold uppercase tracking-wide text-blue-700 mb-2">Quick answer</h2>
          <p className="text-slate-800 leading-relaxed">{c.answer}</p>
        </div>

        <h2 className="text-2xl font-extrabold text-slate-900 mb-6 text-center">What {c.name} and CarVinLookup cost</h2>
        <FactTable name={c.name} rows={rows} />
        <CheckedOn name={c.name} facts={c.facts} />
        <p className="mt-6 text-center">
          <Link href={`/compare/${comparisonSlug(c.slug)}`} className="text-sm font-bold text-blue-600 hover:text-blue-700">
            See the full comparison: CarVinLookup vs. {c.name}
          </Link>
        </p>
      </section>

      {/* Our advantages */}
      <section className="bg-white border-y border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-extrabold text-slate-900 mb-8 text-center">What you get at CarVinLookup</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5">
            {OUR_ADVANTAGES.map((a) => (
              <li key={a.label} className="flex gap-3">
                <Check className="w-5 h-5 mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <div>
                  <h3 className="font-bold text-slate-900">{a.label}</h3>
                  <p className="text-sm text-slate-600 mt-0.5">{a.detail.replace('{price}', reportPriceLine())}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Switch angle + honest balance */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 prose-content">
        <h2>What changes when you switch from {c.name}</h2>
        <p>{c.switchAngle}</p>
        <h2>When {c.name} is the better choice</h2>
        <p>{c.bestFor}</p>
        {c.readGuide && (
          <p>Already have one of their reports? See <Link href={c.readGuide}>how to read a {c.name} report</Link>.</p>
        )}
      </section>

      {/* FAQ */}
      <section className="bg-white border-t border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-extrabold text-slate-900 mb-8">Common questions</h2>
          <Questions items={faq} />
        </div>
      </section>

      {/* Other alternatives */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <h2 className="text-2xl font-extrabold text-slate-900 mb-6">Compare other providers</h2>
        <div className="flex flex-wrap gap-2.5">
          {others.map((x) => (
            <Link
              key={x.slug}
              href={`/${x.slug}-alternative`}
              className="text-sm font-medium bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-600 text-slate-600 px-4 py-2 rounded-full transition-colors"
            >
              {x.name} alternative
            </Link>
          ))}
          <Link href={`/compare/${comparisonSlug(c.slug)}`} className="text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-full transition-colors">
            CarVinLookup vs. {c.name} →
          </Link>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-gradient-to-br from-blue-700 to-blue-900 py-14 px-4 text-center">
        <ShieldCheck className="w-8 h-8 text-blue-200 mx-auto mb-3" aria-hidden="true" />
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">Run your VIN now</h2>
        <p className="text-blue-100 mb-6">Free preview · full report online right after checkout.</p>
        <Link href="/#vin-search" className="inline-flex items-center gap-2 bg-white text-blue-700 font-bold px-7 py-3.5 rounded-full hover:scale-105 active:scale-100 transition-transform">
          <Search className="w-4 h-4" aria-hidden="true" /> Check a VIN
        </Link>
      </section>
    </main>
  );
}
