import Link from 'next/link';
import { CheckLandingPage, checkMetadata } from '@/components/checks/CheckLandingPage';
import NewYorkMileage from '@/components/lookups/NewYorkMileage';
import { NoteTable, ext, tableLink } from '@/components/problems/Table';
import { INSPECTION_LOOKUPS, MILEAGE_LOOKUPS, MILEAGE_LOOKUPS_CHECKED, MILEAGE_RECORDS } from '@/lib/mileage-lookups';
import { AGES, MILEAGE_PATH, allCars, miles } from '@/lib/mileage';
import { CARS_AGAIN } from '@/lib/mileage-stats';
import { ROLLED_BACK } from '@/lib/problem-figures';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { stateAnchor, statesText } from '@/lib/state-rules';
import { count } from '@/lib/wording';

export const runtime = 'edge';
export const metadata = checkMetadata('odometer-check');

/** A ten-year-old car, as the example of a normal and of a very low mileage. */
const older = allCars(AGES[1]);

export default function Page() {
  return (
    <CheckLandingPage slug="odometer-check">
      <div className="prose-content">
        <h2 id="free-lookups" className="scroll-mt-24">Where can you look up a car&apos;s past mileage?</h2>
        <p>
          No free lookup covers the whole country. These {statesText(MILEAGE_LOOKUPS)} show you a mileage they have on file, and each one
          knows only its own records. All you need is the VIN. Virginia also wants the make, model, and year.
        </p>
      </div>
      <NoteTable
        caption="State lookups that show the recorded mileage of a car"
        columns={['State', 'Cost', 'What you see']}
        rows={MILEAGE_LOOKUPS.map((l) => ({
          id: `mileage-${stateAnchor(l)}`,
          name: <a href={l.href} {...ext} className={tableLink}>{l.state}</a>,
          value: l.cost,
          note: l.state === 'New York' ? <>{l.shows} <a href="#new-york" className={tableLink}>Look it up right here</a>.</> : l.shows,
        }))}
      />
      <div className="my-10">
        <NewYorkMileage source={SRC.nyInspections.href} />
      </div>
      <div className="prose-content">
        <p>
          We checked the lookups in the table on {formatRevised(MILEAGE_LOOKUPS_CHECKED)}. Other states show past inspections or emissions tests by VIN, but
          their pages don&apos;t say whether the mileage is included:{' '}
          {INSPECTION_LOOKUPS.map((l, i) => (
            <span key={l.state}>
              {i > 0 && (i === INSPECTION_LOOKUPS.length - 1 ? ', and ' : ', ')}
              <a href={l.href} {...ext}>{l.state}</a>
            </span>
          ))}
          .
        </p>
        <p>
          A car that has moved leaves gaps in such a lookup. NMVTIS, the national title database, closes some of them, because every state has
          to report <a href={SRC.nmvtisStateData.href} {...ext}>the mileage from the title</a>. You see it in a paid report, ours included. Ask the
          seller for service invoices as well, because each one shows a date and a mileage.
        </p>

        <h2 id="records" className="scroll-mt-24">Which states send you a car&apos;s mileage history?</h2>
        <p>
          These {statesText(MILEAGE_RECORDS)} do, even when the car isn&apos;t yours. In Georgia, Missouri, and Oregon, anybody can order it,
          but you don&apos;t get the owners&apos; names. Kentucky and Pennsylvania ask for more. Write to the state that issued the title.
        </p>
      </div>
      <NoteTable
        caption="States that send you the mileage history of a car"
        columns={['State', 'Fee', 'What you get']}
        rows={MILEAGE_RECORDS.map((r) => ({
          id: `record-${stateAnchor(r)}`,
          name: <a href={r.href} {...ext} className={tableLink}>{r.state}</a>,
          value: r.cost,
          note: r.shows,
        }))}
      />
      <div className="prose-content">
        <p>
          Many other states give such records only to the owner, or for a reason that <a href={SRC.dppa.href} {...ext}>the privacy law</a>{' '}
          names. There, ask the seller to order the title history and to show it to you. In Washington, for example,{' '}
          <a href={SRC.waRecords.href} {...ext}>it is free</a> for the person who owns the car.
        </p>

        <h2 id="signs" className="scroll-mt-24">How can you spot a rolled-back odometer on the car?</h2>
        <p>
          First compare the reading with the <Link href={MILEAGE_PATH}>typical mileage of its model and year</Link>. Half of all {older.year} cars
          in New York State, for example, have more than {miles(older.middle)} miles, and only one in 20 has fewer than {miles(older.rare)}. So a
          very low number can be real, but ask for papers that prove it.
        </p>
        <p>
          The car also has to look as old as its mileage. Most of these tips come from{' '}
          <a href={SRC.nhtsaOdometer.href} {...ext}>NHTSA</a>, the federal agency for road safety:
        </p>
      </div>
      <NoteTable
        caption="Signs of a rolled-back odometer"
        columns={['Where', 'Warning sign', 'What to do']}
        rows={[
          { id: 'sign-title', name: 'Title', value: 'A mileage that is smudged or hard to read', note: 'Ask for the original instead of a photo, and compare it with the dashboard.' },
          { id: 'sign-service', name: 'Service papers and stickers', value: 'A higher mileage than the dashboard shows', note: 'Look for oil-change stickers on the door frame, in the glove box, and under the hood.' },
          { id: 'sign-tires', name: 'Tires', value: 'New tires on a car with 20,000 miles or less', note: 'Such a car should still have its first set. Ask why it was replaced.' },
          { id: 'sign-pedals', name: 'Pedals, steering wheel, and seat', value: 'Worn smooth at a low mileage', note: 'Look at the gas and brake pedals first. New pedal covers on an old car are a reason to ask, too.' },
          { id: 'sign-odometer', name: 'Old odometer with turning numbers', value: 'Crooked numbers or gaps between them', note: 'Tap the dashboard. If the numbers wobble, NHTSA’s advice is to walk away.' },
        ]}
      />
      <div className="prose-content">
        <p>
          A digital odometer shows no such traces. NHTSA says that tampering with one is even harder to detect, because it has no moving parts.
          So the recorded readings and the wear have to tell you.
        </p>

        <h2 id="title-words" className="scroll-mt-24">What do the mileage words on a title mean?</h2>
        <p>
          The <a href={SRC.odoDisclosure.href} {...ext}>federal rule</a> gives the seller three statements to choose from, and{' '}
          <a href={SRC.odoExempt.href} {...ext}>some vehicles are exempt</a>. The exact words differ a little from state to state.
        </p>
      </div>
      <NoteTable
        caption="What the mileage words on a car title mean"
        columns={['On the title', 'What it means', 'Good to know']}
        rows={[
          { id: 'word-actual', name: 'Actual', value: 'The seller says that the reading is right', note: 'It is a statement to the best of the seller’s knowledge, not a proof. Compare it with older readings.' },
          { id: 'word-excess', name: 'In excess of mechanical limits', value: 'The odometer went past its highest number and started again', note: 'With five digits, 34,000 on the dashboard can be 134,000 miles.' },
          { id: 'word-not-actual', name: 'Not actual', value: 'The reading is wrong, and nobody vouches for the real one', note: <>The odometer may have been broken, replaced, or turned back. See our guide to the <Link href="/blog/not-actual-mileage-title" className={tableLink}>not actual mileage title</Link>.</> },
          { id: 'word-exempt', name: 'Exempt', value: 'The seller didn’t have to state the mileage', note: <>Usually because of <a href="#exempt" className={tableLink}>the car’s age</a>.</> },
        ]}
      />
      <div className="prose-content">
        <p>
          Some states add words of their own. Wisconsin marks a title{' '}
          <a href={SRC.wiTitleTerms.href} {...ext}>&ldquo;Tampered&rdquo;</a> when it learns that somebody altered the odometer.
        </p>

        <h2 id="lower-reading" className="scroll-mt-24">Is a lower reading always fraud?</h2>
        <p>
          No. We followed {count(CARS_AGAIN.all)} cars from one yearly inspection in New York State to the next, and about one in{' '}
          {Math.round(CARS_AGAIN.all / CARS_AGAIN.lower)} had a lower reading the second time. The{' '}
          <a href={SRC.nyInspections.href} {...ext}>state&apos;s data</a> doesn&apos;t say why. Look for one of these reasons before you accuse
          anybody:
        </p>
        <ul>
          <li>
            <strong>A typing mistake.</strong> Somebody left out or swapped a digit. The readings before and after it show that.
          </li>
          <li>
            <strong>Kilometers.</strong> A car from Canada or Mexico may have been recorded in them: 100,000 kilometers are about 62,000 miles.
          </li>
          <li>
            <strong>A replaced odometer.</strong> When the new one can&apos;t show the old mileage, federal law says to{' '}
            <a href={SRC.odoRepair.href} {...ext}>set it to zero and put a notice on the left door frame</a>, with the old mileage and the
            date.
          </li>
          <li>
            <strong>An old number.</strong> Somebody copied the mileage from the last title, so it doesn&apos;t fit the date.
          </li>
        </ul>
        <p>Ask the seller for a paper that proves the reason. Without one, treat the real mileage as unknown, and the price should show that.</p>

        <h2>How common is odometer fraud?</h2>
        <p>
          In {ROLLED_BACK.month}, CARFAX estimated that about <a href={SRC.rollbacks.href} {...ext}>{ROLLED_BACK.cars} cars</a> on U.S.
          roads have a rolled-back odometer, roughly {ROLLED_BACK.more} more than five years earlier. On average, more than{' '}
          {ROLLED_BACK.miles} miles were missing, and the car was worth about {ROLLED_BACK.dollars} less than it seemed.{' '}
          {ROLLED_BACK.states} have the most such cars.
        </p>
        <p>
          You will often read that more than 450,000 cars a year are sold with a false reading. That figure is from NHTSA, but{' '}
          <a href={SRC.odoStudy.href} {...ext}>the study behind it</a> is from 2002.
        </p>

        <h2 id="exempt" className="scroll-mt-24">Which cars need a mileage statement?</h2>
        <p>
          When a car changes hands, federal law makes the seller <a href={SRC.odoTransfer.href} {...ext}>state the mileage in writing</a>.{' '}
          <a href={SRC.odoExempt.href} {...ext}>How long that lasts</a> depends on the model year:
        </p>
        <ul>
          <li>
            <strong>2011 and newer:</strong> for 20 years. A 2015 car needs the statement until the end of 2034.
          </li>
          <li><strong>2010 and older:</strong> no longer.</li>
          <li><strong>Trailers, and trucks over 16,000 lb:</strong> never.</li>
        </ul>
        <p>
          So a 2011 or newer car without any reading on its papers is a warning sign. On an older car it is normal, and the service records
          count all the more. Our guide shows <Link href="/blog/odometer-disclosure-statement">how to fill in the statement</Link>.
        </p>

        <h2>What if you already bought a car with a false reading?</h2>
        <p>
          Collect the proof first: the title, the ad, the messages, and the records with the higher mileage. Somebody who falsified the mileage
          to defraud you is liable for <a href={SRC.odoDamages.href} {...ext}>three times your loss or $10,000</a>, whichever is more, and you
          have two years to sue. Report it to your state&apos;s <a href={SRC.usaConsumer.href} {...ext}>consumer protection office</a> as well. Our guide
          goes through it step by step:{' '}
          <Link href="/blog/bought-a-car-with-a-rolled-back-odometer">bought a car with a rolled-back odometer</Link>.
        </p>
      </div>
    </CheckLandingPage>
  );
}
