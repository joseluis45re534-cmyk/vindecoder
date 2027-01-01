import type { ReactNode } from 'react';
import { count } from '@/lib/wording';

/** The lists of used-car problems share this plain table: its numbers must stay readable without a chart. */
export const cell = 'px-2 sm:px-3 py-2.5 align-top text-slate-700';
export const head = 'px-2 sm:px-3 py-2.5 font-semibold';
/** The first cell of a row, when it names the row. */
export const rowHead = 'px-2 sm:px-3 py-2.5 text-left align-top font-semibold text-slate-900';

/** For links to other sites. */
export const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;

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
