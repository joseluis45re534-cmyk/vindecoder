'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { ShieldCheck, CheckCircle2, Lock } from 'lucide-react';
import SearchForm from '@/components/SearchForm';
import { lowestPrice, singlePrice } from '@/lib/pricing';


const MOCK_SPECS = ['2021', 'Sedan', '2.5L I4', '62,340 mi'];
const MOCK_ROWS: [string, string][] = [
  ['Title brand', 'Clean'],
  ['Damage on record', 'None found'],
  ['Title records', '4 found'],
  ['Lien records', 'None found'],
  ['Odometer', 'No rollback flagged'],
];

export default function Hero() {
  const reduce = useReducedMotion();

  // The entrance is CSS (globals.css), so nothing here waits for JavaScript. An animation of framer-motion's sends these
  // parts invisible, and for visitors who asked for less motion they stayed that way.
  return (
    <section
      id="vin-search"
      className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 pt-14 sm:pt-20 pb-24 sm:pb-28 px-4 sm:px-6 lg:px-8"
    >
      <div aria-hidden="true" className="animate-float pointer-events-none absolute -top-40 left-1/4 w-[600px] sm:w-[800px] h-[400px] sm:h-[520px] rounded-full bg-blue-600/20 blur-3xl" />

      <div className="relative max-w-6xl mx-auto grid lg:grid-cols-2 gap-10 lg:gap-12 items-center">
        {/* ---- Left: headline + search ---- */}
        <div className="text-center lg:text-left">
          <p className="animate-rise inline-flex items-center gap-2 bg-white/10 border border-white/15 text-blue-100 text-xs sm:text-sm font-medium px-4 py-1.5 rounded-full mb-6 backdrop-blur">
            <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            NMVTIS title data · All 50 states
          </p>

          {/* The max-[…] classes keep this screen the same height with the fallback font, so on a phone nothing jumps when the web fonts arrive. */}
          <h1 className="animate-rise font-display text-4xl max-[23.4rem]:text-[2rem] sm:text-5xl xl:text-6xl font-bold tracking-tight text-white mb-5 leading-[1.07]">
            {/* the space keeps the words apart for search engines and screen readers */}
            A VIN check that can{' '}
            <span className="block bg-gradient-to-r from-blue-400 to-sky-300 bg-clip-text text-transparent mt-1">save you thousands</span>
          </h1>

          <p className="animate-rise-delay-1 max-[24rem]:min-h-30 max-w-xl mx-auto lg:mx-0 text-base sm:text-lg text-slate-300 mb-8">
            Run any 17-character VIN for a vehicle history report — title brands, salvage &amp; flood records, a theft check, lien records, and odometer readings. See the vehicle free before you pay.
          </p>

          <div className="animate-rise-delay-1 lg:[&_form]:mx-0 lg:[&>div]:mx-0">
            <SearchForm />
          </div>

          <div className="animate-rise-delay-2 mt-6 max-[25.8rem]:min-h-10 flex flex-wrap justify-center lg:justify-start items-center gap-x-5 gap-y-2 text-sm text-slate-400">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Lock className="w-4 h-4 text-emerald-400" aria-hidden="true" /> {singlePrice()} a report, or {lowestPrice()} each with a monthly plan of 5
            </span>
          </div>
          <ul className="animate-rise-delay-2 mt-3 flex flex-wrap justify-center lg:justify-start gap-x-5 gap-y-2 text-sm text-slate-400">
            {['Free vehicle preview', 'PDF download', 'Secure checkout'].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" /> {t}
              </li>
            ))}
          </ul>
        </div>

        {/* ---- Right: floating report-preview mockup ---- */}
        <div className="animate-rise-delay-2 relative hidden lg:block" aria-hidden="true">
          <div className="relative bg-white rounded-3xl shadow-2xl shadow-black/40 border border-white/10 p-5 max-w-md ml-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" /> Sample report
              </span>
              <span className="text-[11px] text-slate-400 font-mono">4T1…6321</span>
            </div>
            <div className="relative rounded-2xl h-36 bg-slate-100 mb-4 overflow-hidden">
              {/* Phones never show this card: "lazy" keeps them from loading its photo, and React from asking for it first. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/HERO-IMAGES.avif" alt="2021 Toyota Camry SE" loading="lazy" decoding="async" className="w-full h-full object-cover" />
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900">2021 Toyota Camry SE</h3>
            <div className="flex flex-wrap gap-1.5 mt-2 mb-4">
              {MOCK_SPECS.map((s) => (
                <span key={s} className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">{s}</span>
              ))}
            </div>
            <div className="space-y-1.5">
              {MOCK_ROWS.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">{k}</span>
                  <span className="flex items-center gap-1 font-bold text-emerald-600"><CheckCircle2 className="w-3.5 h-3.5" /> {v}</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 mt-4 pt-3 border-t border-slate-100 text-center">Sample report · Title · Salvage · Theft · Liens · Odometer</p>
          </div>
          {/* floating accent chip */}
          <motion.div
            {...(reduce ? {} : { animate: { y: [0, -10, 0] }, transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' } })}
            className="absolute -top-4 -left-4 bg-white rounded-2xl shadow-xl border border-slate-100 px-4 py-2.5"
          >
            <p className="text-[10px] text-slate-400 leading-none">Verdict</p>
            <p className="text-sm font-extrabold text-emerald-600 leading-tight">Clean history ✓</p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
