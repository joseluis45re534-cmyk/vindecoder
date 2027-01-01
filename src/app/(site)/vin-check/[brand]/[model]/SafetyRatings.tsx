import { Table, ext } from '@/components/problems/Table';
import type { StarRange } from '@/lib/model-nhtsa';
import { MODEL_NHTSA_RETRIEVED } from '@/lib/model-nhtsa-stats';
import { starsByYear, starsNumber, type Rated } from '@/lib/model-pages';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';

const KINDS = [['overall', 'Overall'], ['front', 'Frontal crash'], ['side', 'Side crash'], ['rollover', 'Rollover']] as const;

const Stars = ({ r }: { r?: StarRange | null }) =>
  r ? (
    <span className="whitespace-nowrap">
      {starsNumber(r)} <span className="sr-only">{r[1] === 1 ? 'star' : 'stars'}</span>
      <span aria-hidden="true" className="text-amber-600">★</span>
    </span>
  ) : (
    '—'
  );

/** NHTSA's star ratings for every model year since 2011, newest first. Its guidelines: whole stars, never one number for several ratings,
 *  the overall rating apart from the frontal one, no "safest". `before`: we also show cars that are older than these ratings. */
export default function SafetyRatings({ label, years, before }: { label: string; years: readonly Rated[]; before: boolean }) {
  const overall = starsByYear(years, 'overall');
  const all = years.flatMap((y) => KINDS.map(([kind]) => y[kind]));
  const notes = [
    'Five stars is the highest rating.',
    all.some((r) => r && r[0] !== r[1]) && 'A range means that versions of that year (body style, drive or powertrain) scored differently.',
    all.some((r) => !r) && 'A dash means that NHTSA lists no such rating.',
    'Compare overall and frontal ratings only with vehicles of the same class within 250 pounds.',
  ].filter(Boolean);
  return (
    <>
      <h2 id="safety-ratings">{label} safety ratings by model year</h2>
      <p>
        {overall ? (
          <>In NHTSA&apos;s 5-Star Safety Ratings, the {label} has these overall ratings: <strong>{overall}</strong>. They combine the ratings for frontal crash, side crash, and rollover.</>
        ) : (
          <>NHTSA&apos;s 5-Star Safety Ratings have results of single tests for the {label}, but no overall rating.</>
        )}
      </p>
      <div className="not-prose">
        <Table
          caption={`NHTSA's star ratings for the ${label} by model year, out of five stars`}
          columns={
            <>
              <th scope="col">Model year</th>
              {KINDS.map(([kind, name]) => <th key={kind} scope="col">{name}</th>)}
            </>
          }
        >
          {years.map((y) => (
            <tr key={y.year} className="border-t border-slate-100">
              <th scope="row">{y.year}</th>
              {KINDS.map(([kind]) => <td key={kind}><Stars r={y[kind]} /></td>)}
            </tr>
          ))}
        </Table>
      </div>
      <p className="text-sm text-slate-500">
        {notes.join(' ')}{' '}
        {before && (
          <>NHTSA changed its tests with model year 2011: the stars of older cars <a href={SRC.starsSince2011.href} {...ext}>can&apos;t be compared</a> with these and aren&apos;t listed. </>
        )}
        Source: NHTSA&apos;s <a href={SRC.nhtsaRatings.href} {...ext}>5-Star Safety Ratings</a>, retrieved {formatRevised(MODEL_NHTSA_RETRIEVED)}.
      </p>
    </>
  );
}
