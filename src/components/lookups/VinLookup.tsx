'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Loader2, TriangleAlert } from 'lucide-react';
import { cleanVin, vinProblem } from '@/lib/open-data';
import { checkDigit } from '@/lib/vin-read';

/** For the links in an answer. */
export const link = 'font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900';

export const digitFits = (vin: string) => checkDigit(vin) === vin[8];

/** The first point of an answer without records: the VIN may be mistyped. */
export const WrongDigit = ({ vin }: { vin: string }) =>
  digitFits(vin) ? null : (
    <li>
      The check digit of this VIN doesn&apos;t fit, so one character is probably wrong.{' '}
      <Link href="/vin-decoder#read-a-vin" prefetch={false} className={link}>Our VIN reader</Link> suggests which one.
    </li>
  );

const GIVE_UP_AFTER = 25_000; // ms

type State<T> =
  | { step: 'ready' }
  | { step: 'refused'; why: string }
  | { step: 'asking'; vin: string }
  | { step: 'failed'; vin: string }
  | { step: 'found'; vin: string; found: T };

/** A VIN field that asks an agency's open data (src/lib/open-data.ts) from the visitor's browser and shows the answer below it. There is
 *  no <form>, because Google's tag reports those. */
export function VinLookup<T>({ id, title, intro, placeholder, agency, source, ask, summary, children }: {
  id: string;
  title: string;
  intro: ReactNode;
  placeholder: string;
  /** Who gets the VIN: "the U.S. Department of Transportation". */
  agency: string;
  /** The page about the data. */
  source: string;
  ask: (vin: string, signal: AbortSignal) => Promise<T>;
  /** The answer in one sentence, which screen readers say aloud. */
  summary: (found: T) => string;
  children: (found: T, vin: string) => ReactNode;
}) {
  const field = useId();
  const [typed, setTyped] = useState('');
  const [state, setState] = useState<State<T>>({ step: 'ready' });
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  async function look() {
    running.current?.abort();
    const vin = cleanVin(typed);
    const why = vinProblem(vin);
    if (why) return setState({ step: 'refused', why });
    const control = new AbortController();
    running.current = control;
    const timer = setTimeout(() => control.abort(), GIVE_UP_AFTER);
    setState({ step: 'asking', vin });
    let result: State<T>;
    try {
      result = { step: 'found', vin, found: await ask(vin, control.signal) };
    } catch {
      result = { step: 'failed', vin };
    }
    clearTimeout(timer);
    if (running.current === control) setState(result); // else a newer lookup has taken over
  }

  const asking = state.step === 'asking';
  const problem =
    state.step === 'refused' ? state.why : state.step === 'failed' ? `The server of ${agency} didn’t answer. Please try again in a minute.` : undefined;

  return (
    <section id={id} aria-labelledby={`${field}-h`} className="scroll-mt-24 -mx-4 border-y border-slate-200 bg-white px-4 py-6 shadow-sm sm:mx-0 sm:rounded-2xl sm:border sm:p-7">
      <h2 id={`${field}-h`} className="text-2xl font-extrabold tracking-tight text-slate-900">{title}</h2>
      <p className="mt-2 text-slate-600">{intro}</p>

      <label htmlFor={field} className="mt-5 block text-sm font-semibold text-slate-700">VIN</label>
      <div className="mt-1 flex flex-col gap-2 sm:flex-row">
        <input
          id={field}
          type="text"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            if (state.step === 'refused') setState({ step: 'ready' });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void look();
          }}
          placeholder={placeholder}
          autoComplete="off"
          autoCapitalize="characters"
          enterKeyHint="search"
          spellCheck={false}
          maxLength={40}
          aria-describedby={`${field}-s ${field}-n`}
          aria-invalid={state.step === 'refused' || undefined}
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base uppercase tracking-wide text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
        />
        <button
          type="button"
          onClick={() => void look()}
          aria-disabled={asking}
          className="inline-flex min-w-36 items-center justify-center gap-2 rounded-xl bg-orange-600 px-6 py-3 font-bold text-white transition-colors hover:bg-orange-500 aria-disabled:opacity-70"
        >
          {asking && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
          {asking ? 'Looking…' : 'Look it up'}
        </button>
      </div>

      <div id={`${field}-s`} role="status">
        {problem ? (
          <p className="mt-3 flex items-start gap-2 text-sm font-semibold text-red-700">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {problem}
          </p>
        ) : (
          <p className="sr-only">{state.step === 'found' ? summary(state.found) : asking ? 'Looking up the VIN' : ''}</p>
        )}
      </div>
      <p id={`${field}-n`} className="mt-3 text-sm text-slate-500">
        Your browser sends the VIN straight to{' '}
        <a href={source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-slate-700">{agency}</a>. We don&apos;t
        get it, and we don&apos;t store it.
      </p>
      <noscript>
        <p className="mt-3 text-sm font-semibold text-slate-700">This lookup needs JavaScript. Switch it on, or search the agency&apos;s page yourself.</p>
      </noscript>

      {state.step === 'found' && <div className="mt-6 border-t border-slate-100 pt-6">{children(state.found, state.vin)}</div>}
    </section>
  );
}
