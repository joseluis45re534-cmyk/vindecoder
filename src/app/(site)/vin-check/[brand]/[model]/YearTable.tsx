import type { NhtsaYear } from '@/lib/model-nhtsa';
import { count } from '@/lib/wording';

const head = 'px-3 py-2.5 font-semibold';
const cell = 'px-3 py-2 text-slate-700';

type Row = Pick<NhtsaYear, 'year' | 'recalls' | 'complaints' | 'complaintPart'>;

/** What the dashes and the part names in the table mean; '' when it has neither. */
export const yearTableNote = (years: readonly Row[]): string =>
  [
    years.some((y) => y.complaintPart) && 'A part is named when it leads that year outright.',
    years.some((y) => y.recalls === null || y.complaints === null) && "A dash means that NHTSA's public data has no figure for that year.",
  ].filter(Boolean).join(' ');

/** Recalls and owner complaints by model year, newest first: the same table for the newer and the older cars. */
export default function YearTable({ caption, years }: { caption: string; years: readonly Row[] }) {
  const parts = years.some((y) => y.complaintPart);
  return (
    <div className="not-prose overflow-x-auto my-6">
      <table className="w-full text-sm border border-slate-200 rounded-xl overflow-hidden">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-slate-50 text-slate-500 text-left">
          <tr>
            <th scope="col" className={head}>Model year</th>
            <th scope="col" className={head}>Recalls</th>
            <th scope="col" className={head}>Owner complaints</th>
            {parts && <th scope="col" className={head}>Named most by owners</th>}
          </tr>
        </thead>
        <tbody>
          {[...years].sort((a, b) => b.year - a.year).map((y) => (
            <tr key={y.year} className="border-t border-slate-100 align-top">
              <th scope="row" className="px-3 py-2 font-semibold text-slate-900 text-left">{y.year}</th>
              <td className={cell}>{y.recalls === null ? '—' : count(y.recalls)}</td>
              <td className={cell}>{y.complaints === null ? '—' : count(y.complaints)}</td>
              {parts && <td className={cell}>{y.complaintPart ? `${y.complaintPart.part} (${count(y.complaintPart.count)})` : '—'}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
