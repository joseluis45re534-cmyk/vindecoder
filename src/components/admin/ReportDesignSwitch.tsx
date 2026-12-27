'use client';

import { useState } from 'react';
import { FileText, Loader2, Palette } from 'lucide-react';
import { adminError, adminFetch } from '@/lib/admin-fetch';
import type { OriginalShown, ReportDesign } from '@/lib/settings';

/** How customers see a bought ClearVin report: as ClearVin's own page and PDF, or as ours.
 *  `original` is the last time a customer got theirs although ours was switched on. */
export default function ReportDesignSwitch({ current, original }: { current: ReportDesign; original: OriginalShown | null }) {
  const [design, setDesign] = useState<ReportDesign>(current);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState<'look' | 'use' | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const own = design === 'own';

  // Through adminFetch(), so an expired sign-in or a failure is told here and not as code in a new tab.
  const look = async () => {
    const tab = window.open('', '_blank'); // now: after the answer the browser would block it
    setBusy('look');
    setNote(null);
    try {
      const res = await adminFetch('/api/admin/settings/report-design');
      if (res.ok) {
        const url = URL.createObjectURL(await res.blob());
        if (tab) tab.location = url;
        else window.location.assign(url);
        return;
      }
      tab?.close();
      setNote({ ok: false, text: adminError(res, (await res.json().catch(() => ({}))) as { error?: string }, 'Our server could not finish the PDF. Please try again. Customers who see our report get it even then: their browser draws it.') });
    } catch {
      tab?.close();
      setNote({ ok: false, text: 'Network error. Please try again.' });
    } finally {
      setBusy(null);
    }
  };

  const use = async (next: ReportDesign) => {
    setBusy('use');
    setNote(null);
    try {
      const res = await adminFetch('/api/admin/settings/report-design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ design: next }),
      });
      const d = (await res.json().catch(() => ({}))) as { message?: string; error?: string; design?: ReportDesign };
      if (!res.ok) setNote({ ok: false, text: adminError(res, d, 'That did not work. Please try again.') });
      else {
        if (d.design) setDesign(d.design);
        setAgreed(false);
        setNote({ ok: true, text: d.message || 'Done.' });
      }
    } catch {
      setNote({ ok: false, text: 'Network error. Please try again.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
      <p className="text-sm text-slate-600">
        Customers see{' '}
        <strong className="text-slate-900">{own ? 'our own report' : "ClearVin's original report"}</strong>
        {own
          ? ": our design and brand, made from ClearVin's data. If a report can't be made that way, that customer gets the original instead."
          : ": ClearVin's own page and PDF, with its logo."}
      </p>
      {own && original && (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mt-3">
          The last time that happened was {original.at.slice(0, 10)} at {original.at.slice(11, 16)} UTC, with report {original.reportId}: {original.why}
        </p>
      )}
      {!own && (
        <>
          <p className="text-sm text-slate-600 mt-2">
            ClearVin&apos;s conditions (December 2026) say the report must stay unmodified. Switch to our own report only after ClearVin
            has agreed in writing. Without that they could close the account, and customers couldn&apos;t open their reports.
          </p>
          <label className="mt-4 flex items-start gap-2.5 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-blue-600" />
            ClearVin has agreed in writing that we may show its data in our own report.
          </label>
        </>
      )}
      <div className="flex flex-wrap gap-3 mt-5">
        <button
          type="button"
          onClick={look}
          disabled={busy !== null}
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-700 bg-slate-100 px-4 py-2.5 rounded-xl hover:bg-slate-200 disabled:opacity-50 transition-colors"
        >
          {busy === 'look' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <FileText className="w-4 h-4" aria-hidden="true" />}
          See our PDF of the last report
        </button>
        <button
          type="button"
          onClick={() => use(own ? 'original' : 'own')}
          disabled={busy !== null || (!own && !agreed)}
          className="inline-flex items-center gap-2 text-sm font-bold text-white bg-primary px-4 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-50 transition"
        >
          {busy === 'use' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Palette className="w-4 h-4" aria-hidden="true" />}
          {own ? "Go back to ClearVin's original" : 'Use our own report'}
        </button>
      </div>
      {note && (
        <p className={`text-sm mt-4 ${note.ok ? 'text-emerald-700' : 'text-red-600'}`} role={note.ok ? 'status' : 'alert'}>
          {note.text}
        </p>
      )}
    </div>
  );
}
