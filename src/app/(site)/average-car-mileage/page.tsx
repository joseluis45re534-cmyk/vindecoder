import type { ReactNode } from 'react';
import Link from 'next/link';
import JsonLd from '@/components/JsonLd';
import { ProblemArticlePage, problemMetadata } from '@/components/problems/ProblemArticlePage';
import { MileageRange } from '@/components/MileageRange';
import { Table, Unbroken, cell, ext, head, rowHead } from '@/components/problems/Table';
import {
  AGES, LAST_MILEAGE_YEAR, MILEAGE_DATA_FILE, MILEAGE_IN, MILEAGE_MONTHS, MILEAGE_PATH, YEARLY_MILES_ANSWER, allCars, carsIn, miles, modelYearlyMiles,
  yearlyMiles,
} from '@/lib/mileage';
import { CARS_AGAIN, MILEAGE_ALL, MILEAGE_ENOUGH, MILEAGE_FROM, MILEAGE_RETRIEVED, MILEAGE_TO, type MileageYear } from '@/lib/mileage-stats';
import { MILEAGE_BRANDS, MODEL_MILEAGE_JSON, type ModelMileage } from '@/lib/model-mileage';
import { getBrand } from '@/lib/brands';
import { MODEL_MAKES } from '@/lib/model-catalogue';
import { SITE_URL, formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { datasetLd, itemListLd } from '@/lib/structured-data';
import { count, listText, yearsText } from '@/lib/wording';

// How many miles cars have, by model year, make and model. All figures are generated (scripts/fetch-model-mileage.mjs) from the
// open data of New York State. Written at build time and served as a file: don't add `runtime = 'edge'`, the figures of all models
// are large and change only when that script runs.
export const metadata = problemMetadata(MILEAGE_PATH.slice(1));

interface Row { key: string; name: string; years: readonly MileageYear[]; inAYear?: ModelMileage['inAYear'] }

/** Makes from A to Z, each with its models that have figures. */
const MAKES = MODEL_MAKES.flatMap((mk) => {
  const name = getBrand(mk.slug)?.name;
  if (!name) return []; // no brand page, so no model pages either
  const models = mk.models
    .flatMap((m): Row[] => {
      const key = `${mk.slug}/${m.slug}`;
      const json = MODEL_MILEAGE_JSON[key];
      if (!json) return [];
      const { years, inAYear } = JSON.parse(json) as ModelMileage;
      return [{ key, name: `${name} ${m.name}`, years, inAYear }];
    })
    .sort(byName);
  const inTable = (m: Row) => AGES.some((year) => inYear(m.years, year));
  return models.length ? [{ slug: mk.slug, name, all: MILEAGE_BRANDS[mk.slug] ?? [], models, shown: models.filter(inTable), others: models.filter((m) => !inTable(m)) }] : [];
}).sort(byName);
const MODELS = MAKES.flatMap((mk) => mk.models);

function byName(a: { name: string }, b: { name: string }) {
  return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
}

/** The model pages don't go back further. */
const FIRST_YEAR = Math.min(...MODELS.map((m) => m.years[0][0]));

function inYear(years: readonly MileageYear[], year: number) {
  return years.find((y) => y[0] === year);
}

/** A model needs this many cars of one model year to stand in the lists of the most and the fewest miles. */
const ENOUGH_TO_RANK = 300;
const LISTED = 10;
const [FIVE] = AGES;
const ranked = MODELS
  .flatMap((m) => {
    const y = inYear(m.years, FIVE);
    return y && y[4] >= ENOUGH_TO_RANK ? [{ ...m, y }] : [];
  })
  .sort((a, b) => b.y[2] - a.y[2] || (a.name < b.name ? -1 : 1));
const MOST = ranked.slice(0, LISTED);
const FEWEST = ranked.slice(-LISTED).reverse();
/** From the model that is driven the most in a year to the one that is driven the least; the newer cars only, so that the ages are alike. */
const DRIVEN = MODELS
  .flatMap((m) => (m.inAYear && m.inAYear[0] >= FIVE - 2 ? [{ key: m.key, name: m.name, driven: m.inAYear[2] }] : []))
  .sort((a, b) => b.driven - a.driven || (a.name < b.name ? -1 : 1));

const pathOf = (key: string) => `/vin-check/${key}#mileage`;
/** The looks of the tables by make, once for each table: a class on each of their 1,300 cells made the page a third larger. */
const MAKE_TABLE = [
  '[&_tbody_tr]:border-t [&_tbody_tr]:border-slate-100 [&_tbody_tr:first-child]:bg-slate-50',
  '[&_tbody_:is(td,th)]:px-2 sm:[&_tbody_:is(td,th)]:px-3 [&_tbody_:is(td,th)]:py-2.5 [&_tbody_:is(td,th)]:align-top',
  '[&_tbody_th]:text-left [&_tbody_th]:font-semibold [&_tbody_th]:text-slate-900 [&_td]:tabular-nums [&_td]:text-slate-700',
  '[&_a]:text-blue-700 [&_a]:underline [&_a]:underline-offset-2 [&_a]:hover:text-blue-900',
].join(' ');
const ModelLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link href={to} prefetch={false} className="text-blue-700 underline underline-offset-2 hover:text-blue-900">
    {children}
  </Link>
);

const widest = Math.max(...MILEAGE_ALL.map((y) => y[3]));
const rankedWidest = MOST[0].y[2];
const all = allCars(FIVE);
/** Model years for the table of the miles in one year, from the newest on. */
const YEARLY = [0, 1, 2, 4, 6, 9, 12, 14, 17].map((n) => allCars(LAST_MILEAGE_YEAR - n));
const farthest = Math.max(...YEARLY.map((y) => y.drivenHigh));

function Ranking({ caption, list }: { caption: string; list: typeof ranked }) {
  return (
    <Table
      caption={caption}
      columns={
        <>
          <th scope="col" className={head}>Model</th>
          <th scope="col" className={head}>Typical mileage</th>
          <th scope="col" className={head}>In one year</th>
        </>
      }
    >
      {list.map((m) => (
        <tr key={m.key} className="border-t border-slate-100">
          <th scope="row" className={`${rowHead} w-2/5`}>
            <ModelLink to={pathOf(m.key)}><Unbroken text={`${FIVE} ${m.name}`} /></ModelLink>
          </th>
          <td className={cell}>
            <span className="font-semibold text-slate-900 tabular-nums">{miles(m.y[2])}</span>
            <span aria-hidden="true" className="mt-1 block h-1.5 min-w-1 rounded-r bg-blue-600" style={{ width: `${(100 * m.y[2]) / rankedWidest}%` }} />
          </td>
          <td className={`${cell} tabular-nums`}>{m.inAYear ? modelYearlyMiles(m.inAYear[2]) : '–'}</td>
        </tr>
      ))}
    </Table>
  );
}

export default function AverageCarMileagePage() {
  return (
    <ProblemArticlePage slug={MILEAGE_PATH.slice(1)}>
      <JsonLd
        data={[
          itemListLd({
            name: `Cars of model year ${FIVE} with the highest typical mileage in New York State`,
            items: MOST.map((m) => ({ name: `${FIVE} ${m.name}`, url: `${SITE_URL}${pathOf(m.key)}` })),
          }),
          datasetLd({
            name: 'Typical mileage of cars by model and model year',
            description:
              `How many miles cars have, for each model year of ${Object.keys(MODEL_MILEAGE_JSON).length} popular cars, SUVs, trucks, and vans: the middle value and the ` +
              `middle half of the odometer readings at the yearly inspection in New York State between ${MILEAGE_MONTHS}. Passenger plates only, no second ` +
              `visits after a failed inspection, and only model years with at least ${MILEAGE_ENOUGH} cars. Counted from the state's open data on vehicle inspections.`,
            url: `${SITE_URL}${MILEAGE_PATH}`,
            file: `${SITE_URL}${MILEAGE_DATA_FILE}`,
            years: `${MILEAGE_FROM}/${MILEAGE_TO}`,
            where: 'New York State, United States',
            columns: ['Mileage that one in four cars is below', 'Mileage that half of the cars are below', 'Mileage that three in four cars are below', 'Cars inspected'],
            basedOn: [SRC.nyInspections.href],
            modified: MILEAGE_RETRIEVED,
          }),
        ]}
      />

      <nav aria-label="Find your make">
        <p className="mb-3 font-bold text-slate-900">Find your make</p>
        <ul className="flex flex-wrap gap-2">
          {MAKES.map((b) => (
            <li key={b.slug}>
              <a
                href={`#${b.slug}`}
                className="inline-block rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-700"
              >
                {b.name}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="prose-content">
        <h2 id="by-year" className="scroll-mt-24">Average mileage by model year</h2>
        <p>
          A car registered in New York has to be{' '}
          <a href={SRC.nyInspectionRule.href} {...ext}>inspected every 12 months</a>, and the state publishes the odometer reading. The table
          shows what {count(carsIn(MILEAGE_ALL))} of these cars had on the clock between {MILEAGE_MONTHS}.
        </p>
      </div>
      <Table
        caption={`Typical mileage of cars in New York State by model year, ${MILEAGE_IN}`}
        columns={
          <>
            <th scope="col" className={head}>Model year</th>
            <th scope="col" className={head}>Typical mileage</th>
            <th scope="col" className={head}>Half of the cars had</th>
            <th scope="col" className={head}>Only 1 in 20 had less than</th>
          </>
        }
      >
        {[...MILEAGE_ALL].reverse().map(([year, low, middle, high]) => (
          <tr key={year} className="border-t border-slate-100">
            <th scope="row" className={rowHead}>{year}</th>
            <td className={`${cell} font-semibold text-slate-900 tabular-nums`}>{miles(middle)}</td>
            <td className={`${cell} w-2/5 tabular-nums`}>
              {miles(low)} to {miles(high)}
              <MileageRange low={low} middle={middle} high={high} max={widest} />
            </td>
            <td className={`${cell} tabular-nums`}>{miles(allCars(year).rare)}</td>
          </tr>
        ))}
      </Table>
      <div className="prose-content">
        <p>
          The typical mileage is the middle value: half of the cars had more, half had fewer. We use it instead of a plain average because a
          few cars with very high readings pull an average up.
        </p>

        <h2 id="per-year" className="scroll-mt-24">How many miles does a car drive in a year?</h2>
        <p>{YEARLY_MILES_ANSWER}</p>
        <p>
          To find out, we followed the same cars: {count(CARS_AGAIN.all)} cars that were inspected in the same month of two years in a row. This is
          how far they were driven in between:
        </p>
      </div>
      <Table
        caption="Miles driven in a year, by model year"
        columns={
          <>
            <th scope="col" className={head}>Model year</th>
            <th scope="col" className={head}>Typical miles in a year</th>
            <th scope="col" className={head}>Half of the cars were driven</th>
          </>
        }
      >
        {YEARLY.map((y) => (
          <tr key={y.year} className="border-t border-slate-100">
            <th scope="row" className={rowHead}>{y.year}</th>
            <td className={`${cell} font-semibold text-slate-900 tabular-nums`}>{yearlyMiles(y.driven)}</td>
            <td className={`${cell} w-1/2 tabular-nums`}>
              {yearlyMiles(y.drivenLow)} to {yearlyMiles(y.drivenHigh)}
              <MileageRange low={y.drivenLow} middle={y.driven} high={y.drivenHigh} max={farthest} />
            </td>
          </tr>
        ))}
      </Table>
      <div className="prose-content">
        <p>
          Of the newer models we could follow, the <ModelLink to={pathOf(DRIVEN[0].key)}>{DRIVEN[0].name}</ModelLink> is driven the most: about{' '}
          {modelYearlyMiles(DRIVEN[0].driven)} miles a year. Next come the {listText(DRIVEN.slice(1, 5).map((m) => m.name))}. The{' '}
          <ModelLink to={pathOf(DRIVEN[DRIVEN.length - 1].key)}>{DRIVEN[DRIVEN.length - 1].name}</ModelLink> is driven the least, about{' '}
          {modelYearlyMiles(DRIVEN[DRIVEN.length - 1].driven)} miles a year, followed by the{' '}
          {listText(DRIVEN.slice(-5, -1).reverse().map((m) => m.name))}.
        </p>
        <p>
          {count(CARS_AGAIN.lower)} of these cars, about one in {Math.round(CARS_AGAIN.all / CARS_AGAIN.lower)}, had a <strong>lower</strong> reading
          than a year before. A typing mistake at one of the two inspections can cause that, a new instrument cluster too, and so can somebody
          who turned the odometer back. The data doesn&apos;t say which it was, so{' '}
          <Link href="/odometer-check">compare all readings of a car</Link>, not only the last two.
        </p>

        <h2 id="most-miles" className="scroll-mt-24">Which cars have the most miles for their age?</h2>
        <p>
          Among cars of model year {FIVE}, the {MOST[0].name} leads with a typical {miles(MOST[0].y[2])} miles. That is{' '}
          {miles(MOST[0].y[2] - all.middle)} more than the typical car of that year. These {LISTED} models had the most:
        </p>
      </div>
      <Ranking caption={`The ${LISTED} models of ${FIVE} with the highest typical mileage`} list={MOST} />
      <div className="prose-content">
        <p>
          And these {LISTED} had the fewest, from the {FEWEST[0].name} with {miles(FEWEST[0].y[2])} miles up:
        </p>
      </div>
      <Ranking caption={`The ${LISTED} models of ${FIVE} with the lowest typical mileage`} list={FEWEST} />
      <div className="prose-content">
        <p>
          The lists show how people use these cars. They don&apos;t show how long a car lasts. We rank a model when at least{' '}
          {ENOUGH_TO_RANK} cars of model year {FIVE} were inspected. The last column is for cars of about the same age, and a dash there means
          that we could follow too few of them.
        </p>

        <h2 id="judge" className="scroll-mt-24">How do you judge the mileage of a used car?</h2>
        <ol>
          <li>
            <strong>Find its model year.</strong> Use the table above, or <a href="#by-model">the table of its make</a> below. Every model page
            shows all model years since {FIRST_YEAR}.
          </li>
          <li>
            <strong>Inside the range: normal.</strong> Now look at the condition, the history, and the price.
          </li>
          <li>
            <strong>Above it: ask for the service records.</strong> Find out which big repairs are due, and expect a lower price. Our guide
            explains <Link href="/blog/how-much-mileage-is-too-much-for-a-used-car">how much mileage is too much</Link>.
          </li>
          <li>
            <strong>Far below it: ask why.</strong> Some cars are driven little. But a reading that only one car in 20 has is also a reason to{' '}
            <Link href="/odometer-check">check the odometer against older readings</Link>. Some states show them for free.
          </li>
        </ol>

        <h2 id="by-model" className="scroll-mt-24">Typical mileage by make and model</h2>
        <p>
          The columns are cars of model years {AGES.join(', ')}. A dash means that fewer than {MILEAGE_ENOUGH} cars of that year were
          inspected, or that the model wasn&apos;t sold. Choose a model to see all its years.
        </p>
      </div>
      {MAKES.map((mk) => (
        <section key={mk.slug} aria-labelledby={mk.slug} className={MAKE_TABLE}>
          <h3 id={mk.slug} className="mt-10 scroll-mt-24 text-xl font-bold text-slate-900">{mk.name} mileage by model</h3>
          <Table
            caption={`Typical mileage of ${mk.name} models by model year`}
            columns={
              <>
                <th scope="col" className={`${head} w-2/5`}>Model</th>
                {AGES.map((year) => <th key={year} scope="col" className={head}>{year}</th>)}
              </>
            }
          >
            {[{ key: mk.slug, name: `All ${mk.name} models`, years: mk.all }, ...mk.shown].map((m) => (
              <tr key={m.key}>
                <th scope="row">{m.key === mk.slug ? m.name : <a href={pathOf(m.key)}><Unbroken text={m.name} /></a>}</th>
                {AGES.map((year) => {
                  const y = inYear(m.years, year);
                  return <td key={year}>{y ? miles(y[2]) : '–'}</td>;
                })}
              </tr>
            ))}
          </Table>
          {mk.others.length > 0 && (
            <p className="mt-3 text-sm text-slate-600">
              Other model years only:{' '}
              {mk.others.map((m, i) => (
                <span key={m.key}>
                  {i > 0 && ', '}
                  <a href={pathOf(m.key)}><Unbroken text={m.name} /></a> ({yearsText(m.years.map((y) => y[0]))})
                </span>
              ))}
              .
            </p>
          )}
        </section>
      ))}

      <div className="prose-content">
        <h2 id="method" className="scroll-mt-24">How we worked out the figures</h2>
        <ul>
          <li>
            <strong>The source.</strong> New York State&apos;s <a href={SRC.nyInspections.href} {...ext}>open data on vehicle inspections</a>,
            read on {formatRevised(MILEAGE_RETRIEVED)}. At each inspection, the station enters the odometer reading.
          </li>
          <li>
            <strong>Which cars count.</strong> Cars with passenger plates, so no taxis and no commercial plates. We leave out second visits
            after a failed inspection, and readings of zero, which stand for a broken odometer.
          </li>
          <li>
            <strong>Errors.</strong> The state warns that some readings are wrong. A few wrong ones hardly move a middle value. That is why
            we show no model year with fewer than {MILEAGE_ENOUGH} cars, and why we round to 1,000 miles.
          </li>
          <li>
            <strong>Miles in a year.</strong> We took the cars that were inspected in the same month of both years, for four months of the year,
            and worked out how far each was driven in 365 days. The state&apos;s server does the matching and sends us only the number of cars, so
            we see no VINs.
          </li>
          <li>
            <strong>Only one state.</strong> Cars elsewhere may have more miles: New York has the{' '}
            <a href={SRC.milesPerResident.href} {...ext}>fewest miles driven per resident</a> of all states. Our guide to high mileage uses
            NHTSA&apos;s national averages from an older survey, and those are higher.
          </li>
          <li>
            <strong>Versions.</strong> Hybrids, plug-in hybrids, and body styles count with their model. Models sold under a name of their own
            don&apos;t.
          </li>
        </ul>

        <h2 id="data" className="scroll-mt-24">Download the figures</h2>
        <p>
          <a href={MILEAGE_DATA_FILE} download>Typical mileage by model and model year (CSV)</a>: one row for each model year, with the middle
          value, the middle half, and the number of cars. You can open it in Excel or Google Sheets. You are welcome to use and quote these
          figures. Please name CarVinLookup and link to this page, so that readers can see how they were counted.
        </p>
      </div>
    </ProblemArticlePage>
  );
}
