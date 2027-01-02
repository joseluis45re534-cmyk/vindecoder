'use client';

import Link from 'next/link';
import { ArrowRight, TriangleAlert } from 'lucide-react';
import { VinLookup, WrongDigit, link } from '@/components/lookups/VinLookup';
import { Table, cell, head, rowHead } from '@/components/problems/Table';
import { newYorkMileage, type NewYorkRecord, type Reading } from '@/lib/new-york-mileage';
import { count, plural, shortDate } from '@/lib/wording';

/** "about 18,000 miles a year", from the first and the last reading. Undefined when they are less than ten months apart. */
function inAYear(readings: readonly Reading[]): string | undefined {
  const known = readings.filter((r) => r.miles);
  if (known.length < 2 || readings.some((r) => r.lower)) return undefined;
  const [newest, oldest] = [known[0], known[known.length - 1]];
  const days = (Date.parse(newest.day) - Date.parse(oldest.day)) / 86_400_000;
  if (days < 300) return undefined;
  const thousands = Math.round(((newest.miles! - oldest.miles!) * 365) / days / 1000);
  return thousands ? `about ${count(thousands * 1000)} miles a year` : 'less than 500 miles a year';
}

function Result({ found: { car, readings }, vin }: { found: NewYorkRecord; vin: string }) {
  const lower = readings.filter((r) => r.lower).length;
  const yearly = inAYear(readings);
  return (
    <>
      <p className="text-sm text-slate-500">
        <span className="font-mono text-slate-700">{vin}</span>
        {car && ` · ${car}`}
      </p>
      {readings.length > 0 ? (
        <>
          {lower > 0 ? (
            <p className="mt-3 flex items-start gap-2 font-semibold text-red-700">
              <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                {lower === 1 ? 'One reading is' : `${lower} readings are`} lower than an earlier one. That isn&apos;t always fraud:{' '}
                <a href="#lower-reading" className="underline underline-offset-2">look for the reason</a>.
              </span>
            </p>
          ) : (
            <p className="mt-3 font-semibold text-slate-900">
              {plural(readings.length, 'inspection')} in New York{readings.length > 1 && ', and no reading that is lower than an earlier one'}.
              {yearly && <span className="font-normal text-slate-700"> The car was driven {yearly}.</span>}
            </p>
          )}
          <Table
            caption="The mileage of this car at its inspections in New York State"
            columns={
              <>
                <th scope="col" className={head}>Inspected on</th>
                <th scope="col" className={head}>Mileage</th>
                <th scope="col" className={head}>Since the last reading</th>
              </>
            }
          >
            {readings.map((r) => (
              <tr key={r.day} className={`border-t border-slate-100 ${r.lower ? 'bg-red-50' : ''}`}>
                <th scope="row" className={`${rowHead} whitespace-nowrap`}>{shortDate(r.day)}</th>
                <td className={`${cell} tabular-nums`}>{r.miles ? count(r.miles) : 'None entered'}</td>
                <td className={`${cell} tabular-nums`}>
                  {r.since === undefined ? '–' : r.since < 0 ? `${count(-r.since)} lower` : `+${count(r.since)}`}
                </td>
              </tr>
            ))}
          </Table>
        </>
      ) : (
        <p className="my-3 font-semibold text-slate-900">No inspection in New York in the last five years.</p>
      )}
      <ul className="list-disc space-y-2 pl-5 text-slate-700">
        {readings.length > 0 ? (
          <>
            <li>The odometer in the car must show more today than the newest reading here.</li>
            <li>
              Compare the newest reading with the <Link href="/average-car-mileage" prefetch={false} className={link}>typical mileage of its model and year</Link>.
            </li>
          </>
        ) : (
          <>
            <WrongDigit vin={vin} />
            <li>That is normal for a car from another state, and for a new one.</li>
          </>
        )}
        <li>Our preview shows for free which other records we find for this VIN.</li>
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

/** The free lookup on /odometer-check. `source`: the page about the data (SRC.nyInspections). */
export default function NewYorkMileage({ source }: { source: string }) {
  return (
    <VinLookup
      id="new-york"
      title="Was the car ever in New York?"
      intro="Then look up its mileage here. New York publishes the odometer reading of every inspection in the last five years. Free, without an account."
      placeholder="Type or paste the VIN"
      agency="New York State"
      source={source}
      ask={newYorkMileage}
      summary={({ readings }) => (readings.length ? `${plural(readings.length, 'inspection')} in New York.` : 'No inspection in New York in the last five years.')}
    >
      {(found, vin) => <Result found={found} vin={vin} />}
    </VinLookup>
  );
}
