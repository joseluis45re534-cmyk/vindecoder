import Link from 'next/link';
import { CheckLandingPage, checkMetadata } from '@/components/checks/CheckLandingPage';
import { NoteTable, ext, tableLink } from '@/components/problems/Table';
import { CAR_MARKS, REBUILT_TITLES_CHECKED, TITLE_WORDS, titleSource } from '@/lib/rebuilt-titles';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { stateAnchor, statesText } from '@/lib/state-rules';
import { RULES_WITH_AGE, TOTAL_LOSS_RULES_PATH } from '@/lib/total-loss-rules';

export const runtime = 'edge';
export const metadata = checkMetadata('salvage-check');

const law = (state: string) => ({ href: titleSource(state), ...ext });
const reconstructed = TITLE_WORDS.find((g) => g.id === 'words-reconstructed')!.states;

export default function Page() {
  return (
    <CheckLandingPage slug="salvage-check">
      <div className="prose-content">
        <h2 id="title-words" className="scroll-mt-24">What does the title of a repaired salvage car say?</h2>
        <p>
          That depends on the state. Once a salvage car has been repaired and may go back on the road, most states write “Rebuilt” or
          “Rebuilt salvage” on its title. Some use words you may not expect, but all of them tell you the same thing: it was a salvage car
          once.
        </p>
      </div>
      <NoteTable
        caption="What all 50 states and DC write on the title of a repaired salvage car"
        columns={['Words on the title', 'How many', 'States']}
        rows={TITLE_WORDS.map((g) => ({
          id: g.id,
          name: g.words,
          value: statesText(g.states).replace(/^[a-z]/, (c) => c.toUpperCase()),
          note: g.states.map((s, i) => (
            <span key={s.state}>
              {i > 0 && ', '}
              <a href={s.href} {...ext} className={tableLink}>{s.state}</a>
              {s.words && ` (${s.words})`}
            </span>
          )),
        }))}
      />
      <div className="prose-content">
        <p className="text-sm text-slate-500">
          Each state&apos;s name leads to its law or to its motor vehicle agency. We checked all of them on{' '}
          {formatRevised(REBUILT_TITLES_CHECKED)}. Titles often print the words in capital letters. This is general information, not legal
          advice.
        </p>
        <p>The words can mislead you, above all when a car comes from another state:</p>
        <ul>
          <li>
            <strong>“Reconstructed” has two meanings.</strong> In {statesText(reconstructed)} it stands for a repaired salvage car. In{' '}
            <a {...law('Wisconsin')}>Wisconsin</a> it is a car that was changed so much that it no longer looks like the original.{' '}
            <a href="https://dmv.alaska.gov/vehicle-services/reconstructed-or-homebuilt-vehicles/" {...ext}>Alaska</a> uses it for both. Here is{' '}
            <Link href="/blog/reconstructed-vs-rebuilt-vs-salvage-title">how the three words differ</Link>.
          </li>
          <li>
            <strong>A “salvage title” doesn&apos;t always mean “not for the road”.</strong> In <a {...law('New Mexico')}>New Mexico</a> you may
            drive a car with a salvage title, but not one with a salvage certificate.
          </li>
          <li>
            <strong>“Rebuilt” can stand for the smaller repair.</strong> <a {...law('Maine')}>Maine</a> uses it when fewer than five parts
            were replaced. With five or more, or when two cars were joined, the title says “Rebuilt salvage”.
          </li>
          <li>
            <strong>Old titles have old words.</strong> Idaho writes “Rebuilt salvage” today. In 2006 it was{' '}
            <a href="https://apps.itd.idaho.gov/Apps/MediaManagerMVC/PressRelease/Preview/554" {...ext}>“Repaired” or “Reconstructed”</a>.{' '}
            <a {...law('Iowa')}>Iowa</a> wrote “Prior salvage” until April 2025.
          </li>
          <li>
            <strong>The words change when the car moves.</strong> Texas writes “Rebuilt salvage”, whether the old title said “Rebuilt”,
            “Reconstructed”, or “Salvage”. That is in the state&apos;s{' '}
            <a href="https://www.txdmv.gov/sites/default/files/body-files/NMVTIS_to_Texas_Conversion_Chart.pdf" {...ext}>conversion chart</a>.
          </li>
        </ul>

        <h2 id="car-marks" className="scroll-mt-24">Is the car itself marked?</h2>
        <p>
          In {statesText(CAR_MARKS)} it is. Open the driver&apos;s door and look at the frame around it: that is where most of these marks are.
          A mark on the car doesn&apos;t go away when the car gets a new title somewhere else.
        </p>
      </div>
      <NoteTable
        caption="States that mark a repaired salvage car itself"
        columns={['State', 'Where to look', 'What you find there']}
        rows={CAR_MARKS.map((r) => ({
          id: `mark-${stateAnchor(r)}`,
          name: <a href={r.href} {...ext} className={tableLink}>{r.state}</a>,
          value: r.where,
          note: r.mark,
        }))}
      />
      <div className="prose-content">
        <p>
          A missing mark proves nothing. Most states don&apos;t have such a rule, as far as we could find, and somebody may have taken the mark
          off. Our <Link href="/accident-check">accident check</Link> names other signs of a repaired crash.
        </p>

        <h2 id="clean-title" className="scroll-mt-24">Can a wreck have a clean title?</h2>
        <p>Yes. These are the usual ways:</p>
        <ul>
          <li>
            <strong>The car was too old.</strong> In {RULES_WITH_AGE.length} states the salvage rule{' '}
            <Link href={TOTAL_LOSS_RULES_PATH}>stops at a certain age</Link>. New York, for example, generally puts no brand on the title of a
            car <a {...law('New York')}>older than eight model years</a>.
          </li>
          <li>
            <strong>The repair was small.</strong> <a {...law('Mississippi')}>Mississippi</a> leaves the brand off when only a few parts were
            replaced. <a {...law('North Carolina')}>North Carolina</a> can do so when the car is more than six model years old and the repair
            cost no more than 75% of its value.
          </li>
          <li>
            <strong>No insurer ever heard of it.</strong> The owner had no cover for the damage, or paid for the repair without a claim.
          </li>
          <li>
            <strong>The brand got lost on the way.</strong> The car gets a new title in another state, and the old brand is no longer on it.
            That is called <Link href="/blog/title-washing">title washing</Link>. NMVTIS, the national title database,{' '}
            <a href={SRC.nmvtis.href} {...ext}>keeps the old brand</a>.
          </li>
        </ul>

        <h2 id="free" className="scroll-mt-24">Can you check for a salvage title for free?</h2>
        <p>Partly. These checks cost nothing, and each of them misses something:</p>
        <ul>
          <li>
            <strong><a href={SRC.nicb.href} {...ext}>NICB&apos;s VINCheck</a></strong> shows cars that its member insurers reported as a total
            loss or salvage. A car that wasn&apos;t insured is missing.
          </li>
          <li>
            <strong>Two state lookups</strong> show the brands on their own titles:{' '}
            <a href="https://services.dps.ohio.gov/BMVOnlineServices/Search/Title" {...ext}>Ohio</a> and{' '}
            <a href="https://services.flhsmv.gov/MVCheckWeb/" {...ext}>Florida</a>. We found no others.
          </li>
          <li>
            <strong>The paper title.</strong> Ask to see it, and read both sides. In New York, the seller&apos;s statement about salvage is{' '}
            <a href="https://dmv.ny.gov/salvage/sell-a-salvage-vehicle-salvage-vehicle-disclosure" {...ext}>on the back</a>.
          </li>
          <li><strong>The car.</strong> Look for <a href="#car-marks">the marks above</a>.</li>
        </ul>
        <p>
          None of them covers every state. For that you need a search of NMVTIS, which our report includes. More on the free ways is in our guide
          to <Link href="/blog/check-salvage-title-free">checking a salvage title for free</Link>.
        </p>

        <h2 id="seller" className="scroll-mt-24">Does the seller have to tell you?</h2>
        <p>In many states yes, and in writing. Some of the rules are strict:</p>
        <ul>
          <li>
            <strong>Vermont:</strong> everyone who sells such a car has to say so, out loud and in writing. If they don&apos;t, you can{' '}
            <a {...law('Vermont')}>ask for your money back</a>, with taxes and fees.
          </li>
          <li>
            <strong>Delaware:</strong> a dealer needs your signature on a form that names the brand. Without it, you can{' '}
            <a {...law('Delaware')}>undo the purchase at any time</a> and get everything back.
          </li>
          <li>
            <strong>Florida:</strong> a seller who knows it has to tell you <a {...law('Florida')}>in writing before the sale</a>, and has to
            put it in the ad.
          </li>
          <li>
            <strong>New York:</strong> dealers and private sellers alike have to give you a statement, whatever the age of the car. Hiding it
            can cost them{' '}
            <a href="https://dmv.ny.gov/salvage/sell-a-salvage-vehicle-salvage-vehicle-disclosure" {...ext}>up to $2,000</a>.
          </li>
        </ul>
        <p>
          <a {...law('Arizona')}>Arizona</a>, <a {...law('Nevada')}>Nevada</a>, and{' '}
          <a href="https://gc.nh.gov/rsa/html/XXI/261/261-22.htm" {...ext}>New Hampshire</a> want it in writing, too. For any other state, ask its{' '}
          <a href={SRC.usaDmv.href} {...ext}>motor vehicle agency</a>.
        </p>

        <h2 id="buy" className="scroll-mt-24">Should you buy a car with a rebuilt title?</h2>
        <p>It can be a fair deal when you know what was broken, and when the price says so, too. Do this before you pay:</p>
        <ul>
          <li><strong>Ask for photos and bills.</strong> They show what was damaged, who repaired it, and which parts were replaced.</li>
          <li>
            <strong>Get your own inspection,</strong> above all of the frame and the air bags. The state&apos;s inspection doesn&apos;t replace
            it. North Carolina&apos;s law says that its inspection is there to prevent theft and{' '}
            <a {...law('North Carolina')}>doesn&apos;t certify that the car is safe</a>.
          </li>
          <li>
            <strong>Call your insurer first.</strong> Not every company{' '}
            <Link href="/blog/rebuilt-salvage-title-insurance">covers a car with a rebuilt title</Link> in full.
          </li>
        </ul>
        <p>
          Two guides go deeper: <Link href="/blog/is-a-rebuilt-title-bad">when a rebuilt title is worth it</Link>, and{' '}
          <Link href="/blog/rebuilt-title-what-it-means-and-what-to-check">what to check on such a car</Link>.
        </p>

        <h2 id="bought" className="scroll-mt-24">What if you bought one and nobody told you?</h2>
        <ol>
          <li>
            <strong>Collect proof.</strong> Get a history report or the state&apos;s title record that shows the brand. Keep the ad, the
            messages, and the contract.
          </li>
          <li>
            <strong>Write to the seller.</strong> Say what you found and what you want, such as your money back. Name your state&apos;s rule if
            it has one.
          </li>
          <li>
            <strong>Report it</strong> to your <a href={SRC.usaAg.href} {...ext}>state attorney general</a> and to the motor vehicle agency.
          </li>
          <li><strong>Ask a lawyer whether you can undo the sale.</strong> Do it soon, because there can be a deadline.</li>
        </ol>
      </div>
    </CheckLandingPage>
  );
}
