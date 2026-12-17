'use client';

import { useState } from 'react';
import { ArrowLeftRight, Loader2, PlugZap } from 'lucide-react';
import { adminError, adminFetch } from '@/lib/admin-fetch';

type Provider = 'vincheck' | 'clearvin';
const NAMES: Record<Provider, string> = { vincheck: 'VinCheck', clearvin: 'ClearVin' };

/** Who supplies previews and reports, with a connection test before the switch. */
export default function ProviderSwitch({ current, access }: { current: Provider; access: 'account' | 'test' | null }) {
  const [provider, setProvider] = useState<Provider>(current);
  const [busy, setBusy] = useState<'test' | 'use' | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const other: Provider = provider === 'clearvin' ? 'vincheck' : 'clearvin';

  const send = async (body: { action: 'test' | 'use'; provider?: Provider }) => {
    setBusy(body.action);
    setNote(null);
    try {
      const res = await adminFetch('/api/admin/settings/provider', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const d = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string; provider?: Provider };
      if (!res.ok) setNote({ ok: false, text: adminError(res, d, 'That did not work. Please try again.') });
      else {
        if (d.provider) setProvider(d.provider);
        setNote({ ok: d.ok === true, text: d.message || 'Done.' });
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
        Previews and new reports come from <strong className="text-slate-900">{NAMES[provider]}</strong>. ClearVin reports that were
        already ordered stay open to their buyers either way. With ClearVin on, a buyer who reopens an older VinCheck report gets a
        new ClearVin one (one credit).
      </p>
      <p className="text-sm text-slate-600 mt-2">
        {access === 'account' && 'The ClearVin account is set up.'}
        {access === 'test' && 'ClearVin test token in use (this local copy of the site only).'}
        {!access && (
          <>
            ClearVin isn&apos;t set up yet: add <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">CLEARVIN_EMAIL</code> and{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">CLEARVIN_PASSWORD</code> as Cloudflare secrets, then redeploy.
          </>
        )}
      </p>
      <div className="flex flex-wrap gap-3 mt-5">
        <button
          type="button"
          onClick={() => send({ action: 'test' })}
          disabled={!access || busy !== null}
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-700 bg-slate-100 px-4 py-2.5 rounded-xl hover:bg-slate-200 disabled:opacity-50 transition-colors"
        >
          {busy === 'test' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <PlugZap className="w-4 h-4" aria-hidden="true" />}
          Test the ClearVin connection
        </button>
        <button
          type="button"
          onClick={() => send({ action: 'use', provider: other })}
          disabled={(other === 'clearvin' && !access) || busy !== null}
          className="inline-flex items-center gap-2 text-sm font-bold text-white bg-primary px-4 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-50 transition"
        >
          {busy === 'use' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />}
          Switch to {NAMES[other]}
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
