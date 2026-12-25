'use client';

import { useState } from 'react';
import { Loader2, Save, Trash2 } from 'lucide-react';
import { adminError, adminFetch } from '@/lib/admin-fetch';
import type { GoogleTagSetting } from '@/lib/google-tag';
import { trialFeeLabel } from '@/lib/pricing';

// What GoogleAnalytics.tsx and src/lib/track.ts send. Keep this list in step with them.
const EVENTS: [string, string][] = [
  ['page_view', 'each page; VINs and payment links are taken out of the address'],
  ['vin_search', 'a free preview was requested for a VIN'],
  ['generate_lead', 'an email was entered for a free preview (the email itself is never sent)'],
  ['view_item', 'the free preview was shown'],
  ['begin_checkout', 'the checkout button was clicked'],
  ['purchase', `back from Stripe after paying: the ${trialFeeLabel()} trial fee and an order number, so each purchase counts once`],
];

/** Admin → Settings → Google tag: paste Google's snippet (or the ID); the site loads the tag itself. */
export default function GoogleTagEditor({ saved }: { saved: GoogleTagSetting | null }) {
  const [html, setHtml] = useState(saved?.html ?? '');
  const [ids, setIds] = useState<string[]>(saved?.ids ?? []);
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const send = async (value: string, kind: 'save' | 'remove') => {
    setBusy(kind);
    setNote(null);
    try {
      const res = await adminFetch('/api/admin/settings/google-tag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html: value }),
      });
      const d = (await res.json().catch(() => ({}))) as { ids?: string[]; message?: string; error?: string };
      if (!res.ok) setNote({ ok: false, text: adminError(res, d, 'That did not work. Please try again.') });
      else {
        setIds(d.ids ?? []);
        if (kind === 'remove') setHtml('');
        setNote({ ok: true, text: d.message || 'Saved.' });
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
        {ids.length > 0 ? (
          <>
            On: every page loads Google tag <strong className="text-slate-900">{ids.join(', ')}</strong>. Visitors see the cookie
            banner, and Google sets cookies only after they accept.
          </>
        ) : (
          'Off: no Google tag loads, and visitors see no cookie banner.'
        )}
      </p>
      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 leading-relaxed">
        <p className="font-semibold">Switch off one Google Analytics setting first</p>
        <p className="mt-1">
          Admin → Data collection and modification → Data streams → your website → Enhanced measurement: click the gear icon
          → Page views → Show advanced settings → untick “Page changes based on browser history events” → Save.
        </p>
        <p className="mt-1">
          The site sends those page views itself, with the VIN and payment details taken out. With Google&apos;s option on,
          Google gets the full address instead (the VIN, and after a purchase the Stripe payment id) and counts each page
          twice.
        </p>
      </div>
      <label htmlFor="google-tag" className="block text-xs font-semibold text-slate-600 mt-5 mb-1.5">
        Google tag (HTML)
      </label>
      <textarea
        id="google-tag"
        rows={6}
        spellCheck={false}
        value={html}
        onChange={(e) => setHtml(e.target.value)}
        placeholder={'<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>'}
        className="w-full font-mono text-xs leading-relaxed rounded-xl border border-slate-200 p-3 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
      />
      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
        Paste the code Google gives you, or just the ID. The site keeps only the tag ID (it starts with G-, GT- or AW-) and
        loads Google&apos;s tag itself, so nothing pasted here runs on the site. Changes reach visitors within 5 minutes.
      </p>
      <div className="flex flex-wrap gap-3 mt-4">
        <button
          type="button"
          onClick={() => send(html, 'save')}
          disabled={busy !== null || !html.trim()}
          className="inline-flex items-center gap-2 text-sm font-bold text-white bg-primary px-4 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-50 transition"
        >
          {busy === 'save' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Save className="w-4 h-4" aria-hidden="true" />}
          Save
        </button>
        {ids.length > 0 && (
          <button
            type="button"
            onClick={() => send('', 'remove')}
            disabled={busy !== null}
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-700 bg-slate-100 px-4 py-2.5 rounded-xl hover:bg-slate-200 disabled:opacity-50 transition-colors"
          >
            {busy === 'remove' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Trash2 className="w-4 h-4" aria-hidden="true" />}
            Remove the tag
          </button>
        )}
      </div>
      {note && (
        <p className={`text-sm mt-4 ${note.ok ? 'text-emerald-700' : 'text-red-600'}`} role={note.ok ? 'status' : 'alert'}>
          {note.text}
        </p>
      )}

      <details className="mt-6">
        <summary className="text-sm font-semibold text-slate-900 cursor-pointer">What the site sends to Google</summary>
        <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
          {EVENTS.map(([name, what]) => (
            <li key={name}>
              <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">{name}</code> {what}
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-500 mt-3">
          Never an email address, card details or the link that opens a paid report, as long as the Google Analytics
          setting above is off. The site leaves VINs out too, but when Google counts a purchase, its script adds the
          address of the page, and a report page&apos;s address contains the VIN.
        </p>
      </details>
      <details className="mt-4">
        <summary className="text-sm font-semibold text-slate-900 cursor-pointer">Count purchases in Google Ads</summary>
        <ol className="mt-3 space-y-1.5 text-sm text-slate-600 list-decimal pl-5">
          <li>In Google Analytics: Admin → Product links → Google Ads links, and link your Google Ads account.</li>
          <li>
            Check that <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">purchase</code> is marked as a key event.
          </li>
          <li>Import that key event into Google Ads as a conversion, and make it the primary conversion for bidding.</li>
        </ol>
      </details>
    </div>
  );
}
