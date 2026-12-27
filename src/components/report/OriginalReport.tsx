'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, Loader2 } from 'lucide-react';
import { REPORT_SANDBOX, reportUrl } from '@/lib/report-frame';

// The data provider's own report page inside ours. Customers see it while our own design is
// switched off (/admin/settings), or when that can't be made. It stays exactly as delivered: the
// card only adds buttons around it, and the frame shows the provider's page.

export function OriginalCard({
  vin,
  sessionId,
  reportId,
  onDownload,
  downloading,
  downloadError,
}: {
  vin: string;
  sessionId?: string;
  reportId: string;
  onDownload: () => void;
  downloading: boolean;
  downloadError: string;
}) {
  return (
    <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 sm:p-7">
      <div className="flex items-start gap-3.5">
        <span className="shrink-0 inline-flex w-11 h-11 rounded-xl items-center justify-center text-primary bg-primary/10">
          <FileText className="w-5 h-5" aria-hidden="true" />
        </span>
        <div>
          <h3 className="font-display font-bold text-slate-900 leading-tight">Your full report is ready</h3>
          <p className="text-sm text-slate-500 mt-1 leading-relaxed">
            Supplied by an approved NMVTIS data provider and shown below exactly as delivered.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5 mt-5">
        <button
          type="button"
          onClick={downloading ? undefined : onDownload}
          aria-disabled={downloading}
          className="inline-flex items-center gap-2 text-sm font-bold text-white bg-primary px-4 py-2.5 rounded-xl hover:brightness-110 active:scale-[0.98] aria-disabled:opacity-60 transition"
        >
          {downloading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Download className="w-4 h-4" aria-hidden="true" />}
          <span>{downloading ? 'Preparing…' : 'Download PDF'}</span>
        </button>
        <a
          href={reportUrl('html', vin, sessionId)}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-700 bg-slate-100 px-4 py-2.5 rounded-xl hover:bg-slate-200 transition-colors"
        >
          <ExternalLink className="w-4 h-4" aria-hidden="true" /> Open in a new tab
        </a>
      </div>
      {downloadError && <p className="text-xs text-red-600 mt-3" role="alert">{downloadError}</p>}

      <p className="text-xs text-slate-500 mt-5 pt-4 border-t border-slate-100 leading-relaxed">
        Report ID <span className="font-mono text-slate-700">{reportId}</span>. For your{' '}
        <Link href="/terms#internal-use" target="_blank" className="underline hover:text-slate-700">internal use only</Link>. Read the{' '}
        <Link href="/terms#nmvtis-disclaimer" target="_blank" className="underline hover:text-slate-700">NMVTIS disclaimer</Link>.
      </p>
    </div>
  );
}

export function OriginalFrame({ vin, sessionId }: { vin: string; sessionId?: string }) {
  const [loaded, setLoaded] = useState(false);

  // A section picked in the report's own menu scrolls our page too: stop below our sticky header.
  useEffect(() => {
    const page = document.documentElement.style;
    page.scrollPaddingTop = '5rem';
    return () => { page.scrollPaddingTop = ''; };
  }, []);

  // The frame has a set height and scrolls by itself: the browser keeps the report apart
  // from our page (REPORT_SANDBOX), so we can't measure it, and the report's own section
  // menu and progress bar follow the scrolling of its window.
  return (
    <section aria-label="Vehicle history report" className="relative bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
      {!loaded && (
        <div className="absolute inset-x-0 top-0 flex items-center justify-center gap-2 py-24 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-primary" aria-hidden="true" /> Opening your report…
        </div>
      )}
      <iframe
        src={reportUrl('html', vin, sessionId)}
        title={`Vehicle history report for VIN ${vin}`}
        sandbox={REPORT_SANDBOX}
        onLoad={() => setLoaded(true)}
        className="relative block w-full h-[calc(100dvh-7rem)] min-h-[32rem] border-0"
      />
    </section>
  );
}
