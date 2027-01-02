import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Database, Search } from 'lucide-react';
import { getBrand, BRANDS, an } from '@/lib/brands';
import { getModel, getModelMake } from '@/lib/model-catalogue';
import { SITE_URL, formatRevised, pageRevised } from '@/lib/site';
import { BRAND_WMIS_RETRIEVED, type BrandWmi } from '@/lib/brand-wmis';
import { vinStarts } from '@/lib/vin-starts';
import { BRAND_RECALLS, BRAND_RECALLS_RETRIEVED, BRAND_RECALLS_YEARS } from '@/lib/brand-recalls';
import { RECALLS_BY_BRAND } from '@/lib/brand-model-recalls';
import { BRAND_COMPLAINTS } from '@/lib/brand-complaints';
import { BRAND_RECALL_LISTS_JSON, type BrandRecall, type BrandRecallLists } from '@/lib/brand-recall-lists';
import { MODEL_NHTSA_RETRIEVED } from '@/lib/model-nhtsa-stats';
import { ALL_RECALL_YEARS, OLDER_YEARS, RECALL_RANKING_PATH, RECALL_YEARS } from '@/lib/recall-facts';
import { REPAIRS_BEFORE } from '@/lib/recall-ranking';
import { NHTSA_RECALL_YEARS, goesBackFurther, lookupName, recallLookup } from '@/lib/recall-lookups';
import { MODEL_YEARS_COMPARED } from '@/lib/model-years-compared';
import { YEARS_PATH } from '@/lib/years-to-avoid';
import { MILEAGE_PATH } from '@/lib/mileage';
import { sampleForVehicle } from '@/lib/sample-reports';
import { reportPriceLine } from '@/lib/pricing';
import { testDriveTips } from '@/lib/test-drive';
import { count, listText, monthText, partsText, plural, shortDate, thePart, yearsText } from '@/lib/wording';
import { pageMetadata } from '@/lib/seo';
import { SRC } from '@/lib/sources';
import JsonLd from '@/components/JsonLd';
import QuickAnswer from '@/components/QuickAnswer';
import RecallItem from '@/components/RecallItem';
import SearchForm from '@/components/SearchForm';

// Written at build time and served as files (why: see the model page below this one).
export const dynamicParams = false;
export const generateStaticParams = () => BRANDS.map((b) => ({ brand: b.slug }));

const WARNINGS_VISIBLE = 6; // warnings for older cars shown at once; the rest is behind a click

/** The brand's recalls over all its models; null for a brand without model pages (none today). */
const recallLists = (slug: string): BrandRecallLists | null =>
  BRAND_RECALL_LISTS_JSON[slug] ? (JSON.parse(BRAND_RECALL_LISTS_JSON[slug]) as BrandRecallLists) : null;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ brand: string }>;
}): Promise<Metadata> {
  const { brand: slug } = await params;
  const brand = getBrand(slug);
  if (!brand) return { title: 'Brand not found' };
  const lists = recallLists(slug);
  return pageMetadata({
    title: `${brand.name} VIN Check & Decoder — Free Preview`,
    // Keep under ~160 chars for all brand names (incl. "Mercedes-Benz").
    description: lists
      ? `${brand.name} VIN check and decoder: VIN codes, ${plural(lists.recalls, 'recall')} by model (${RECALL_YEARS}), and title, salvage, lien, theft and odometer records. Free preview.`
      : `${brand.name} VIN check — decode any ${brand.name} VIN and check title brands, salvage, theft, liens, and odometer history with NMVTIS title data.`,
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
      <summary className="cursor-pointer py-1 text-sm font-semibold text-blue-700 hover:text-blue-800">{more}</summary>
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
  // One sentence for the quick answer and for the paragraph on VIN starts (where `list` is bold);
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
  // model (scripts/build-recall-ranking.mjs). A new brand that has no model pages yet shows the figures for each model's
  // exact name (scripts/fetch-brand-recalls.mjs).
  const tracked = RECALLS_BY_BRAND[brand.slug];
  const recalls = tracked
    ? tracked.map((r) => ({ ...r, name: getModel(brand.slug, r.model)?.model.name ?? r.model, href: `/vin-check/${brand.slug}/${r.model}` }))
    : [...(BRAND_RECALLS[brand.slug] ?? [])]
        .sort((a, b) => b.campaigns - a.campaigns)
        .map((r) => ({ name: r.model, href: '', recalls: r.campaigns, byOthers: r.byOthers, part: r.topComponent, latest: r.latest, older: null }));
  const recallYears = tracked ? RECALL_YEARS : `${BRAND_RECALLS_YEARS.first}–${BRAND_RECALLS_YEARS.last}`;
  const recallsAsOf = formatRevised(tracked ? MODEL_NHTSA_RETRIEVED : BRAND_RECALLS_RETRIEVED);
  const anyByOthers = recalls.some((r) => r.byOthers > 0);
  // The model with the most recalls (or up to three that share the place). Only where we count every version of at least
  // three models: elsewhere a model we left out could have more.
  const most = recalls.filter((r): r is typeof r & { recalls: number } => r.recalls !== null && r.recalls === recalls[0].recalls);
  const lead = tracked && recalls.length >= 3 && most.length <= 3 && most[0]?.recalls >= 2 ? most : [];
  const next = lead.length ? recalls.slice(lead.length, lead.length + 2).filter((r) => r.recalls) : [];
  // The same for the cars before those years, where NHTSA lists them: a column of the table and a sentence of the answer.
  const olderModels = recalls.filter((r): r is typeof r & { older: number } => r.older !== null).sort((a, b) => b.older - a.older);
  const olderLead =
    olderModels.length >= 3 && olderModels[0].older >= 2 && olderModels[0].older > olderModels[1].older ? olderModels[0] : null;
  const olderText = olderLead
    ? ` Among ${OLDER_YEARS} cars, the ${olderLead.name} ${lead.some((r) => r.name === olderLead.name) ? 'also ' : ''}has the most (${olderLead.older}).`
    : '';
  const modelsTracked = `the ${recalls.length} ${brand.name} models we track`;
  const readRecalls =
    `That counts recalls, not cars. To see which ones are still open on one car, enter its VIN at nhtsa.gov/recalls.`;
  const lists = recallLists(brand.slug);
  const lookup = recallLookup(brand.slug);
  const [lookupLabel, lookupNote] = lookup ? lookupName(lookup, brand.slug) : ['', ''];
  const modelName = (model: string) => getModel(brand.slug, model)?.model.name ?? model;
  /** "2021–2022 F-150 and Expedition", or "F-150 (2021) and Expedition (2022)" when their years differ. */
  const carsText = (cars: BrandRecall['cars']) => {
    const years = cars.map((c) => yearsText(c.years));
    return years.every((y) => y === years[0])
      ? `${years[0]} ${listText(cars.map((c) => modelName(c.model)))}`
      : listText(cars.map((c, i) => `${modelName(c.model)} (${years[i]})`));
  };
  const recallItem = (c: BrandRecall) => <RecallItem key={c.id} c={c} cars={carsText(c.cars)} />;
  const newest = lists?.newest[0];
  const stop = [...(lists?.warned ?? []), ...(lists?.warnedOlder ?? [])].filter((c) => c.doNotDrive);
  /** The kinds of warning in a list, for its heading: "do-not-drive or park-outside". */
  const kinds = (list: BrandRecall[]) =>
    [list.some((c) => c.doNotDrive) && 'do-not-drive', list.some((c) => c.parkOutside) && 'park-outside'].filter(Boolean).join(' or ');
  // What owners told NHTSA about the same models; a part named only once or twice says nothing.
  const complaints = BRAND_COMPLAINTS[brand.slug];
  const complaintParts = complaints?.parts.filter((p) => p.count > 2) ?? [];
  const tips = testDriveTips(complaintParts);
  const recallQuestion = lead.length
    ? {
        q: `Which ${brand.name} has the most recalls?`,
        a: `Of ${modelsTracked}, the ${listText(lead.map((r) => r.name))} ${lead.length === 1 ? 'has' : 'have'} the most: NHTSA lists ${plural(lead[0].recalls, 'recall')} ${lead.length === 1 ? 'for its' : 'each for their'} ${recallYears} model years, as of ${recallsAsOf}.${next.length ? ` The ${listText(next.map((r) => `${r.name} (${r.recalls})`))} ${next.length === 1 ? 'comes' : 'come'} next.` : ''}${olderText} ${readRecalls}`,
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
  const firstThree = `The first three characters of a VIN are the World Manufacturer Identifier (WMI), a code registered to one company in one country.`;

  const faq = [
    ...(recallQuestion ? [recallQuestion] : []),
    ...(newest
      ? [{
          q: `What is the newest ${brand.name} recall?`,
          a: `Among ${modelsTracked}, it is NHTSA recall ${newest.id}, reported on ${formatRevised(newest.date)}. It covers ${newest.vehicles ? `${plural(newest.vehicles, 'vehicle')}, among them` : 'some of the'} ${carsText(newest.cars)} models${newest.fault ? `: “${newest.fault}”` : '.'}`,
        }]
      : []),
    ...(stop.length
      ? [{
          q: `Which ${brand.name} models have a do-not-drive warning?`,
          a: `Some cars of these models: ${stop.slice(0, 5).map((c) => `${carsText(c.cars)} (recall ${c.id})`).join('; ')}${stop.length > 5 ? `; and ${plural(stop.length - 5, 'more recall')}, listed above` : ''}. Enter the VIN at nhtsa.gov/recalls: if such a recall is still open on the car, don't drive it before it is repaired.`,
        }]
      : []),
    ...(complaintParts.length && complaints.complaints >= 50
      ? [{
          q: `What do ${brand.name} owners complain about most?`,
          a: `${thePart(complaintParts[0].part).replace(/^t/, 'T')}, named in ${count(complaintParts[0].count)} of the ${plural(complaints.complaints, 'complaint')} that owners filed with NHTSA about ${modelsTracked} (${recallYears})${complaintParts.length > 1 ? `, followed by ${listText(complaintParts.slice(1, 4).map((p) => `${thePart(p.part)} (${count(p.count)})`))}` : ''}. These are owners' reports, not confirmed defects.`,
        }]
      : []),
    {
      q: `Is the ${brand.name} VIN check free?`,
      a: `The preview is: it confirms the year, make and model. The full report costs ${reportPriceLine('short')}.`,
    },
    {
      q: `Where is the VIN on ${an(brand.name)} ${brand.name}?`,
      a: `On the driver's side of the dashboard, seen through the windshield, on the label in the driver's door opening, and on the title and registration. All should show the same 17 characters.`,
    },
  ];
  const models = getModelMake(slug)?.models ?? [];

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
        <h2>What do {brand.name} VINs start with?</h2>
        <p>
          {starts && (
            <>
              {starts.lead}<strong>{starts.list}</strong>.{' '}
            </>
          )}
          {firstThree}
          {wmis.length > 0 && (
            <>
              {' '}
              {oneCode
                ? `NHTSA's vPIC database lists this ${typeWords[0]} code under ${brand.name} (it may not be the only one the brand has used).`
                : `NHTSA's vPIC database lists these ${listJoin(typeWords)} codes under ${brand.name} (not every code the brand has used).`}
              {regions.length > 0 &&
                (oneCode
                  ? ` Its leading characters stand for the country it's registered in (${place(regions[0])}), which isn't always where the car was built.`
                  : ` Their leading characters stand for the country each is registered in (${listJoin(regions.map(place))}), which isn't always where the car was built.`)}
            </>
          )}
        </p>
        {wmis.length > 0 && (
          <>
            {[wmis.slice(0, WMI_ROWS), wmis.slice(WMI_ROWS)].map((rows, part) =>
              rows.length === 0 ? null : (
                <WmiTable key={part} rows={rows} more={part === 1 ? `Show ${rows.length} more ${brand.name} ${rows.length === 1 ? 'code' : 'codes'}` : undefined} />
              ),
            )}
            <p className="text-sm text-slate-500">
              vPIC can list one code under several makes. {brand.name}&apos;s own codes are registered to its maker, its group,
              or a joint venture building for it; codes registered to other companies come last. Regions follow ISO 3780. Source:{' '}
              <a href="https://vpic.nhtsa.dot.gov/decoder/" target="_blank" rel="noopener noreferrer">NHTSA vPIC</a>, retrieved{' '}
              {formatRevised(BRAND_WMIS_RETRIEVED)}. To read the other characters, use the{' '}
              <Link href="/vin-decoder">free VIN decoder</Link>.
            </p>
          </>
        )}

        {recalls.length > 0 && (
          <>
            <h2 id="recalls">{brand.name} recalls by model ({olderModels.length > 0 ? ALL_RECALL_YEARS : recallYears})</h2>
            <p>
              {lists ? (
                <>
                  NHTSA lists <strong>{plural(lists.recalls, 'recall')}</strong> that {lists.recalls === 1 ? 'covers' : 'cover'} at
                  least one of these {recalls.length} {brand.name} models ({recallYears} model years).{' '}
                  {lists.parts.length > 0 && `${partsText(lists.parts, lists.recalls)} `}
                </>
              ) : (
                <>The table counts the recalls NHTSA lists for each model&apos;s {recallYears} model years.{' '}</>
              )}
              The counts don&apos;t say how many cars had a problem, or whether one car was repaired:{' '}
              <a href="#recall-lookup">look up its VIN</a> for that.
            </p>
            <div className="not-prose overflow-x-auto my-6">
              <table className="w-full text-sm border border-slate-200 rounded-xl overflow-hidden">
                <thead className="bg-slate-50 text-slate-500 text-left">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Model</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Recalls{olderModels.length > 0 && `, ${recallYears} models`}</th>
                    {olderModels.length > 0 && <th scope="col" className="px-4 py-2.5 font-semibold">Recalls, {OLDER_YEARS} models</th>}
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
                        {r.recalls ?? '—'}
                        {r.byOthers > 0 && (
                          <span className="block text-xs text-slate-500">{r.byOthers} by {r.byOthers === 1 ? 'another company' : 'other companies'}</span>
                        )}
                      </td>
                      {olderModels.length > 0 && <td className="px-4 py-2 text-slate-700">{r.older ?? '—'}</td>}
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
                ? "Each model's figure includes every version we found, such as hybrids; its page lists all the recalls."
                : "Counts cover the recalls NHTSA files under each model's exact name. We leave a model out when we find a hybrid, EV, or trim version filed under another name with extra recalls, but a version we didn't find could still have more."}
              {anyByOthers &&
                ` Recalls by another company were filed by one other than ${brand.name}, such as a van converter or equipment maker.`}{' '}
              A part is named only when it leads outright
              {olderModels.length > 0 &&
                ` in the recalls of the ${recallYears} models${recalls.some((r) => r.recalls === null) ? `, or of the ${OLDER_YEARS} ones for a model no longer sold` : ''}. The newest recall can concern any of these years. A dash in place of a number means that NHTSA lists no such car`}.
              {tracked && (
                <>
                  {' '}To compare with other brands, see the <Link href={RECALL_RANKING_PATH}>most recalled cars</Link>.
                </>
              )}
            </p>
            <h3 id="recall-lookup" className="scroll-mt-24">How do you look up {brand.name} recalls by VIN?</h3>
            <p>Two free lookups show which recalls are still open on one car. Neither asks for an account.</p>
            <ul>
              <li>
                <strong><a href={SRC.nhtsaRecalls.href} target="_blank" rel="noopener noreferrer">NHTSA&apos;s search</a></strong> takes the
                VIN, or the license plate and its state.
              </li>
              {lookup && (
                <li>
                  <strong><a href={lookup.href} target="_blank" rel="noopener noreferrer">{lookupLabel}</a></strong>
                  {lookupNote} shows {lookup.shows}.{lookup.also && ` ${lookup.also}`}
                  {goesBackFurther(lookup) && ` For an older car, use this one, too: most recalls over ${NHTSA_RECALL_YEARS} years old are missing in NHTSA's search.`}
                </li>
              )}
            </ul>
            <p>
              Here is <Link href="/recalls#results">what the result means</Link>, and when <Link href="/recalls#free">the repair is free</Link>.
            </p>
          </>
        )}

        {lists && lists.newest.length > 0 && (
          <>
            <h3>The newest {brand.name} recalls</h3>
            <p>
              The descriptions are NHTSA&apos;s own words. A recall covers only some of the cars built in the years shown. The number
              of vehicles and the share repaired are for the whole recall, which can include other model years and brands. A new
              recall starts with a low share, because the repairs have just begun.
            </p>
            <ul>{lists.newest.map(recallItem)}</ul>
          </>
        )}
        {lists && lists.open.length > 0 && (
          <>
            <h3>{brand.name} recalls that many cars still need</h3>
            <p>
              {lists.open.length === 1 ? 'This recall was' : 'These recalls were'} reported before {monthText(REPAIRS_BEFORE)}, and by
              the maker&apos;s latest report to NHTSA, fewer than three in four vehicles were repaired. Ask about{' '}
              {lists.open.length === 1 ? 'it' : 'them'} first when you look at a used {brand.name}.
            </p>
            <ul>{lists.open.map(recallItem)}</ul>
          </>
        )}
        {lists && lists.warned.length > 0 && (
          <>
            <h3>{brand.name} recalls with a {kinds(lists.warned)} warning</h3>
            <ul>{lists.warned.map(recallItem)}</ul>
          </>
        )}
        {lists && lists.openOlder.length > 0 && (
          <>
            <h3>Older {brand.name} models: recalls that many cars still need</h3>
            <p>
              {lists.openOlder.length === 1 ? 'This recall concerns' : 'These recalls concern'} {OLDER_YEARS} models, but none of
              the newer ones. By the maker&apos;s latest report to NHTSA, fewer than three in four vehicles were repaired
              {lists.openOlder.length > 1 && '; the recall with the most vehicles still waiting comes first'}.
            </p>
            <ul>{lists.openOlder.map(recallItem)}</ul>
          </>
        )}
        {lists && lists.warnedOlder.length > 0 && (
          <>
            <h3>Older {brand.name} models with a {kinds(lists.warnedOlder)} warning</h3>
            <ul>{lists.warnedOlder.slice(0, WARNINGS_VISIBLE).map(recallItem)}</ul>
            {lists.warnedOlder.length > WARNINGS_VISIBLE && (
              <details className="my-4">
                <summary className="cursor-pointer py-1 text-sm font-semibold text-blue-700 hover:text-blue-800">
                  Show {plural(lists.warnedOlder.length - WARNINGS_VISIBLE, 'more recall')} of {OLDER_YEARS} models with a warning
                </summary>
                <ul>{lists.warnedOlder.slice(WARNINGS_VISIBLE).map(recallItem)}</ul>
              </details>
            )}
          </>
        )}

        <h2>What to check on a used {brand.name}</h2>
        {tips.length > 0 && (
          <>
            <p>
              On a test drive, start with the parts named most in the {plural(complaints.complaints, 'complaint')} that owners filed
              with NHTSA about the {recalls.length} {brand.name} models above ({recallYears}). These are owners&apos; reports, not
              confirmed defects, and a brand with more cars on the road collects more of them.
            </p>
            <ul>
              {tips.map((t) => (
                <li key={t.part}>
                  <strong>{t.part}</strong> ({plural(t.count, 'complaint')}). {t.tip}
                </li>
              ))}
            </ul>
          </>
        )}
        {MODEL_YEARS_COMPARED.some((m) => m.brand === brand.slug) && (
          <p>
            The model year matters too: on some, owners filed far more complaints than on others. See the{' '}
            <Link href={`${YEARS_PATH}#${brand.slug}`} prefetch={false}>{brand.name} years to avoid</Link>, model by model.
          </p>
        )}
        {getModelMake(brand.slug) && (
          <p>
            Is the number on the odometer normal for the car&apos;s age? See the{' '}
            <Link href={`${MILEAGE_PATH}#${brand.slug}`} prefetch={false}>typical mileage of {brand.name} models</Link> by model year.
          </p>
        )}
        <p>
          {tips.length > 0 ? 'Then check' : 'Check'} what a test drive doesn&apos;t show: a <Link href="/salvage-check">salvage</Link> or{' '}
          <Link href="/flood-damage-check">flood</Link> title from another state (from{' '}
          <a href={SRC.nmvtis.href} target="_blank" rel="noopener noreferrer">NMVTIS</a>), an open{' '}
          <Link href="/lien-check">lien</Link>, the <Link href="/odometer-check">odometer readings</Link>, and{' '}
          <Link href="/stolen-vehicle-check">theft records</Link>. See{' '}
          <Link href="/how-to/check-vin-number">how to check a VIN</Link>{sample ? ', ' : ' and '}where the{' '}
          <Link href="/data-sources">data comes from</Link>
          {sample ? (
            <>, and a <Link href={`/report/${sample.vin}`}>sample report of a {sample.title}</Link> (made-up data).</>
          ) : (
            '.'
          )}
        </p>

        <h2>Popular {brand.name} models to VIN check</h2>
        <p>Check the history of a specific {brand.name} model:</p>
        {models.length > 0 ? (
          <ul className="sm:columns-2">
            {models.map((m) => (
              <li key={m.slug} className="break-inside-avoid" style={{ marginTop: 0 }}>
                <Link href={`/vin-check/${brand.slug}/${m.slug}`} prefetch={false}>{brand.name} {m.name} VIN check</Link>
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
                prefetch={false}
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
          <h2 className="text-2xl font-extrabold text-slate-900 mb-8">Questions about {brand.name} VINs and recalls</h2>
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
