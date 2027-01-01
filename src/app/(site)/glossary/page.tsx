import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { BookOpenText } from 'lucide-react';
import JsonLd from '@/components/JsonLd';
import { definedTermSetLd, breadcrumbLd } from '@/lib/structured-data';
import { SITE_URL } from '@/lib/site';
import { GLOSSARY as TERMS, termId } from '@/lib/glossary';
import { RelatedPosts } from '@/components/RelatedPosts';

export const runtime = 'edge';

export const metadata: Metadata = pageMetadata({
  title: 'VIN & Vehicle Title Glossary',
  description:
    'Plain-English definitions of VIN and title terms: salvage, rebuilt, and flood titles, title washing, odometer rollback, NMVTIS, liens, recalls, and more.',
  path: '/glossary',
});

export default function GlossaryPage() {
  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd
        data={[
          definedTermSetLd(TERMS.map(({ term, definition }) => ({ term, definition, id: termId(term) }))),
          breadcrumbLd([
            { name: 'Home', url: SITE_URL },
            { name: 'Glossary', url: `${SITE_URL}/glossary` },
          ]),
        ]}
      />

      {/* Hero */}
      <section className="bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 px-4 sm:px-6 lg:px-8 pt-14 pb-16">
        <div className="max-w-3xl mx-auto text-center">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center justify-center gap-1.5 text-xs sm:text-sm text-blue-200/70">
              <li><Link href="/" className="hover:text-white">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li className="text-blue-100 font-medium">Glossary</li>
            </ol>
          </nav>
          <span className="inline-flex w-12 h-12 rounded-2xl bg-blue-500/15 text-blue-300 items-center justify-center mb-5">
            <BookOpenText className="w-6 h-6" aria-hidden="true" />
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">VIN &amp; vehicle title glossary</h1>
          <p className="text-slate-300 mt-4 max-w-xl mx-auto">
            Plain-English definitions of the terms you&apos;ll see on a vehicle history report — from VIN structure to title
            brands and the agencies behind the data.
          </p>
        </div>
      </section>

      {/* Terms */}
      <section className="px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="max-w-3xl mx-auto">
          <nav aria-label="Terms on this page" className="mb-8">
            <ul className="flex flex-wrap gap-2">
              {TERMS.map(({ term }) => (
                <li key={term}>
                  <a
                    href={`#${termId(term)}`}
                    className="inline-flex items-center min-h-9 px-3.5 rounded-full bg-white border border-slate-200 text-sm font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
                  >
                    {term.replace(/\s*\(.*$/, '')}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <dl className="space-y-4">
            {TERMS.map(({ term, definition, related, source }) => (
              <div key={term} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 sm:p-7">
                <dt id={termId(term)} className="font-display font-bold text-slate-900 text-lg">{term}</dt>
                <dd className="text-slate-600 leading-relaxed mt-2">{definition}</dd>
                {related && (
                  <Link href={related.href} className="inline-flex items-center min-h-6 mt-2.5 text-sm font-semibold text-blue-600 hover:underline">
                    {related.label} →
                  </Link>
                )}
                {source && (
                  <p className="mt-2 text-sm text-slate-500">
                    Source:{' '}
                    <a href={source.href} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">{source.label}</a>
                  </p>
                )}
              </div>
            ))}
          </dl>

          <RelatedPosts path="/glossary" className="mt-12" />

          <div className="mt-12 text-center bg-white rounded-2xl border border-slate-100 shadow-sm p-8">
            <p className="text-slate-600">Ready to see these terms on a real report?</p>
            <Link
              href="/#vin-search"
              className="inline-flex items-center gap-2 mt-4 bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 py-3 rounded-full shadow-md shadow-blue-600/25 transition-all"
            >
              Check a VIN now
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
