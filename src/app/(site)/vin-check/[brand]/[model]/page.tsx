import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ShieldCheck, FileText, AlertTriangle, Gauge, Search } from 'lucide-react';
import { getBrand, an } from '@/lib/brands';
import { getStickerMake, getStickerModel } from '@/lib/window-stickers';
import { SITE_URL, formatRevised } from '@/lib/site';
import { pageMetadata, NOINDEX_FOLLOW } from '@/lib/seo';
import { SRC } from '@/lib/sources';
import type { ModelNhtsa, StarRange } from '@/lib/model-nhtsa';
import { MODEL_NHTSA_RETRIEVED, MODEL_NHTSA_YEARS } from '@/lib/model-nhtsa-stats';
import {
  modelNhtsa, hasNhtsaContent, isRatedYear, overallSummary, shownYears, starsText, yearsText, plural,
  modelTitle, modelDescription,
} from '@/lib/model-pages';
import { RECALL_RANKING_PATH, modelsWithMoreRecalls } from '@/lib/recall-facts';
import { RECALL_SUMMARY } from '@/lib/recall-ranking';
import { sampleForVehicle } from '@/lib/sample-reports';
import JsonLd from '@/components/JsonLd';
import { breadcrumbLd, faqPageLd } from '@/lib/structured-data';
import SearchForm from '@/components/SearchForm';

export const runtime = 'edge';

// Model-level VIN history pages nest under /vin-check/[brand]. They exist only
// where the parent brand page (BRANDS) AND the model (STICKER_MAKES catalog)
// both exist, so there are never orphan pages under a missing brand.
//
// Indexing: a model page is indexed (and listed in sitemap.ts) only when it
// carries enough NHTSA data of its own — see qualifies() in
// src/lib/model-index.ts. The rest stay noindex,follow: on a young domain,
// ~200 near-identical templates got "Discovered – currently not indexed".
export async function generateMetadata({
  params,
}: {
  params: Promise<{ brand: string; model: string }>;
}): Promise<Metadata> {
  const { brand, model } = await params;
  const b = getBrand(brand);
  const found = getStickerModel(brand, model);
  if (!b || !found) return { title: 'Not found' };
  const label = `${b.name} ${found.model.name}`;
  const d = modelNhtsa(brand, model);
  return pageMetadata({
    title: modelTitle(label, d),
    description: modelDescription(label, d),
    path: `/vin-check/${brand}/${model}`,
    ogAlt: `${label} VIN check`,
    robots: hasNhtsaContent(d) ? undefined : NOINDEX_FOLLOW,
  });
}

const fmt = (n: number) => n.toLocaleString('en-US');
const none = (n: number, one: string) => (n === 0 ? `no ${one}s` : plural(n, one));
/** "an overall rating of 5 stars" / "overall ratings from 4 to 5 stars". */
const overallPhrase = (r: StarRange) =>
  r[0] === r[1] ? `an overall rating of ${starsText(r)}` : `overall ratings from ${r[0]} to ${r[1]} stars`;
const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;
const VISIBLE_CAMPAIGNS = 10;

/** NHTSA crash-test ratings, recalls and complaints for the model — server-rendered for crawlers. */
function NhtsaSection({ label, d }: { label: string; d: ModelNhtsa }) {
  const { first, last } = MODEL_NHTSA_YEARS;
  const rows = shownYears(d);
  const overall = overallSummary(d);
  const anyRated = d.years.some(isRatedYear);
  const top = d.complaintAreas[0];
  const anyNull = rows.some((y) => y.recalls === null || y.complaints === null);
  const moreRecalls = modelsWithMoreRecalls(d.campaigns.length);
  const absent = d.years.filter((y) => !rows.includes(y)).map((y) => y.year);
  const cell = 'px-3 py-2 text-slate-700 whitespace-nowrap';
  const stars = (r: StarRange | null) => <td className={r ? cell : `${cell} text-slate-400`}>{starsText(r)}</td>;

  return (
    <>
      <h2 id="nhtsa-data">
        {label} {anyRated ? 'recalls, complaints and crash-test ratings' : 'recalls and complaints'} ({first}–{last})
      </h2>
      <p>
        As of {formatRevised(MODEL_NHTSA_RETRIEVED)}, NHTSA lists <strong>{none(d.campaigns.length, 'recall campaign')}</strong> and{' '}
        <strong>{none(d.complaintsTotal, 'owner complaint')}</strong> for {first}–{last} {label} models.{' '}
        {moreRecalls === 0 ? 'No other model' : `${moreRecalls} of the ${RECALL_SUMMARY.models} models`} we track{' '}
        {moreRecalls > 1 ? 'have' : 'has'} more recalls (see the <Link href={RECALL_RANKING_PATH}>most recalled cars</Link>).{' '}
        {overall ? (
          <>In its 5-Star Safety Ratings, the versions NHTSA rated for {yearsText(overall.years)} received <strong>{overallPhrase(overall.range)}</strong>.</>
        ) : anyRated ? (
          <>NHTSA rated some versions in individual crash tests but gave them no overall rating.</>
        ) : (
          <>NHTSA&apos;s 5-Star Safety Ratings list no rated {label} for these years.</>
        )}{' '}
        {top && (
          <>In owner complaints, the most-named component category is <strong>&ldquo;{top.component}&rdquo;</strong> ({plural(top.count, 'complaint')}).</>
        )}{' '}
        To see whether one car still has an open recall, enter its VIN at{' '}
        <a href={SRC.nhtsaRecalls.href} {...ext}>nhtsa.gov/recalls</a>.
      </p>

      {rows.length > 0 && (
        <div className="not-prose overflow-x-auto my-6">
          <table className="w-full text-sm border border-slate-200 rounded-xl overflow-hidden">
            <caption className="sr-only">
              NHTSA {anyRated ? 'crash-test ratings, ' : ''}recall campaigns and owner complaints for the {label}, by model year
            </caption>
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-semibold">Model year</th>
                {anyRated && (
                  <>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Overall rating</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Frontal crash</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Side crash</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Rollover</th>
                  </>
                )}
                <th scope="col" className="px-3 py-2.5 font-semibold">Recall campaigns</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Owner complaints</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((y) => (
                <tr key={y.year} className="border-t border-slate-100">
                  <th scope="row" className="px-3 py-2 font-semibold text-slate-900 text-left">{y.year}</th>
                  {anyRated && (
                    <>
                      {stars(y.overall)}
                      {stars(y.front)}
                      {stars(y.side)}
                      {stars(y.rollover)}
                    </>
                  )}
                  <td className={cell}>{y.recalls === null ? '—' : fmt(y.recalls)}</td>
                  <td className={cell}>{y.complaints === null ? '—' : fmt(y.complaints)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm text-slate-500">
        {anyRated &&
          `Stars are NHTSA's 5-Star Safety Ratings: 5 is the highest rating and 1 the lowest. A range such as 4–5 stars means the versions NHTSA rated that year (body style, drive or powertrain) scored differently, and “Not rated” means NHTSA lists no such rating for them. NHTSA says frontal and overall ratings can only be compared with vehicles of the same class within 250 pounds of each other. `}
        A recall campaign can cover several model years, so the yearly counts can add up to more than the total.
        {anyNull && ` A dash means NHTSA's recall and complaint lists have no ${label} name for that year.`}
        {absent.length > 0 && ` NHTSA lists no ${label} data for ${yearsText(absent)}.`}
      </p>

      {d.complaintAreas.length > 0 && (
        <>
          <h3>What {label} owners report most</h3>
          <p>
            The components named most often in the {fmt(d.complaintsTotal)} complaints owners filed with NHTSA about{' '}
            {first}–{last} models. NHTSA reviews complaints for patterns, but each one is an owner&apos;s report, not a
            confirmed defect; one complaint can name several components, and models with more cars on the road collect
            more complaints, so a count is not a rate.
          </p>
          <ul>
            {d.complaintAreas.map((a) => (
              <li key={a.component}>
                <strong>{a.component}</strong> — {plural(a.count, 'complaint')}
              </li>
            ))}
          </ul>
        </>
      )}

      {d.campaigns.length > 0 && (
        <>
          <h3>{label} recall campaigns, newest first</h3>
          <p>
            Each campaign covers the model years listed with it, though not necessarily every car built in them, and many
            cars have already been repaired. The maker must fix a safety recall free of charge (
            <a href={SRC.recallFree.href} {...ext}>49 U.S.C. § 30120</a>), but no federal law generally stops someone from
            selling a used car with an open recall — so check the VIN before you buy.
          </p>
          {[d.campaigns.slice(0, VISIBLE_CAMPAIGNS), d.campaigns.slice(VISIBLE_CAMPAIGNS)].map((list, part) => {
            if (!list.length) return null;
            const items = (
              <ul>
                {list.map((c) => (
                  <li key={c.id}>
                    <strong>{c.date ? formatRevised(c.date) : 'Date not listed'}</strong> — {c.component || 'Component not listed'}
                    {' · '}
                    {yearsText(c.years)} {c.years.length === 1 ? 'model' : 'models'} · campaign <span className="font-mono">{c.id}</span>
                    {c.by && <> · filed by {c.by}</>}
                    {c.overTheAir && <> · remedy: over-the-air software update</>}
                    {c.doNotDrive && <strong className="text-red-700"> · NHTSA warning: do not drive until repaired</strong>}
                    {c.parkOutside && <strong className="text-amber-700"> · NHTSA warning: park outside until repaired</strong>}
                  </li>
                ))}
              </ul>
            );
            return part === 0 ? (
              <div key={part}>{items}</div>
            ) : (
              <details key={part} className="my-4">
                <summary className="cursor-pointer text-sm font-semibold text-blue-700 hover:text-blue-800">
                  Show {plural(list.length, 'older campaign')}
                </summary>
                {items}
              </details>
            );
          })}
        </>
      )}

      <p className="text-sm text-slate-500">
        Sources: NHTSA&apos;s <a href={SRC.nhtsaRatings.href} {...ext}>5-Star Safety Ratings</a>, recall and complaint data
        through its <a href={SRC.nhtsaApis.href} {...ext}>public APIs</a>, retrieved {formatRevised(MODEL_NHTSA_RETRIEVED)}.{' '}
        {d.names.length > 1
          ? `NHTSA files one model under several names, so these figures cover every ${first}–${last} name we matched to the ${label}: ${d.names.join(', ')}.`
          : d.names.length === 1
            ? `These figures cover NHTSA's records for the name “${d.names[0]}”.`
            : ''}{' '}
        Report a safety problem to NHTSA at{' '}
        <a href={SRC.nhtsaComplaints.href} {...ext}>nhtsa.gov/report-a-safety-problem</a>.
      </p>
    </>
  );
}

export default async function ModelVinCheckPage({
  params,
}: {
  params: Promise<{ brand: string; model: string }>;
}) {
  const { brand, model } = await params;
  const b = getBrand(brand);
  const make = getStickerMake(brand);
  const found = getStickerModel(brand, model);
  if (!b || !make || !found) notFound();

  const label = `${b.name} ${found.model.name}`;
  const url = `${SITE_URL}/vin-check/${brand}/${model}`;
  const siblings = make.models.filter((m) => m.slug !== found.model.slug);
  const sample = sampleForVehicle(b.name, found.model.name);
  const raw = modelNhtsa(brand, model);
  const d = hasNhtsaContent(raw) ? raw : null;
  const { first, last } = MODEL_NHTSA_YEARS;
  const retrieved = formatRevised(MODEL_NHTSA_RETRIEVED);

  // FAQ answers come from the same data the page shows (and feed FAQPage JSON-LD).
  const faq: { q: string; a: string }[] = [];
  if (d) {
    const newest = d.campaigns[0];
    faq.push({
      q: `How many recalls does the ${label} have?`,
      a: newest
        ? `NHTSA lists ${plural(d.campaigns.length, 'recall campaign')} for ${first}–${last} ${label} models (data retrieved ${retrieved}). The newest, campaign ${newest.id}${newest.date ? `, reported ${formatRevised(newest.date)},` : ''} ${newest.component ? `is filed under “${newest.component}”` : 'has no component listed'}. A campaign doesn't cover every car, and many have been repaired — enter the VIN at nhtsa.gov/recalls to see one car's open recalls.`
        : `NHTSA lists no recall campaigns for ${first}–${last} ${label} models as of ${retrieved}. Recalls can be added at any time, so check a specific car's VIN at nhtsa.gov/recalls before you buy.`,
    });
    const overall = overallSummary(d);
    if (overall) {
      faq.push({
        q: `What safety rating did NHTSA give the ${label}?`,
        a: `In NHTSA's 5-Star Safety Ratings, the ${label} versions it rated for ${yearsText(overall.years)} received ${overallPhrase(overall.range)}. Ratings differ by model year and version (body style, drive, powertrain), and NHTSA doesn't rate every version — the table on this page shows the frontal, side and rollover ratings for each year, and nhtsa.gov/ratings has each version's results.`,
      });
    }
    if (d.complaintAreas.length) {
      const named = d.complaintAreas.slice(0, 3).map((a) => `“${a.component}”`);
      const list = named.length < 3 ? named.join(' and ') : `${named[0]}, ${named[1]} and ${named[2]}`;
      faq.push({
        q: `What do ${label} owners complain about most?`,
        a: `Of the ${fmt(d.complaintsTotal)} complaints owners filed with NHTSA about ${first}–${last} ${label} models, the component categories named most often are ${list}. Complaints are unverified owner reports and one can name several components, so treat them as a guide to what to inspect on a test drive, not as proven defects.`,
      });
    }
  }
  faq.push(
    { q: `Is the ${label} VIN check free?`, a: `You get a free preview of the ${label}'s identity — year, make, model, and VIN validation. The full history report (title brands, theft check, liens, odometer readings) is a paid unlock.` },
    { q: `What should I check on a used ${label}?`, a: `Confirm the title is clean in every state, the odometer readings only go up, there are no open liens or theft records, and any recalls were repaired — NHTSA's recall search shows open recalls by VIN. ${b.watchFor}` },
    { q: `Can I check ${an(label)} ${label} by license plate?`, a: `Not yet — license-plate search is launching soon. For now, enter the 17-character VIN; it's on the windshield, the driver-side door jamb, and the title or registration.` },
  );

  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': url,
      name: modelTitle(label, d),
      url,
      description: modelDescription(label, d),
      isPartOf: { '@id': `${SITE_URL}/#website` },
      about: { '@type': 'Brand', name: b.name },
      ...(d
        ? {
            dateModified: MODEL_NHTSA_RETRIEVED,
            citation: [SRC.nhtsaRatings.href, SRC.nhtsaRecalls.href, SRC.nhtsaApis.href],
          }
        : {}),
    },
    breadcrumbLd([
      { name: 'Home', url: SITE_URL },
      { name: 'VIN Check by Brand', url: `${SITE_URL}/vin-check` },
      { name: b.name, url: `${SITE_URL}/vin-check/${brand}` },
      { name: found.model.name, url },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: `${label} Vehicle History Report`,
      serviceType: `${label} VIN check`,
      provider: { '@id': `${SITE_URL}/#organization` },
      areaServed: { '@type': 'Country', name: 'United States' },
    },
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
              <li><Link href="/vin-check" className="hover:text-white">VIN check</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href={`/vin-check/${brand}`} className="hover:text-white">{b.name}</Link></li>
              <li aria-hidden="true">/</li>
              <li className="text-blue-100 font-medium">{found.model.name}</li>
            </ol>
          </nav>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-5 leading-tight">
            {label} <span className="bg-gradient-to-r from-blue-400 to-sky-300 bg-clip-text text-transparent">VIN check</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-300 mb-8 max-w-2xl mx-auto">
            Decode any {label} VIN and check title brands, salvage &amp; flood history, theft, liens, recalls, and odometer readings.
          </p>
          <SearchForm />
          <p className="mt-5 text-sm text-slate-400">Free preview · Full report online · All 50 states</p>
        </div>
      </section>

      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 prose-content">
        {d && <NhtsaSection label={label} d={d} />}

        <h2>Checking a used {label}</h2>
        <p>
          Used {label}s come in every condition — from clean, well-kept examples to cars hiding a branded title or an
          odometer problem. Before you commit, decode the VIN to confirm the car is genuinely {an(label)} {label}, then pull
          its history to see what happened to this specific vehicle.
        </p>

        <h2>What to watch for on {an(b.name)} {b.name}</h2>
        <p>{b.watchFor} Beyond the mechanicals, the records that matter most are the ones a buyer cannot see at a glance: a <strong>salvage or flood title</strong> applied in another state, an <strong>open lien</strong>, an <strong>odometer rollback</strong>, or a <strong>theft record</strong>.</p>

        <h2>What is included in {an(label)} {label} report</h2>
        <ul>
          <li><strong>Title &amp; brand history</strong> — salvage, rebuilt, junk, and flood titles across all 50 states (<a href={SRC.nmvtis.href} target="_blank" rel="noopener noreferrer">NMVTIS</a>).</li>
          <li><strong>Damage &amp; total loss</strong> — total-loss and salvage records, plus damage and photos from salvage-auction listings, when on file.</li>
          <li><strong>Theft check</strong> — theft and impound records for the VIN, when on file.</li>
          <li><strong>Lien check</strong> — lien records reported for the VIN, with the lender and date when known.</li>
          <li><strong>Odometer readings</strong> — reported mileage by date, so you can see whether a reading goes backwards.</li>
          <li><strong>Recalls &amp; specs</strong> — NHTSA recall campaigns for the make, model, and year, where available, plus the decoded {label} specs.</li>
        </ul>
        {sample && (
          <p>To see one first, open our <Link href={`/report/${sample.vin}`}>sample report of a {sample.title}</Link> (made-up data).</p>
        )}

        <h2>How to check {an(label)} {label} VIN</h2>
        <ol>
          <li>Find the 17-character VIN on the windshield, driver-side door jamb, title, or registration.</li>
          <li>Enter the VIN in the search box above.</li>
          <li>Review the free preview, then unlock the full {label} history report.</li>
        </ol>

        <p>
          Window-sticker lookup by VIN is launching soon — see what a{' '}
          <Link href={`/window-sticker/${brand}/${model}`}>{label} window sticker</Link> shows, or check{' '}
          <Link href={`/vin-check/${brand}`}>other {b.name} models</Link>.
        </p>
      </article>

      {/* Feature cards */}
      <section className="bg-white py-14 px-4 sm:px-6 lg:px-8 border-y border-slate-100">
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: AlertTriangle, c: 'text-amber-600 bg-amber-50', t: 'Title brands', d: `Salvage, rebuilt & flood ${b.name} titles.` },
            { icon: ShieldCheck, c: 'text-emerald-600 bg-emerald-50', t: 'Theft check', d: 'Theft and impound records on file.' },
            { icon: Gauge, c: 'text-blue-600 bg-blue-50', t: 'Odometer', d: 'Reported readings by date.' },
            { icon: FileText, c: 'text-violet-600 bg-violet-50', t: 'Liens & recalls', d: `Lien records + ${found.model.name} recalls.` },
          ].map(({ icon: Icon, c, t, d: text }) => (
            <div key={t} className="bg-slate-50 rounded-2xl border border-slate-100 p-6">
              <span className={`inline-flex w-11 h-11 rounded-xl items-center justify-center mb-4 ${c}`}>
                <Icon className="w-5 h-5" aria-hidden="true" />
              </span>
              <h3 className="font-bold text-slate-900 mb-1">{t}</h3>
              <p className="text-sm text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <h2 className="text-2xl font-extrabold text-slate-900 mb-8">{label} VIN check — FAQ</h2>
        <div className="space-y-3">
          {faq.map(({ q, a }) => (
            <details key={q} className="group bg-white rounded-2xl border border-slate-100 open:shadow-md transition-all">
              <summary className="flex items-center justify-between cursor-pointer list-none px-6 py-4 font-bold text-slate-900">
                {q}
                <span className="ml-4 text-blue-600 transition-transform group-open:rotate-45 text-xl leading-none" aria-hidden="true">+</span>
              </summary>
              <p className="px-6 pb-5 text-slate-500 leading-relaxed">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Sibling models */}
      <section className="bg-white border-t border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-extrabold text-slate-900 mb-6">Other {b.name} models</h2>
          <div className="flex flex-wrap gap-2.5">
            {siblings.map((m) => (
              <Link
                key={m.slug}
                href={`/vin-check/${brand}/${m.slug}`}
                className="text-sm font-medium bg-slate-50 border border-slate-200 hover:border-blue-300 hover:text-blue-600 text-slate-600 px-4 py-2 rounded-full transition-colors"
              >
                {b.name} {m.name}
              </Link>
            ))}
            <Link href={`/vin-check/${brand}`} className="text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-full transition-colors">
              All {b.name} models →
            </Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gradient-to-br from-blue-700 to-blue-900 py-14 px-4 text-center">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">Run your {label} VIN now</h2>
        <p className="text-blue-100 mb-6">Free preview · full report online right after checkout.</p>
        <Link href="/#vin-search" className="inline-flex items-center gap-2 bg-white text-blue-700 font-bold px-7 py-3.5 rounded-full hover:scale-105 active:scale-100 transition-transform">
          <Search className="w-4 h-4" aria-hidden="true" /> Check {an(label)} {label} VIN
        </Link>
      </section>
    </main>
  );
}
