import type { ReactNode } from 'react';
import Link from 'next/link';
import JsonLd from '@/components/JsonLd';
import TruckLookup from '@/components/lookups/TruckLookup';
import { ProblemArticlePage, problemMetadata } from '@/components/problems/ProblemArticlePage';
import { Bar, NoteTable, Table, cell, ext, head, rowHead, tableLink } from '@/components/problems/Table';
import { SITE_URL, formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { webApplicationLd } from '@/lib/structured-data';
import {
  CRASHED_ANSWER, CRASHED_BY_YEAR, CRASHED_IN, DEFECTS_ANSWER, LIGHT_TRUCKS, TRAILERS_CRASHED, TRUCK_CHECK_PATH, crashedShare, offRoad,
} from '@/lib/truck-check';
import { ROADSIDE, TRUCKS_RETRIEVED } from '@/lib/truck-stats';
import { count, monthText } from '@/lib/wording';

// The free crash and inspection lookup for trucks, buses and trailers, with what its records mean. The figures are generated
// (scripts/fetch-truck-stats.mjs). Written at build time and served as a file: don't add `runtime = 'edge'`.
export const metadata = problemMetadata(TRUCK_CHECK_PATH.slice(1));

const GUIDE = '/how-to/semi-truck-vin';

const FILES = [
  {
    id: 'crashes',
    name: 'Crashes',
    value: 'Back to 1990',
    note: (
      <>
        Date, place, people killed and injured, and the company. A state{' '}
        <a href={SRC.fmcsaReportable.href} {...ext} className={tableLink}>reports a crash</a> of a truck over 10,000 lb or a bus when somebody was
        killed, somebody was treated for an injury away from the scene, or a vehicle had to be towed. Before 2007, the VIN is often missing.
      </>
    ),
  },
  {
    id: 'inspections',
    name: 'Roadside inspections',
    value: 'Since January 2024',
    note: 'Date, state, how thorough the inspection was, and the company. Trucks, buses, and trailers are all listed under their own VIN.',
  },
  {
    id: 'defects-found',
    name: 'Defects',
    value: 'Since January 2024',
    note: 'What the inspector found wrong with the vehicle, and if that took it off the road.',
  },
];

/** What fails a truck at its yearly inspection (SRC.truckYearlyList), and for the leaks SRC.truckLeaks: read January 2, 2027. */
const PARTS: readonly [part: Parameters<typeof offRoad>[0], name: string, check: string][] = [
  ['brakes', 'Brakes', 'No air leak that you can hear, no cracked drum, and at least 1/4 inch of lining on air drum brakes.'],
  ['tires', 'Tires', 'At least 4/32 inch of tread on the front tires and 2/32 inch on all others. No cuts down to the cords.'],
  ['lights', 'Lights', 'Every required lamp works. Try the turn signals and the brake lights too.'],
  ['suspension', 'Suspension', 'No broken or missing spring leaf, no cracked U-bolt or hanger, and no flat air spring.'],
  ['steering', 'Steering', 'With power steering, no more than 4¾ inches of free play on an 18-inch wheel, or 5¼ inches on a 20-inch wheel.'],
  ['leaks', 'Oil and grease leaks', 'None at all. Look under the engine and the axles, and at the wheel hubs.'],
  ['wheels', 'Wheels', 'No cracks, and no loose or missing nuts.'],
  ['fuel', 'Fuel system', 'No leak, a cap on every tank, and tanks that are firmly attached.'],
  ['coupling', 'Fifth wheel', 'No cracks, and no missing or loose bolts.'],
  ['frame', 'Frame', 'No part that is cracked, broken, loose, or sagging.'],
];
const mostOffRoad = Math.max(...PARTS.map(([part]) => offRoad(part)));
const mostPercent = Math.max(...CRASHED_BY_YEAR.map((y) => y.percent));

const Ext = ({ to, children }: { to: { href: string }; children: ReactNode }) => <a href={to.href} {...ext}>{children}</a>;

export default function SemiTruckVinCheckPage() {
  return (
    <ProblemArticlePage slug={TRUCK_CHECK_PATH.slice(1)} tool={<TruckLookup source={SRC.fmcsaCrashes.href} />}>
      <JsonLd
        data={webApplicationLd({
          name: 'Semi truck crash and inspection lookup by VIN',
          url: `${SITE_URL}${TRUCK_CHECK_PATH}`,
          category: 'ReferenceApplication',
          modified: TRUCKS_RETRIEVED,
        })}
      />

      <div className="prose-content">
        <h2 id="what-it-shows" className="scroll-mt-24">What does the lookup show?</h2>
        <p>
          Three files of the Federal Motor Carrier Safety Administration (FMCSA), the part of the U.S. Department of Transportation that
          oversees trucks and buses:
        </p>
      </div>
      <NoteTable caption="What the three federal files hold" columns={['File', 'How far back', 'What is in it']} rows={FILES} />
      <div className="prose-content">
        <p>
          It doesn&apos;t show smaller crashes, repairs, titles, loans, or the mileage. For those, see{' '}
          <a href="#before-you-buy">what else to check</a>.
        </p>

        <h2 id="read-the-result" className="scroll-mt-24">How do you read the result?</h2>
        <ul>
          <li>
            <strong>A crash doesn&apos;t say who was at fault.</strong> FMCSA lists crashes{' '}
            <Ext to={SRC.safer}>&ldquo;without any determination as to responsibility.&rdquo;</Ext>
          </li>
          <li>
            <strong>The towed vehicle may not be the truck.</strong> The file only says that at least one vehicle had to be towed. Ask for
            photos and the repair invoice.
          </li>
          <li>
            <strong>&ldquo;Out of service&rdquo; is serious.</strong> The vehicle{' '}
            <Ext to={SRC.fmcsaGlossary}>had to stay off the road</Ext> until the defect was repaired. So there should be an invoice for it.
          </li>
          <li>
            <strong>Not every inspection is about the truck.</strong> At a Level III inspection, only the driver and the papers are checked.
            No defects there means nothing for the truck.
          </li>
          <li>
            <strong>A defect that comes back is a warning.</strong> The same bad brakes at three inspections show how the company looked
            after the truck.
          </li>
          <li>
            <strong>The USDOT number tells you who ran the truck.</strong> Compare it with what the seller says. In FMCSA&apos;s free{' '}
            <Ext to={SRC.safer}>SAFER system</Ext>, it opens the record of that company, with its crashes and inspections.
          </li>
        </ul>

        <h2 id="how-common" className="scroll-mt-24">How many used semi trucks have been in a crash?</h2>
        <p>{CRASHED_ANSWER}</p>
      </div>
      <Table
        caption={`Semi trucks inspected in ${CRASHED_IN} that have a crash on file, by model year`}
        columns={
          <>
            <th scope="col" className={head}>Model year</th>
            <th scope="col" className={head}>Trucks looked up</th>
            <th scope="col" className={head}>With a crash on file</th>
          </>
        }
      >
        {CRASHED_BY_YEAR.map((y) => (
          <tr key={y.year} className="border-t border-slate-100">
            <th scope="row" className={rowHead}>{y.year}</th>
            <td className={`${cell} tabular-nums`}>{count(y.trucks)}</td>
            <td className={`${cell} w-1/2`}>
              <span className="font-semibold text-slate-900 tabular-nums">{y.percent}%</span>
              <span aria-hidden="true" className="mt-1 block h-1.5 min-w-1 rounded-r bg-blue-600" style={{ width: `${(100 * y.percent) / mostPercent}%` }} />
            </td>
          </tr>
        ))}
      </Table>
      <div className="prose-content">
        <p>
          Of the straight trucks, such as box trucks and dump trucks, {crashedShare('straight')} have a crash on file. Of the motor coaches
          it is {crashedShare('coach')}, and of the school buses {crashedShare('schoolBus')}. Vehicles that were wrecked for good aren&apos;t
          among them, because we looked only at those that were still on the road.
        </p>
        <p>
          So a crash on file is no reason to walk away from an older truck. It is a reason to ask what was damaged, who repaired it, and
          whether somebody measured the frame.
        </p>

        <h2 id="defects" className="scroll-mt-24">What takes trucks off the road?</h2>
        <p>{DEFECTS_ANSWER}</p>
        <p>
          The table counts the defects on the truck itself, without its trailer. The last column is what the{' '}
          <Ext to={SRC.truckYearlyList}>federal yearly inspection</Ext> and the <Ext to={SRC.truckLeaks}>rule about leaks</Ext> ask for, so you
          can check the same points before you buy.
        </p>
      </div>
      <NoteTable
        caption="Defects that took a truck off the road since January 2024, by part, and what to check before you buy"
        columns={['Part', 'Took a truck off the road', 'Check before you buy']}
        rows={PARTS.map(([part, name, check]) => ({ id: `part-${part}`, name, value: <Bar value={offRoad(part)} max={mostOffRoad} />, note: check }))}
      />
      <div className="prose-content">
        <p>
          We left out how the load was secured ({count(offRoad('load'))} defects), because you don&apos;t buy that with the truck. Worn or loose
          driveline parts took a truck off the road {count(offRoad('driveline'))} times.
        </p>

        <h2 id="before-you-buy" className="scroll-mt-24">What else should you check before you buy a used truck?</h2>
        <ol>
          <li>
            <strong>The maintenance file.</strong> A trucking company must keep <Ext to={SRC.truckRecords}>a record of inspections and repairs</Ext>{' '}
            for each truck. But it has to keep them only for one year, and for six months after the truck is gone. So ask now, not later.
          </li>
          <li>
            <strong>The last yearly inspection.</strong> Every commercial truck and trailer needs <Ext to={SRC.truckInspection}>one in 12 months</Ext>,
            with the proof on board. The report lists the parts that failed.
          </li>
          <li>
            <strong>The VIN itself.</strong> It must be the same on the label, the frame, and the title. Our guide shows{' '}
            <Link href={GUIDE}>where to find a semi truck&apos;s VIN and how to read it</Link>.
          </li>
          <li>
            <strong>Recalls.</strong> Several truck makers have <Link href={`${GUIDE}#truck-recalls`}>a free recall lookup by VIN</Link>.
          </li>
          <li>
            <strong>Loans and theft.</strong> Find out if somebody still <Link href="/lien-check">has a lien on the truck</Link>, and run the{' '}
            <Link href="/stolen-vehicle-check">free theft lookups</Link>.
          </li>
          <li>
            <strong>The truck on a lift.</strong> Let a diesel mechanic look at it who doesn&apos;t work for the seller, and bring the table
            above.
          </li>
        </ol>

        <h2 id="which-vehicles" className="scroll-mt-24">Does it work for trailers, buses, and pickups?</h2>
        <ul>
          <li>
            <strong>Trailers:</strong> the inspections, yes. Crashes are usually filed under the VIN of the truck. Only {TRAILERS_CRASHED}{' '}
            trailers has one on file. A trailer that was only used privately, such as a boat trailer, usually isn&apos;t in the files.
          </li>
          <li><strong>Buses:</strong> yes. School buses and motor coaches are in all three files.</li>
          <li>
            <strong>Pickups and vans:</strong> when they worked for a business. Since January 2024, those of Ford, RAM, Chevrolet, and GMC
            were inspected at the roadside more than {LIGHT_TRUCKS} times. So look up a used heavy-duty pickup too. The result can show that a
            company used it, and which one.
          </li>
        </ul>

        <h2 id="method" className="scroll-mt-24">Where do the records and figures come from?</h2>
        <ul>
          <li>
            <strong>The lookup.</strong> Your browser asks FMCSA&apos;s open data directly: the <Ext to={SRC.fmcsaCrashes}>Crash File</Ext>, the{' '}
            <Ext to={SRC.fmcsaInspections}>inspections</Ext>, and the <Ext to={SRC.fmcsaViolations}>defects</Ext>. You always get what the files hold
            at that moment.
          </li>
          <li>
            <strong>Trucks with a crash.</strong> We took the vehicles that were inspected in {CRASHED_IN} and looked up each VIN in the Crash
            File on {formatRevised(TRUCKS_RETRIEVED)}. The agency&apos;s server does the matching and sends us only the totals, so we see no VINs.
          </li>
          <li>
            <strong>Defects.</strong> They are from the inspections between {monthText(ROADSIDE.from)} and {monthText(ROADSIDE.to)}. One
            inspection can find several.
          </li>
          <li>
            <strong>What we leave out.</strong> The Crash File also has a text for the kind of crash. Since 2020, that text is plainly wrong:
            it calls thousands of crashes an &ldquo;explosion or fire.&rdquo; We don&apos;t show it.
          </li>
        </ul>
      </div>
    </ProblemArticlePage>
  );
}
