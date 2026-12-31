import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Check, ShieldCheck, ArrowRight } from 'lucide-react';
import { getComparisonBySlug, COMPETITORS, comparisonSlug, onePrice, OUR_FACTS, pricesAsOf, PROVIDERS_CHECKED } from '@/lib/comparisons';
import { SITE_URL } from '@/lib/site';
import { formatPrice, planFor, reportPriceLine, singlePrice } from '@/lib/pricing';
import { SRC } from '@/lib/sources';
import JsonLd from '@/components/JsonLd';
import SearchForm from '@/components/SearchForm';
import VinBox from '@/components/VinBox';
import { CheckedOn, FactTable, Questions } from '@/components/compare/parts';
import { breadcrumbLd, faqPageLd } from '@/lib/structured-data';

export const runtime = 'edge';


export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const c = getComparisonBySlug(slug);
  if (!c) return { title: 'Comparison not found' };
  return pageMetadata({
    title: `CarVinLookup vs. ${c.name}: Which Vehicle History Report?`,
    absoluteTitle: true, // already names the brand
    description: `One report costs ${singlePrice()} at CarVinLookup and ${onePrice(c.facts)} at ${c.name}. See who has federal title data, what is free, and whether unused reports expire.`,
    path: `/compare/${comparisonSlug(c.slug)}`,
    ogAlt: `CarVinLookup vs ${c.name}`,
  });
}

export default async function ComparePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const c = getComparisonBySlug(slug);
  if (!c) notFound();

  const url = `${SITE_URL}/compare/${comparisonSlug(c.slug)}`;
  const others = COMPETITORS.filter((x) => x.slug !== c.slug).slice(0, 6);

  const rows = [
    { feature: 'One report', us: OUR_FACTS.one, them: onePrice(c.facts) },
    { feature: 'More reports', us: OUR_FACTS.more, them: c.facts.more },
    { feature: 'Federal title data (NMVTIS)', us: OUR_FACTS.nmvtis, them: c.facts.nmvtis },
    { feature: 'Unused reports', us: OUR_FACTS.unused, them: c.facts.unused },
    { feature: 'Free before you pay', us: OUR_FACTS.free, them: c.facts.free },
    { feature: 'Accidents and service visits', us: OUR_FACTS.accidents, them: c.accidents },
    { feature: 'Search by license plate', us: OUR_FACTS.plate, them: c.plate },
  ];

  const lessForOne = (c.facts.oneCents ?? Infinity) < planFor(1, false).cents ? c.name : 'CarVinLookup';
  const faq = [
    {
      q: `Which costs less, CarVinLookup or ${c.name}?`,
      a: `${lessForOne}, for one report: it costs ${singlePrice()} at CarVinLookup and ${onePrice(c.facts)} at ${c.name}. ${c.packs} At CarVinLookup, three cost ${formatPrice(planFor(3, false).cents)} and five cost ${formatPrice(planFor(5, false).cents)}. ${pricesAsOf(c.facts)}`,
    },
    {
      q: `Can I get NMVTIS title data from ${c.name}?`,
      a: `${c.nmvtisText} CarVinLookup isn't a listed provider itself: it gets its NMVTIS title data from one that is.`,
    },
    {
      q: `What does ${c.name} show that CarVinLookup doesn't?`,
      a: `${c.extra} CarVinLookup has no accident reports and no service visits: the damage in our report comes from insurers, salvage yards and salvage auctions.`,
    },
  ];

  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': url,
      name: `CarVinLookup vs. ${c.name}`,
      url,
      dateModified: PROVIDERS_CHECKED,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      about: { '@id': `${SITE_URL}/#service` },
    },
    breadcrumbLd([
      { name: 'Home', url: SITE_URL },
      { name: 'Compare', url: `${SITE_URL}/compare` },
      { name: `CarVinLookup vs. ${c.name}`, url },
    ]),
    faqPageLd(faq),
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={schema} />

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 pt-12 sm:pt-16 pb-16 px-4 sm:px-6 lg:px-8">
        <div aria-hidden="true" className="animate-float pointer-events-none absolute -top-40 left-1/2 w-[600px] h-[400px] rounded-full bg-blue-600/20 blur-3xl" />
        <div className="relative max-w-3xl mx-auto text-center">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center justify-center gap-1.5 text-xs sm:text-sm text-blue-200/70">
              <li><Link href="/" className="hover:text-white">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href="/compare" className="hover:text-white">Compare</Link></li>
              <li aria-hidden="true">/</li>
              <li className="text-blue-100 font-medium">vs. {c.name}</li>
            </ol>
          </nav>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-5 leading-tight">
            CarVinLookup <span className="text-slate-400 font-bold">vs.</span> {c.name}
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto">
            What one report costs, who has federal title data, and what each site shows you for free.
          </p>
        </div>
      </section>

      {/* Verdict */}
      <section className="relative max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-wide text-blue-600 mb-2">The short answer</p>
          <p className="text-slate-700 leading-relaxed">
            {c.verdict}
          </p>
        </div>
        <VinBox className="mt-8" title="Try CarVinLookup with your VIN" />
      </section>

      {/* Table */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <h2 className="text-2xl font-extrabold text-slate-900 mb-6 text-center">CarVinLookup and {c.name} side by side</h2>
        <FactTable name={c.name} rows={rows} />
        <CheckedOn name={c.name} facts={c.facts} />
        <p className="text-sm text-slate-600 mt-4 leading-relaxed">
          <a href={SRC.nmvtis.href} target="_blank" rel="noopener noreferrer" className="text-blue-600 font-semibold hover:underline">NMVTIS</a>{' '}
          is the U.S. Justice Department&apos;s database of car titles, total losses and salvage records. Our{' '}
          <Link href="/data-sources" className="text-blue-600 font-semibold hover:underline">data sources</Link> page lists everything else in a CarVinLookup report.
        </p>
      </section>

      {/* Who should pick which */}
      <section className="bg-white border-y border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/40 p-6">
            <h2 className="font-extrabold text-slate-900 mb-3 flex items-center gap-2">
              <Check className="w-5 h-5 text-blue-600" aria-hidden="true" /> Choose CarVinLookup if…
            </h2>
            <ul className="space-y-2 text-sm text-slate-600 list-disc pl-4">
              {c.chooseUs.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <h2 className="font-extrabold text-slate-900 mb-3">Choose {c.name} if…</h2>
            <ul className="space-y-2 text-sm text-slate-600 list-disc pl-4">
              {c.chooseThem.map((t) => <li key={t}>{t}</li>)}
            </ul>
            {c.readGuide && (
              <p className="mt-4 text-sm text-slate-600">
                Already have one of their reports? See{' '}
                <Link href={c.readGuide} className="text-blue-600 font-semibold hover:underline">how to read a {c.name} report</Link>.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <h2 className="text-2xl font-extrabold text-slate-900 mb-6">Common questions</h2>
        <Questions items={faq} />
        <div className="mt-8">
          <Link href={`/${c.slug}-alternative`} className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 hover:text-blue-700">
            Read: the best {c.name} alternative <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Other comparisons */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <h2 className="text-xl font-extrabold text-slate-900 mb-5">Other comparisons</h2>
        <div className="flex flex-wrap gap-2.5">
          {others.map((x) => (
            <Link
              key={x.slug}
              href={`/compare/${comparisonSlug(x.slug)}`}
              className="text-sm font-medium bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-600 text-slate-600 px-4 py-2 rounded-full transition-colors"
            >
              vs. {x.name}
            </Link>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gradient-to-br from-blue-700 to-blue-900 py-14 px-4 text-center">
        <ShieldCheck className="w-8 h-8 text-blue-200 mx-auto mb-3" aria-hidden="true" />
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">Check a VIN now</h2>
        <p className="text-blue-100 mb-6">Free preview · full report {reportPriceLine('short')}.</p>
        <SearchForm />
      </section>
    </main>
  );
}
