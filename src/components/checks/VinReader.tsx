'use client';

import { useId, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, TriangleAlert } from 'lucide-react';
import { EXAMPLE_VIN, bigMakers, checkDigit, likelySlips, modelYears, vinCountry, vinMakers } from '@/lib/vin-read';
import { listText } from '@/lib/wording';

const PARTS = [
  { name: 'Maker', from: 1, to: 3, tint: 'bg-blue-100 text-blue-950' },
  { name: 'The car', from: 4, to: 8, tint: 'bg-violet-100 text-violet-950' },
  { name: 'Check digit', from: 9, to: 9, tint: 'bg-amber-100 text-amber-950' },
  { name: 'Model year', from: 10, to: 10, tint: 'bg-emerald-100 text-emerald-950' },
  { name: 'Plant', from: 11, to: 11, tint: 'bg-rose-100 text-rose-950' },
  { name: 'Serial number', from: 12, to: 17, tint: 'bg-slate-200 text-slate-950' },
] as const;
const LENGTH = 17;
const BIG_TYPES = 'On a motorcycle, a trailer, or a truck over 10,000 lb';
const link = 'font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900';
const strong = 'font-semibold text-slate-900';

const withThe = (country: string) => (/^(United|Netherlands|Czech|Dominican)/.test(country) ? `the ${country}` : country);
/** A 9 in third place: a maker of fewer than 1,000 vehicles of the type a year, whose code goes on in positions 12 to 14. */
const isSmallMaker = (vin: string) => vin[2] === '9';
/** The lists of codes that no car brand uses. */
const GUIDES = { motorcycle: '/how-to/find-motorcycle-vin#motorcycle-codes', truck: '/how-to/semi-truck-vin#truck-codes' } as const;

function Maker({ vin }: { vin: string }) {
  const country = vinCountry(vin);
  const makers = vinMakers(vin);
  const big = bigMakers(vin);
  return (
    <>
      {country && <>The code is registered in <strong className={strong}>{withThe(country)}</strong>. </>}
      {isSmallMaker(vin) ? (
        'A 9 in third place stands for a small maker. Characters 12 to 14 belong to its code too.'
      ) : makers.length ? (
        <>
          NHTSA lists it for{' '}
          {makers.map((name, i) => (
            <span key={name}>
              {i > 0 && (i === makers.length - 1 ? ' and ' : ', ')}
              <Link href={`/vin-check/${name.toLowerCase().replace(/ /g, '-')}`} prefetch={false} className={link}>{name}</Link>
            </span>
          ))}
          .
        </>
      ) : big ? (
        <>
          NHTSA lists it for {listText(big.names.map((name) => name.replace(/ Trucks$/, '')))}{' '}
          <Link href={GUIDES[big.kind]} prefetch={false} className={link}>{big.kind}s</Link>
          {big.chassis && ', as a chassis that another company finishes'}.
          {big.kind === 'truck' && (
            <> You can also <Link href="/semi-truck-vin-check" prefetch={false} className={link}>look up its crashes and inspections</Link> for free.</>
          )}
        </>
      ) : (
        'It isn’t among the codes of the makes we list.'
      )}
    </>
  );
}

function CheckDigit({ vin }: { vin: string }) {
  const expected = checkDigit(vin);
  if (expected === vin[8]) {
    return <><strong className={strong}>It fits.</strong> The VIN was probably copied without a mistake. That doesn&apos;t prove that it belongs to the car.</>;
  }
  const slips = likelySlips(vin).slice(0, 3);
  return (
    <>
      <strong className={strong}>It doesn&apos;t fit.</strong> The other characters give {/8|X/.test(expected) ? 'an' : 'a'} {expected} here, so one of the 17 is
      probably wrong.{' '}
      {slips.length > 0 && (
        <>
          It would fit with{' '}
          {slips.map((s, i) => (
            <span key={`${s.position}${s.instead}`}>
              {i > 0 && ', or '}
              <strong className={strong}>{s.instead}</strong> instead of {s.read} in place {s.position}
            </span>
          ))}
          .{' '}
        </>
      )}
      A car built for another market may not follow this rule.
    </>
  );
}

function ModelYear({ vin }: { vin: string }) {
  const years = modelYears(vin);
  if (!years) return <><strong className={strong}>{vin[9]} isn&apos;t a year code.</strong> Look at this character on the car again.</>;
  const latest = new Date().getFullYear() + 1; // next year's cars are on sale before the year begins
  const big = bigMakers(vin);
  if (big) {
    const [newer, older] = [years.car, years.other].sort((a, b) => b - a);
    return newer > latest ? (
      <><strong className={strong}>{older}</strong>. The same code comes back in {newer}.</>
    ) : (
      <>
        <strong className={strong}>{newer} or {older}</strong>. The code comes back every 30 years. On a car, the 7th character tells which year it is, but
        not on {big.kind === 'motorcycle' ? 'a motorcycle' : 'a truck over 10,000 lb'}. Look at the title.
      </>
    );
  }
  const letter = /[A-Z]/.test(vin[6]);
  if (years.car > latest) {
    return (
      <>
        <strong className={strong}>{years.other}</strong>, but only on a motorcycle, a trailer, or a truck over 10,000 lb. On a car, the letter in 7th place
        would make it {years.car}, so look at characters 7 and 10 again.
      </>
    );
  }
  return (
    <>
      <strong className={strong}>{years.car}</strong>. The 7th character is a {letter ? 'letter' : 'digit'}, so the code means a year from{' '}
      {letter ? '2010 to 2039' : '1980 to 2009'}.{years.other <= latest && ` ${BIG_TYPES}, it can be ${years.other}.`}
    </>
  );
}

/** What the federal rule asks for in characters 4 to 8. */
const DESCRIBED = {
  car: 'Line, body, engine, and air bags, in the maker’s own code. The free preview decodes the model and the engine.',
  motorcycle: 'The type of motorcycle, the line, the engine, and the horsepower, in the maker’s own code.',
  truck: 'The model, chassis, cab, engine, brakes, and weight class, in the maker’s own code.',
} as const;

const explain: Record<(typeof PARTS)[number]['name'], (vin: string) => ReactNode> = {
  Maker: (vin) => <Maker vin={vin} />,
  'The car': (vin) => DESCRIBED[bigMakers(vin)?.kind ?? 'car'],
  'Check digit': (vin) => <CheckDigit vin={vin} />,
  'Model year': (vin) => <ModelYear vin={vin} />,
  Plant: () => 'The factory that put the VIN on the vehicle. Each maker has its own list of codes for its plants.',
  'Serial number': (vin) =>
    isSmallMaker(vin) ? 'The last three are the serial number. The three before them belong to the maker’s code.' : 'The maker numbers its vehicles one after another.',
};

/** Reads a VIN by the federal rule (src/lib/vin-read.ts) while it is typed. It works in the browser: nothing is sent, and there is no
 *  <form>, because Google's tag reports those. Until somebody types, it explains the rule's own example, which search engines read too. */
export default function VinReader() {
  const [typed, setTyped] = useState('');
  const id = useId();
  const clean = typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const vin = (clean || EXAMPLE_VIN).slice(0, LENGTH);
  const neverUsed = /[IOQ]/.test(clean);
  const complete = clean.length === LENGTH && !neverUsed;
  const fits = complete && checkDigit(vin) === vin[8];
  const big = bigMakers(vin);

  const status = !clean
    ? 'This is an example, from the federal rule itself.'
    : neverUsed
      ? 'A VIN never has an I, O, or Q. It’s a 1 or a 0.'
      : clean.length !== LENGTH
        ? clean.length > LENGTH ? `That’s ${clean.length} characters. A VIN has 17.` : `${clean.length} of 17 characters`
        : fits ? 'The check digit fits.' : 'The check digit doesn’t fit.';
  const warning = neverUsed || clean.length > LENGTH || (complete && !fits);

  return (
    <section id="read-a-vin" aria-labelledby={`${id}-h`} className="scroll-mt-24 my-10 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7">
      <h2 id={`${id}-h`} className="text-2xl font-extrabold tracking-tight text-slate-900">Read a VIN, character by character</h2>
      <p className="mt-2 text-slate-600">Type a VIN and see what each part means. It stays in your browser: nothing is sent.</p>

      <label htmlFor={id} className="mt-5 block text-sm font-semibold text-slate-700">VIN</label>
      <input
        id={id}
        type="text"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder="Type or paste 17 characters"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={40}
        aria-describedby={`${id}-s`}
        aria-invalid={warning || undefined}
        className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base uppercase tracking-wide text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 sm:text-lg"
      />
      <p id={`${id}-s`} role="status" className={`mt-2 flex items-center gap-1.5 text-sm ${warning ? 'font-semibold text-red-700' : 'text-slate-600'}`}>
        {warning && <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />}
        {fits && <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />}
        {status}
      </p>

      <div aria-hidden="true" className="mt-4 grid grid-cols-17 gap-0.5 text-center sm:gap-1">
        {PARTS.flatMap((p) =>
          Array.from({ length: p.to - p.from + 1 }, (_, k) => {
            const place = p.from + k;
            const c = vin[place - 1];
            return (
              <div key={place}>
                <div className="text-[0.65rem] leading-4 text-slate-500 tabular-nums sm:text-xs">{place}</div>
                <div className={`rounded py-1.5 font-mono text-sm font-bold sm:rounded-md sm:py-2.5 sm:text-lg ${c && /[IOQ]/.test(c) ? 'bg-red-600 text-white' : c ? p.tint : 'bg-slate-50 text-slate-400'}`}>
                  {c ?? '·'}
                </div>
              </div>
            );
          }),
        )}
      </div>

      <dl className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
        {PARTS.map((p) => {
          const text = vin.slice(p.from - 1, p.to);
          // The year depends on character 7, and the check digit on all the others.
          const ready = p.name === 'Check digit' ? vin.length === LENGTH : vin.length >= p.to;
          return (
            <div key={p.name} className="grid gap-x-5 gap-y-1 py-3.5 sm:grid-cols-[11.5rem_1fr]">
              <dt className="flex flex-wrap items-baseline gap-x-2 font-semibold text-slate-900">
                {p.name}
                <span className={`rounded px-1.5 font-mono text-sm ${p.tint}`}>{text || '·'}</span>
                <span className="text-xs font-normal text-slate-500">{p.from === p.to ? p.from : `${p.from}–${p.to}`}</span>
              </dt>
              <dd className="leading-relaxed text-slate-700">
                {neverUsed && /[IOQ]/.test(text) ? 'I, O, and Q are never used in a VIN.' : ready && !neverUsed ? explain[p.name](vin) : <span className="text-slate-500">Type on to see this part.</span>}
              </dd>
            </div>
          );
        })}
      </dl>

      {complete && (
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
          <Link
            href={`/report/${vin}`}
            prefetch={false}
            className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 font-bold transition-colors ${fits ? 'bg-orange-600 text-white hover:bg-orange-500' : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'}`}
          >
            {!fits ? 'Look it up anyway' : big ? 'See the free preview' : 'See this car’s free preview'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <p className="text-sm text-slate-600">
            {big ? `Shows how many records are on file. For a ${big.kind}, that can be few or none.` : 'Shows the model, the engine, and how many records are on file.'}
          </p>
        </div>
      )}
    </section>
  );
}
