'use client';

import Link from 'next/link';
import { SUPPORT_EMAIL } from '@/lib/site';

// Shown inside the site's header and footer when a page can't be drawn.
export default function PageError() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-slate-50 px-4 py-16">
      <div className="max-w-md text-center" role="alert">
        <h1 className="font-display text-2xl font-bold text-slate-900">This page didn&apos;t load</h1>
        <p className="mt-3 leading-relaxed text-slate-600">
          Something went wrong on our side. Loading the page again usually helps. If it doesn&apos;t, email{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary underline">{SUPPORT_EMAIL}</a> and we&apos;ll help.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {/* A full reload: it also gets a file that didn't arrive the first time. */}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full bg-primary px-5 py-2.5 font-semibold text-white transition hover:brightness-110"
          >
            Load the page again
          </button>
          <Link href="/" className="rounded-full border border-slate-200 bg-white px-5 py-2.5 font-semibold text-slate-700 transition-colors hover:border-slate-300">
            Go to the home page
          </Link>
        </div>
      </div>
    </main>
  );
}
