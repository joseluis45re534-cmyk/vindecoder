'use client';

import { ChevronRight, Download, Loader2 } from 'lucide-react';
import { dateText, type HistoryModel } from '@/lib/history-model';
import { anchor, LINK, Linked, Mark, TONE, useFold } from '@/components/report/history/parts';
import { Scale, scoreText } from '@/components/report/history/vehicle';

// The first page of our own report: what the records add up to, and what stands out.

export default function HistorySummary({ m, onDownload, downloading, downloadError }: {
  m: HistoryModel;
  onDownload: () => void;
  downloading: boolean;
  downloadError: string;
}) {
  const { h, verdict, grade } = m;
  const fold = useFold(m.findings.length, 6, 'findings');
  // Below the findings: what was looked up without a problem, and what did not come with the report.
  const rest = [
    { title: TONE.ok.words, checks: m.checks.filter((c) => c.tone === 'ok') },
    { title: 'Not available', checks: m.checks.filter((c) => c.status === 'Not available' && c.id !== 'warranty' && c.id !== 'value') },
  ].filter((r) => r.checks.length);
  // What the records say about its past; the page above has the engine, the body and so on.
  const facts = m.facts.flatMap((f) =>
    f.label === 'Last mileage' && m.perYear ? [f, { label: 'Average per year', value: m.perYear }] : ['Last mileage', 'Owners', 'Last title'].includes(f.label) ? [f] : [],
  );
  return (
    <div className="rounded-3xl border border-slate-200/70 bg-white p-5 text-pretty shadow-sm wrap-anywhere sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-bold leading-tight text-slate-900">Vehicle history report</h2>
          <p className="mt-1 font-semibold text-slate-700">{m.name}</p>
          <p className="mt-0.5 text-sm text-slate-600">
            VIN <span className="font-mono text-slate-800">{h.vin}</span>
          </p>
          <p className="mt-0.5 text-sm text-slate-600">
            {h.reportId && <span className="inline-block">Report no. {h.reportId}{h.madeOn && ' ·'}</span>}{' '}
            {h.madeOn && <span className="inline-block">Made on {dateText(h.madeOn)}</span>}
          </p>
        </div>
        <div className="max-sm:w-full">
          <button
            type="button"
            onClick={downloading ? undefined : onDownload}
            aria-disabled={downloading}
            aria-busy={downloading}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 font-bold text-white transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98] aria-disabled:opacity-70 max-sm:w-full"
          >
            {downloading ? <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Download className="h-5 w-5" aria-hidden="true" />}
            <span>{downloading ? 'Preparing…' : 'Download PDF'}</span>
          </button>
        </div>
      </div>
      {downloadError && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{downloadError}</p>}

      <div className={`mt-6 grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3.5 gap-y-2 rounded-2xl border p-4 sm:gap-x-4 sm:p-5 ${TONE[verdict.tone].soft} ${TONE[verdict.tone].line}`}>
        <Mark tone={verdict.tone} size="h-9 w-9" />
        <h3 className={`self-center font-display text-xl font-bold leading-snug ${TONE[verdict.tone].text}`}>{verdict.title}</h3>
        <p className="leading-relaxed text-slate-700 max-sm:col-span-2 sm:col-start-2"><Linked text={verdict.text} /></p>
      </div>

      {(grade || facts.length > 0) && (
        <div className={`mt-4 grid gap-x-4 gap-y-3 ${grade && facts.length ? 'sm:grid-cols-2' : ''}`}>
          {grade && (
            <div className="rounded-2xl border border-slate-200 p-4 sm:p-5">
              <h3 className="text-sm font-medium text-slate-600">Vehicle grade</h3>
              <p className="mt-0.5 font-display text-xl font-bold text-slate-900">{grade.letter}, {grade.word}</p>
              {grade.score !== undefined && <p className="text-sm text-slate-600">{scoreText(grade.score)}</p>}
              <div className="mt-3"><Scale letter={grade.letter} size="h-9 w-9 text-base" on={`${TONE[grade.tone].fill} text-white`} /></div>
              {m.sections.some((s) => s.id === 'grade') && <a href="#report-grade" className={`-mb-2 mt-1 inline-flex min-h-10 items-center text-sm ${LINK}`}>What the grade is made of</a>}
            </div>
          )}
          {/* What the grade is worth: on a phone under it, on a wider screen under both boxes */}
          {grade && m.notes.grade && <p className="text-xs leading-relaxed text-slate-600 sm:col-span-full sm:row-start-2">{m.notes.grade.join(' ')}</p>}
          {facts.length > 0 && (
            <dl className={`rounded-2xl border border-slate-200 px-4 sm:px-5 ${grade ? 'flex flex-col justify-center divide-y divide-slate-100 py-1.5 max-sm:mt-1 sm:col-start-2 sm:row-start-1' : 'flex flex-wrap gap-x-9 gap-y-3 py-4'}`}>
              {facts.map((f) => (
                <div key={f.label} className={grade ? 'flex items-baseline justify-between gap-3 py-3' : ''}>
                  <dt className="shrink-0 text-sm text-slate-600">{f.label}</dt>
                  <dd className={`font-display font-bold leading-snug text-slate-900 ${grade ? 'text-right' : 'mt-0.5 text-lg'}`}>{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}

      {m.findings.length > 0 && (
        <div className="mt-7">
          <h3 className="font-display text-lg font-bold text-slate-900">Key findings <span className="font-sans text-base font-medium text-slate-500">({m.findings.length})</span></h3>
          <ul className="mt-2 divide-y divide-slate-100">
            {m.findings.map((f, i) => (
              <li key={i} {...fold.item(i)} className="group relative flex gap-3 py-3.5">
                <Mark tone={f.tone} />
                <div className="min-w-0 flex-1">
                  <a href={anchor(m, f.to)} className="font-bold leading-snug text-slate-900 after:absolute after:inset-0 after:rounded-xl focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary group-hover:text-primary">{f.title}</a>
                  {f.detail && <p className="mt-0.5 text-sm leading-relaxed text-slate-600"><Linked text={f.detail} link={`relative z-10 ${LINK}`} /></p>}
                </div>
                <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
              </li>
            ))}
          </ul>
          {fold.button}
        </div>
      )}

      {rest.length > 0 && (
        <div className="mt-6 space-y-5 border-t border-slate-100 pt-5">
          {rest.map((r) => (
            <div key={r.title}>
              <h3 className="text-sm font-bold text-slate-900">{r.title}</h3>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {r.checks.map((c) => (
                  <li key={c.id}>
                    <a href={anchor(m, c.to)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-slate-200 px-3.5 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                      <Mark tone={c.tone} size="h-4 w-4" quiet /> {c.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
