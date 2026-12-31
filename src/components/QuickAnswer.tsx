import type { ReactNode } from 'react';
import Link from 'next/link';
import { formatRevised } from '@/lib/site';

/**
 * The answer at the top of a page, in 40–70 words that make sense when a search engine or an AI quotes them alone.
 * `updated` is the day the page's facts were last changed (never today's date), `from` where they come from.
 * Keep it outside .prose-content, whose heading style would blow up the label.
 */
export default function QuickAnswer({ children, updated, from }: { children: ReactNode; updated: string; from?: string }) {
  return (
    <div className="bg-white border border-blue-100 rounded-2xl p-6 shadow-sm">
      <h2 className="text-xs font-bold uppercase tracking-widest text-blue-700 mb-2">Quick answer</h2>
      <p className="text-slate-700 leading-relaxed">{children}</p>
      <p className="text-xs text-slate-500 mt-4">
        Last updated <time dateTime={updated}>{formatRevised(updated)}</time> by the{' '}
        <Link href="/about" className="underline hover:text-slate-700">CarVinLookup team</Link>
        {from && `, from ${from}`}
      </p>
    </div>
  );
}
