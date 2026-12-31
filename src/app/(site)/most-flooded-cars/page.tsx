import Link from 'next/link';
import { ProblemArticlePage, problemMetadata } from '@/components/problems/ProblemArticlePage';
import { Bar, Table, cell, ext, head } from '@/components/problems/Table';
import { FLOOD_STATES, FLOOD_STORMS } from '@/lib/problem-figures';
import { SRC } from '@/lib/sources';
import { count } from '@/lib/wording';

export const runtime = 'edge';
export const metadata = problemMetadata('most-flooded-cars');

export default function Page() {
  return (
    <ProblemArticlePage slug="most-flooded-cars">
      <div className="prose-content">
        <h2>Which states have the most flood-damaged cars?</h2>
        <p>
          These are the ten states with the most water-damaged cars on the road, as CARFAX estimated them in{' '}
          <a href={SRC.floodStates.href} {...ext}>October 2026</a>. The last column shows its estimate of{' '}
          <a href={SRC.floodStates2024.href} {...ext}>September 2024</a>.
        </p>
      </div>
      <Table
        caption="Water-damaged cars on the road by state, CARFAX estimates"
        columns={
          <>
            <th scope="col" className={head}>State</th>
            <th scope="col" className={head}>October 2026</th>
            <th scope="col" className={head}>September 2024</th>
          </>
        }
      >
        {FLOOD_STATES.map((s) => (
          <tr key={s.state} className="border-t border-slate-100">
            <th scope="row" className={`${cell} text-left font-semibold text-slate-900`}>{s.state}</th>
            <td className={`${cell} w-28 sm:w-1/2`}><Bar value={s.cars} max={FLOOD_STATES[0].cars} /></td>
            <td className={cell}>
              {s.before ? <span className="tabular-nums">{count(s.before)}</span> : <span className="text-slate-500">Not in the top 10</span>}
            </td>
          </tr>
        ))}
      </Table>
      <div className="prose-content">
        <p>
          South Carolina and Tennessee are new on the list. Hurricane Helene hit both of them days after the 2024 estimate came out, and
          CARFAX puts the cars it flooded in South Carolina alone at <a href={SRC.floodHelene.href} {...ext}>27,500</a>. Illinois and
          Mississippi dropped out of the first ten.
        </p>
        <p>
          By city, Houston came first in <a href={SRC.floodCities.href} {...ext}>August 2025</a> with about 30,600 cars, ahead of
          Tampa–St. Petersburg (29,900), Miami–Fort Lauderdale (25,300), New York (24,200) and Philadelphia (19,100). Lexington, Louisville
          and Chicago are in the top ten too, although no hurricane coast is near them.
        </p>

        <h2>Which storms damaged the most cars?</h2>
        <p>
          The figures in this table can&apos;t be compared exactly. The National Insurance Crime Bureau (NICB) counted insured cars, while
          CARFAX estimates how many cars were flooded. Each storm links to the page with its figure.
        </p>
      </div>
      <Table
        caption="Cars damaged by single hurricanes, most first"
        columns={
          <>
            <th scope="col" className={head}>Hurricane</th>
            <th scope="col" className={head}>Cars</th>
            <th scope="col" className={head}>What was counted</th>
          </>
        }
      >
        {FLOOD_STORMS.map((s) => (
          <tr key={s.storm} className="border-t border-slate-100">
            <th scope="row" className={`${cell} text-left font-normal sm:whitespace-nowrap`}>
              <a href={s.source.href} {...ext} className="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900">{s.storm}</a>{' '}
              <span className="whitespace-nowrap">({s.year})</span>
            </th>
            <td className={`${cell} w-28 sm:w-2/5`}><Bar value={s.cars} max={FLOOD_STORMS[0].cars} prefix={s.prefix} /></td>
            <td className={cell}>{s.counted}</td>
          </tr>
        ))}
      </Table>
      <div className="prose-content">
        <p>
          A flood doesn&apos;t need a hurricane. Storms between April and August 2026 may have damaged{' '}
          <a href={SRC.floodStates.href} {...ext}>another 48,000 cars</a>, in Michigan, Wisconsin, Mississippi, Indiana and West Virginia
          among other states.
        </p>

        <h2>Where do flooded cars go?</h2>
        <p>
          An insured car that is written off gets a salvage title and goes to an auction, for parts or scrap. The danger is in the others.
          Not every policy covers floods, and cars without that cover aren&apos;t in the insurers&apos; counts.{' '}
          <a href={SRC.nicbStorms.href} {...ext}>According to NICB</a>, many of them are cleaned up and sold with no sign of the damage, and
          some buyers move a car with a branded title to another state to get a clean one.
        </p>
        <p>Whether the title tells you about the flood depends on the state:</p>
        <ul>
          <li>
            <strong>Wisconsin</strong> marks a car as <a href={SRC.wiBrands.href} {...ext}>flood damaged</a> when it was under water, or when
            repairing the water damage costs more than 70% of its value.
          </li>
          <li>
            <strong>Minnesota</strong> writes <a href={SRC.mnFlood.href} {...ext}>&ldquo;flood damaged&rdquo;</a> on the title of a car that
            was a total loss because of water, and on every later Minnesota title.
          </li>
          <li>
            <strong>Some states have no flood brand.</strong> NMVTIS, the national title database,{' '}
            <a href={SRC.nmvtis.href} {...ext}>keeps the brands</a> a car got elsewhere, even if its new title doesn&apos;t show them.
          </li>
        </ul>

        <h2 id="signs" className="scroll-mt-24">How can you spot a flooded car?</h2>
        <p>
          <a href={SRC.nicbBuying.href} {...ext}>NICB</a>, the <a href={SRC.ftcFlood.href} {...ext}>FTC</a> and CARFAX name these signs. One
          of them can have a harmless cause. Several together are a reason to walk away.
        </p>
        <ul>
          <li><strong>Smell:</strong> a musty odor, or strong cleaning products that cover one.</li>
          <li><strong>Carpet and seats:</strong> damp, stained or loose, or suspiciously new for the age of the car.</li>
          <li>
            <strong>Rust where water doesn&apos;t normally get:</strong> on the pedals, on screws under the dashboard, and in the hood and
            trunk latches.
          </li>
          <li>
            <strong>Mud, sand or silt:</strong> in the glove box, under the seats and carpets, in the seat-belt retractors and in the
            spare-tire well.
          </li>
          <li><strong>Lights and dials:</strong> fog or drops of water inside the headlights, the cabin lights or the instrument panel.</li>
          <li><strong>Wires:</strong> brittle ones under the dashboard.</li>
        </ul>
        <p>
          Have a mechanic look as well. The FTC warns that water can slowly destroy a car&apos;s mechanical and electrical systems, so a
          flooded car can break down long after you bought it.
        </p>

        <h2>What about a flooded electric car?</h2>
        <p>
          Be more careful still. NHTSA says that the batteries of electric and hybrid cars{' '}
          <a href={SRC.nhtsaEv.href} {...ext}>shouldn&apos;t be exposed to standing water</a>, and that a flooded one can give an electric
          shock and catch fire. If you think the battery was damaged, call a dealer or the emergency services. NHTSA&apos;s advice for a
          badly damaged car with a lithium-ion battery is to keep it out of buildings and{' '}
          <a href={SRC.nhtsaEvDamaged.href} {...ext}>at least 50 feet away</a> from buildings, other cars and anything that can burn.
        </p>

        <h2>How do you check a car for flood damage by VIN?</h2>
        <ol>
          <li>
            <strong>Run the VIN.</strong> A <Link href="/flood-damage-check">flood damage check</Link> looks for a flood or water brand from
            any state, and for a salvage-auction listing that names water as the damage.
          </li>
          <li>
            <strong>Look at the states and dates.</strong> A car that left a flooded area soon after the storm deserves a closer look, even
            with a clean title.
          </li>
          <li>
            <strong>Use the free check as well.</strong> <a href={SRC.nicb.href} {...ext}>NICB&apos;s VINCheck</a> shows cars that member
            insurers reported as salvage. It can only know a car that was insured when it was damaged.
          </li>
          <li>
            <strong>Inspect the car.</strong> A flood that nobody reported leaves no record anywhere, so the signs above are all you have.
          </li>
        </ol>
      </div>
    </ProblemArticlePage>
  );
}
