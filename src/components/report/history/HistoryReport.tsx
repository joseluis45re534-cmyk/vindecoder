'use client';

import { useEffect, type ReactNode } from 'react';
import type { HistoryModel, SectionId } from '@/lib/history-model';
import { SideContents, TopContents } from '@/components/report/history/Contents';
import { anchor, iconOf, Mark, SectionCard, TONE } from '@/components/report/history/parts';
import { PhotoProvider } from '@/components/report/history/Photos';
import {
  Checked, Damage, Inspections, Liens, Odometer, Other, Owners, Photos, Recalls, Sales, Salvage, Thefts, Timeline, Titles,
} from '@/components/report/history/records';
import { About, Grade, Specs, Steps, Terms, Value, Warranty } from '@/components/report/history/vehicle';

// Our own vehicle history report on the web, full width under the summary. What it says comes from
// src/lib/history-model.ts, which the PDF (src/lib/history-pdf.ts) prints from too.

const BODY: Record<Exclude<SectionId, `other-${number}`>, (p: { m: HistoryModel }) => ReactNode> = {
  timeline: Timeline, title: Titles, salvage: Salvage, damage: Damage, sales: Sales, photos: Photos, owners: Owners, odometer: Odometer, theft: Thefts,
  liens: Liens, inspections: Inspections, recalls: Recalls, checked: Checked, value: Value, warranty: Warranty, specs: Specs, grade: Grade,
  steps: Steps, terms: Terms, about: About,
};

const LEGEND = ['bad', 'warn', 'ok', 'info', 'none'] as const;

function Glance({ m }: { m: HistoryModel }) {
  return (
    <section id="report-glance" tabIndex={-1} aria-labelledby="report-glance-title" className="rounded-3xl border border-slate-200/70 bg-white p-5 shadow-sm focus:outline-none sm:p-7">
      <h2 id="report-glance-title" className="font-display text-xl font-bold leading-tight text-slate-900 sm:text-2xl">History at a glance</h2>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">{m.checks.length} checks for this VIN. Choose one to see what is on record.</p>
      <ul className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
        {m.checks.map((c) => {
          const Icon = iconOf(c.id);
          const alert = c.tone === 'bad' || c.tone === 'warn';
          return (
            <li key={c.id}>
              <a
                href={anchor(m, c.to)}
                className={`flex h-full min-h-28 flex-col rounded-2xl border p-3.5 transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:p-4 ${alert ? `${TONE[c.tone].soft} ${TONE[c.tone].line}` : 'border-slate-200 bg-white'}`}
              >
                <span className="flex items-center justify-between">
                  <Icon className={`h-5 w-5 ${alert ? TONE[c.tone].text : 'text-slate-500'}`} aria-hidden="true" />
                  <Mark tone={c.tone} size="h-5 w-5" />
                </span>
                <span className="mt-auto pt-3 text-xs font-medium text-slate-600 sm:text-sm">{c.label}</span>
                <span className={`mt-0.5 line-clamp-3 font-display text-base font-bold leading-snug sm:text-lg ${alert ? TONE[c.tone].text : 'text-slate-900'}`}>{c.status}</span>
              </a>
            </li>
          );
        })}
      </ul>
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
        {LEGEND.map((tone) => <span key={tone} className="inline-flex items-center gap-1.5"><Mark tone={tone} size="h-4 w-4" quiet /> {TONE[tone].words}</span>)}
        <span>A green mark is not proof that nothing happened.</span>
      </div>
    </section>
  );
}

export default function HistoryReport({ m }: { m: HistoryModel }) {
  const all = [...m.sections, ...m.closing];
  // The report arrives after the page, so an address that names one of its sections leads there only now.
  useEffect(() => {
    const { hash } = window.location;
    if (!hash.startsWith('#report-')) return;
    const t = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' }));
    return () => cancelAnimationFrame(t);
  }, []);
  return (
    <PhotoProvider m={m}>
      <div className="space-y-6 text-pretty wrap-anywhere">
        <Glance m={m} />
        <TopContents sections={all} />
        <div className="lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-6">
          <SideContents sections={all} />
          <div className="space-y-6">
            {all.map((s) => {
              const Body = BODY[s.id as keyof typeof BODY];
              return (
                <SectionCard key={s.id} section={s} notes={m.notes[s.id]}>
                  {Body ? <Body m={m} /> : <Other records={m.h.other[Number(s.id.slice('other-'.length))].records} />}
                </SectionCard>
              );
            })}
          </div>
        </div>
      </div>
    </PhotoProvider>
  );
}
