import Link from 'next/link';
import { ProblemArticlePage, problemMetadata } from '@/components/problems/ProblemArticlePage';
import { StateMap } from '@/components/problems/StateMap';
import { NoteTable, StateLinks, ext, tableLink } from '@/components/problems/Table';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { stateAnchor, statesText } from '@/lib/state-rules';
import {
  INSPECTIONS_CHECKED, INSPECTION_AWAY, INSPECTION_NO, INSPECTION_OTHER, INSPECTION_SAFETY, INSPECTION_YES, NEED_TEXT, VIN_RULES,
  inspectedBy, vinRuleOf,
} from '@/lib/vin-inspections';

export const runtime = 'edge';
export const metadata = problemMetadata('vin-inspection-by-state');

export default function Page() {
  return (
    <ProblemArticlePage slug="vin-inspection-by-state">
      <div className="prose-content">
        <h2>States with and without a VIN inspection</h2>
        <p>
          In a VIN inspection, somebody reads the number off the car, compares it with the title, and signs a form. Our guide to{' '}
          <Link href="/blog/what-is-vin-verification">VIN verification</Link> explains what happens and what to bring.
        </p>
        <ul>
          <li>
            <strong>{statesText(INSPECTION_YES)} want one</strong> for a used car with a title from another state:{' '}
            <StateLinks rules={INSPECTION_YES} />.
          </li>
          <li>
            <strong>Some inspect the whole car</strong> instead: <StateLinks rules={INSPECTION_SAFETY} />.
          </li>
          <li>
            <strong>Elsewhere another rule applies.</strong> In <StateLinks rules={[vinRuleOf('Texas')]} /> you confirm the VIN yourself.
            In <StateLinks rules={[vinRuleOf('Wisconsin')]} />, ask the DMV first.
          </li>
        </ul>
        <p>Choose a state on the map to go to its rule.</p>
      </div>
      <StateMap
        label="The rule of each state"
        groups={[
          { label: 'VIN inspection', look: 'dark', states: INSPECTION_YES },
          { label: 'Another rule', look: 'pale', states: INSPECTION_OTHER },
          { label: 'Not for a car with a valid title', look: 'white', states: INSPECTION_NO },
        ]}
      />
      <div className="prose-content">
        <h2>VIN inspection rules for all 50 states and DC</h2>
        <p>
          The table is about a used passenger car with a valid, clean title from another state. Each state&apos;s name leads to its law or to
          its motor vehicle agency. We checked all of them on {formatRevised(INSPECTIONS_CHECKED)}.
        </p>
      </div>
      <NoteTable
        caption="Who must check the VIN on a used car from another state before it gets a title, for all 50 states and DC"
        columns={['State', 'VIN inspection', 'Good to know']}
        rows={VIN_RULES.map((r) => ({
          id: stateAnchor(r),
          name: <a href={r.source.href} {...ext} className={tableLink}>{r.state}</a>,
          value: (
            <>
              <span className={r.need === 'yes' ? 'font-semibold text-slate-900' : undefined}>{NEED_TEXT[r.need]}</span>
              {r.fee && (
                <span className="block">
                  {r.feeSource ? <a href={r.feeSource.href} {...ext} className={tableLink}>{r.fee}</a> : r.fee}
                </span>
              )}
            </>
          ),
          note: r.note,
        }))}
      />
      <div className="prose-content">
        <p className="text-sm text-slate-500">
          “No” means that a VIN inspection isn&apos;t on the state&apos;s list of papers for such a car. The office can still want one for
          yours, for example when the number doesn&apos;t fit the papers. Where the table names no fee, ask before you go. Laws change, and this
          is general information, not legal advice. Your state&apos;s <a href={SRC.usaDmv.href} {...ext}>motor vehicle agency</a> has the last
          word. Did your state change its rule? <Link href="/contact">Tell us</Link>.
        </p>

        <h2>Who can do a VIN inspection?</h2>
        <p>Each state decides that for itself. Call first, because not every office or police station does it.</p>
        <ul>
          <li><strong>The motor vehicle or title office:</strong> <StateLinks rules={inspectedBy('office')} />.</li>
          <li><strong>Police or a sheriff&apos;s office:</strong> <StateLinks rules={inspectedBy('police')} />.</li>
          <li>
            <strong>A licensed dealer:</strong> <StateLinks rules={inspectedBy('dealer')} />. In Oregon and Wyoming, only for a car that the
            dealer sells.
          </li>
          <li><strong>An inspection or emissions station:</strong> <StateLinks rules={inspectedBy('station')} />.</li>
        </ul>

        <h2>Can it be done in another state?</h2>
        <p>
          In some states, yes. <StateLinks rules={INSPECTION_AWAY} /> accept a check that was done where the car is now, often by a police
          officer there. That helps when you buy far from home. Ask your own state&apos;s agency which form it wants, before you travel.
        </p>

        <h2>What doesn&apos;t a VIN inspection tell you?</h2>
        <p>
          It is there to keep stolen cars from getting a title. AAMVA, the association of the state motor vehicle agencies, wants{' '}
          <a href={SRC.aamvaVin.href} {...ext}>every state to look at the VIN</a> of cars that were titled elsewhere. Three things it leaves
          out:
        </p>
        <ul>
          <li>
            <strong>The car&apos;s condition.</strong> Nobody looks at the engine, the brakes, or the frame. That is the job of a{' '}
            <Link href="/blog/pre-purchase-inspection">pre-purchase inspection</Link> by a mechanic you choose.
          </li>
          <li>
            <strong>Its history.</strong> Title brands from other states, total losses, and odometer readings are in the records. A{' '}
            <Link href="/vin-check">VIN check</Link> looks them up. Some states also{' '}
            <Link href="/salvage-check#car-marks">mark a repaired salvage car</Link> at the door.
          </li>
          <li>
            <strong>A warning in time.</strong> It usually comes when you apply for the title, after you have paid. So compare the VIN on the
            dashboard, on the driver&apos;s door, and on the title yourself before you buy, and{' '}
            <Link href="/stolen-vehicle-check#lookups">look it up in the lists of stolen cars</Link>. Here is{' '}
            <Link href="/how-to/check-vin-number">how to check a VIN</Link>, and what to do when{' '}
            <Link href="/blog/vin-on-title-does-not-match-car">the VIN and the title differ</Link>.
          </li>
        </ul>
      </div>
    </ProblemArticlePage>
  );
}
