import Link from 'next/link';
import { MileageRange } from '@/components/MileageRange';
import { Table, cell, ext, head, rowHead } from '@/components/problems/Table';
import { MILEAGE_MONTHS, MILEAGE_PATH, againstAll, carsIn, drivenInAYear, exampleYears, miles } from '@/lib/mileage';
import type { ModelMileage } from '@/lib/model-mileage';
import { SRC } from '@/lib/sources';
import { count, listText } from '@/lib/wording';

/** How many miles the cars of this model have, by model year, from New York's yearly inspections (scripts/fetch-model-mileage.mjs). */
export default function TypicalMileage({ brand, label, mileage }: { brand: string; label: string; mileage: ModelMileage }) {
  const { names, years, inAYear } = mileage;
  const { one, older } = exampleYears(years);
  const all = againstAll(one);
  const max = Math.max(...years.map((y) => y[3]));
  return (
    <>
      <h2 id="mileage">How many miles does a used {label} have?</h2>
      <p>
        In New York State, the typical <strong>{one[0]} {label}</strong> had <strong>{miles(one[2])} miles</strong> at its yearly
        inspection: half of them had more, half had fewer.
        {all && ` That is ${all.words} the typical car of that model year (${miles(all.all)}).`}
        {older && ` The typical ${older[0]} model had ${miles(older[2])}.`}
      </p>
      {inAYear && <p>{drivenInAYear(label, inAYear)}</p>}
      <div className="not-prose">
        <Table
          caption={`Typical mileage of the ${label} by model year`}
          columns={
            <>
              <th scope="col" className={head}>Model year</th>
              <th scope="col" className={head}>Typical mileage</th>
              <th scope="col" className={head}>Half of the cars had</th>
            </>
          }
        >
          {[...years].reverse().map(([year, low, middle, high]) => (
            <tr key={year} className="border-t border-slate-100">
              <th scope="row" className={rowHead}>{year}</th>
              <td className={`${cell} font-semibold text-slate-900 tabular-nums`}>{miles(middle)}</td>
              <td className={`${cell} w-1/2 tabular-nums`}>
                {miles(low)} to {miles(high)}
                <MileageRange low={low} middle={middle} high={high} max={max} />
              </td>
            </tr>
          ))}
        </Table>
      </div>
      <p>
        Compare the car in front of you with its model year. Far fewer miles can mean that it was driven little, but also that somebody
        turned the odometer back: <Link href="/odometer-check">check the reading against older ones</Link>. With far more miles, ask for
        the service records and expect a lower price. Here is the{' '}
        <Link href={`${MILEAGE_PATH}#${brand}`} prefetch={false}>typical mileage of other models</Link>.
      </p>
      <p className="text-sm text-slate-500">
        Source: New York State&apos;s <a href={SRC.nyInspections.href} {...ext}>open data on vehicle inspections</a>,{' '}
        {count(carsIn(years))} cars with passenger plates, inspected between {MILEAGE_MONTHS}. A quarter of the cars had fewer miles than
        the range shown, a quarter had more.{names.length > 1 && ` New York files the ${label} under ${names.length} names, all counted here: ${listText(names)}.`}{' '}
        Cars elsewhere may have more: New York has the <a href={SRC.milesPerResident.href} {...ext}>fewest miles driven per resident</a> of all
        states.
      </p>
    </>
  );
}
