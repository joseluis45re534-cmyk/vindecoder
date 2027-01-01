import type { ReactNode } from 'react';
import Link from 'next/link';
import JsonLd from '@/components/JsonLd';
import { ProblemArticlePage, problemMetadata } from '@/components/problems/ProblemArticlePage';
import { Table, Unbroken, cell, ext, head, rowHead } from '@/components/problems/Table';
import { getBrand } from '@/lib/brands';
import { ENOUGH_COMPLAINTS, ENOUGH_YEARS } from '@/lib/model-years';
import { MODEL_YEARS_COMPARED } from '@/lib/model-years-compared';
import { YEARS_COMPARED, YEARS_COMPARED_BUILT, YEARS_STAND_OUT, type ComparedModel } from '@/lib/model-years-stats';
import { RECALL_RANKING_PATH } from '@/lib/recall-facts';
import { RECALL_DATA_FILE } from '@/lib/recall-ranking';
import { SITE_URL, formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { itemListLd } from '@/lib/structured-data';
import { count } from '@/lib/wording';
import { FIRST_YEAR_ANSWER, firstYear, secondYear, timesSecond, yearAndName } from '@/lib/years-to-avoid';

// The model year owners complained about most, for every model whose years can be compared. All figures are generated
// (scripts/fetch-model-nhtsa.mjs, then scripts/build-recall-ranking.mjs). Written at build time and served as a file:
// don't add `runtime = 'edge'`, the list is long and changes only when those scripts run.
export const metadata = problemMetadata('years-to-avoid');

const { models, from, to, standOut } = YEARS_COMPARED;

/** Brands from A to Z, each with its models. */
const BRANDS_COMPARED = [...new Set(MODEL_YEARS_COMPARED.map((m) => m.brand))]
  .map((slug) => ({ slug, name: getBrand(slug)?.name ?? slug, models: MODEL_YEARS_COMPARED.filter((m) => m.brand === slug) }))
  .sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));

const pathOf = (m: ComparedModel) => `/vin-check/${m.brand}/${m.model}#years-compared`;

const ModelLink = ({ m, children }: { m: ComparedModel; children: ReactNode }) => (
  <Link href={pathOf(m)} prefetch={false} className="text-blue-700 underline underline-offset-2 hover:text-blue-900">
    {children}
  </Link>
);

/** The part owners name most in the early complaints, in small letters under the year or the car. */
const Part = ({ m }: { m: ComparedModel }) =>
  m.part && <span className="mt-0.5 block text-xs font-normal text-slate-500">{m.part.part}</span>;

export default function YearsToAvoidPage() {
  return (
    <ProblemArticlePage slug="years-to-avoid">
      <JsonLd
        data={itemListLd({
          name: 'Model years with far more owner complaints than other years of the same model',
          items: YEARS_STAND_OUT.map((m) => ({ name: yearAndName(m), url: `${SITE_URL}${pathOf(m)}` })),
        })}
      />

      <nav aria-label="Find your make">
        <p className="mb-3 font-bold text-slate-900">Find your make</p>
        <ul className="flex flex-wrap gap-2">
          {BRANDS_COMPARED.map((b) => (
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
        <h2>Which model years stand out most?</h2>
        <p>
          In {YEARS_STAND_OUT.length} of the {models} models, one year is far ahead of the others. It drew {standOut.complaints} complaints
          or more by the end of the second year after the model year, and at least {standOut.times === 2 ? 'twice' : `${standOut.times} times`}{' '}
          as many as any other year of that model. Under each car is the part owners named most in those complaints.
        </p>
      </div>
      <Table
        caption="Model years with far more early owner complaints than other years of the same model"
        columns={
          <>
            <th scope="col" className={head}>Model year</th>
            <th scope="col" className={head}>Complaints</th>
            <th scope="col" className={head}>Second most</th>
            <th scope="col" className={head}>Times as many</th>
          </>
        }
      >
        {YEARS_STAND_OUT.map((m) => (
          <tr key={pathOf(m)} className="border-t border-slate-100">
            <th scope="row" className={rowHead}>
              <ModelLink m={m}><Unbroken text={yearAndName(m)} /></ModelLink>
              <Part m={m} />
            </th>
            <td className={cell}>{count(m.complaints)}</td>
            <td className={cell}>{secondYear(m)}</td>
            <td className={cell}>{timesSecond(m)}</td>
          </tr>
        ))}
      </Table>

      <div className="prose-content">
        <p className="text-sm text-slate-500">
          “Second most” is the year of the same model with the second-highest number of complaints, and “times as many” compares the two.
          Don&apos;t compare two models with each other: one that sells well gets more complaints. The powertrain includes the
          transmission.
        </p>

        <h2>Should you avoid the first year of a new model?</h2>
        <p>{FIRST_YEAR_ANSWER}</p>
        <p>So before you buy a car from the first year of a model, look at cars from its second and third year too.</p>

        <h2>What to check on a car from one of these years</h2>
        <ol>
          <li>Open the model&apos;s page in our list. It shows all its years, its recalls and what owners complain about.</li>
          <li>
            Enter the VIN in <a href={SRC.nhtsaRecalls.href} {...ext}>NHTSA&apos;s recall search</a>. It is free and shows the recalls
            that are still open on that one car.
          </li>
          <li>
            Ask the seller for repair bills for the part owners name most, and have a mechanic you choose check it. Here is{' '}
            <Link href="/blog/pre-purchase-inspection">what a pre-purchase inspection covers</Link>.
          </li>
          <li>
            Look up the car&apos;s past too: <Link href="/salvage-check">title brands and total losses</Link>,{' '}
            <Link href="/odometer-check">mileage</Link>, <Link href="/stolen-vehicle-check">theft</Link> and{' '}
            <Link href="/lien-check">unpaid loans</Link>. A good model year doesn&apos;t make up for a flooded car. Our list of{' '}
            <Link href="/worst-cars-to-buy">nine red flags on any used car</Link> shows how to check each one.
          </li>
        </ol>

        <h2>How we compare the years</h2>
        <ul>
          <li>
            <strong>Cars of the same age.</strong> Old cars have had more time to collect complaints. So for each model year, we count only
            those filed by the end of the second year after it: for a 2013 car, until December 2015.
          </li>
          <li>
            <strong>The car the owner named.</strong> NHTSA publishes what owners report. We count each complaint only for the model and
            the year its owner named.
          </li>
          <li>
            <strong>Only years that can be compared.</strong> Cars of {to + 1} and later are too new, and we have no figures for cars
            before {from}. A model needs at least {ENOUGH_YEARS} years to compare, and {ENOUGH_COMPLAINTS} early complaints in the leading
            one. We leave out a year when NHTSA has far fewer complaints for it than for the years around it.
          </li>
          <li>
            <strong>Counts, not rates.</strong> The numbers don&apos;t say how many cars were sold, so a year that sold more cars has more
            complaints. They are owners&apos; reports that NHTSA hasn&apos;t confirmed.
          </li>
        </ul>
        <p>
          The figures are from {formatRevised(YEARS_COMPARED_BUILT)}. You can download{' '}
          <a href={RECALL_DATA_FILE} download>the counts for every model year (CSV)</a>;{' '}
          <Link href={`${RECALL_RANKING_PATH}#data`}>this is what the columns mean</Link>.
        </p>

        <h2 id="all-models" className="scroll-mt-24">Years to avoid by make and model</h2>
        <p>
          Each table names the model year with the most complaints at the same age, with their number in brackets and the part owners named
          most in them. Next to it is the year with the second most: when the two are close, look at both. Choose a model to see all its
          years.
        </p>
      </div>
      {BRANDS_COMPARED.map((b) => (
        <section key={b.slug} aria-labelledby={b.slug}>
          <h3 id={b.slug} className="mt-10 scroll-mt-24 text-xl font-bold text-slate-900">{b.name} years to avoid</h3>
          <Table
            caption={`The model year with the most early owner complaints, by ${b.name} model`}
            columns={
              <>
                <th scope="col" className={`${head} w-2/5`}>Model</th>
                <th scope="col" className={`${head} w-1/3`}>Most complaints</th>
                <th scope="col" className={head}>Second most</th>
              </>
            }
          >
            {b.models.map((m) => (
              <tr key={pathOf(m)} className="border-t border-slate-100">
                <th scope="row" className={rowHead}>
                  <ModelLink m={m}><Unbroken text={m.name} /></ModelLink>
                </th>
                <td className={cell}>
                  <span className="font-semibold text-slate-900">{firstYear(m)}</span>
                  <Part m={m} />
                </td>
                <td className={cell}>{secondYear(m)}</td>
              </tr>
            ))}
          </Table>
        </section>
      ))}
    </ProblemArticlePage>
  );
}
