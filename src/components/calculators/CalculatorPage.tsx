import type { ReactNode } from 'react';
import Link from 'next/link';
import JsonLd from '@/components/JsonLd';
import QuickAnswer from '@/components/QuickAnswer';
import SearchForm from '@/components/SearchForm';
import { RelatedPosts } from '@/components/RelatedPosts';
import { CALCULATORS } from '@/lib/calculators';
import { SITE_URL, pageRevised } from '@/lib/site';
import { breadcrumbLd, faqPageLd } from '@/lib/structured-data';

export const CALC_COLUMN = 'max-w-3xl mx-auto px-4 sm:px-6 lg:px-8';

/** The frame the three calculator pages share. The calculator comes first, because that is what people came for. */
export default function CalculatorPage({ path, h1, intro, calculator, answer, children, sources, faq, cta }: {
  path: (typeof CALCULATORS)[number]['path'];
  h1: string;
  intro: string;
  calculator: ReactNode;
  answer: string;
  children: ReactNode;
  sources: readonly { label: string; href: string }[];
  faq: { q: string; a: string }[];
  cta: string;
}) {
  const { name } = CALCULATORS.find((c) => c.path === path)!;
  const url = `${SITE_URL}${path}`;
  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: h1,
      url,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      dateModified: pageRevised(path),
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
    breadcrumbLd([{ name: 'Home', url: SITE_URL }, { name, url }]),
    faqPageLd(faq),
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={schema} />

      <section className="bg-white border-b border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-sm font-semibold text-blue-600 uppercase tracking-widest mb-3">Calculator</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4">{h1}</h1>
          <p className="text-lg text-slate-500">{intro}</p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">{calculator}</section>

      <div className={CALC_COLUMN}>
        <QuickAnswer updated={pageRevised(path)}>{answer}</QuickAnswer>
      </div>

      <article className={`${CALC_COLUMN} pb-10`}>
        {children}
        <div className="prose-content">
          <h2>Sources</h2>
          <ul>
            {sources.map((s) => (
              <li key={s.href}><a href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a></li>
            ))}
          </ul>
          <p>
            More tools:{' '}
            {CALCULATORS.filter((c) => c.path !== path).map((c, i) => (
              <span key={c.path}>{i > 0 && ' and '}<Link href={c.path}>{c.name.toLowerCase()}</Link></span>
            ))}
            .
          </p>
        </div>
      </article>

      <RelatedPosts path={path} className={`${CALC_COLUMN} pb-14`} />

      <section className="bg-white border-t border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-extrabold text-slate-900 mb-8">{name} — FAQ</h2>
          <div className="space-y-3">
            {faq.map(({ q, a }) => (
              <details key={q} className="group bg-slate-50 rounded-2xl border border-slate-100 open:bg-white open:shadow-md transition-all">
                <summary className="flex items-center justify-between cursor-pointer list-none px-6 py-4 font-bold text-slate-900">
                  {q}
                  <span className="ml-4 text-blue-600 transition-transform group-open:rotate-45 text-xl leading-none" aria-hidden="true">+</span>
                </summary>
                <p className="px-6 pb-5 text-slate-600 leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-gradient-to-br from-blue-700 to-blue-900 py-14 px-4 text-center">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">{cta}</h2>
        <p className="text-blue-100 mb-6">Free preview · full history by VIN.</p>
        <SearchForm />
      </section>
    </main>
  );
}
