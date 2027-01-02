'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, Ban, Check } from 'lucide-react';
import { VinLookup, WrongDigit, digitFits, link } from '@/components/lookups/VinLookup';
import { MOST_CRASHES, MOST_INSPECTIONS, truckRecords, type Crash, type Inspection, type TruckRecords } from '@/lib/truck-records';
import { listText, plural, shortDate } from '@/lib/wording';

const h3 = 'mt-7 text-lg font-bold text-slate-900';
/** Older entries are folded up. */
const OPEN = 6;

const tookOffRoad = (i: Inspection) => i.defects.some((d) => d.outOfService);

/** The company's own page in FMCSA's SAFER system. */
const Usdot = ({ id }: { id: string }) => (
  <a
    href={`https://safer.fmcsa.dot.gov/query.asp?query_type=queryCarrierSnapshot&query_param=USDOT&query_string=${id}`}
    target="_blank"
    rel="noopener noreferrer"
    className={link}
  >
    USDOT {id}
  </a>
);

/** A list that shows its first entries and folds up the rest. */
function Entries<T>({ list, older, children }: { list: readonly T[]; older: string; children: (entry: T) => ReactNode }) {
  const items = (part: readonly T[]) => (
    <ul className="divide-y divide-slate-100">
      {part.map((entry, i) => <li key={i} className="py-3">{children(entry)}</li>)}
    </ul>
  );
  const rest = list.slice(OPEN);
  return (
    <>
      <div className="mt-1">{items(list.slice(0, OPEN))}</div>
      {rest.length > 0 && (
        <details className="border-t border-slate-100">
          <summary className="cursor-pointer py-3 font-semibold text-blue-700 hover:text-blue-900">Show {rest.length} older {older}</summary>
          {items(rest)}
        </details>
      )}
    </>
  );
}

function CrashEntry({ crash: c }: { crash: Crash }) {
  const facts = [
    c.vehicles > 0 && plural(c.vehicles, 'vehicle'),
    c.killed > 0 && `${plural(c.killed, 'person', 'people')} killed`,
    c.injured > 0 && `${plural(c.injured, 'person', 'people')} injured`,
    c.towed && (c.vehicles === 1 ? 'towed away' : 'at least one vehicle towed away'),
  ].filter(Boolean);
  return (
    <>
      <p className="font-semibold text-slate-900">{shortDate(c.day)}, {c.place}</p>
      <p className="mt-0.5 text-slate-700">{facts.join(' · ')}</p>
      {c.usdot && <p className="mt-0.5 text-sm text-slate-500">Company: <Usdot id={c.usdot} /></p>}
    </>
  );
}

function InspectionEntry({ inspection: i }: { inspection: Inspection }) {
  const out = i.defects.filter((d) => d.outOfService).length;
  return (
    <>
      <p className="font-semibold text-slate-900">
        {shortDate(i.day)}, {i.by}
        {i.afterCrash && <span className="font-normal text-slate-600"> (after a crash)</span>}
      </p>
      <p className="mt-0.5 text-slate-700">{i.level}</p>
      {i.defects.length > 0 ? (
        <>
          <p className={`mt-1 flex items-start gap-1.5 text-sm font-semibold ${out ? 'text-red-700' : 'text-slate-700'}`}>
            {out > 0 && <Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
            {plural(i.defects.length, 'defect')}
            {out > 0 ? `, ${out === i.defects.length && out > 1 ? 'all' : out} bad enough to take it off the road` : ', none bad enough to take it off the road'}
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-700">
            {i.defects.map((d) => (
              <li key={d.text}>
                {d.outOfService && <strong className="text-red-700">Out of service: </strong>}
                {d.text}
              </li>
            ))}
          </ul>
        </>
      ) : i.vehicleChecked ? (
        <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-700">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          No defect found on this vehicle
        </p>
      ) : (
        <p className="mt-1 text-sm text-slate-500">The vehicle itself wasn&apos;t examined.</p>
      )}
      {i.usdot && <p className="mt-1 text-sm text-slate-500">Company: <Usdot id={i.usdot} /></p>}
    </>
  );
}

/** What the answer means for somebody who wants to buy the vehicle. */
function NextSteps({ found: { crashes, inspections }, vin }: { found: TruckRecords; vin: string }) {
  const companies = [...new Set([...crashes, ...inspections].flatMap((r) => r.usdot ?? []))];
  const nothing = !crashes.length && !inspections.length;
  return (
    <>
      <h3 className={h3}>{nothing ? 'What that means' : 'What to do with it'}</h3>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-slate-700">
        {nothing && (
          <>
            <WrongDigit vin={vin} />
            <li>
              {digitFits(vin) && 'A good sign, but no proof. '}The files cover commercial vehicles only. Small crashes and repairs aren&apos;t in
              them, and the inspections start in January 2024.
            </li>
          </>
        )}
        {crashes.length > 0 && (
          <li>
            Ask the seller for the repair invoice and photos of {crashes.length === 1 ? 'the crash' : 'each crash'}. The file doesn&apos;t say who was at
            fault, how bad the damage was, or which vehicle was towed.
          </li>
        )}
        {inspections.some(tookOffRoad) && (
          <li>Ask for the invoice for every defect that took the vehicle off the road. It had to be repaired before the vehicle could drive on.</li>
        )}
        {companies.length > 1 && (
          <li>
            {companies.length > 5 ? plural(companies.length, 'company', 'companies') : listText(companies.map((c) => `USDOT ${c}`))} ran this vehicle.
            Compare that with what the seller says about earlier owners.
          </li>
        )}
        <li>
          Title, salvage, and theft records are somewhere else. Our preview shows for free how many we find for a VIN. For a heavy truck or a
          trailer, that can be few or none.
        </li>
      </ul>
      <Link
        href={`/report/${vin}`}
        prefetch={false}
        className="mt-4 inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 font-bold text-slate-800 transition-colors hover:bg-slate-50"
      >
        See the free preview <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </>
  );
}

function Result({ found, vin }: { found: TruckRecords; vin: string }) {
  const { kind, crashes, inspections } = found;
  const out = inspections.filter(tookOffRoad).length;
  return (
    <>
      <p className="text-sm text-slate-500">
        <span className="font-mono text-slate-700">{vin}</span>
        {kind && ` · ${kind}`}
      </p>
      <dl className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
        {[
          { n: crashes.length, most: MOST_CRASHES, what: crashes.length === 1 ? 'crash' : 'crashes', since: 'since about 1990' },
          { n: inspections.length, most: MOST_INSPECTIONS, what: inspections.length === 1 ? 'inspection' : 'inspections', since: 'since January 2024' },
          { n: out, most: MOST_INSPECTIONS, what: out === 1 ? 'time taken off the road' : 'times taken off the road', since: 'since January 2024' },
        ].map((t) => (
          <div key={t.what} className="flex flex-col-reverse rounded-xl bg-slate-50 p-3 sm:p-4">
            <dt className="text-sm leading-snug text-slate-700">
              {t.what} <span className="block text-xs text-slate-500">{t.since}</span>
            </dt>
            <dd className="text-2xl font-extrabold tabular-nums text-slate-900 sm:text-3xl">{t.n}{t.n >= t.most && '+'}</dd>
          </div>
        ))}
      </dl>

      {crashes.length > 0 && (
        <>
          <h3 className={h3}>Crashes</h3>
          <Entries list={crashes} older="crashes">{(c) => <CrashEntry crash={c} />}</Entries>
        </>
      )}
      {inspections.length > 0 && (
        <>
          <h3 className={h3}>Roadside inspections</h3>
          <Entries list={inspections} older="inspections">{(i) => <InspectionEntry inspection={i} />}</Entries>
        </>
      )}
      <NextSteps found={found} vin={vin} />
    </>
  );
}

/** The free lookup on /semi-truck-vin-check. `source`: the page about the data (SRC.fmcsaCrashes; the whole list of sources would only
 *  make the page heavier). */
export default function TruckLookup({ source }: { source: string }) {
  return (
    <VinLookup
      id="lookup"
      title="Look up a truck, bus, or trailer"
      intro="See its crashes and roadside inspections in the federal files. Free, without an account."
      placeholder="Type or paste the VIN"
      agency="the U.S. Department of Transportation"
      source={source}
      ask={truckRecords}
      summary={({ crashes, inspections }) => `${plural(crashes.length, 'crash', 'crashes')} and ${plural(inspections.length, 'roadside inspection')} on file.`}
    >
      {(found, vin) => <Result found={found} vin={vin} />}
    </VinLookup>
  );
}
