import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Database, Search } from 'lucide-react';
import { getBrand, BRANDS, an } from '@/lib/brands';
import { getStickerMake, getStickerModel } from '@/lib/window-stickers';
import { SITE_URL, formatRevised, pageRevised } from '@/lib/site';
import { BRAND_WMIS_RETRIEVED, type BrandWmi } from '@/lib/brand-wmis';
import { vinStarts } from '@/lib/vin-starts';
import { BRAND_RECALLS, BRAND_RECALLS_RETRIEVED, BRAND_RECALLS_YEARS } from '@/lib/brand-recalls';
import { RECALLS_BY_BRAND } from '@/lib/brand-model-recalls';
import { MODEL_NHTSA_RETRIEVED } from '@/lib/model-nhtsa-stats';
import { RECALL_RANKING_PATH, RECALL_YEARS } from '@/lib/recall-facts';
import { sampleForVehicle } from '@/lib/sample-reports';
import { listText, plural, shortDate } from '@/lib/wording';
import { pageMetadata } from '@/lib/seo';
import { SRC } from '@/lib/sources';
import JsonLd from '@/components/JsonLd';
import QuickAnswer from '@/components/QuickAnswer';
import SearchForm from '@/components/SearchForm';

export const runtime = 'edge';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ brand: string }>;
}): Promise<Metadata> {
  const { brand: slug } = await params;
  const brand = getBrand(slug);
  if (!brand) return { title: 'Brand not found' };
  return pageMetadata({
    title: `${brand.name} VIN Check & Decoder — Free Preview`,
    // Keep under ~160 chars for all brand names (incl. "Mercedes-Benz").
    description: `${brand.name} VIN check — decode any ${brand.name} VIN and check title brands, salvage, theft, liens, and odometer history with NMVTIS title data.`,
    path: `/vin-check/${brand.slug}`,
    ogAlt: `${brand.name} VIN check`,
  });
}

/** WMI rows as a table; with `more`, collapsed behind a summary (still in the HTML for crawlers). */
function WmiTable({ rows, more }: { rows: BrandWmi[]; more?: string }) {
  const table = (
    <div className="not-prose overflow-x-auto my-6">
      <table className="w-full text-sm border border-slate-200 rounded-xl overflow-hidden">
        <thead className="bg-slate-50 text-slate-500 text-left">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-semibold">WMI</th>
            <th scope="col" className="px-4 py-2.5 font-semibold">WMI region</th>
            <th scope="col" className="px-4 py-2.5 font-semibold">Vehicle type</th>
            <th scope="col" className="px-4 py-2.5 font-semibold">Also listed under</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => (
            <tr key={w.wmi} className="border-t border-slate-100">
              <td className="px-4 py-2 font-mono font-bold text-slate-900">{w.wmi}</td>
              <td className="px-4 py-2 text-slate-700">{w.region || '—'}</td>
              <td className="px-4 py-2 text-slate-700">{w.vehicleType}</td>
              <td className="px-4 py-2 text-slate-500">{w.sharedWith.length ? w.sharedWith.join(', ') : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  if (!more) return table;
  return (
    <details className="not-prose my-4">
      <summary className="cursor-pointer text-sm font-semibold text-blue-700 hover:text-blue-800">{more}</summary>
      {table}
    </details>
  );
}

export default async function BrandPage({
  params,
}: {
  params: Promise<{ brand: string }>;
}) {
  const { brand: slug } = await params;
  const brand = getBrand(slug);
  if (!brand) notFound();
  const sample = sampleForVehicle(brand.name);

  // 10 brands either side (wrapping) so every brand page is linked from 20
  // others — previously the first 20 brands got every link and the rest none.
  const bi = BRANDS.findIndex((b) => b.slug === brand.slug);
  const others = Array.from({ length: Math.min(20, BRANDS.length - 1) }, (_, k) => {
    const d = k < 10 ? k - 10 : k - 9; // -10..-1, 1..10
    return BRANDS[(bi + d + BRANDS.length) % BRANDS.length];
  }).filter((b, i, arr) => b.slug !== brand.slug && arr.findIndex((x) => x.slug === b.slug) === i);

  const { wmis, own, commonStarts, allOneStart } = vinStarts(brand.slug);
  const exampleCodes = own.slice(0, 3).map((w) => w.wmi); // own codes, North American first
  const oneCode = wmis.length === 1;
  const TYPES = [['Passenger Car', 'car'], ['SUV / MPV', 'SUV'], ['Truck', 'truck']] as const;
  const typeWords = TYPES.filter(([t]) => wmis.some((w) => w.vehicleType === t)).map(([, word]) => word);
  const regions = [...new Set(wmis.map((w) => w.region).filter(Boolean))];
  // "A and B"; "A, B, and C" (serial comma, matching "car, SUV, and truck").
  const joinWith = (a: readonly string[], word: string) =>
    a.length < 3 ? a.join(` ${word} `) : `${a.slice(0, -1).join(', ')}, ${word} ${a[a.length - 1]}`;
  const listJoin = (a: readonly string[]) => joinWith(a, 'and');
  const THE = /^(United |Netherlands$|Czech Republic$|Dominican Republic$|Philippines$)/;
  const place = (r: string) => (THE.test(r) ? `the ${r}` : r); // "the United States"
  const WMI_ROWS = 15;
  // One sentence for both the FAQ and the About paragraph (where `list` is bold);
  // null when there's nothing to say.
  const starts: { lead: string; list: string } | null = oneCode
    ? own.length
      ? { lead: `The ${typeWords[0]} code NHTSA's vPIC database lists under ${brand.name} is `, list: wmis[0].wmi }
      : null
    : allOneStart
      ? { lead: `All of ${brand.name}'s own codes in NHTSA's vPIC database begin with `, list: commonStarts[0] }
      : commonStarts.length
        ? {
            lead: `The most common ${commonStarts.length === 1 ? 'start' : 'starts'} among ${brand.name}'s own codes in NHTSA's vPIC database ${commonStarts.length === 1 ? 'is' : 'are'} `,
            list: listJoin(commonStarts),
          }
        : exampleCodes.length
          ? { lead: `${brand.name}'s own codes in NHTSA's vPIC database include `, list: listJoin(exampleCodes) }
          : null;
  const startsLine = starts ? starts.lead + starts.list : null;
  // NHTSA recalls per model, most first. Brands with model pages show those pages' figures, which cover every version of a
  // model (scripts/build-recall-ranking.mjs). MINI, Genesis and Fiat have no model pages: their figures cover each model's
  // exact name (scripts/fetch-brand-recalls.mjs).
  const tracked = RECALLS_BY_BRAND[brand.slug];
  const recalls = tracked
    ? tracked.map((r) => ({ ...r, name: getStickerModel(brand.slug, r.model)?.model.name ?? r.model, href: `/vin-check/${brand.slug}/${r.model}` }))
    : [...(BRAND_RECALLS[brand.slug] ?? [])]
        .sort((a, b) => b.campaigns - a.campaigns)
        .map((r) => ({ name: r.model, href: '', recalls: r.campaigns, byOthers: r.byOthers, part: r.topComponent, latest: r.latest }));
  const recallYears = tracked ? RECALL_YEARS : `${BRAND_RECALLS_YEARS.first}–${BRAND_RECALLS_YEARS.last}`;
  const recallsAsOf = formatRevised(tracked ? MODEL_NHTSA_RETRIEVED : BRAND_RECALLS_RETRIEVED);
  const anyByOthers = recalls.some((r) => r.byOthers > 0);
  // The model with the most recalls (or up to three that share the place). Only where we count every version of at least
  // three models: elsewhere a model we left out could have more.
  const most = recalls.filter((r) => r.recalls === recalls[0].recalls);
  const lead = tracked && recalls.length >= 3 && most.length <= 3 && most[0].recalls >= 2 ? most : [];
  const next = lead.length ? recalls.slice(lead.length, lead.length + 2).filter((r) => r.recalls > 0) : [];
  const modelsTracked = `the ${recalls.length} ${brand.name} models we track`;
  const readRecalls =
    `That counts recalls, not cars, and a model sold for only part of that period has fewer model years. To see which recalls are still open on one car, enter its VIN at nhtsa.gov/recalls.`;
  const recallQuestion = lead.length
    ? {
        q: `Which ${brand.name} has the most recalls?`,
        a: `Of ${modelsTracked}, the ${listText(lead.map((r) => r.name))} ${lead.length === 1 ? 'has' : 'have'} the most: NHTSA lists ${plural(lead[0].recalls, 'recall')} ${lead.length === 1 ? 'for its' : 'each for their'} ${recallYears} model years, as of ${recallsAsOf}.${next.length ? ` The ${listText(next.map((r) => `${r.name} (${r.recalls})`))} ${next.length === 1 ? 'comes' : 'come'} next.` : ''} ${readRecalls}`,
      }
    : recalls[0]?.recalls
      ? {
          q: `How many recalls does the ${recallYears} ${brand.name} ${recalls[0].name} have?`,
          a: `NHTSA lists ${plural(recalls[0].recalls, 'recall')} ${tracked ? '' : `under the name "${recalls[0].name}" `}for ${recallYears} model years, as of ${recallsAsOf}. ${readRecalls}`,
        }
      : null;
  const answer = [
    `To check ${an(brand.name)} ${brand.name} VIN, enter its 17 characters on CarVinLookup. The free preview confirms the year, make, and model; the paid report adds title brands, liens, odometer readings, and a theft check.`,
    startsLine && `${startsLine}.`,
    lead.length > 0 &&
      `Of ${modelsTracked}, the ${listText(lead.map((r) => r.name))} ${lead.length === 1 ? 'has' : 'have'} the most recalls: ${lead[0].recalls}${lead.length === 1 ? '' : ' each'} for ${recallYears} model years.`,
  ].filter(Boolean).join(' ');

  const faq = [
    { q: `Is the ${brand.name} VIN check free?`, a: `You get a free preview of the vehicle's identity. The full ${brand.name} history report — title brands, a theft check, liens, and odometer readings — is a paid unlock.` },
    ...(startsLine
      ? [{ q: `What do ${brand.name} VINs start with?`, a: `${brand.name} VINs begin with a three-character World Manufacturer Identifier (WMI). ${startsLine}; the table on this page shows the ${listJoin(typeWords)} ${oneCode ? 'code' : 'codes'} we found there, not every code the brand has used, so decode the full VIN to confirm the make.` }]
      : []),
    ...(recallQuestion ? [recallQuestion] : []),
    { q: `Where is the VIN on ${an(brand.name)} ${brand.name}?`, a: `Look at the lower-left corner of the windshield (visible from outside), the label on the driver-side door jamb, and the title, registration, or insurance card. All of them should show the same 17 characters.` },
  ];
  const stickerModels = getStickerMake(slug)?.models ?? [];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${SITE_URL}/vin-check/${brand.slug}`,
        name: `${brand.name} VIN Check & Decoder`,
        url: `${SITE_URL}/vin-check/${brand.slug}`,
        description: `${brand.name} VIN check and decoder: a free vehicle preview, then a paid full report with title brands, liens, odometer readings, and a theft check.`,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: { '@type': 'Brand', name: brand.name },
        dateModified: pageRevised('/vin-check/[brand]'),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'VIN Check by Brand', item: `${SITE_URL}/vin-check` },
          { '@type': 'ListItem', position: 3, name: `${brand.name} VIN Check`, item: `${SITE_URL}/vin-check/${brand.slug}` },
        ],
      },
      {
        '@type': 'Service',
        name: `${brand.name} Vehicle History Report`,
        serviceType: `${brand.name} VIN check`,
        provider: { '@id': `${SITE_URL}/#organization` },
        areaServed: { '@type': 'Country', name: 'United States' },
      },
      // Mirrors the visible FAQ below. Google limits FAQ rich results to
      // gov/health sites, but Bing and AI answer engines still read FAQPage to
      // extract Q&A — so it's worth emitting when the answers are on the page.
      {
        '@type': 'FAQPage',
        mainEntity: faq.map(({ q, a }) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={jsonLd} />

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 pt-12 sm:pt-16 pb-20 sm:pb-24 px-4 sm:px-6 lg:px-8">
        <div aria-hidden="true" className="animate-float pointer-events-none absolute -top-40 left-1/2 w-[600px] h-[400px] rounded-full bg-blue-600/20 blur-3xl" />
        <div className="relative max-w-3xl mx-auto text-center">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center justify-center gap-1.5 text-xs sm:text-sm text-blue-200/70">
              <li><Link href="/" className="hover:text-white">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href="/vin-check" className="hover:text-white">VIN check by brand</Link></li>
              <li aria-hidden="true">/</li>
              <li className="text-blue-100 font-medium">{brand.name}</li>
            </ol>
          </nav>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-5 leading-tight">
            {brand.name} VIN Check{' '}
            <span className="block bg-gradient-to-r from-blue-400 to-sky-300 bg-clip-text text-transparent mt-1">& Decoder</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-300 mb-8 max-w-2xl mx-auto">
            {brand.blurb} Decode any {brand.name} VIN, then check its title, liens, and odometer readings.
          </p>
          <SearchForm />
          <p className="mt-5 text-sm text-slate-400">Free preview · Full report online · All 50 states</p>
        </div>
      </section>

      {/* Outside the article: its text styles would turn the box's label into a big heading. */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <QuickAnswer updated={pageRevised('/vin-check/[brand]')}>{answer}</QuickAnswer>
      </div>

      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 prose-content">
        <h2>About {brand.name} VINs</h2>
        <p>
          {brand.name} was founded in {brand.founded} ({brand.country}). Since the 1981 model year, every new car and truck
          sold in the United States, {brand.name} included, has carried a unique 17-character Vehicle Identification
          Number (VIN). Its first three characters are the World Manufacturer Identifier (WMI), and its 11th identifies
          the assembly plant.
          {starts && (
            <>
              {' '}{starts.lead}<strong>{starts.list}</strong>.
            </>
          )}
        </p>

        {wmis.length > 0 && (
          <>
            <h2>{brand.name} VIN prefixes (WMI codes)</h2>
            <p>
              {oneCode
                ? `NHTSA's vPIC database lists this ${typeWords[0]} code under ${brand.name} (it may not be the only one the brand has used).`
                : `NHTSA's vPIC database lists these ${listJoin(typeWords)} codes under ${brand.name} (not every code the brand has used).`}
              {regions.length > 0 &&
                (oneCode
                  ? ` Its leading characters show the country it's registered in (${place(regions[0])}) — not necessarily where the vehicle was built.`
                  : ` Their leading characters show the country each is registered in (${listJoin(regions.map(place))}) — not necessarily where the vehicles were built.`)}
            </p>
            {[wmis.slice(0, WMI_ROWS), wmis.slice(WMI_ROWS)].map((rows, part) =>
              rows.length === 0 ? null : (
                <WmiTable key={part} rows={rows} more={part === 1 ? `Show ${rows.length} more ${brand.name} ${rows.length === 1 ? 'code' : 'codes'}` : undefined} />
              ),
            )}
            <p className="text-sm text-slate-500">
              vPIC can list one code under several makes, and not every listed make has necessarily used it. Each code is
              registered to one company. {brand.name}&apos;s own codes are those registered to its maker, its group, or a
              joint venture building for it; codes registered to any other company are listed last. VIN positions 4–8
              describe the model. Regions follow ISO 3780. Source:{' '}
              <a href="https://vpic.nhtsa.dot.gov/decoder/" target="_blank" rel="noopener noreferrer">NHTSA vPIC</a>, retrieved{' '}
              {formatRevised(BRAND_WMIS_RETRIEVED)}. Try the <Link href="/vin-decoder">free VIN decoder</Link>.
            </p>
          </>
        )}

        {recalls.length > 0 && (
          <>
            <h2 id="recalls">{brand.name} recalls by model ({recallYears})</h2>
            <p>
              The table counts the recalls NHTSA lists for each model&apos;s {recallYears} model years
              {tracked && ', in every version we found (hybrids, for example)'}. It doesn&apos;t say how many cars had a problem, or
              whether one car was repaired. To see which recalls are still open on one car, enter its VIN free at{' '}
              <a href={SRC.nhtsaRecalls.href} target="_blank" rel="noopener noreferrer">nhtsa.gov/recalls</a>; our full
              report lists the recalls for the make, model, and year (see our <Link href="/recalls">recall check</Link>).
            </p>
            <div className="not-prose overflow-x-auto my-6">
              <table className="w-full text-sm border border-slate-200 rounded-xl overflow-hidden">
                <thead className="bg-slate-50 text-slate-500 text-left">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Model</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Recalls</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Part named most</th>
                    <th scope="col" className="hidden sm:table-cell px-4 py-2.5 font-semibold">Newest recall</th>
                  </tr>
                </thead>
                <tbody>
                  {recalls.map((r) => (
                    <tr key={r.name} className="border-t border-slate-100">
                      <td className="px-4 py-2 font-semibold text-slate-900">
                        {r.href ? (
                          <Link href={r.href} prefetch={false} className="text-blue-700 hover:underline">{brand.name} {r.name}</Link>
                        ) : (
                          `${brand.name} ${r.name}`
                        )}
                      </td>
                      <td className="px-4 py-2 text-slate-700">
                        {r.recalls}
                        {r.byOthers > 0 && (
                          <span className="block text-xs text-slate-500">{r.byOthers} by {r.byOthers === 1 ? 'another company' : 'other companies'}</span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-slate-700">{r.part || '—'}</td>
                      <td className="hidden sm:table-cell px-4 py-2 text-slate-500 whitespace-nowrap">{r.latest ? shortDate(r.latest) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-slate-500">
              Source: NHTSA recalls data, retrieved {recallsAsOf}.{' '}
              {tracked
                ? "Each model's page lists its recalls by date, with the NHTSA names we counted."
                : "Counts cover the recalls NHTSA files under each model's exact name. We leave a model out when we find a hybrid, EV, or trim version filed under another name with extra recalls, but a version we didn't find could still have more."}
              {anyByOthers &&
                ` Recalls by another company were filed by one other than ${brand.name}, such as a van converter or equipment maker.`}{' '}
              A part is named only when it leads outright.
              {tracked && (
                <>
                  {' '}To compare with other brands, see the <Link href={RECALL_RANKING_PATH}>most recalled cars</Link>.
                </>
              )}
            </p>
          </>
        )}

        <h2>What to check on a used {brand.name}</h2>
        <p>
          {brand.watchFor} Then check the records a seller can&apos;t show you at a glance: a salvage or flood brand from
          another state, an open lien, the odometer readings, and the theft check.
        </p>

        <h2>Popular {brand.name} models to VIN check</h2>
        <p>Check the history of a specific {brand.name} model:</p>
        {stickerModels.length > 0 ? (
          <ul>
            {stickerModels.map((m) => (
              <li key={m.slug}>
                <Link href={`/vin-check/${brand.slug}/${m.slug}`}>{brand.name} {m.name} VIN check</Link>
              </li>
            ))}
          </ul>
        ) : (
          <ul>
            {brand.models.map((m) => (
              <li key={m}>{brand.name} {m}</li>
            ))}
          </ul>
        )}

        <h2>How to check {an(brand.name)} {brand.name} VIN</h2>
        <p>
          Find the 17-character VIN on the windshield, the driver-side door jamb, or the title, and enter it above for a free
          vehicle preview. The full report covers{' '}
          <a href={SRC.nmvtis.href} target="_blank" rel="noopener noreferrer">NMVTIS</a> title brands, salvage and flood records, liens, odometer readings, a
          theft check, and recalls — see <Link href="/how-to/check-vin-number">how to check a VIN</Link> and our{' '}
          <Link href="/data-sources">data sources</Link>.
          {sample && (
            <>
              {' '}To see one first, open our <Link href={`/report/${sample.vin}`}>sample report of a {sample.title}</Link> (made-up data).
            </>
          )}
        </p>
      </article>

      {/* Other brands */}
      <section className="py-14 px-4 sm:px-6 lg:px-8" aria-labelledby="other-brands">
        <div className="max-w-5xl mx-auto">
          <h2 id="other-brands" className="text-2xl font-extrabold text-slate-900 mb-6 flex items-center gap-2">
            <Database className="w-5 h-5 text-blue-600" aria-hidden="true" /> Check another brand
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {others.map((b) => (
              <Link
                key={b.slug}
                href={`/vin-check/${b.slug}`}
                className="text-sm font-medium bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-600 text-slate-600 px-4 py-2 rounded-full transition-colors"
              >
                {b.name}
              </Link>
            ))}
            <Link href="/vin-check" className="text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-full transition-colors">
              View all brands →
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ — visible Q&A, mirrored in the FAQPage node of the JSON-LD graph above */}
      <section className="bg-white py-14 px-4 sm:px-6 lg:px-8 border-t border-slate-100">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-extrabold text-slate-900 mb-8">{brand.name} VIN check — FAQ</h2>
          <div className="space-y-4">
            {faq.map(({ q, a }) => (
              <details key={q} className="group bg-slate-50 rounded-2xl border border-slate-100 open:bg-white open:shadow-md transition-all">
                <summary className="flex items-center justify-between cursor-pointer list-none px-6 py-4 font-bold text-slate-900">
                  {q}
                  <span className="ml-4 text-blue-600 transition-transform group-open:rotate-45 text-xl leading-none" aria-hidden="true">+</span>
                </summary>
                <p className="px-6 pb-5 text-slate-500 leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-gradient-to-br from-blue-700 to-blue-900 py-14 px-4 text-center">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">Run your {brand.name} VIN now</h2>
        <p className="text-blue-100 mb-6">Free preview · full report online right after checkout.</p>
        <Link href="/#vin-search" className="inline-flex items-center gap-2 bg-white text-blue-700 font-bold px-7 py-3.5 rounded-full hover:scale-105 active:scale-100 transition-transform">
          <Search className="w-4 h-4" aria-hidden="true" /> Check {an(brand.name)} {brand.name} VIN
        </Link>
      </section>
    </main>
  );
}
