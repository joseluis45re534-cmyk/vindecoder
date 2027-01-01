import Link from 'next/link';
import { ProblemArticlePage, problemMetadata } from '@/components/problems/ProblemArticlePage';
import { Table, cell, ext, head } from '@/components/problems/Table';
import { TOTAL_LOSS } from '@/lib/problem-figures';
import { SRC } from '@/lib/sources';
import { RULES_WITH_AGE, TOTAL_LOSS_RULES_PATH, lineText, ruleOf } from '@/lib/total-loss-rules';

export const runtime = 'edge';
export const metadata = problemMetadata('most-totaled-cars');

/** Lowest line first. */
const EXAMPLES = ['Nevada', 'Iowa', 'Wisconsin', 'Missouri', 'Texas'].map(ruleOf);

const FIGURES: { what: string; now: string; compare: string }[] = [
  { what: 'Claims that ended in a total loss', now: TOTAL_LOSS.claims, compare: '0.8 points more than a year earlier, and up from a low of 18.2% in 2022' },
  { what: 'Totaled cars that were seven years or older', now: TOTAL_LOSS.sevenPlus, compare: '41% were 7 to 12 years old, up from 33.4% in 2020' },
  { what: 'Damaged cars that still drove, but were totaled', now: TOTAL_LOSS.drivable, compare: '10.3% a year earlier, 6.3% in 2022' },
  { what: 'Average value of a totaled car', now: '$13,594', compare: 'Up 1.2%' },
];

export default function Page() {
  return (
    <ProblemArticlePage slug="most-totaled-cars">
      <div className="prose-content">
        <h2>How many damaged cars are totaled?</h2>
        <p>
          Almost one insurance claim in four now ends with the car written off. The figures come from CCC Intelligent Solutions, whose
          network processes repair estimates, total-loss valuations and claims for the industry. They don&apos;t cover every claim in the
          country.
        </p>
      </div>
      <Table
        caption="Total losses in CCC's data, first half of 2026"
        columns={
          <>
            <th scope="col" className={head}>What was measured</th>
            <th scope="col" className={head}>First half of 2026</th>
            <th scope="col" className={head}>For comparison</th>
          </>
        }
      >
        {FIGURES.map((f) => (
          <tr key={f.what} className="border-t border-slate-100">
            <th scope="row" className={`${cell} text-left font-normal`}>{f.what}</th>
            <td className={`${cell} font-semibold text-slate-900 tabular-nums`}>{f.now}</td>
            <td className={cell}>{f.compare}</td>
          </tr>
        ))}
      </Table>
      <div className="prose-content">
        <p>
          CCC gives two reasons for the rise, as reported by <a href={SRC.cccShare.href} {...ext}>Repairer Driven News</a> and{' '}
          <a href={SRC.cccValues.href} {...ext}>Claims Journal</a>. More of the damaged cars are older, and an older car is worth less, so
          the repairs pass its value sooner. More drivers also carry a deductible of $1,000 or more. Small damage then often isn&apos;t
          reported, and fewer small repairs are left in the count.
        </p>

        <h2>Which models are totaled the most?</h2>
        <p>
          Nobody publishes that. We looked for a count by model from insurers and public bodies and found none, so be careful with a list
          that names models without saying who counted them. Two sources come close:
        </p>
        <ul>
          <li>
            <strong>What insurers pay for each model.</strong> IIHS-HLDI lists{' '}
            <a href={SRC.iihsLosses.href} {...ext}>insurance losses by make and model</a>, compared with the average car. Among 2022–24
            models, very large luxury cars cost insurers the most in crashes and midsize station wagons the least. A high figure can mean
            many crashes or expensive repairs, so it isn&apos;t a count of totaled cars.
          </li>
          <li>
            <strong>Electric cars.</strong> About 12% of collision claims for battery-electric cars ended in a total loss in the first
            quarter of 2026, against 13% for gas and diesel cars less than six years old,{' '}
            <a href={SRC.mitchellEv.href} {...ext}>according to Mitchell</a>. So they weren&apos;t written off more often than other newer
            cars.
          </li>
        </ul>

        <h2>When is a car totaled?</h2>
        <p>
          The insurer compares the repair bill with what the car was worth just before the damage. States draw lines of their own as well:
          above a certain share of the value, the car needs a salvage title. Five examples show how far apart the rules are:
        </p>
      </div>
      <Table
        caption="Five states' lines: a damaged car is a salvage vehicle when the repairs cost this share of its value"
        columns={
          <>
            <th scope="col" className={head}>State</th>
            <th scope="col" className={head}>Repairs cost</th>
            <th scope="col" className={head}>Good to know</th>
          </>
        }
      >
        {EXAMPLES.map((r) => (
          <tr key={r.state} className="border-t border-slate-100">
            <th scope="row" className={`${cell} text-left font-normal`}>
              <a href={r.source.href} {...ext} className="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900">{r.state}</a>
            </th>
            <td className={cell}>{lineText(r)}</td>
            <td className={cell}>{r.note}</td>
          </tr>
        ))}
      </Table>
      <div className="prose-content">
        <div className="callout">
          <p>
            <strong>Example (made-up numbers):</strong> a repair of $6,000 is 75% of the value of an $8,000 car. That is over the line in
            Nevada and Iowa, and under it in Texas. On a $25,000 car the same repair is 24%, and under every line in the table.
          </p>
        </div>
        <p>
          The rule of every other state is in our table, <Link href={TOTAL_LOSS_RULES_PATH}>total loss threshold by state</Link>. NMVTIS, the
          national title database, has a definition of its own: a car is salvage when{' '}
          <a href={SRC.salvageDef.href} {...ext}>its salvage value and the repairs together cost more</a> than the car was worth. A car that
          an insurer declares a total loss counts too, even when the owner keeps it.
        </p>

        <h2>Why can a totaled car have a clean title?</h2>
        <p>
          Three in four totaled cars are seven years or older. Some of the rules that put a total loss on record stop before that age:
        </p>
        <ul>
          <li>
            <strong>Insurers&apos; reports.</strong> Federal rules make insurers{' '}
            <a href={SRC.nmvtisInsurers.href} {...ext}>report total losses to NMVTIS</a> only for the current model year and the four before
            it.
          </li>
          <li>
            <strong>State lines.</strong> In {RULES_WITH_AGE.length} states the rule stops at a certain age, for all cars or for most.
            Wisconsin&apos;s 70% line covers only cars less than seven years old, and Missouri&apos;s 80% line only damage up to six years
            after the model year.
          </li>
          <li>
            <strong>No claim.</strong> When the owner pays for the repairs, no insurer has anything to report.
          </li>
        </ul>
        <p>
          Junk and salvage yards <a href={SRC.nmvtisYards.href} {...ext}>have to report</a> the cars they take in whatever their age, with
          few exceptions. So an older car that went to a yard is easier to trace than one that its owner kept and had repaired. If a car is
          more than five years old, take a clean title as a good sign, but not as proof.
        </p>

        <h2>How can you find out if a car was totaled?</h2>
        <ol>
          <li>
            <strong>Run the VIN.</strong> A <Link href="/salvage-check">salvage title check</Link> looks for salvage, rebuilt and junk brands
            from any state, for total losses that insurers reported, and for salvage-auction listings with the damage they name.
          </li>
          <li>
            <strong>Use the free check as well.</strong> <a href={SRC.nicb.href} {...ext}>NICB&apos;s VINCheck</a> shows cars that member
            insurers reported as salvage. NICB says that <a href={SRC.nicbTerms.href} {...ext}>it isn&apos;t complete</a>, so an empty result
            proves nothing.
          </li>
          <li>
            <strong>Compare the report with the title.</strong> If the report shows a total loss and the title is clean, ask the seller why
            before you go on.
          </li>
          <li>
            <strong>Ask for the repair bills and have the car inspected.</strong> After a crash, the most important question is who replaced
            the air bags and with which parts. <Link href="/worst-cars-to-buy#air-bags">Banned replacement parts</Link> have killed drivers
            of repaired cars.
          </li>
        </ol>
      </div>
    </ProblemArticlePage>
  );
}
