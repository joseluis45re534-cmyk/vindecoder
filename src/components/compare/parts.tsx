import type { ReactNode } from 'react';
import { PROVIDERS_CHECKED, type ProviderFacts } from '@/lib/comparisons';
import { SRC } from '@/lib/sources';
import { formatRevised } from '@/lib/site';

// Shared by /compare, /compare/[slug] and /[x]-alternative.

const link = 'text-blue-600 underline underline-offset-2 hover:text-blue-700';

/** When and where the facts above it were checked: every table with a rival's price needs it. */
export function CheckedOn({ name, facts: { sources, priceSource } }: { name: string; facts: ProviderFacts }) {
  return (
    <p className="text-xs text-slate-500 mt-4 leading-relaxed">
      Checked on <time dateTime={PROVIDERS_CHECKED}>{formatRevised(PROVIDERS_CHECKED)}</time> on these pages:{' '}
      {sources.map((s) => (
        <span key={s.href}>
          <a href={s.href} target="_blank" rel="noopener noreferrer nofollow" className={link}>{s.label}</a>
          {'; '}
        </span>
      ))}
      <a href={SRC.nmvtisProviders.href} target="_blank" rel="noopener noreferrer" className={link}>
        U.S. Justice Department: approved NMVTIS providers
      </a>
      . {priceSource && `${priceSource} `}Prices are in U.S. dollars before tax and can change: the checkout at {name} shows today&apos;s.
    </p>
  );
}

/** Questions as headings, so a search engine sees each one with its answer. */
export function Questions({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="space-y-3">
      {items.map(({ q, a }) => (
        <details key={q} className="group bg-white rounded-2xl border border-slate-200 open:shadow-md transition-all">
          <summary className="flex items-center justify-between cursor-pointer list-none px-5 sm:px-6 py-4">
            <h3 className="font-bold text-slate-900">{q}</h3>
            <span className="ml-4 text-blue-600 transition-transform group-open:rotate-45 text-xl leading-none" aria-hidden="true">+</span>
          </summary>
          <p className="px-5 sm:px-6 pb-5 text-slate-600 leading-relaxed">{a}</p>
        </details>
      ))}
    </div>
  );
}

/** Feature / us / them. */
export function FactTable({ name, rows }: { name: string; rows: { feature: string; us: ReactNode; them: ReactNode }[] }) {
  const cell = 'px-3 sm:px-4 py-3 align-top';
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <table className="w-full table-fixed text-sm">
        <caption className="sr-only">CarVinLookup and {name} side by side</caption>
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left">
            <th scope="col" className={`${cell} w-[27%] font-semibold text-slate-700`}>
              <span className="sr-only">Feature</span>
            </th>
            <th scope="col" className={`${cell} font-semibold text-blue-700`}>CarVinLookup</th>
            <th scope="col" className={`${cell} font-semibold text-slate-700`}>{name}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.feature} className="border-b border-slate-100 last:border-0">
              <th scope="row" className={`${cell} text-left font-medium text-slate-900`}>{row.feature}</th>
              <td className={`${cell} text-slate-700`}>{row.us}</td>
              <td className={`${cell} text-slate-700`}>{row.them}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
