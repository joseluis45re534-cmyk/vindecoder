import Link from 'next/link';
import { Car, ClipboardCheck, FileText, ScanLine, type LucideIcon } from 'lucide-react';
import { HOME_GUIDES } from '@/lib/key-guides';

const ICONS: LucideIcon[] = [ClipboardCheck, FileText, ScanLine, Car];

/** The questions buyers ask, each with the guide that answers it (src/lib/key-guides.ts). */
export default function Guides() {
  return (
    <section id="guides" className="py-16 sm:py-24 bg-slate-50 px-4 sm:px-6 lg:px-8" aria-labelledby="guides-heading">
      <div className="max-w-6xl mx-auto scroll-reveal">
        <p className="text-center text-sm font-semibold text-blue-600 uppercase tracking-widest mb-3">Guides</p>
        <h2 id="guides-heading" className="font-display text-3xl sm:text-4xl font-bold text-slate-900 text-center mb-4 tracking-tight">
          Know what to look for before you buy
        </h2>
        <p className="text-center text-slate-500 max-w-2xl mx-auto mb-12">
          Every guide starts with the short answer and links to the public sources behind it.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {HOME_GUIDES.map(({ title, links }, i) => {
            const Icon = ICONS[i];
            return (
              <div key={title} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
                <h3 className="flex items-center gap-2.5 font-bold text-slate-900 mb-3">
                  <Icon className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                  {title}
                </h3>
                <ul className="text-sm">
                  {links.map(({ href, label }) => (
                    <li key={href}>
                      {/* No prefetch: scrolling past would ask the server for every guide at once. */}
                      <Link href={href} prefetch={false} className="inline-block py-1.5 text-slate-600 hover:text-blue-700 hover:underline">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        <p className="mt-10 text-center text-sm font-semibold">
          <Link href="/how-to" className="text-blue-600 hover:text-blue-700 hover:underline">Step-by-step guides</Link>
          <span className="mx-3 text-slate-300" aria-hidden="true">|</span>
          <Link href="/blog" className="text-blue-600 hover:text-blue-700 hover:underline">All articles</Link>
        </p>
      </div>
    </section>
  );
}
