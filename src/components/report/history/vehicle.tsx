'use client';

import type { ReactNode } from 'react';
import NmvtisDisclaimer from '@/components/legal/NmvtisDisclaimer';
import { dateText, usd, type HistoryModel } from '@/lib/history-model';
import { SUPPORT_EMAIL } from '@/lib/site';
import type { Field } from '@/lib/vehicle-history';
import { Fields, Fold, LINK, Linked, Mark, Missing, Sub, TONE, useFold } from '@/components/report/history/parts';
import { termsOf } from '@/lib/history-terms';

// The sections about the vehicle itself (value, warranty, equipment, grade) and the three that close
// every report.

type P = { m: HistoryModel };

// ---------- Market value ----------

export function Value({ m }: P) {
  const { values } = m.h;
  if (!values) return null;
  const cell = (n: number | undefined, strong = false) =>
    n === undefined ? <Missing>Not available</Missing> : <span className={`whitespace-nowrap tabular-nums ${strong ? 'font-bold text-slate-900' : ''}`}>{usd(n)}</span>;
  return (
    <table className="w-full table-fixed text-[13px] min-[360px]:text-sm">
      <caption className="sr-only">Market values of a {values.of} by condition</caption>
      <thead>
        <tr className="border-b border-slate-200 text-xs text-slate-500">
          <th scope="col" className="w-[31%] pb-2 text-left font-semibold min-[360px]:w-[34%] sm:w-[46%]">Kind of value</th>
          {['Clean', 'Average', 'Rough'].map((c) => <th key={c} scope="col" className="pb-2 text-right font-semibold">{c}</th>)}
        </tr>
      </thead>
      <tbody>
        {values.rows.map((r) => (
          <tr key={r.kind} className="border-b border-slate-100 align-top last:border-0">
            <th scope="row" className="py-3 pr-1 text-left min-[360px]:pr-3 font-bold leading-snug text-slate-900">
              {r.kind}
              <span className="mt-0.5 block text-xs font-normal text-slate-600">{r.about}</span>
            </th>
            <td className="py-3 text-right text-slate-700">{cell(r.clean)}</td>
            <td className="py-3 text-right text-slate-700">{cell(r.average, true)}</td>
            <td className="py-3 text-right text-slate-700">{cell(r.rough)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ---------- Factory warranty ----------

export function Warranty({ m }: P) {
  return (
    <ul className={`grid gap-3 ${m.warranty.length > 1 ? 'sm:grid-cols-2' : ''}`}>
      {m.warranty.map((w, i) => (
        <li key={i} className="rounded-2xl border border-slate-200 p-4 sm:p-5">
          <h3 className="font-bold leading-snug text-slate-900">
            {w.name}
            {w.by && <span className="block text-xs font-normal text-slate-600">Listed by {w.by}</span>}
          </h3>
          <p className="mt-1 text-sm text-slate-700">{(/^unlimited/i.test(w.distance) && w.time ? `${w.time}, ${w.distance.toLowerCase()}` : [w.time, w.distance].filter(Boolean).join(' or ')) || <Missing />}</p>
          <p className="mt-3 flex items-start gap-1.5 text-sm font-semibold leading-snug text-slate-800">
            <Mark tone={w.ended ? 'none' : 'info'} size="mt-px h-4 w-4" quiet /> {w.state}
          </p>
        </li>
      ))}
    </ul>
  );
}

// ---------- Vehicle details ----------

/** What identifies the vehicle, without the lines that the decoded details repeat. */
function vehicleRows({ h }: HistoryModel): Field[] {
  const v = h.vehicle;
  const all = {
    VIN: h.vin, Year: v.year, Make: v.make, Model: v.model, Trim: v.trim, Body: v.body, Engine: v.engine, Transmission: v.transmission, Drive: v.drive,
    Fuel: v.fuel, 'Made in': v.country,
  };
  return Object.entries(all)
    .map(([label, value]) => ({ label, value }))
    .filter((f) => f.value && !h.specs.some((g) => g.rows.some((r) => r.label === f.label && r.value.toLowerCase().includes(f.value.toLowerCase()))));
}

function Rows({ title, rows }: { title: string; rows: Field[] }) {
  return (
    <div className="break-inside-avoid pb-7">
      <h3 className="mb-1.5 font-bold text-slate-900">{title}</h3>
      <dl className="divide-y divide-slate-100 text-sm">
        {rows.map((r, i) => {
          const long = r.value.length > 50; // the names of all colors, for example
          return (
            <div key={i} className={`py-1.5 sm:py-2 ${long ? '' : 'flex justify-between gap-5'}`}>
              <dt className={`text-slate-600 ${long ? '' : 'max-w-[50%] shrink-0'}`}>{r.label}</dt>
              <dd className={`min-w-0 font-semibold text-slate-900 ${long ? 'mt-0.5 leading-relaxed' : 'text-right'}`}>{r.value}</dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

function Equipment({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  const list = (
    <ul className="gap-x-6 text-sm leading-snug text-slate-700 sm:columns-2 md:columns-3">
      {items.map((e, i) => <li key={i} className="break-inside-avoid py-1.5">{e}</li>)}
    </ul>
  );
  return items.length > 15 ? (
    <Fold title={`${title} (${items.length})`} className="rounded-2xl border border-slate-200 px-4 py-1 sm:px-5">{list}</Fold>
  ) : (
    <div><Sub count={items.length}>{title}</Sub>{list}</div>
  );
}

export function Specs({ m }: P) {
  const { specs, equipment } = m.h;
  return (
    <>
      <div className="-mb-7 gap-x-10 md:columns-2">
        <Rows title="Vehicle" rows={vehicleRows(m)} />
        {specs.map((g, i) => <Rows key={i} title={g.title} rows={g.rows} />)}
      </div>
      {equipment.standard.length + equipment.optional.length > 0 && (
        <div className="mt-9 space-y-6">
          <Equipment title="Standard equipment" items={equipment.standard} />
          <div className="space-y-3 empty:hidden">
            <Equipment title="Optional equipment" items={equipment.optional} />
            {equipment.optional.length > 0 && (
              <p className="text-sm leading-relaxed text-slate-600">Optional equipment was offered as an option when the vehicle was new. The list does not say whether this vehicle has it.</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ---------- Vehicle grade ----------

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** The six letters with one of them marked. The letter itself is always written out beside it. */
export function Scale({ letter, on, size }: { letter: string; on: string; size: string }) {
  return (
    <span aria-hidden="true" className="inline-flex flex-wrap gap-1">
      {LETTERS.map((l) => (
        <span key={l} className={`inline-flex items-center justify-center rounded-md font-bold ${size} ${l === letter ? on : 'bg-slate-100 text-slate-600'}`}>{l}</span>
      ))}
    </span>
  );
}

/** "57.2 of 100, higher is better" */
export const scoreText = (score: number) => `${+score.toFixed(1)} of 100, higher is better`;

export function Grade({ m }: P) {
  const grade = m.h.grade;
  if (!grade) return null;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <span className={`inline-flex h-14 min-w-14 items-center justify-center rounded-2xl border px-3 font-display text-3xl font-bold ${m.grade ? `${TONE[m.grade.tone].soft} ${TONE[m.grade.tone].line} ${TONE[m.grade.tone].text}` : 'border-slate-200 bg-slate-100 text-slate-900'}`}>
          {grade.letter}
        </span>
        <div>
          {m.grade && <p className="font-display text-xl font-bold text-slate-900">{m.grade.word}</p>}
          {grade.score !== undefined && <p className="text-sm text-slate-600">{scoreText(grade.score)}</p>}
        </div>
      </div>
      <table className="w-full table-fixed text-left text-[13px] min-[360px]:text-sm">
        <caption className="sr-only">What the grade is made of</caption>
        <thead>
          <tr className="border-b border-slate-200 text-xs text-slate-500">
            <th scope="col" className="pb-2 pr-3 font-semibold">What counts</th>
            <th scope="col" className="w-[42%] pb-2 pr-1 font-semibold sm:w-[30%] sm:pr-3">Value used</th>
            <th scope="col" className="w-14 pb-2 text-right font-semibold sm:w-44">Grade</th>
          </tr>
        </thead>
        <tbody>
          {grade.criteria.map((c, i) => (
            <tr key={i} className="border-b border-slate-100 last:border-0">
              <td className="py-2.5 pr-3 leading-snug text-slate-700">{c.name}</td>
              <td className="py-2.5 pr-1 font-semibold leading-snug text-slate-900 sm:pr-3">{c.value || <Missing />}</td>
              <td className="py-2.5 text-right">
                {LETTERS.includes(c.letter) && <span className="max-sm:hidden"><Scale letter={c.letter} on="bg-slate-800 text-white" size="h-6 w-6 text-xs" /></span>}
                <span className={LETTERS.includes(c.letter) ? 'inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-800 text-xs font-bold text-white sm:sr-only' : 'font-semibold text-slate-900'}>
                  {c.letter || <Missing />}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- The three closing sections ----------

export function Steps({ m }: P) {
  return (
    <ol className="space-y-4">
      {m.steps.map((s, i) => (
        <li key={i} className="flex gap-3.5">
          <span aria-hidden="true" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-display text-sm font-bold text-white">{i + 1}</span>
          <p className="min-w-0 pt-1 leading-relaxed text-slate-700"><strong className="font-bold text-slate-900">{s.lead}</strong> <Linked text={s.text} /></p>
        </li>
      ))}
    </ol>
  );
}

export function Terms({ m }: P) {
  const terms = termsOf(m);
  const fold = useFold(terms.length, 6, 'terms');
  return (
    <>
      <dl className="grid gap-x-8 gap-y-5 md:grid-cols-2">
        {terms.map((t, i) => (
          <div key={t.term} {...fold.item(i)}>
            <dt className="font-bold leading-snug text-slate-900">{t.term}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-slate-600"><Linked text={t.definition} /></dd>
          </div>
        ))}
      </dl>
      <div className="mt-2 flex flex-wrap items-center gap-x-6">
        {fold.button}
        <a href="/glossary" target="_blank" className={`mt-4 inline-flex min-h-11 items-center text-sm ${LINK}`}>See all terms in our glossary</a>
      </div>
    </>
  );
}

/** The same words as in the PDF (SOURCES in src/lib/history-pdf.ts). */
const SOURCES: [source: string, what: string][] = [
  ['NMVTIS, through an approved NMVTIS data provider', 'Titles, title brands, and what insurers, junk yards and salvage businesses report.'],
  ['Salvage auctions, such as Copart and IAAI', 'Listings with damage, photos, mileage and prices.'],
  ['State motor vehicle departments', 'Title and registration entries, inspections and mileage.'],
  ['National Vehicle Service (NVS)', 'Theft, impound and lien records.'],
  ['NHTSA', 'Safety recall campaigns.'],
  ['Black Book', 'Market values.'],
];

export function About({ m }: P) {
  const { h } = m;
  const text = (title: string, body: ReactNode) => (
    <div>
      <h3 className="font-bold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">{body}</p>
    </div>
  );
  return (
    <div className="space-y-7">
      <Fields
        fields={[{ label: 'Report number', value: h.reportId }, { label: 'Made on', value: dateText(h.madeOn) }, { label: 'VIN', value: h.vin }, { label: 'Vehicle', value: m.name }].filter((f) => f.value)}
        columns="grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-4"
      />
      {!m.sections.some((s) => s.id === 'specs') && vehicleRows(m).length > 1 && <div className="max-w-md"><Rows title="Vehicle" rows={vehicleRows(m)} /></div>}
      <div>
        <Sub>Where the records come from</Sub>
        <dl className="grid gap-x-8 gap-y-4 md:grid-cols-2">
          {SOURCES.map(([source, what]) => (
            <div key={source} className="border-l-2 border-primary/25 pl-3.5">
              <dt className="text-sm font-bold leading-snug text-slate-900">{source}</dt>
              <dd className="mt-0.5 text-sm leading-relaxed text-slate-600">{what}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-3">
        {text('Records change', `This report shows what was on record on ${dateText(h.madeOn) || 'the day it was made'}. Records can be added or corrected after that day, and not everything that happens to a vehicle is reported.`)}
        {text('No guarantee', <>The data provider and its sources do not guarantee that the data is complete or correct. More about the sources and their limits is on our <a href="/data-sources" target="_blank" className={LINK}>data sources page</a>.</>)}
        {text('Questions about a record?', <Linked text={`Email ${SUPPORT_EMAIL} with the report number${h.reportId && `, ${h.reportId}`}, and we will look into it.`} />)}
      </div>
      {m.grade && !m.sections.some((s) => s.id === 'grade') && m.notes.grade && text('The vehicle’s grade', m.notes.grade.join(' '))}
      <div className="rounded-2xl bg-slate-50 p-4 sm:p-6">
        <h3 className="font-bold text-slate-900">NMVTIS Consumer Access Product Disclaimer</h3>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600 [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
          <NmvtisDisclaimer />
        </div>
      </div>
    </div>
  );
}
