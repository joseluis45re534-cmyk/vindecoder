import type { ReactNode } from 'react';
import Link from 'next/link';
import { ProblemArticlePage, problemMetadata } from '@/components/problems/ProblemArticlePage';
import { cell, ext, head, rowHead, Table, Unbroken } from '@/components/problems/Table';
import { AIR_BAG_DEATHS, ROLLED_BACK } from '@/lib/problem-figures';
import { ALL_RECALL_YEARS, RECALL_RANKING_PATH, recallModelName, recallModelPath } from '@/lib/recall-facts';
import { MODEL_YEARS_COMPARED } from '@/lib/model-years-compared';
import { YEARS_COMPARED } from '@/lib/model-years-stats';
import { DO_NOT_DRIVE, DO_NOT_DRIVE_OLDER, RECALL_SUMMARY, type RecallModel } from '@/lib/recall-ranking';
import { SRC } from '@/lib/sources';
import { count, yearsText } from '@/lib/wording';
import { YEARS_PATH, secondYear } from '@/lib/years-to-avoid';

export const runtime = 'edge';
export const metadata = problemMetadata('worst-cars-to-buy');

/** The models with the most owner complaints in all, by name; /years-to-avoid lists every model. */
const POPULAR = MODEL_YEARS_COMPARED.filter((m) => m.years.length === 1)
  .sort((a, b) => b.total - a.total)
  .slice(0, 20)
  .sort((a, b) => MODEL_YEARS_COMPARED.indexOf(a) - MODEL_YEARS_COMPARED.indexOf(b));

const FLAGS: { flag: string; why: ReactNode; check: ReactNode }[] = [
  {
    flag: 'A salvage, rebuilt, junk or flood title',
    why: 'The car was badly damaged at least once. It can be harder to insure and to finance, and it sells for less.',
    check: (
      <>
        Run a <Link href="/salvage-check">salvage title check</Link>. It looks for brands from any state, because a car can get a clean
        title when it moves to another one.
      </>
    ),
  },
  {
    flag: "A total loss that the title doesn't show",
    why: (
      <>
        An insurer wrote the car off, but the paper looks clean. Some of the rules that put this on record{' '}
        <Link href="/most-totaled-cars">cover only newer cars</Link>.
      </>
    ),
    check: (
      <>
        Look for insurer, salvage-yard and auction records with an <Link href="/accident-check">accident check</Link>.
      </>
    ),
  },
  {
    flag: 'Signs of a flood',
    why: (
      <>
        The <a href={SRC.ftcFlood.href} {...ext}>FTC warns</a> that water can slowly destroy a car&apos;s mechanical and electrical systems.
      </>
    ),
    check: (
      <>
        Smell the cabin, and look for silt, stains and rust in odd places. These are{' '}
        <Link href="/flood-damage-check#signs">the signs of a flooded car</Link>.
      </>
    ),
  },
  {
    flag: 'An air bag that was replaced after a crash',
    why: `NHTSA links ${AIR_BAG_DEATHS} deaths to one banned replacement part that was built into repaired cars.`,
    check: (
      <>
        Ask who replaced the air bag and with which part. <a href="#air-bags">A VIN search doesn&apos;t show it</a>.
      </>
    ),
  },
  {
    flag: 'An open do-not-drive recall',
    why: "For a few recalls NHTSA says: don't drive this car until it is repaired.",
    check: (
      <>
        Enter the VIN in <a href={SRC.nhtsaRecalls.href} {...ext}>NHTSA&apos;s free recall search</a>, and look at{' '}
        <a href="#do-not-drive">the models concerned</a>.
      </>
    ),
  },
  {
    flag: "Mileage that doesn't add up",
    why: (
      <>
        The car has done more miles than you are paying for. CARFAX estimates that about{' '}
        <a href={SRC.rollbacks.href} {...ext}>{ROLLED_BACK.cars} cars</a> on U.S. roads have a rolled-back odometer.
      </>
    ),
    check: (
      <>
        <a href={SRC.nhtsaOdometer.href} {...ext}>NHTSA advises</a> comparing the odometer with the title and the service records. Add the
        readings from an <Link href="/odometer-check">odometer check</Link>.
      </>
    ),
  },
  {
    flag: 'A loan that was never paid off',
    why: (
      <>
        A <a href={SRC.uccLien.href} {...ext}>lender&apos;s claim</a> normally stays with the car when it is sold, so the lender could take it
        back from you.
      </>
    ),
    check: (
      <>
        Run a <Link href="/lien-check">lien check</Link>, and ask for the lender&apos;s written release.
      </>
    ),
  },
  {
    flag: "VIN plates that don't match",
    why: (
      <>
        It can be a stolen car with a copied VIN. When that comes out, the car is taken away and{' '}
        <a href={SRC.nicbBuying.href} {...ext}>the buyer loses it</a>, NICB warns.
      </>
    ),
    check: (
      <>
        Compare the VIN on the dashboard, the driver&apos;s door and the title. Then run a{' '}
        <Link href="/stolen-vehicle-check">stolen vehicle check</Link>.
      </>
    ),
  },
  {
    flag: "A seller who isn't on the title, or won't let you inspect the car",
    why: 'You may never get a title in your name, or you learn about a defect after you paid.',
    check: (
      <>
        Match the seller&apos;s photo ID with the title. If a dealer refuses an independent inspection,{' '}
        <a href={SRC.ftcDealer.href} {...ext}>the FTC suggests</a> another dealer.
      </>
    ),
  },
];

/** Every model with a do-not-drive recall and the model years concerned, by name. */
const WARNINGS = new Set([...DO_NOT_DRIVE, ...DO_NOT_DRIVE_OLDER].map((c) => c.id)).size;
const WARNED = [
  ...[...DO_NOT_DRIVE, ...DO_NOT_DRIVE_OLDER].flatMap((c) => c.cars)
    .reduce((all, { years, ...m }) => {
      const path = recallModelPath(m);
      return all.set(path, { m, years: [...(all.get(path)?.years ?? []), ...years] });
    }, new Map<string, { m: RecallModel; years: number[] }>())
    .values(),
]
  .map(({ m, years }) => ({ path: recallModelPath(m), name: recallModelName(m), years: yearsText(years) }))
  .sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));

export default function Page() {
  return (
    <ProblemArticlePage slug="worst-cars-to-buy">
      <div className="prose-content">
        <h2>Nine red flags that make any used car a bad buy</h2>
        {FLAGS.map((f, i) => (
          <section key={f.flag}>
            <h3>{i + 1}. {f.flag}</h3>
            <p>{f.why}</p>
            <p>
              <strong>How to check:</strong> {f.check}
            </p>
          </section>
        ))}

        <h2 id="air-bags" className="scroll-mt-24">Which replacement air bags are dangerous?</h2>
        <p>
          In April 2026 NHTSA <a href={SRC.nhtsaAirBagBan.href} {...ext}>banned the sale and import</a> of an air bag inflator marked
          DTN60DB. The inflator is the part that fills the air bag. This one can burst in a crash and throw metal into the cabin. On
          September 3, 2026 <a href={SRC.nhtsaAirBagAlert.href} {...ext}>NHTSA counted {AIR_BAG_DEATHS} deaths</a> in the United States, in
          Chevrolet Malibu, Hyundai Sonata and Chevrolet Equinox cars. In every case the original part had been replaced. NHTSA says that
          nothing shows the problem is limited to these models.
        </p>
        <ul>
          <li>
            <strong>Look for an earlier crash.</strong> A salvage or rebuilt title, a total loss or a salvage auction in the car&apos;s
            records means that an air bag may have been replaced. For a car with a salvage or rebuilt title NHTSA calls an inspection{' '}
            <a href={SRC.nhtsaAirBags.href} {...ext}>especially urgent</a>.
          </li>
          <li>
            <strong>Don&apos;t rely on a VIN search.</strong> NHTSA has no list of the cars that have this part, so its recall search
            can&apos;t show them. Our report has no data on air bags either.
          </li>
          <li>
            <strong>Have a dealer or a mechanic check the part.</strong> NHTSA advises owners not to do it themselves. If it is marked
            DTN60DB, don&apos;t drive the car until it has a genuine part.
          </li>
        </ul>

        <h2 id="do-not-drive" className="scroll-mt-24">Which models have a do-not-drive recall?</h2>
        <p>
          We track the recalls of {RECALL_SUMMARY.models} popular models. For {ALL_RECALL_YEARS} model years, {WARNINGS} recalls come
          with NHTSA&apos;s warning not to drive the car until it is repaired. They concern these {WARNED.length} models:
        </p>
        <ul className="sm:columns-2">
          {WARNED.map((w) => (
            <li key={w.path} className="break-inside-avoid" style={{ marginTop: 0 }}>
              <Link href={w.path} prefetch={false}>{w.name}</Link> {w.years}
            </li>
          ))}
        </ul>
        <p>
          This isn&apos;t a list of bad cars. Each warning is about one defect, may concern only some of the cars built that year, and ends
          when the car is repaired. The <Link href={RECALL_RANKING_PATH}>recall ranking</Link> says what is wrong with each one.
        </p>

        <h2>Why don&apos;t we name the worst models?</h2>
        <p>
          Because the public records can&apos;t show it. NHTSA collects recalls and owner complaints, and we show both on our{' '}
          <Link href="/vin-check">model pages</Link>. But a model that sells well gets more complaints simply because more of them are on the
          road, and complaints aren&apos;t verified. A recall is also a repair that is usually free. Use these numbers to find out what to
          ask the seller about, not to rule out a model.
        </p>

        <h2 id="model-years" className="scroll-mt-24">Which model years do owners complain about most?</h2>
        <p>
          Years of one model are easier to compare. For the {POPULAR.length} models with the most owner complaints in our list, the table
          names the model year that had the most by the end of the second year after it. That way old and new cars are compared at the same
          age. The <Link href={YEARS_PATH}>car years to avoid</Link> page has the year to check for all {YEARS_COMPARED.models} models.
        </p>
      </div>
      <Table
        caption={`The model year with the most early owner complaints for ${POPULAR.length} popular models`}
        columns={
          <>
            <th scope="col" className={head}>Model</th>
            <th scope="col" className={head}>Year with the most</th>
            <th scope="col" className={head}>Complaints</th>
            <th scope="col" className={head}>Second most</th>
          </>
        }
      >
        {POPULAR.map((m) => (
          <tr key={recallModelPath(m)} className="border-t border-slate-100">
            <th scope="row" className={rowHead}>
              <Link href={`${recallModelPath(m)}#years-compared`} prefetch={false} className="text-blue-700 underline underline-offset-2">
                <Unbroken text={m.name} />
              </Link>
            </th>
            <td className={cell}>{m.years[0]}</td>
            <td className={cell}>{count(m.complaints)}</td>
            <td className={cell}>{secondYear(m)}</td>
          </tr>
        ))}
      </Table>
      <div className="prose-content">
        <p className="text-sm text-slate-500">
          Don&apos;t compare the models with each other: one that sells well gets more complaints, and so does a year that sold more cars.
          Model years {YEARS_COMPARED.from}–{YEARS_COMPARED.to};
          newer cars are too new for this comparison. NHTSA hasn&apos;t confirmed the reports.
        </p>

        <h2>Six checks before you pay</h2>
        <ol>
          <li>Compare the VIN on the dashboard, the driver&apos;s door and the title.</li>
          <li>Run the VIN for title brands, total losses, theft, liens and mileage.</li>
          <li>
            Enter it in <a href={SRC.nhtsaRecalls.href} {...ext}>NHTSA&apos;s recall search</a> to see the recalls that are still open. It&apos;s
            free.
          </li>
          <li>
            Run <a href={SRC.nicb.href} {...ext}>NICB&apos;s VINCheck</a>, which is free too, for theft and salvage records of member insurers.
          </li>
          <li>
            Have a mechanic you choose inspect the car. The <a href={SRC.ftcDealer.href} {...ext}>FTC recommends</a> it even when a dealer
            calls the car certified.
          </li>
          <li>Pay only when the seller&apos;s photo ID matches the name on the title.</li>
        </ol>
      </div>
    </ProblemArticlePage>
  );
}
