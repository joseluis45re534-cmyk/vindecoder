import type { ReactNode } from 'react';
import { stateAnchor } from '@/lib/state-rules';
import { count } from '@/lib/wording';

/** The lists of used-car problems share this plain table: its numbers must stay readable without a chart. */
export const cell = 'px-2 sm:px-3 py-2.5 align-top text-slate-700';
export const head = 'px-2 sm:px-3 py-2.5 font-semibold';
/** The first cell of a row, when it names the row. */
export const rowHead = 'px-2 sm:px-3 py-2.5 text-left align-top font-semibold text-slate-900';

/** For links to other sites. */
export const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;
/** A link inside a table, where .prose-content doesn't style it. */
export const tableLink = 'text-blue-700 underline underline-offset-2 hover:text-blue-900';

export function Table({ caption, columns, children }: { caption: string; columns: ReactNode; children: ReactNode }) {
  return (
    <div className="overflow-x-auto my-6">
      <table className="w-full text-sm bg-white border border-slate-200 rounded-xl overflow-hidden">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-slate-100 text-slate-600 text-left">
          <tr>{columns}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const stacked = 'grid grid-cols-[2fr_3fr] sm:table-row';

/** A table of three columns whose last one holds a sentence: on a phone it stands below the other two and takes the full width.
 *  The roles keep it a table for screen readers, because Safari forgets that once the layout is another one. */
export function NoteTable({ caption, columns, rows }: {
  caption: string;
  columns: readonly [string, string, string];
  rows: readonly { id: string; name: ReactNode; value: ReactNode; note: ReactNode }[];
}) {
  return (
    <div className="my-6">
      <table role="table" className="block sm:table w-full text-sm bg-white border border-slate-200 rounded-xl overflow-hidden">
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup" className="block sm:table-header-group bg-slate-100 text-slate-600 text-left">
          <tr role="row" className={stacked}>
            {columns.map((c, i) => (
              <th key={c} role="columnheader" scope="col" className={`${head} ${i === 2 ? 'max-sm:sr-only' : ''}`}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="block sm:table-row-group">
          {rows.map((r) => (
            <tr key={r.id} id={r.id} role="row" className={`${stacked} scroll-mt-24 border-t border-slate-100 target:bg-blue-50`}>
              <th role="rowheader" scope="row" className={rowHead}>{r.name}</th>
              <td role="cell" className={cell}>{r.value}</td>
              <td role="cell" className={`${cell} max-sm:col-span-2 max-sm:pt-0`}>{r.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A number with a bar under it, in proportion to the largest one of its column. `prefix`: "about", "up to". */
export function Bar({ value, max, prefix }: { value: number; max: number; prefix?: string }) {
  return (
    <>
      {prefix && `${prefix} `}
      <span className="font-semibold text-slate-900 tabular-nums">{count(value)}</span>
      <span aria-hidden="true" className="mt-1 block h-1.5 min-w-1 rounded-r bg-blue-600" style={{ width: `${(100 * value) / max}%` }} />
    </>
  );
}

/** "Ford F-150", "Honda CR-V": a short name with a hyphen stays on one line of a narrow column. */
export const Unbroken = ({ text }: { text: string }) => (
  <>
    {text.split(/(\S*-\S*)/).map((part, i) =>
      i % 2 && part.length < 9 ? <span key={i} className="whitespace-nowrap">{part}</span> : part,
    )}
  </>
);

/** Links to the states' rows in the table on the same page: "Iowa, Oklahoma, Wisconsin". `extra` stands in brackets after the name. */
export function StateLinks<T extends { state: string }>({ rules, extra }: { rules: readonly T[]; extra?: (r: T) => string }) {
  return (
    <>
      {rules.map((r, i) => (
        <span key={r.state}>
          {i > 0 && ', '}
          <a href={`#${stateAnchor(r)}`} className={tableLink}>{r.state}</a>
          {extra && ` (${extra(r)})`}
        </span>
      ))}
    </>
  );
}
