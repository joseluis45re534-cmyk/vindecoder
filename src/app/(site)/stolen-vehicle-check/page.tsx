import Link from 'next/link';
import { CheckLandingPage, checkMetadata } from '@/components/checks/CheckLandingPage';
import { NoteTable, ext, tableLink } from '@/components/problems/Table';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { stateAnchor } from '@/lib/state-rules';
import { PLATE_THEFT_PLACES, THEFT_LOOKUPS, THEFT_LOOKUPS_CHECKED } from '@/lib/theft-lookups';

export const runtime = 'edge';
export const metadata = checkMetadata('stolen-vehicle-check');

/** The link to a lookup, with the office that runs it below. */
const lookup = (place: string, by: string, href: string) => (
  <>
    <a href={href} {...ext} className={tableLink}>{place}</a>
    <span className="block text-xs font-normal text-slate-500">{by}</span>
  </>
);

export default function Page() {
  return (
    <CheckLandingPage slug="stolen-vehicle-check">
      <div className="prose-content">
        <h2 id="lookups" className="scroll-mt-24">Where can you look up a stolen car?</h2>
        <p>
          Start with the lookup of NICB, whatever state you are in. It covers the whole country, but it knows only what insurers report. The
          others show police reports, each one only those of its own state, city, or country. So also use the one of each place where the car
          was registered before.
        </p>
      </div>
      <NoteTable
        caption="Official lookups of stolen cars"
        columns={['Place', 'What you enter', 'What it shows']}
        rows={[
          {
            id: 'lookup-nicb',
            name: lookup('All states', 'NICB VINCheck', SRC.nicb.href),
            value: 'VIN',
            note: 'Thefts of the last five years in which the car wasn’t found, and salvage cars, as reported by the insurers that take part. No police reports. Five searches in 24 hours.',
          },
          ...THEFT_LOOKUPS.map((l) => ({
            id: `lookup-${stateAnchor({ state: l.place })}`,
            name: lookup(l.place, l.by, l.href),
            value: l.enter,
            note: l.shows,
          })),
        ]}
      />
      <div className="prose-content">
        <p>
          We read these pages on {formatRevised(THEFT_LOOKUPS_CHECKED)} and searched the websites of all 50 states for more. Your state
          isn&apos;t in the table? Then we found no public lookup there, and you can <a href="#police">ask the police</a>.
        </p>

        <h2 id="police" className="scroll-mt-24">Can the police check whether a car is stolen?</h2>
        <p>
          Yes, and they see more than you do. Officers search the <a href={SRC.ncic.href} {...ext}>National Crime Information Center</a>{' '}
          (NCIC), the FBI&apos;s database with the records of police agencies nationwide. It isn&apos;t open to the public.
        </p>
        <p>
          So ask at your local police department or sheriff&apos;s office. The Washington State Patrol says that{' '}
          <a href={SRC.wspStolen.href} {...ext}>any commissioned police officer</a> can see whether a car is recorded as stolen. Call first to
          ask whether they do it for buyers, and have the VIN and the plate ready.
        </p>
        <p>
          Many states also have the VIN looked at before a car from another state gets a title. That happens after you have paid, so don&apos;t
          wait for it. Here are the <Link href="/vin-inspection-by-state">VIN inspection rules of each state</Link>.
        </p>

        <h2 id="plate" className="scroll-mt-24">Can you check a license plate instead of the VIN?</h2>
        <p>
          In some places, yes. {PLATE_THEFT_PLACES} have a lookup that takes a plate, for cars stolen there, and so does Mexico. NICB,
          Colorado, and Canada want the VIN.
        </p>
        <p>
          The VIN is the better number. A thief can put other plates on a car in a minute. A plate can also be stolen by itself: Alaska lists
          stolen plates next to the stolen cars. So a hit on the plate doesn&apos;t always mean that the car is stolen, and no hit doesn&apos;t
          clear it. Our page on <Link href="/license-plate-lookup">license plate lookups</Link> says what else a plate tells you.
        </p>

        <h2 id="results" className="scroll-mt-24">What does the result mean?</h2>
        <p>Every lookup has its own words, but there are five kinds of answers.</p>
      </div>
      <NoteTable
        caption="What the result of a stolen vehicle check means"
        columns={['Result', 'What it means', 'What to do']}
        rows={[
          {
            id: 'result-stolen', name: 'Reported stolen', value: 'The list has an open theft report for this number',
            note: <>Don&apos;t pay, and don&apos;t confront the seller. Tell the police what you found and where the car is. The <a href={SRC.khpUsed.href} {...ext} className={tableLink}>Kansas Highway Patrol</a> gives buyers the same advice.</>,
          },
          {
            id: 'result-possible', name: 'Possible match', value: 'The report still has to be confirmed',
            note: <>Compare all 17 characters, and ask the police. Canada&apos;s lookup says that such a car <a href={SRC.cpicAbout.href} {...ext} className={tableLink}>may or may not be stolen</a>.</>,
          },
          {
            id: 'result-recovered', name: 'Stolen and recovered', value: 'The car was stolen once and found again',
            note: <>It can be sold legally, but it may be damaged, or parts may be missing. Read what a <Link href="/blog/theft-recovery-title" className={tableLink}>theft recovery title</Link> means.</>,
          },
          {
            id: 'result-nothing', name: 'Nothing found', value: 'This list has no open report for the number',
            note: <>That is good, but no proof. <a href="#missed" className={tableLink}>A stolen car can come up clean</a>.</>,
          },
          {
            id: 'result-other', name: 'Another car', value: 'The VIN belongs to another make, model, or year',
            note: <>Read the number off the car again. If it still doesn&apos;t fit, don&apos;t buy. Here is what it means when <Link href="/blog/vin-on-title-does-not-match-car" className={tableLink}>the VIN and the title differ</Link>.</>,
          },
        ]}
      />
      <div className="prose-content">
        <h2 id="missed" className="scroll-mt-24">Why can a stolen car come up clean?</h2>
        <ul>
          <li>
            <strong>The theft is too new.</strong> The owner has to notice and report it first. Then it depends on the list: Chicago&apos;s is
            updated every hour, Arizona&apos;s twice a day, and Alaska&apos;s every night.
          </li>
          <li>
            <strong>It is too old.</strong> NICB&apos;s lookup goes back <a href={SRC.nicbTerms.href} {...ext}>five years</a>.
          </li>
          <li>
            <strong>It happened somewhere else.</strong> A state&apos;s list has only its own reports. The{' '}
            <a href={SRC.austinUsed.href} {...ext}>Austin police</a> warn that cars stolen in other countries, and uninsured ones, don&apos;t
            show up in databases such as NICB&apos;s.
          </li>
          <li>
            <strong>The car wears the number of another one.</strong> Thieves copy the VIN of a similar car that isn&apos;t stolen. This is{' '}
            <Link href="/blog/what-is-vin-cloning">VIN cloning</Link>, and a lookup of the clean number finds nothing. Only the car itself
            gives it away.
          </li>
        </ul>

        <h2 id="signs" className="scroll-mt-24">How can you spot a stolen car yourself?</h2>
        <p>Make sure that the number you looked up belongs to the car in front of you. Check these seven things:</p>
        <ul>
          <li>
            <strong>The VIN is the same everywhere:</strong> on the dashboard, on the label at the driver&apos;s door, on the title, and on the
            registration.
          </li>
          <li>
            <strong>Nobody has touched the VIN plate.</strong> Canada&apos;s police name these signs:{' '}
            <a href={SRC.rcmpUsed.href} {...ext}>loose or mismatched rivets, screws instead of rivets, and scratches, tape, glue, or paint</a>{' '}
            on the number.
          </li>
          <li>
            <strong>The VIN describes this car.</strong> Our free <Link href="/vin-decoder">VIN decoder</Link> shows the make, model, year, and
            engine behind the number.
          </li>
          <li>
            <strong>The car&apos;s computer has the same VIN.</strong> South Dakota warns of cloned cars on which{' '}
            <a href={SRC.sdCloned.href} {...ext}>an OBD2 scanner shows another one</a>. Ask the mechanic who inspects the car to look.
          </li>
          <li>
            <strong>The keys and the ignition are original.</strong> Be careful with a loose ignition switch, or when a newer car comes with
            copied keys only.
          </li>
          <li>
            <strong>Plates and paint fit the car&apos;s age.</strong> New plates on an old car and fresh paint on a new one both need a good
            reason.
          </li>
          <li>
            <strong>The seller is the owner.</strong> The name on the photo ID has to be the one on the title. A very low price, a rush, and
            cash only are warning signs as well. Here is how to <Link href="/how-to/avoid-curbstoner">recognize a curbstoner</Link>.
          </li>
        </ul>
        <p>
          The signs on keys, plates, and paint come from the <a href={SRC.austinUsed.href} {...ext}>Austin police</a>, too. One of them alone
          proves nothing. If several come together, leave the car where it is and call the police.
        </p>

        <h2 id="report" className="scroll-mt-24">What does a history report add?</h2>
        <p>
          A lookup answers one question. Our report also has theft records that are closed by now, impounds, each title with its state and
          date, salvage and total-loss records, and odometer readings, as far as they are on record. So you see whether the seller&apos;s
          story fits. The theft records come from the National Vehicle Service.
        </p>
        <p>
          It doesn&apos;t contain the lists of NICB or the police, so use those as well. The same goes for other reports:{' '}
          <a href={SRC.nmvtis.href} {...ext}>NMVTIS</a>, the national title database, has theft data only in some cases.
        </p>

        <h2 id="bought" className="scroll-mt-24">What if you already bought a stolen car?</h2>
        <p>
          Call the police, and keep every paper and message. A buyer gets{' '}
          <a href={SRC.uccGoodTitle.href} {...ext}>only the rights that the seller had</a>, and a thief has none. The car goes back to its
          owner, or to <a href={SRC.nicbBuying.href} {...ext}>the insurer that paid for the theft</a>, and you have to get your money back
          from the seller. Our guides go through it step by step:
        </p>
        <ul>
          <li><Link href="/blog/what-happens-if-you-buy-a-stolen-car">What happens if you buy a stolen car</Link></li>
          <li><Link href="/blog/what-to-do-if-your-car-is-stolen">What to do if your own car is stolen</Link></li>
        </ul>
      </div>
    </CheckLandingPage>
  );
}
