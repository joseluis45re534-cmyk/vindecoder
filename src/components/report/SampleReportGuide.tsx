import Link from 'next/link';
import { SRC } from '@/lib/sources';
import type { SampleGuide } from '@/lib/sample-report-guides';

// Server component: the sample's own explainer, passed into the client report
// view as children so it is part of the initial HTML (see sample-report-guides.ts).
export default function SampleReportGuide({ guide }: { guide: SampleGuide }) {
  return (
    <section className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 sm:p-7">
      <h2 className="font-display text-xl font-bold text-slate-900">{guide.h2}</h2>
      <div className="mt-4 space-y-3 text-sm text-slate-600 leading-relaxed">
        {guide.paragraphs.map((p) => (
          <p key={p.slice(0, 40)}>{p}</p>
        ))}
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-widest text-blue-600">Check this on a real car</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {guide.links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="inline-flex text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-full transition"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-400">
        Sources:{' '}
        {guide.sources.map((k, i) => (
          <span key={k}>
            {i > 0 && ' · '}
            <a href={SRC[k].href} rel="noopener" target="_blank" className="underline hover:text-slate-600">
              {SRC[k].label}
            </a>
          </span>
        ))}
      </p>
    </section>
  );
}
