import type { ReactNode } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { SRC } from '@/lib/sources';

/** Also sent as structured data by the home page. Name only records our report has (see /data-sources). */
export const VIN_CHECK_ANSWER =
  "A VIN check looks up a car's 17-character Vehicle Identification Number in title, insurance, salvage, and theft records. It shows what was reported about that one car: title brands such as salvage or flood, total losses, mileage readings, liens, and thefts. It can't show damage nobody reported, so have the car inspected before you pay.";

const link = 'text-blue-600 font-semibold hover:underline';

const CANT_SHOW: [string, ReactNode][] = [
  ['Unreported damage', 'If no insurer, salvage auction, or state recorded it, it is in no report.'],
  ['Repairs and accidents', 'Police reports, body-shop repairs, and maintenance are not in ours.'],
  [
    'Whether a recall was fixed',
    <span key="recall">
      Look that up free at{' '}
      <a href={SRC.nhtsaRecalls.href} target="_blank" rel="noopener noreferrer" className={link}>NHTSA</a>, with the same VIN.
    </span>,
  ],
  ['How the car drives today', 'That takes a test drive and a mechanic.'],
];

export default function WhatIsVinCheck() {
  return (
    <section id="what-is-a-vin-check" className="py-16 sm:py-24 bg-white px-4 sm:px-6 lg:px-8" aria-labelledby="what-heading">
      <div className="max-w-5xl mx-auto scroll-reveal grid md:grid-cols-2 gap-10 md:gap-14 items-center">
        <div>
          <p className="text-sm font-semibold text-blue-600 uppercase tracking-widest mb-3">The basics</p>
          <h2 id="what-heading" className="font-display text-3xl sm:text-4xl font-bold text-slate-900 mb-5 tracking-tight">
            What is a VIN check?
          </h2>
          <p className="text-slate-600 leading-relaxed">{VIN_CHECK_ANSWER}</p>
          <p className="text-slate-500 text-sm mt-5">
            Read <Link href="/data-sources" className={link}>where the records come from</Link> or{' '}
            <Link href="/how-to/check-vin-number" className={link}>how to check a VIN step by step</Link>.
          </p>
        </div>
        <div className="bg-slate-50 rounded-2xl border border-slate-100 p-7">
          <h3 className="font-bold text-slate-900 text-lg mb-5">What a VIN check can&apos;t show</h3>
          <ul className="space-y-4">
            {CANT_SHOW.map(([title, text]) => (
              <li key={title} className="flex gap-3">
                <X className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-sm leading-relaxed text-slate-600">
                  <strong className="block text-slate-900">{title}</strong>
                  {text}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
