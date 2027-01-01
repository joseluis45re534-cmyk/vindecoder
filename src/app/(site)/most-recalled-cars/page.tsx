import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { getBrand } from '@/lib/brands';
import { getModel } from '@/lib/model-catalogue';
import { pageMetadata } from '@/lib/seo';
import { SITE_URL, SITE_NAME, formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { count, percent, plural, shortDate, yearsText } from '@/lib/wording';
import { RECALLS_BY_BRAND } from '@/lib/brand-model-recalls';
import { MODEL_NHTSA_RETRIEVED } from '@/lib/model-nhtsa-stats';
import { MODEL_OLDER_RETRIEVED, MODEL_OLDER_YEARS } from '@/lib/model-older-stats';
import {
  DO_NOT_DRIVE, DO_NOT_DRIVE_OLDER, MOST_RECALLED, MOST_RECALLED_OLDER, MOST_RECALLED_YEARS, PARK_OUTSIDE, PARK_OUTSIDE_OLDER, RECALL_COMPANIES, RECALL_COMPANIES_SINCE,
  RECALL_COMPANIES_THROUGH, RECALL_DATA_FILE, RECALL_PARTS, RECALL_RANKING_BUILT, RECALL_SUMMARY, STILL_NEEDED,
  type RankedModel, type RecallModel, type WarnedCampaign,
} from '@/lib/recall-ranking';
import {
  ALL_RECALL_YEARS, FEWEST_RECALLS_ANSWER, MOST_RECALLED_ANSWER, MOST_RECALLED_COMPANY_ANSWER, MOST_RECALLED_OLDER_ANSWER,
  OLDER_YEARS, RECALL_BRANDS, RECALL_RANKING_PATH, RECALL_YEARS, REPAIRED_BY_AGE_ANSWER, REPAIRED_HERE_ANSWER, millions,
  recallModelName, recallModelPath,
} from '@/lib/recall-facts';
import JsonLd from '@/components/JsonLd';
import SearchForm from '@/components/SearchForm';
import QuickAnswer from '@/components/QuickAnswer';
import VinBox from '@/components/VinBox';
import { RelatedPosts } from '@/components/RelatedPosts';
import { MoreLists } from '@/components/problems/MoreLists';
import { Bar, Table, Unbroken, cell, ext, head } from '@/components/problems/Table';
import { breadcrumbLd, datasetLd, faqPageLd, itemListLd } from '@/lib/structured-data';

export const runtime = 'edge';

// A ranking by number of recalls, from NHTSA's records. All figures are generated
// (scripts/fetch-model-nhtsa.mjs, then scripts/build-recall-ranking.mjs), and the
// texts take them from there. The count is not a rate and no verdict on a car: keep
// words like "worst", "unsafe" or "unreliable" out of this page.

const PATH = `${SITE_URL}${RECALL_RANKING_PATH}`;
const top = MOST_RECALLED[0];
const topName = recallModelName(top);
const year1 = MOST_RECALLED_YEARS[0];
const sprinter = MOST_RECALLED_OLDER.some((m) => m.model === 'sprinter');

export const metadata: Metadata = pageMetadata({
  title: `Most Recalled Cars: ${ALL_RECALL_YEARS} Models Ranked`,
  description: `The ${topName} leads with ${top.recalls} recalls for ${RECALL_YEARS} models. See the ranking, the cars of ${OLDER_YEARS}, do-not-drive warnings and the count by car company.`,
  path: RECALL_RANKING_PATH,
  type: 'article',
});

/** Every model we track, brands from A to Z, within a brand the most recalls first. */
const ALL_MODELS = Object.entries(RECALLS_BY_BRAND)
  .map(([brand, models]) => ({
    brand,
    name: getBrand(brand)?.name ?? brand,
    models: models.map((m) => ({ ...m, name: getModel(brand, m.model)?.model.name ?? m.model })),
  }))
  .sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));

const SOURCES = [SRC.nhtsaRecallList, SRC.nhtsaApis, SRC.nhtsaRecalls, SRC.recallRates, SRC.recallFree];

const faq = [
  { q: 'What car has the most recalls?', a: MOST_RECALLED_ANSWER },
  { q: `Which ${OLDER_YEARS} cars have the most recalls?`, a: `${MOST_RECALLED_OLDER_ANSWER} A model sold in all ten years has had more chances to be recalled than one that came out later.` },
  { q: 'Which car company has the most recalls?', a: `${MOST_RECALLED_COMPANY_ANSWER} These are counts of recalls, not of cars.` },
  {
    q: 'Which cars have the fewest recalls?',
    a: `${FEWEST_RECALLS_ANSWER} We only compare models NHTSA lists for all five model years. No recall doesn't mean no problems, and new recalls can be added at any time.`,
  },
  { q: 'How many recalled cars get repaired?', a: `${REPAIRED_BY_AGE_ANSWER} ${REPAIRED_HERE_ANSWER}` },
  {
    q: 'Should I avoid a car with many recalls?',
    a: "Not because of the number alone. What counts is whether the recalls on the car in front of you were repaired. Enter its VIN at nhtsa.gov/recalls, which is free, and ask the seller for the repair paperwork.",
  },
  {
    q: 'Are recall repairs free?',
    a: 'Yes, for most cars. The maker must fix a safety recall free of charge unless the first buyer bought the car more than 15 years before the recall notice. It does not matter whether you are the first owner.',
  },
  {
    q: 'Can someone sell a used car with an open recall?',
    a: 'Generally, yes. Federal law stops dealers from delivering a new car with an open recall, and large rental companies from renting or selling one. No federal law generally stops a dealer or private seller from selling a used car with an open recall, though a state can have its own rules.',
  },
];

const ModelLink = ({ m }: { m: RecallModel }) => (
  <Link href={recallModelPath(m)} prefetch={false} className="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900">
    <Unbroken text={recallModelName(m)} />
  </Link>
);

const NhtsaNumber = ({ id }: { id: string }) => (
  <a
    href={`https://www.nhtsa.gov/recalls?nhtsaId=${id}`}
    {...ext}
    className="block py-1 font-mono text-xs text-blue-700 underline underline-offset-2 hover:text-blue-900"
  >
    {id}
  </a>
);

/** The cars of one recall, one per line. */
const Cars = ({ cars, max = cars.length }: { cars: WarnedCampaign['cars']; max?: number }) => (
  <ul className="space-y-1">
    {cars.slice(0, max).map((m) => (
      <li key={recallModelPath(m)}>
        <ModelLink m={m} /> <span className="whitespace-nowrap">{yearsText(m.years)}</span>
      </li>
    ))}
    {cars.length > max && <li className="text-slate-600">and {plural(cars.length - max, 'more model')}</li>}
  </ul>
);

/** Models by number of recalls, the first one with the full bar. */
function RankingTable({ list, caption }: { list: RankedModel[]; caption: string }) {
  return (
    <Table
      caption={caption}
      columns={
        <>
          <th scope="col" className={`${head} pr-0`}><span aria-hidden="true">#</span><span className="sr-only">Place</span></th>
          <th scope="col" className={head}>Model</th>
          <th scope="col" className={head}>Recalls</th>
          <th scope="col" className={head}>Peak year</th>
          <th scope="col" className={`${head} hidden sm:table-cell`}>Part recalled most</th>
        </>
      }
    >
      {list.map((m) => (
        <tr key={recallModelPath(m)} className="border-t border-slate-100">
          <td className={`${cell} pr-0 text-slate-500 tabular-nums`}>{m.rank}</td>
          <th scope="row" className={`${cell} text-left font-normal`}><ModelLink m={m} /></th>
          <td className={`${cell} w-20 sm:w-32`}><Bar value={m.recalls} max={list[0].recalls} /></td>
          <td className={cell}>
            <span className="whitespace-nowrap">{yearsText(m.peak.years)}</span>
            {m.peak.years.length > 1 ? ' ' : '\u00a0'}
            <span className="whitespace-nowrap">({m.peak.recalls}{m.peak.years.length > 1 && ' each'})</span>
          </td>
          <td className={`${cell} hidden sm:table-cell`}>
            {m.part ? `${m.part.name} (${m.part.recalls})` : <span className="text-slate-500">No part stands out</span>}
          </td>
        </tr>
      ))}
    </Table>
  );
}

function WarningTable({ list, caption }: { list: WarnedCampaign[]; caption: string }) {
  return (
    <Table
      caption={caption}
      columns={
        <>
          <th scope="col" className={head}>Cars</th>
          <th scope="col" className={head}>What is wrong</th>
          <th scope="col" className={head}>Reported</th>
        </>
      }
    >
      {list.map((c) => (
        <tr key={c.id} className="border-t border-slate-100">
          <td className={cell}>
            <Cars cars={c.cars} />
          </td>
          <td className={cell}>
            <span className="font-semibold text-slate-900">{c.part}</span>
            <span className="mt-0.5 block min-w-48">{c.fault}</span>
          </td>
          <td className={cell}>
            <time dateTime={c.date} className="whitespace-nowrap">{shortDate(c.date)}</time>
            <NhtsaNumber id={c.id} />
            {c.repaired !== undefined && <span className="whitespace-nowrap text-xs">{percent(c.repaired)} repaired</span>}
          </td>
        </tr>
      ))}
    </Table>
  );
}

export default function MostRecalledCarsPage() {
  const h1 = `Most recalled cars: ${ALL_RECALL_YEARS} models`;
  const { smallest, middle, largest, names } = RECALL_SUMMARY.top;
  const { software } = RECALL_SUMMARY;
  const mostYears = MOST_RECALLED_YEARS[0].recalls;
  const [firstYear, lastYear] = RECALL_YEARS.split('–');
  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: h1,
      description: metadata.description,
      dateModified: RECALL_RANKING_BUILT,
      author: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      publisher: { '@type': 'Organization', name: SITE_NAME, logo: { '@type': 'ImageObject', url: `${SITE_URL}/icon-512.png` } },
      mainEntityOfPage: { '@type': 'WebPage', '@id': PATH },
      citation: SOURCES.map((s) => s.href),
    },
    breadcrumbLd([
      { name: 'Home', url: SITE_URL },
      { name: 'Problems', url: `${SITE_URL}/problems` },
      { name: 'Most recalled cars', url: PATH },
    ]),
    itemListLd({ name: `The ${MOST_RECALLED.length} most recalled ${RECALL_YEARS} models`, items: MOST_RECALLED.map((m) => ({ name: recallModelName(m), url: `${SITE_URL}${recallModelPath(m)}` })) }),
    datasetLd({
      name: `NHTSA recalls and owner complaints by car model and model year, ${ALL_RECALL_YEARS}`,
      description:
        `How many recalls and owner complaints NHTSA lists for each model year of ${RECALL_SUMMARY.models} popular cars, SUVs, trucks and vans in the ` +
        `United States, model years ${ALL_RECALL_YEARS}. Every version of a model counts with it. Counts are not rates: they don't take into account how ` +
        `many cars were sold, and complaints are owners' reports that NHTSA has not confirmed. Each complaint counts only for the car its owner ` +
        `named. To compare cars of the same age, one column counts only the complaints filed by the end of the second year after the model year.`,
      url: PATH,
      file: `${SITE_URL}${RECALL_DATA_FILE}`,
      years: `${MODEL_OLDER_YEARS.first}/${lastYear}`,
      columns: ['Recalls', 'Owner complaints', 'Owner complaints in the first three years', 'Part named most in complaints'],
      basedOn: [SRC.nhtsaRecallList.href, SRC.nhtsaApis.href],
      modified: RECALL_RANKING_BUILT,
    }),
    faqPageLd(faq),
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={schema} />

      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 pt-12 sm:pt-16 pb-16 px-4 sm:px-6 lg:px-8">
        <div aria-hidden="true" className="animate-float pointer-events-none absolute -top-40 left-1/2 w-[600px] h-[400px] rounded-full bg-blue-600/20 blur-3xl" />
        <div className="relative max-w-3xl mx-auto text-center">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center justify-center gap-1.5 text-xs sm:text-sm text-blue-200/70">
              <li><Link href="/" className="hover:text-white">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href="/problems" className="hover:text-white">Problems</Link></li>
              <li aria-hidden="true">/</li>
              <li className="text-blue-100 font-medium">Most recalled cars</li>
            </ol>
          </nav>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-5 leading-tight">{h1}</h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto">
            Which models were recalled most often, which model years stand out, and how to check one car before you buy it.
          </p>
        </div>
      </section>

      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <QuickAnswer updated={RECALL_RANKING_BUILT} from="NHTSA's records">{MOST_RECALLED_ANSWER}</QuickAnswer>

        <VinBox className="my-8" />

        <div className="prose-content">
          <h2>The {MOST_RECALLED.length} most recalled {RECALL_YEARS} models</h2>
          <p>
            Each number counts the recalls that cover at least one {RECALL_YEARS} model year of that model. Models with the same
            number share a place. The peak year is the model year with the most recalls, with its own count in brackets. Each link
            leads to the model&apos;s page, which lists every recall.
          </p>
        </div>
        <RankingTable list={MOST_RECALLED} caption={`The ${MOST_RECALLED.length} models with the most NHTSA recalls for ${RECALL_YEARS} model years`} />
        <details className="my-6 bg-white border border-slate-200 rounded-xl">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-blue-700 hover:text-blue-900">
            Your model isn&apos;t here? Show all {RECALL_SUMMARY.models} models by brand
          </summary>
          <dl className="px-4 pb-2 text-sm text-slate-600 [&_a]:font-semibold [&_a]:text-blue-700 [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:text-blue-900">
            {ALL_MODELS.map((b) => (
              <div key={b.brand} className="border-t border-slate-100 py-3 sm:grid sm:grid-cols-[8.5rem_1fr] sm:gap-x-4">
                <dt className="py-1"><Link href={`/vin-check/${b.brand}`} prefetch={false}>{b.name}</Link></dt>
                <dd>
                  <ul className="flex flex-wrap gap-x-5">
                    {b.models.map((m) => (
                      <li key={m.model} className="py-1">
                        <Link href={`/vin-check/${b.brand}/${m.model}`} prefetch={false}>{m.name}</Link> {m.recalls ?? `${m.older} (${OLDER_YEARS})`}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </details>

        <div className="prose-content">
          <h2>Which model years have the most recalls?</h2>
          <p>
            The {year1.year} {recallModelName(year1)} is covered by {year1.recalls} recalls, more than any other single model year
            we track. These are the highest counts:
          </p>
        </div>
        <Table
          caption="The single model years with the most NHTSA recalls"
          columns={
            <>
              <th scope="col" className={head}>Model year</th>
              <th scope="col" className={head}>Recalls</th>
            </>
          }
        >
          {MOST_RECALLED_YEARS.map((m) => (
            <tr key={`${recallModelPath(m)}-${m.year}`} className="border-t border-slate-100">
              <th scope="row" className={`${cell} text-left font-normal`}>{m.year} <ModelLink m={m} /></th>
              <td className={`${cell} w-32 sm:w-1/2`}><Bar value={m.recalls} max={mostYears} /></td>
            </tr>
          ))}
        </Table>

        <div className="prose-content">
          <h2 id="older-cars" className="scroll-mt-24">Which older cars have the most recalls?</h2>
          <p>
            {MOST_RECALLED_OLDER_ANSWER} Don&apos;t compare these numbers with the first table: they cover ten model years instead
            of five, and these cars have been on the road longer. A model that came out after {MODEL_OLDER_YEARS.first} has had
            fewer years in which to be recalled.
            {sprinter && " The Sprinter's number covers every size of the van, from the 1500 to the 4500, while pickups such as the Ford F-250 and F-350 count size by size."}
          </p>
        </div>
        <RankingTable list={MOST_RECALLED_OLDER} caption={`The ${MOST_RECALLED_OLDER.length} models with the most NHTSA recalls for ${OLDER_YEARS} model years`} />

        <div className="prose-content">
          <h2>What does a high number mean?</h2>
          <p>It means that the maker had to announce many repairs. It doesn&apos;t tell you that a car is bad:</p>
          <ul>
            <li>
              <strong>It counts recalls, not cars.</strong> The {topName}&apos;s recalls range from {plural(smallest, 'vehicle')} to{' '}
              {millions(largest)}. Half of them cover fewer than {count(Math.ceil(middle / 1000) * 1000)}.
            </li>
            <li>
              <strong>More versions, more recalls.</strong> NHTSA files the {topName} under {names} names, because body styles,
              engines and special versions can have a name of their own. A recall of any of them counts here, even if it
              can&apos;t concern the car you are looking at.
            </li>
            {software && (
              <li>
                <strong>Some repairs are software.</strong> NHTSA marks {software.updates} of the {recallModelName(software)}&apos;s{' '}
                {software.recalls} recalls as fixed by an update sent to the car, without a visit to a dealer.
              </li>
            )}
            <li>
              <strong>Newer cars have had less time.</strong> A {firstYear} model has been on the road for years longer than a{' '}
              {lastYear} one, so more recalls have had time to come up.
            </li>
          </ul>

          <h2>Cars NHTSA says not to drive until they are repaired</h2>
          <p>
            {DO_NOT_DRIVE.length} of the recalls of {RECALL_YEARS} models come with a special warning: park the car and don&apos;t drive it until
            it is repaired. If you are looking at one of these, check the VIN before you drive it home. A recall often covers only
            some of the cars built in those years. Each number links to the recall on NHTSA&apos;s site, and below it stands how many
            of the vehicles were repaired, as far as the maker has reported it.
          </p>
        </div>
        <WarningTable list={DO_NOT_DRIVE} caption={`Recalls of ${RECALL_YEARS} models with a do-not-drive warning, newest first`} />
        {DO_NOT_DRIVE_OLDER.length > 0 && (
          <details className="my-6 bg-white border border-slate-200 rounded-xl">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-blue-700 hover:text-blue-900">
              Show {plural(DO_NOT_DRIVE_OLDER.length, 'recall')} of {OLDER_YEARS} models with the same warning
            </summary>
            <div className="px-4">
              <WarningTable list={DO_NOT_DRIVE_OLDER} caption={`Recalls of ${OLDER_YEARS} models with a do-not-drive warning, newest first`} />
            </div>
          </details>
        )}
        <details className="my-6 bg-white border border-slate-200 rounded-xl">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-blue-700 hover:text-blue-900">
            Show {plural(PARK_OUTSIDE.length, 'recall')} with a &ldquo;park outside&rdquo; warning (fire risk)
          </summary>
          <div className="px-4">
            <p className="text-sm text-slate-600">
              NHTSA advises owners to park these cars outside and away from buildings until they are repaired, because they can
              catch fire while parked.
            </p>
            <WarningTable list={PARK_OUTSIDE} caption={`Recalls of ${RECALL_YEARS} models with a park-outside warning, newest first`} />
          </div>
        </details>
        {PARK_OUTSIDE_OLDER.length > 0 && (
          <details className="my-6 bg-white border border-slate-200 rounded-xl">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-blue-700 hover:text-blue-900">
              Show {plural(PARK_OUTSIDE_OLDER.length, 'recall')} of {OLDER_YEARS} models with the same &ldquo;park outside&rdquo; warning
            </summary>
            <div className="px-4">
              <WarningTable list={PARK_OUTSIDE_OLDER} caption={`Recalls of ${OLDER_YEARS} models with a park-outside warning, newest first`} />
            </div>
          </details>
        )}

        <div className="prose-content">
          <h2 id="repaired">How many recalled cars were repaired?</h2>
          <p>
            {REPAIRED_BY_AGE_ANSWER} As cars age, they change owners and go to the maker&apos;s dealers less often, says{' '}
            <a href={SRC.recallRates.href} {...ext}>NHTSA&apos;s report</a>.
          </p>
          <p>The cars on this page are newer, and more of them were repaired. {REPAIRED_HERE_ANSWER} These are the largest of them:</p>
        </div>
        <Table
          caption={`The largest recalls of ${RECALL_YEARS} models with fewer than three in four vehicles repaired`}
          columns={
            <>
              <th scope="col" className={head}>Cars</th>
              <th scope="col" className={head}>Repaired</th>
              <th scope="col" className={head}>What is wrong</th>
            </>
          }
        >
          {STILL_NEEDED.map((c) => (
            <tr key={c.id} className="border-t border-slate-100">
              <td className={cell}><Cars cars={c.cars} max={3} /></td>
              <td className={cell}>
                <strong className="text-slate-900">{percent(c.repaired)}</strong>
                <span className="block text-xs">of {plural(c.vehicles, 'vehicle')}</span>
                <NhtsaNumber id={c.id} />
              </td>
              <td className={cell}>
                <span className="font-semibold text-slate-900">{c.part}</span>
                <span className="mt-0.5 block min-w-48">{c.fault}</span>
              </td>
            </tr>
          ))}
        </Table>
        <p className="text-sm text-slate-500 mb-8">
          The share is for the whole recall, with every model in it, as the maker last reported it to NHTSA. Don&apos;t compare car
          makers by it: NHTSA says that late parts and causes it can&apos;t measure play a role.
        </p>

        <div className="prose-content">
          <h2>Which car company has the most recalls?</h2>
          <p>
            {MOST_RECALLED_COMPANY_ANSWER} The order changes when you count vehicles instead: a company with few recalls can still
            have called back millions of cars.
          </p>
        </div>
        <Table
          caption={`Vehicle recalls filed with NHTSA from January ${RECALL_COMPANIES_SINCE} through ${formatRevised(RECALL_COMPANIES_THROUGH)}, by company`}
          columns={
            <>
              <th scope="col" className={head}>Company</th>
              <th scope="col" className={head}>Recalls</th>
              <th scope="col" className={head}>Vehicles covered</th>
              <th scope="col" className={`${head} hidden sm:table-cell`}>Most in one year</th>
            </>
          }
        >
          {RECALL_COMPANIES.map((c) => (
            <tr key={c.name} className="border-t border-slate-100">
              <th scope="row" className={`${cell} text-left font-normal`}>
                <span className="font-semibold text-slate-900">{c.name}</span>
                {c.brands !== c.name && <span className="block text-xs text-slate-500">{c.brands}</span>}
              </th>
              <td className={`${cell} w-20 sm:w-32`}><Bar value={c.recalls} max={RECALL_COMPANIES[0].recalls} /></td>
              <td className={cell}>{millions(c.vehicles)}</td>
              <td className={`${cell} hidden sm:table-cell`}>{c.peak.recalls} in {c.peak.year}</td>
            </tr>
          ))}
        </Table>
        <p className="text-sm text-slate-500 mb-8">
          Counted from NHTSA&apos;s <a href={SRC.nhtsaRecallList.href} {...ext} className="underline">list of all recalls</a>, by the
          day the company reported them, for every model and model year. A vehicle counts once for each recall it is part of, and
          the company estimates how many are affected.
        </p>

        <div className="prose-content">
          <h2>Which parts are recalled most?</h2>
          <p>
            {count(RECALL_SUMMARY.campaigns)} different recalls cover the {RECALL_YEARS} models we track. These parts are named most often:
          </p>
        </div>
        <Table
          caption={`Parts named most often in recalls of ${RECALL_YEARS} models`}
          columns={
            <>
              <th scope="col" className={head}>Part</th>
              <th scope="col" className={head}>Recalls</th>
            </>
          }
        >
          {RECALL_PARTS.map((p) => (
            <tr key={p.name} className="border-t border-slate-100">
              <th scope="row" className={`${cell} text-left font-normal`}>{p.name}</th>
              <td className={`${cell} w-32 sm:w-1/2`}><Bar value={p.recalls} max={RECALL_PARTS[0].recalls} /></td>
            </tr>
          ))}
        </Table>

        <div className="prose-content">
          <h2>Which cars have the fewest recalls?</h2>
          <p>
            {FEWEST_RECALLS_ANSWER} We only compare models that NHTSA lists for all five model years. A model without recalls can
            still have problems, so have any used car inspected.
          </p>

          <h2>How to check one car for open recalls</h2>
          <ol>
            <li>
              Enter the VIN at <a href={SRC.nhtsaRecalls.href} {...ext}>nhtsa.gov/recalls</a>. It&apos;s free and shows the recalls
              that haven&apos;t been repaired on that car.
            </li>
            <li>
              Know what the search leaves out: recalls that were repaired, most that are over 15 years old, and some small makers. A
              very new recall may not be listed by VIN yet. For an older car, use{' '}
              <Link href="/recalls#makers">the car maker&apos;s own lookup</Link>, too.
            </li>
            <li>
              If a recall is open, ask the seller to have it repaired before you pay. A dealer of that brand does it{' '}
              <a href={SRC.recallFree.href} {...ext}>free of charge</a> for most cars, whoever owns them.
            </li>
            <li>
              Check the rest of the car&apos;s past. A recall search says nothing about a salvage title, theft or a rolled-back
              odometer. Our <Link href="/recalls">recall check</Link> explains what our report shows for the make, model and year.
            </li>
          </ol>

          <h2>How we counted</h2>
          <p>
            We read every recall that the makers of {RECALL_BRANDS} brands reported to NHTSA since January {MODEL_OLDER_YEARS.first - 1},
            and looked up which models and years each one covers. Body styles, trims, hybrids and electric
            versions count with their model. Models sold under a name of their own, such as the Mustang Mach-E or the Bronco Sport,
            don&apos;t. We track {RECALL_SUMMARY.models} popular models, not every car on sale, so a model that is missing here can
            have more recalls. Figures are from {formatRevised(MODEL_NHTSA_RETRIEVED)}
            {String(MODEL_OLDER_RETRIEVED) !== MODEL_NHTSA_RETRIEVED && ` (${OLDER_YEARS} models: ${formatRevised(MODEL_OLDER_RETRIEVED)})`}, and NHTSA
            can add a recall at any time.
          </p>
          <p>
            For owner complaints, we count each one only for the car its owner named. A search by name alone counts too many: asked
            for the 2016 Chevrolet Impala Limited on January 1, 2027, NHTSA&apos;s data service answered with 777 complaints, all of
            them about the Malibu.
          </p>

          <h2 id="data" className="scroll-mt-24">Download the figures</h2>
          <p>
            <a href={RECALL_DATA_FILE} download>Recalls and owner complaints by model and model year, {ALL_RECALL_YEARS} (CSV)</a>:
            one row for each model year, {count(RECALL_SUMMARY.rows)} in all. You can open it in Excel or Google Sheets. A recall
            counts in every model year it covers, so don&apos;t add the years of a model together. Complaints are owners&apos; reports,
            not confirmed defects, and a model that sells well collects more of them. Old cars have had more time to collect them, so
            one column counts only those filed by the end of the second year after the model year.
          </p>
          <p>
            You are welcome to use and quote these figures. Please name CarVinLookup and link to this page, so that readers can see
            how they were counted.
          </p>

          <h2>Sources</h2>
          <ul>
            {SOURCES.map((s) => (
              <li key={s.href}>
                <a href={s.href} {...ext}>{s.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </article>

      <RelatedPosts path={RECALL_RANKING_PATH} className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pb-14" />
      <MoreLists current={RECALL_RANKING_PATH} className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pb-14" />

      <section className="bg-white border-y border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-extrabold text-slate-900 mb-8">Most recalled cars — FAQ</h2>
          <div className="space-y-3">
            {faq.map(({ q, a }) => (
              <details key={q} className="group bg-slate-50 rounded-2xl border border-slate-100 open:bg-white open:shadow-md transition-all">
                <summary className="flex items-center justify-between cursor-pointer list-none px-6 py-4 font-bold text-slate-900">
                  {q}
                  <span className="ml-4 text-blue-600 transition-transform group-open:rotate-45 text-xl leading-none" aria-hidden="true">+</span>
                </summary>
                <p className="px-6 pb-5 text-slate-600 leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-gradient-to-br from-blue-700 to-blue-900 py-14 px-4 text-center">
        <ShieldAlert className="w-8 h-8 text-blue-200 mx-auto mb-3" aria-hidden="true" />
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">Check the VIN before you buy</h2>
        <p className="text-blue-100 mb-6">Free preview · title, theft, lien &amp; odometer history.</p>
        <SearchForm />
      </section>
    </main>
  );
}
