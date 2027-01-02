import Link from 'next/link';
import { CheckLandingPage, checkMetadata } from '@/components/checks/CheckLandingPage';
import { NoteTable, ext, tableLink } from '@/components/problems/Table';
import { PLATE_LOOKUPS_CHECKED, plateLookups, platePlaces, plateStates, type PlateTopic } from '@/lib/plate-lookups';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { stateAnchor } from '@/lib/state-rules';
import { PLATE_THEFT_PLACES } from '@/lib/theft-lookups';

export const runtime = 'edge';
export const metadata = checkMetadata('license-plate-lookup');

const lookups = (topic: PlateTopic, caption: string) => (
  <NoteTable
    caption={caption}
    columns={['Place', 'What you enter', 'What it shows']}
    rows={plateLookups(topic).map((l) => ({
      id: `${topic}-${stateAnchor({ state: l.place })}`,
      name: (
        <>
          <a href={l.href} {...ext} className={tableLink}>{l.place}</a>
          <span className="block text-xs font-normal text-slate-500">{l.by}</span>
        </>
      ),
      value: l.enter,
      note: l.shows,
    }))}
  />
);

export default function Page() {
  return (
    <CheckLandingPage slug="license-plate-lookup">
      <div className="prose-content">
        <h2 id="lookups" className="scroll-mt-24">What can you find out with a license plate?</h2>
        <p>
          That depends on your question, because each official lookup answers only one. For recalls, one lookup covers the whole country. The
          others belong to a state or a city.
        </p>
      </div>
      <NoteTable
        caption="What official lookups tell you about a license plate"
        columns={['Your question', 'Is the plate enough?', 'Where to look']}
        rows={[
          {
            id: 'ask-recalls', name: 'Does the car have open recalls?', value: 'Yes',
            note: <>At NHTSA, the federal agency for road safety. Enter the plate and its state, and compare the car in the result: plate records can be out of date. Here are <Link href="/recalls#lookups" className={tableLink}>all free recall lookups</Link>.</>,
          },
          {
            id: 'ask-stolen', name: 'Was it reported stolen?', value: 'In some places',
            note: <>{PLATE_THEFT_PLACES} have a lookup for cars stolen there. Here are <Link href="/stolen-vehicle-check#lookups" className={tableLink}>all lookups of stolen cars</Link>.</>,
          },
          {
            id: 'ask-registration', name: 'Is the registration valid?', value: `In ${plateStates('registration')}`,
            note: <>{platePlaces('registration')}. <a href="#registration" className={tableLink}>See the lookups</a>.</>,
          },
          {
            id: 'ask-emissions', name: 'Did it pass the emissions test?', value: 'In some states',
            note: <>{platePlaces('emissions')}. <a href="#emissions" className={tableLink}>See the lookups</a>.</>,
          },
          {
            id: 'ask-tickets', name: 'Does it have unpaid tickets?', value: 'In many cities',
            note: <>For example in {platePlaces('tickets')}. <a href="#tickets" className={tableLink}>See the lookups</a>.</>,
          },
          {
            id: 'ask-towed', name: 'Was it towed?', value: 'In many cities',
            note: <>For example in {platePlaces('towed')}. <a href="#towed" className={tableLink}>See the lookups</a>.</>,
          },
          {
            id: 'ask-vin', name: 'What is its VIN?', value: 'Not yet',
            note: <>Our plate-to-VIN search is launching soon. Until then, <a href="#vin" className={tableLink}>read the VIN on the car</a>.</>,
          },
          {
            id: 'ask-owner', name: 'Who owns it?', value: 'No',
            note: <>Federal law protects <a href="#owner" className={tableLink}>the owner&apos;s name and address</a>.</>,
          },
        ]}
      />
      <div className="prose-content">
        <p>
          We read the official pages on {formatRevised(PLATE_LOOKUPS_CHECKED)}. For registrations and emissions tests, we searched the
          websites of all 50 states. The cities are examples. If yours isn&apos;t here, look on its website for &ldquo;parking tickets&rdquo;
          or &ldquo;towed vehicles&rdquo;.
        </p>

        <h2 id="registration" className="scroll-mt-24">Can you check a car&apos;s registration by its license plate?</h2>
        <p>
          In {platePlaces('registration')}, yes. For a buyer it&apos;s a quick test: an expired registration can mean unpaid fees or a failed
          inspection, so ask the seller about it.
        </p>
      </div>
      {lookups('registration', 'Official lookups of a registration by license plate')}
      <div className="prose-content">
        <p>
          Other states want more than the plate. California, for example, shows{' '}
          <a href={SRC.caRegistration.href} {...ext}>the status of a renewal</a> if you also have the last five digits of the VIN. Nevada{' '}
          <a href={SRC.nvRecords.href} {...ext}>doesn&apos;t search its records by plate</a> for the public at all.
        </p>

        <h2 id="emissions" className="scroll-mt-24">Can you look up a smog check by license plate?</h2>
        <p>
          In {platePlaces('emissions')}, yes. The registration lookups of Georgia and Massachusetts above show the last test, too. If the car
          failed and the seller didn&apos;t mention it, ask why. Use the VIN when you have it, because California warns that{' '}
          <a href={SRC.caSmog.href} {...ext}>a car&apos;s plate number may change</a>.
        </p>
      </div>
      {lookups('emissions', 'Official lookups of emissions tests by license plate')}
      <div className="prose-content">
        <p>
          More states show past tests by VIN. Our <Link href="/odometer-check#free-lookups">odometer check</Link> links them, because some of
          them show the mileage as well.
        </p>

        <h2 id="tickets" className="scroll-mt-24">Can you look up parking tickets by license plate?</h2>
        <p>
          Yes, on the website of the city or court that wrote the ticket. There is no lookup for the whole country. These three show how it
          works:
        </p>
      </div>
      {lookups('tickets', 'City lookups of tickets by license plate')}
      <div className="prose-content">
        <p>
          Unpaid tickets can take the car off the road. Baltimore may{' '}
          <a href={SRC.baltimoreTickets.href} {...ext}>boot or impound a vehicle</a> with three or more parking tickets that are still unpaid
          after 30 days. In New York City, a car can be towed when its owner owes{' '}
          <a href={SRC.nycTowed.href} {...ext}>more than $350 in judgment debt</a> from tickets.
        </p>

        <h2 id="towed" className="scroll-mt-24">How do you find a towed car by its license plate?</h2>
        <p>Start with the city where it was parked. Some have an online search:</p>
      </div>
      {lookups('towed', 'City lookups of towed cars by license plate')}
      <div className="prose-content">
        <p>
          Nothing found? Then a private company may have towed the car, or it was stolen. Call the police where it was parked. In New York City,
          for example, <a href={SRC.nycTowed.href} {...ext}>the precinct can tell you</a> which of the two it is.
        </p>

        <h2 id="owner" className="scroll-mt-24">Can you find out who owns a car by its license plate?</h2>
        <p>
          No. Under the federal Driver&apos;s Privacy Protection Act, a state may give out{' '}
          <a href={SRC.dppa.href} {...ext}>names and addresses from its vehicle records only for listed purposes</a>, such as police work, court
          cases, and insurance claims. Getting them{' '}
          <a href={SRC.dppaFalse.href} {...ext}>with a false reason is against the law</a>. So be careful with any website that promises you a
          name for a plate.
        </p>
        <p>
          Do you need the owner after a crash or a hit-and-run? Give the plate to the police and to your insurer. Both are allowed to ask the
          state.
        </p>

        <h2 id="vin" className="scroll-mt-24">Can you get the VIN from a license plate?</h2>
        <p>
          Our plate-to-VIN search is launching soon. Until then, you don&apos;t need it if you can get near the car. On cars, SUVs, and light
          trucks, the VIN has to be{' '}
          <a href={SRC.vinPlacement.href} {...ext}>readable from outside, next to the left windshield pillar</a>. It&apos;s also on the label at
          the driver&apos;s door, the title, and the registration. Here are all the places{' '}
          <Link href="/blog/where-to-find-car-vin-number">where you find a VIN</Link>.
        </p>

        <h2 id="listing" className="scroll-mt-24">What if an ad shows only the plate?</h2>
        <p>
          Write down the state, too. Each state issues its own plates, so the number alone can belong to several cars. Then run the recall
          search with both, and compare the make, model, and year in the result with the ad.
        </p>
        <p>
          After that, ask the seller for the VIN. An honest one can send it before you drive to the car, and{' '}
          <Link href="/blog/is-it-safe-to-give-out-your-vin-number">sharing it is normally safe</Link>.
        </p>

        <h2 id="limits" className="scroll-mt-24">Why is the VIN better than the plate?</h2>
        <p>
          A plate can be replaced, moved to another car, or stolen. The VIN stays with the car from the factory on. That is why title brands,
          liens, and mileage are all filed under the VIN. Use the plate for a first look, and{' '}
          <Link href="/how-to/check-vin-number">check the VIN</Link> before you pay.
        </p>
      </div>
    </CheckLandingPage>
  );
}
