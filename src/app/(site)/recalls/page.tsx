import { Fragment } from 'react';
import Link from 'next/link';
import { CheckLandingPage, checkMetadata } from '@/components/checks/CheckLandingPage';
import { NoteTable, ext, tableLink } from '@/components/problems/Table';
import { NHTSA_RECALL_YEARS, RECALL_LOOKUP_BRANDS, RECALL_LOOKUPS, RECALL_LOOKUPS_CHECKED } from '@/lib/recall-lookups';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';

export const runtime = 'edge';
export const metadata = checkMetadata('recalls');

/** "Recalls since 1999." */
const sentence = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}.`;
/** An address that breaks only after a dot or a slash. */
const address = (site: string) => site.split(/(?<=[./])/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>);

export default function Page() {
  return (
    <CheckLandingPage slug="recalls">
      <div className="prose-content">
        <h2 id="lookups" className="scroll-mt-24">Which free recall lookup should you use?</h2>
        <p>
          Start with the one of NHTSA, the federal agency for road safety. It covers almost every brand, and a license plate is enough.
          For an older car, also use <a href="#makers">the car maker&apos;s own lookup</a>. None of them asks for money or an account.
        </p>
      </div>
      <NoteTable
        caption="Free recall lookups compared"
        columns={['Lookup', 'What you enter', 'What it shows, and what is missing']}
        rows={[
          {
            id: 'lookup-nhtsa',
            name: <a href={SRC.nhtsaRecalls.href} {...ext} className={tableLink}>NHTSA</a>,
            value: 'VIN, or license plate and state',
            note: `Safety recalls that haven't been repaired on the car. Missing: most recalls over ${NHTSA_RECALL_YEARS} years old, service campaigns, some very small makers, and cars that a new recall doesn't list yet.`,
          },
          {
            id: 'lookup-maker',
            name: <a href="#makers" className={tableLink}>The car maker</a>,
            value: 'VIN',
            note: "Only its own brands. Many go back to the 1990s, and some also show service campaigns, which aren't safety recalls.",
          },
          {
            id: 'lookup-check-to-protect',
            name: <a href={SRC.checkToProtect.href} {...ext} className={tableLink}>Check To Protect</a>,
            value: 'VIN, license plate and state, or a photo of either',
            note: (
              <>
                Run by the National Safety Council, a nonprofit. Missing: some makers, such as Tesla, and{' '}
                <a href={SRC.checkToProtectFaq.href} {...ext} className={tableLink}>most cars over 15 years old</a>.
              </>
            ),
          },
        ]}
      />
      <div className="prose-content">
        <p>
          A search by plate uses the records of the state motor vehicle agencies, which can be out of date. If the result shows another car,
          search by VIN. Here is <Link href="/license-plate-lookup">what else you can check with a license plate</Link>.
        </p>

        <h2 id="makers" className="scroll-mt-24">Recall lookups by car brand</h2>
        <p>
          These {RECALL_LOOKUP_BRANDS} brands have a lookup of their own. Each address leads to the maker&apos;s page, where you enter the
          VIN. The brand names lead to our pages, with the recalls of each model.
        </p>
      </div>
      <NoteTable
        caption="The car makers' own recall lookups"
        columns={['Brand', 'Free lookup', 'What it shows']}
        rows={RECALL_LOOKUPS.map((l) => ({
          id: l.id,
          name: l.brands.map(([name, slug], i) => (
            <span key={name}>
              {i > 0 && ', '}
              {slug ? <Link href={`/vin-check/${slug}`} prefetch={false} className={tableLink}>{name}</Link> : name}
            </span>
          )),
          value: <a href={l.href} {...ext} className={tableLink}>{address(l.site)}</a>,
          note: `${sentence(l.shows)}${l.also ? ` ${l.also}` : ''}`,
        }))}
      />
      <div className="prose-content">
        <p className="text-sm text-slate-500">
          We checked these pages on {formatRevised(RECALL_LOOKUPS_CHECKED)}. The last column repeats what each page says about its search.
        </p>
        <p>
          Checking a heavy truck? Here are <Link href="/how-to/semi-truck-vin#truck-recalls">the lookups of Freightliner, Mack, and other
          truck makers</Link>.
        </p>
        <p>
          Makers that sell 25,000 or more cars and light trucks a year in the US have to run such a lookup.{' '}
          <a href={SRC.recallLookupRule.href} {...ext}>The federal rule</a> also says how:
        </p>
        <ul>
          <li>It is free, and you don&apos;t have to register.</li>
          <li>It carries no advertising.</li>
          <li>It is updated at least every seven days and shows the date.</li>
          <li>It goes back at least 15 years.</li>
          <li>It names a recall even when there is no repair for it yet.</li>
        </ul>
        <p>So if a recall lookup wants your email address or a payment first, use another one.</p>

        <h2 id="results" className="scroll-mt-24">What does the result mean?</h2>
      </div>
      <NoteTable
        caption="What the result of a recall lookup means"
        columns={['Result', 'What it means', 'What to do']}
        rows={[
          {
            id: 'result-none',
            name: '0 unrepaired recalls',
            value: "No open safety recall is known for this car today. Repaired recalls aren't shown.",
            note: 'Look again shortly before you buy: a very new recall may not list every car yet.',
          },
          {
            id: 'result-open',
            name: 'Open or incomplete',
            value: 'The car is part of the recall, and no repair was reported.',
            note: (
              <>
                Any dealer of the brand repairs it, free in most cases. If the seller says it was done, ask for the invoice: at BMW, for
                example, a repair <a href="#lookup-bmw" className={tableLink}>can take up to 30 days to show</a>.
              </>
            ),
          },
          {
            id: 'result-no-remedy',
            name: 'Remedy not yet available',
            value: 'The recall counts, but the repair or the parts are not ready.',
            note: 'Ask the maker whether the car is safe to drive until then. The maker sends a second letter when the repair is ready.',
          },
          {
            id: 'result-warning',
            name: 'Do not drive, or park outside',
            value: 'A warning for the most dangerous recalls.',
            note: (
              <>
                “Do not drive”: leave the car parked until it is repaired, and ask the dealer how to get it there. “Park outside”: keep it
                away from buildings, because it can catch fire even when it is parked. Here are{' '}
                <Link href="/most-recalled-cars" className={tableLink}>the recalls with such a warning</Link>.
              </>
            ),
          },
          {
            id: 'result-campaign',
            name: 'Service campaign, or customer satisfaction program',
            value: 'Not a safety recall. The maker improves a part or extends its warranty.',
            note: (
              <>
                Ask how long it is valid: these programs{' '}
                <a href={SRC.fordRecallFaq.href} {...ext} className={tableLink}>often end</a> after some time or mileage.
              </>
            ),
          },
        ]}
      />
      <div className="prose-content">
        <h2 id="free" className="scroll-mt-24">Is the repair free on a used car?</h2>
        <p>
          Yes, in most cases. The repair belongs to the car, not to its first owner, and the warranty plays no role. Your rights are in{' '}
          <a href={SRC.recallFree.href} {...ext}>federal law</a>:
        </p>
        <ul>
          <li>
            <strong>15 years.</strong> The repair is free when the car was first sold no more than 15 years before the recall was announced.
            The car&apos;s age today doesn&apos;t count: a recall from 2015 is still free on a 2005 car.
          </li>
          <li>
            <strong>No end date.</strong> A safety recall <a href={SRC.fordRecallFaq.href} {...ext}>doesn&apos;t expire</a>.
          </li>
          <li>
            <strong>60 days.</strong> If the car isn&apos;t repaired properly within 60 days after you brought it in, that normally counts as
            too long. Then the maker has to replace the car or pay you back its price, less depreciation. The days don&apos;t count before the
            date that the recall letter names for the repair.
          </li>
          <li>
            <strong>Money back.</strong> Did you pay for the same repair before the recall? The maker needs a plan to{' '}
            <a href={SRC.recallRefund.href} {...ext}>refund such repairs</a>, usually from a year before the recall on. Keep the invoice.
          </li>
        </ul>
        <p>
          Anybody can bring the car in, <a href={SRC.checkToProtectFaq.href} {...ext}>without the title or proof of ownership</a>. If a dealer
          refuses or wants money for the repair, call the maker first, and then NHTSA at 888-327-4236.
        </p>

        <h2 id="buying" className="scroll-mt-24">Can a car be sold with an open recall?</h2>
        <p>
          A used car can. <a href={SRC.recallFree.href} {...ext}>Federal law</a> forbids it only for new cars and for the cars of rental
          companies with 35 or more vehicles: they have to be repaired first. So look up the VIN yourself before you buy:
        </p>
        <ul>
          <li>Ask the seller to have the recall repaired before you pay. It costs the seller only the time.</li>
          <li>Ask for the dealer&apos;s invoice, and look up the VIN again.</li>
          <li>If there is no repair yet, ask the maker whether you may drive the car. If not, wait or look for another one.</li>
        </ul>
        <p>
          Our <Link href="/blog/vin-number-check-recalls">guide to recalls for buyers</Link> has the questions to ask, and{' '}
          <Link href="/years-to-avoid">car years to avoid</Link> shows which model years owners complain about far more often.
        </p>

        <h2 id="letters" className="scroll-mt-24">Why did you get no letter about a recall?</h2>
        <p>
          The maker writes <a href={SRC.recallLetters.href} {...ext}>to the owner in the state&apos;s records</a>, at the latest 60 days after
          it reports the recall to NHTSA. When a car was sold in the meantime, the letter can go to the owner before you. So don&apos;t wait
          for the mail:
        </p>
        <ul>
          <li>
            Save the VIN in NHTSA&apos;s free <a href={SRC.saferCarApp.href} {...ext}>SaferCar app</a>. It sends you an alert when the car is
            recalled.
          </li>
          <li>
            Or look up the VIN twice a year. NHTSA suggests{' '}
            <a href={SRC.recallClocks.href} {...ext}>the days when the clocks change</a>.
          </li>
        </ul>
      </div>
    </CheckLandingPage>
  );
}
