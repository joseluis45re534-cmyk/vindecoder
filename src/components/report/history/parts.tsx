'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  Award, BadgeCheck, BadgeDollarSign, Bell, BookOpen, Camera, Car, ChevronDown, ClipboardCheck, Database, FileText, Gauge, Gavel, History, Info,
  ListChecks, Recycle, ShieldAlert, ShieldCheck, Tag, Users, Wrench, type LucideIcon,
} from 'lucide-react';
import { dateText, type HistoryModel, type Section, type SectionId, type Tone } from '@/lib/history-model';
import { SUPPORT_EMAIL } from '@/lib/site';
import { SRC } from '@/lib/sources';
import type { Field } from '@/lib/vehicle-history';

// The pieces our own report is built from on the web. A status is always a shape plus words, never
// color alone, and the shapes are the ones in the PDF (mark() in src/lib/pdf/kit.ts).

// ---------- Status ----------

/** `solid` is for the signs, `fill` for white text on it. */
export const TONE: Record<Tone, { words: string; solid: string; fill: string; text: string; soft: string; line: string }> = {
  bad: { words: 'Problem on record', solid: 'text-red-600', fill: 'bg-red-700', text: 'text-red-800', soft: 'bg-red-50', line: 'border-red-200' },
  warn: { words: 'Worth checking', solid: 'text-amber-600', fill: 'bg-amber-700', text: 'text-amber-900', soft: 'bg-amber-50', line: 'border-amber-200' },
  ok: { words: 'No problem reported', solid: 'text-emerald-600', fill: 'bg-emerald-700', text: 'text-emerald-800', soft: 'bg-emerald-50', line: 'border-emerald-200' },
  info: { words: 'For information', solid: 'text-blue-600', fill: 'bg-blue-700', text: 'text-blue-800', soft: 'bg-blue-50', line: 'border-blue-200' },
  none: { words: 'No data or expired', solid: 'text-slate-500', fill: 'bg-slate-600', text: 'text-slate-700', soft: 'bg-slate-100', line: 'border-slate-200' },
};

const GLYPH: Record<Tone, string> = {
  bad: 'M10 7.2v4.1M10 14.6v.01', warn: 'M10 5.4v5.4M10 14.2v.01', ok: 'M5.8 10.4l2.8 2.8 5.7-6', info: 'M10 9.2v5.2M10 5.8v.01', none: 'M6 10h8',
};

/** The sign for a status. `quiet` leaves out the words for screen readers where they stand beside it. */
export function Mark({ tone, size = 'w-5 h-5', quiet }: { tone: Tone; size?: string; quiet?: boolean }) {
  return (
    <span className={`inline-flex shrink-0 ${TONE[tone].solid}`}>
      <svg viewBox="0 0 20 20" className={size} aria-hidden="true">
        {tone === 'bad' ? (
          <path d="M8.3 1.9a2 2 0 0 1 3.4 0l7.9 13.6a2 2 0 0 1-1.7 3H2.1a2 2 0 0 1-1.7-3z" fill="currentColor" />
        ) : (
          <circle cx="10" cy="10" r="9.5" fill="currentColor" />
        )}
        <path d={GLYPH[tone]} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!quiet && <span className="sr-only">{TONE[tone].words}: </span>}
    </span>
  );
}

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  const t = TONE[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${t.text} ${t.soft} ${t.line}`}>
      <Mark tone={tone} size="w-3.5 h-3.5" />
      {children}
    </span>
  );
}

// ---------- Sections ----------

const ICON: Partial<Record<SectionId, LucideIcon>> = {
  timeline: History, title: FileText, salvage: Recycle, damage: Car, sales: Gavel, photos: Camera, owners: Users, odometer: Gauge, theft: ShieldAlert,
  liens: BadgeDollarSign, inspections: ClipboardCheck, recalls: Bell, checked: ShieldCheck, value: Tag, warranty: BadgeCheck, specs: Wrench, grade: Award,
  steps: ListChecks, terms: BookOpen, about: Info,
};
/** Records of a kind we have no section for (other-0, other-1 …) share one icon. */
export const iconOf = (id: SectionId): LucideIcon => ICON[id] ?? Database;

/** Where a check or a finding leads: its own section, or "Also checked" when it has none. */
export const anchor = (m: HistoryModel, id: SectionId): string =>
  `#report-${m.sections.some((s) => s.id === id) ? id : 'checked'}`;

const CARD = 'bg-white rounded-3xl shadow-sm border border-slate-200/70';
const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';

/** A section of the report. A link to it (#report-…) also moves the focus here, hence the tabIndex. */
export function SectionCard({ section: s, notes, children }: { section: Section; notes?: string[]; children: ReactNode }) {
  const Icon = iconOf(s.id);
  return (
    <section id={`report-${s.id}`} tabIndex={-1} aria-labelledby={`report-${s.id}-title`} className={`${CARD} ${FOCUS} p-5 sm:p-7`}>
      <div className={`flex gap-4 ${s.about ? 'items-start' : 'items-center'}`}>
        <span className="hidden sm:inline-flex shrink-0 w-11 h-11 rounded-2xl items-center justify-center bg-blue-50 text-primary">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 flex flex-wrap items-start justify-between gap-x-4 gap-y-2.5">
          <div className="min-w-0">
            <h2 id={`report-${s.id}-title`} className="font-display text-xl font-bold leading-tight text-slate-900">{s.title}</h2>
            {s.about && <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.about}</p>}
          </div>
          {s.status && <Pill tone={s.tone}>{s.status}</Pill>}
        </div>
      </div>
      <div className="mt-6">{children}</div>
      {!!notes?.length && (
        <div className="mt-6 flex gap-3 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-600">
          <Info className="mt-0.5 w-4 h-4 shrink-0 text-slate-500" aria-hidden="true" />
          <div className="min-w-0 space-y-2">
            {notes.map((n) => <p key={n}><Linked text={n} /></p>)}
          </div>
        </div>
      )}
    </section>
  );
}

export function Sub({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <h3 className="mb-3 font-bold text-slate-900">
      {children}
      {count !== undefined && <span className="ml-1.5 font-medium text-slate-500">({count})</span>}
    </h3>
  );
}

// ---------- Text ----------

const LINKS: Record<string, string> = {
  'nhtsa.gov/recalls': SRC.nhtsaRecalls.href,
  'nicb.org/vincheck': SRC.nicb.href,
  [SUPPORT_EMAIL.toLowerCase()]: `mailto:${SUPPORT_EMAIL}`,
};
const ADDRESS = new RegExp(`(${Object.keys(LINKS).map((t) => t.replace(/\./g, '\\.')).join('|')})`, 'i');
export const LINK = 'font-semibold text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary';

/** A text of the model, with the addresses in it as real links. */
export function Linked({ text, link = LINK }: { text: string; link?: string }) {
  return text.split(ADDRESS).map((t, i) => {
    const href = LINKS[t.toLowerCase()];
    if (!href) return t;
    return href.startsWith('mailto:') ? (
      <a key={i} href={href} className={link}>{t}</a>
    ) : (
      <a key={i} href={href} target="_blank" rel="noopener noreferrer" className={link}>{t}</a>
    );
  });
}

/** The value of a field. The phone number and email of a business that reported a record can be used. */
function Value({ label, value }: Field) {
  const digits = value.replace(/\D/g, '');
  const [user, host] = value.split('@');
  const href = label === 'Phone' && digits.length === 10 ? `tel:+1${digits}` : label === 'Email' && host ? `mailto:${value}` : '';
  if (!href) return value;
  return (
    <a href={href} className="-my-3 inline-block py-3 underline decoration-slate-300 underline-offset-2 hover:text-primary hover:decoration-primary">
      {host ? <>{user}@<wbr />{host}</> : value}
    </a>
  );
}

/** Labels with their values. An email address or a long value takes the whole width. */
export function Fields({ fields, columns = 'grid-cols-2 md:grid-cols-3', className = '' }: { fields: Field[]; columns?: string; className?: string }) {
  if (!fields.length) return null;
  return (
    <dl className={`grid content-start gap-x-5 gap-y-3.5 ${columns} ${className}`}>
      {fields.map((f, i) => (
        <div key={`${f.label}-${i}`} className={`min-w-0 ${f.label === 'Email' || f.value.length > 40 ? 'col-span-full' : ''}`}>
          <dt className="text-xs text-slate-600">{f.label}</dt>
          <dd className="mt-0.5 text-sm font-semibold leading-snug text-slate-900"><Value {...f} /></dd>
        </div>
      ))}
    </dl>
  );
}

// ---------- Long lists ----------

/** On paper nothing may be missing: opens what is folded before the browser prints. */
function useOpenForPrint(open: () => void) {
  const now = useRef(open);
  now.current = open;
  useEffect(() => {
    const print = () => now.current();
    window.addEventListener('beforeprint', print);
    return () => window.removeEventListener('beforeprint', print);
  }, []);
}

/** Folds a long list away behind a button; everything stays in the page. Spread `fold.item(i)` on
 *  the items and put `fold.button` under the list. */
export function useFold(total: number, limit: number, what: string) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLElement | null>(null);
  const folds = total > limit + 1; // hiding a single item would save nothing
  const toggled = useRef(false);
  useOpenForPrint(() => flushSync(() => setOpen(true)));

  // The list changes above the button. Once it is open, go on with the first item that was hidden;
  // once it is short again, stay with the button.
  useEffect(() => {
    if (!toggled.current) return;
    if (open) first.current?.focus({ preventScroll: true });
    else button.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [open]);

  return {
    item: (i: number): { hidden?: boolean; tabIndex?: number; ref?: (el: HTMLElement | null) => void } =>
      !folds || i < limit ? {} : i > limit ? { hidden: !open } : { hidden: !open, tabIndex: -1, ref: (el) => { first.current = el; } },
    button: folds && (
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        onClick={() => { toggled.current = true; setOpen(!open); }}
        className={`mt-4 inline-flex min-h-11 items-center gap-2 print:hidden rounded-full border border-slate-300 bg-white px-5 text-sm font-bold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-50 ${FOCUS}`}
      >
        <span>{open ? 'Show fewer' : `Show all ${total} ${what}`}</span>
        <ChevronDown className={`w-4 h-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
    ),
  };
}

/** Something long that opens on a click. It stays in the page, so the browser's search finds it. */
export function Fold({ title, children, className = '' }: { title: ReactNode; children: ReactNode; className?: string }) {
  const box = useRef<HTMLDetailsElement>(null);
  useOpenForPrint(() => { if (box.current) box.current.open = true; });
  return (
    <details ref={box} className={`group ${className}`}>
      <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl text-sm font-bold text-slate-800 hover:text-primary [&::-webkit-details-marker]:hidden ${FOCUS}`}>
        <ChevronDown className="w-4 h-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
        <span className="min-w-0">{title}</span>
      </summary>
      <div className="pb-1 pt-2">{children}</div>
    </details>
  );
}

// ---------- Tables ----------

/** Records by date: a date, what happened, and a number (mileage or price). On a phone the date and
 *  the number share the first line and the rest goes below them, over the full width; a word instead
 *  of the number ("Exempt") gets the name of its column there. The roles are written out because a
 *  browser forgets that this is a table once its rows are laid out like that. */
export function Table({ label, head, rows, what }: { label: string; head: [string, string, string]; rows: [ReactNode, ReactNode, ReactNode][]; what: string }) {
  const fold = useFold(rows.length, 12, what);
  return (
    <>
      <table role="table" className="w-full table-fixed text-left text-sm leading-snug max-sm:block">
        <caption className="sr-only">{label}</caption>
        <thead role="rowgroup" className="max-sm:sr-only">
          <tr role="row" className="border-b border-slate-200 text-xs text-slate-500">
            <th role="columnheader" scope="col" className="w-36 pb-2 pr-4 font-semibold">{head[0]}</th>
            <th role="columnheader" scope="col" className="pb-2 pr-4 font-semibold">{head[1]}</th>
            <th role="columnheader" scope="col" className="w-32 pb-2 text-right font-semibold">{head[2]}</th>
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-sm:block">
          {rows.map(([date, main, number], i) => (
            <tr key={i} role="row" {...fold.item(i)} className="border-b border-slate-100 align-top last:border-0 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-4 max-sm:py-3 max-sm:last:pb-0">
              <td role="cell" className="text-slate-600 sm:py-3 sm:pr-4">{date}</td>
              <td role="cell" className="text-slate-700 max-sm:col-span-2 max-sm:row-start-2 max-sm:mt-1 sm:py-3 sm:pr-4">{main}</td>
              <td role="cell" className="text-right font-semibold tabular-nums text-slate-900 max-sm:col-start-2 max-sm:row-start-1 sm:py-3">
                {!/\d/.test(String(number)) && <span className="font-normal text-slate-600 sm:hidden" aria-hidden="true">{head[2]}: </span>}
                {number}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {fold.button}
    </>
  );
}

/** The date of a record, or that there is none. */
export const When = ({ date }: { date: string }) => (date ? dateText(date) : <Missing>No date</Missing>);

/** A value that is not on record. */
export const Missing = ({ children = 'Not reported' }: { children?: string }) => <span className="font-normal text-slate-600">{children}</span>;
