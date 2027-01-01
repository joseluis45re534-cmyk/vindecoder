import Link from 'next/link';
import { CheckLandingPage, checkMetadata } from '@/components/checks/CheckLandingPage';
import { NoteTable, ext, tableLink } from '@/components/problems/Table';
import { FLOOD_TITLES, FLOOD_TITLES_CHECKED, floodTitles } from '@/lib/flood-titles';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { stateAnchor, statesText } from '@/lib/state-rules';
import { listText } from '@/lib/wording';

export const runtime = 'edge';
export const metadata = checkMetadata('flood-damage-check');

export default function Page() {
  return (
    <CheckLandingPage slug="flood-damage-check">
      <div className="prose-content">
        <h2 id="signs" className="scroll-mt-24">How can you tell if a car was in a flood?</h2>
        <p>
          The <a href={SRC.ftcFlood.href} {...ext}>FTC</a>, <a href={SRC.nicbFloodSigns.href} {...ext}>NICB</a>, and the{' '}
          <a href={SRC.txWater.href} {...ext}>Texas DMV</a> name these signs. One of them can have a harmless cause. Several together are a
          reason to walk away.
        </p>
      </div>
      <NoteTable
        caption="Signs of flood damage on a car"
        columns={['Where', 'Warning sign', 'How to check']}
        rows={[
          { id: 'sign-smell', name: 'Smell', value: 'Musty, or like strong cleaner', note: 'Smell the car right after you open it, and the trunk too. A strong air freshener may cover something up.' },
          { id: 'sign-carpet', name: 'Carpet and seats', value: 'Stains, or new carpet in an old car', note: 'Lift the floor mats and the edge of the carpet. Look for a water line, and for a color that doesn’t match the rest.' },
          { id: 'sign-mud', name: 'Hidden corners', value: 'Mud, sand, or silt', note: 'Shine a light under the seats and the dashboard. Take out the spare tire and look at the well below it.' },
          { id: 'sign-belts', name: 'Seat belts', value: 'Water stains or dirt', note: 'Pull every belt out as far as it goes. The part that stays rolled up is easy to forget when a car is cleaned.' },
          { id: 'sign-rust', name: 'Screws and metal inside', value: 'Rust', note: 'Look at the screws of the console and under the dashboard. Water doesn’t normally get there.' },
          { id: 'sign-lights', name: 'Headlights and taillights', value: 'Fog or drops inside', note: 'Look at all of them. One foggy light can have another cause, so keep looking.' },
          { id: 'sign-hood', name: 'Under the hood', value: 'Mud in narrow gaps, or corrosion on wires', note: 'Look around the alternator and behind the wires. Pull back the rubber covers on the connectors: rust, green copper, or white powder on aluminum point to water.' },
          { id: 'sign-electronics', name: 'Electronics', value: 'Things that work only now and then', note: 'Switch everything on: windows, locks, lights, wipers, the screen, and the air conditioning. Look for warning lights.' },
          { id: 'sign-below', name: 'Underneath', value: 'Rust or flaking metal on a young car', note: 'Look at the frame and the parts below. Rust that doesn’t fit the age of the car needs an explanation.' },
        ]}
      />
      <div className="prose-content">
        <p>
          Have a mechanic look as well. The FTC warns that water can <a href={SRC.ftcFlood.href} {...ext}>slowly destroy</a> a car&apos;s
          mechanical and electrical systems, so a flooded car can break down long after you bought it. Here is what a{' '}
          <Link href="/blog/pre-purchase-inspection">pre-purchase inspection</Link> covers.
        </p>

        <h2 id="title-rules" className="scroll-mt-24">Does the title show flood damage?</h2>
        <p>
          That depends on the state. We checked the rules of {FLOOD_TITLES.length} states. In {floodTitles('water').length} of them, the water
          itself decides. In {floodTitles('loss').length}, an insurer has to pay first, or the car has to be a total loss or a salvage car.{' '}
          {listText(floodTitles('none').map((r) => r.state))} have no flood brand of their own, and Mississippi names no limit.
        </p>
      </div>
      <NoteTable
        caption={`When a flood goes on the car title, in ${statesText(FLOOD_TITLES)}`}
        columns={['State', 'What the title says', 'When']}
        rows={FLOOD_TITLES.map((r) => ({
          id: `flood-${stateAnchor(r)}`,
          name: <a href={r.href} {...ext} className={tableLink}>{r.state}</a>,
          value: r.brand,
          note: r.when,
        }))}
      />
      <div className="prose-content">
        <p className="text-sm text-slate-500">
          Each state&apos;s name leads to its law or to its motor vehicle agency. We checked them on {formatRevised(FLOOD_TITLES_CHECKED)}.
          Words in quotation marks are the state&apos;s own. This is general information, not legal advice. For a state that isn&apos;t in the table, ask its{' '}
          <a href={SRC.usaDmv.href} {...ext}>motor vehicle agency</a>.
        </p>
        <p>
          How much damage makes a car a total loss is another rule that each state sets. See the{' '}
          <Link href="/total-loss-threshold-by-state">total loss threshold by state</Link>.
        </p>

        <h2>Can a flooded car have a clean title?</h2>
        <p>Yes, and there are three ways to get there:</p>
        <ul>
          <li>
            <strong>Nobody reported the flood.</strong> Not every policy covers floods. An owner without that cover can dry the car and sell
            it, and no insurer ever hears of it.
          </li>
          <li>
            <strong>The damage stayed below the limit.</strong> Where only a total loss counts, a flooded car that gets repaired keeps its
            clean title.
          </li>
          <li>
            <strong>The brand got lost on the way.</strong> The car gets a new title in another state, and the flood is no longer on it. That
            is called <Link href="/blog/title-washing">title washing</Link>. NMVTIS, the national title database,{' '}
            <a href={SRC.nmvtis.href} {...ext}>keeps the old brand</a>.
          </li>
        </ul>
        <p>
          Florida&apos;s motor vehicle agency warns of this itself: a flooded car from another state{' '}
          <a href={SRC.flFlood.href} {...ext}>can be sold in Florida with a clean title</a>. Where the cars come from is on our page about{' '}
          <Link href="/most-flooded-cars">flooded cars by state and storm</Link>.
        </p>

        <h2>Can you check for flood damage for free?</h2>
        <p>Partly. These checks cost nothing, and each of them misses something:</p>
        <ul>
          <li>
            <strong><a href={SRC.nicb.href} {...ext}>NICB&apos;s VINCheck</a></strong> shows cars that member insurers reported as a total loss
            or salvage. It can only know a car that was insured when it was damaged.
          </li>
          <li>
            <strong>State lookups.</strong> <a href="https://services.flhsmv.gov/MVCheckWeb/" {...ext}>Florida</a> shows the brands on a Florida title. More of them are in our list of{' '}
            <Link href="/odometer-check#free-lookups">free state lookups</Link>.
          </li>
          <li><strong>Your own eyes and nose.</strong> For a flood that nobody reported, the signs above are all there is.</li>
        </ul>

        <h2>Should you buy a car with a flood title?</h2>
        <p>
          Most buyers shouldn&apos;t. The FTC explains that a flood title stands for{' '}
          <a href={SRC.ftcFloodTitle.href} {...ext}>water deep enough to fill the engine compartment</a>, and nobody can tell you how much
          damage is still to come. Salt water is worse: <a href="#flood-tennessee">Tennessee</a> never again gives a title to a car that was totaled by it. If you still want
          the car, do this first:
        </p>
        <ul>
          <li><strong>Get an inspection in writing</strong> from a mechanic you choose, with the electrical system and all fluids.</li>
          <li><strong>Ask for the papers:</strong> photos of the damage, the repair bills, and where and when it happened.</li>
          <li><strong>Call your insurer</strong> and ask whether it covers the car. Not every company <Link href="/blog/rebuilt-salvage-title-insurance">insures a branded title</Link>.</li>
        </ul>
        <p>
          Leave a flooded electric or hybrid car alone. NHTSA says that its battery{' '}
          <a href={SRC.nhtsaEv.href} {...ext}>can give an electric shock and catch fire</a>.
        </p>

        <h2>What if you already bought a flooded car?</h2>
        <ol>
          <li><strong>Have a mechanic write down the damage</strong>, and keep the ad, the messages, and the contract.</li>
          <li>
            <strong>Report a dealer who hid the flood.</strong> The <a href={SRC.ftcFlood.href} {...ext}>FTC</a> names three places: NICB,
            ReportFraud.ftc.gov, and your <a href={SRC.usaAg.href} {...ext}>state attorney general</a>.
          </li>
          <li><strong>Ask a lawyer whether you can undo the sale.</strong> That depends on your state and on what the seller told you.</li>
        </ol>
      </div>
    </CheckLandingPage>
  );
}
