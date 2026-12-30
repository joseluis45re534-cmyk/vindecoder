'use client';

import { useState } from 'react';
import { Loader2, Save, Send, Trash2 } from 'lucide-react';
import { adminError, adminFetch } from '@/lib/admin-fetch';
import type { EmailStatus } from '@/lib/order-email';

const INPUT =
  'w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary';
const LABEL = 'block text-xs font-semibold text-slate-600 mb-1.5';
const GRAY = 'inline-flex items-center gap-2 text-sm font-bold text-slate-700 bg-slate-100 px-4 py-2.5 rounded-xl hover:bg-slate-200 disabled:opacity-50 transition-colors';

type Action = 'save' | 'remove-key' | 'test';

/** Admin → Settings → Emails: our own order confirmation, sent through Resend, and how the emails
 *  of the last week's orders went. `initial` is null when the database doesn't answer. */
export default function EmailEditor({ initial }: { initial: EmailStatus | null }) {
  const [status, setStatus] = useState(initial);
  const [key, setKey] = useState('');
  const [from, setFrom] = useState(initial?.sender.from ?? '');
  const [followupFrom, setFollowupFrom] = useState(initial?.sender.followupFrom ?? '');
  const [secret, setSecret] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState<Action | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string; about: Action } | null>(null);

  if (!status) {
    return (
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
        <p className="text-sm text-slate-600">The database doesn&apos;t answer, so there is nothing to show or change here right now.</p>
      </div>
    );
  }
  const { sender, week } = status;
  const on = Boolean(sender.keyHint);
  const unsaved = Boolean(key.trim() || secret.trim()) || from.trim() !== sender.from || followupFrom.trim() !== sender.followupFrom;

  const send = async (action: Action, fields: Record<string, string> = {}) => {
    setBusy(action);
    setNote(null);
    const tell = (ok: boolean, text: string) => setNote({ ok, text, about: action });
    try {
      const res = await adminFetch('/api/admin/settings/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...fields }),
      });
      const d = (await res.json().catch(() => ({}))) as { message?: string; error?: string; status?: EmailStatus | null };
      if (!res.ok) return tell(false, adminError(res, d, 'That did not work. Please try again.'));
      if (d.status) {
        setStatus(d.status);
        if (action === 'save') {
          setFrom(d.status.sender.from);
          setFollowupFrom(d.status.sender.followupFrom);
        }
      }
      if (action === 'save') {
        setKey('');
        setSecret('');
      }
      tell(true, d.message || 'Done.');
    } catch {
      tell(false, 'Network error. Please try again.');
    } finally {
      setBusy(null);
    }
  };
  const icon = (action: Action, Icon: typeof Save) =>
    busy === action ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Icon className="w-4 h-4" aria-hidden="true" />;
  const answer = (test: boolean) =>
    note && (note.about === 'test') === test ? (
      <p className={`text-sm mt-4 ${note.ok ? 'text-emerald-700' : 'text-red-600'}`} role={note.ok ? 'status' : 'alert'}>
        {note.text}
      </p>
    ) : null;

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
      <p className="text-sm text-slate-600 leading-relaxed">
        {on ? (
          <>
            On: every buyer gets our order confirmation from <strong className="text-slate-900">{sender.from}</strong>, with the
            link to the report, the renewal terms and how to cancel. Stripe also sends its receipt.
          </>
        ) : (
          <>
            <strong className="text-slate-900">Our own order confirmation is off.</strong> Buyers get Stripe&apos;s receipt. People
            who buy without an account also get a sign-in link that saves their report. Add a Resend key to send every buyer our
            confirmation instead of that link.
          </>
        )}
      </p>

      <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
        {(
          [
            ['Sent', week.sent, 'text-emerald-700'],
            ['Waiting', week.waiting, 'text-slate-900'],
            ['Failed', week.failed, week.failed ? 'text-red-600' : 'text-slate-900'],
          ] as const
        ).map(([label, count, color]) => (
          <div key={label} className="flex flex-col-reverse rounded-xl bg-slate-50 px-3 py-3">
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className={`text-xl font-bold ${color}`}>{count}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-slate-500 mt-2 leading-relaxed">
        Orders of the last 7 days. What fails is tried again every hour for 2 days, at most 5 times. A reached limit, a refused key or a
        domain that isn&apos;t verified yet doesn&apos;t count as a try.
        {week.lastError && (
          <>
            {' '}
            Last problem: <span className="text-red-600">{week.lastError}</span>
          </>
        )}
      </p>

      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          send('save', { key, from, followupFrom, webhookSecret: secret });
        }}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="mail-key" className={LABEL}>
              Resend API key
            </label>
            <input
              id="mail-key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder={sender.keyHint ? `${sender.keyHint} (paste to replace)` : 're_…'}
              className={`${INPUT} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="mail-from" className={LABEL}>
              Sender of the order emails
            </label>
            <input id="mail-from" type="text" spellCheck={false} value={from} onChange={(e) => setFrom(e.target.value)} className={INPUT} />
          </div>
          <div>
            <label htmlFor="mail-webhook" className={LABEL}>
              Webhook secret
            </label>
            <input
              id="mail-webhook"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder={sender.webhook ? 'Saved (paste to replace)' : 'whsec_…'}
              className={`${INPUT} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="mail-followup-from" className={LABEL}>
              Sender of the follow-ups
            </label>
            <input id="mail-followup-from" type="text" spellCheck={false} value={followupFrom} onChange={(e) => setFollowupFrom(e.target.value)} className={INPUT} />
          </div>
        </div>
        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
          The key and the webhook secret are kept on the server and never shown again. Replies go to our support address.
          {sender.keySource === 'env' && ' The key in use is the Cloudflare secret RESEND_API_KEY. One saved here takes its place; to switch emails off, delete the secret in Cloudflare, then redeploy.'}
        </p>
        <div className="flex flex-wrap gap-3 mt-4">
          <button
            type="submit"
            disabled={busy !== null || !unsaved}
            className="inline-flex items-center gap-2 text-sm font-bold text-white bg-primary px-4 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-50 transition"
          >
            {icon('save', Save)} Save
          </button>
          {sender.keySource === 'db' && (
            <button type="button" onClick={() => send('remove-key')} disabled={busy !== null} className={GRAY}>
              {icon('remove-key', Trash2)} Remove key
            </button>
          )}
        </div>
        {answer(false)}
      </form>

      {on && (
        <form
          className="mt-6 border-t border-slate-100 pt-5"
          onSubmit={(e) => {
            e.preventDefault();
            send('test', { to });
          }}
        >
          <label htmlFor="mail-test" className={LABEL}>
            Send a test email to
          </label>
          <div className="flex flex-wrap gap-3">
            <input
              id="mail-test"
              type="email"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="you@example.com"
              className={`${INPUT} flex-1 min-w-[14rem]`}
            />
            <button type="submit" disabled={busy !== null || !to.trim() || unsaved} className={GRAY}>
              {icon('test', Send)} Send a test email
            </button>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            {unsaved ? 'Save your changes first: the test uses what is saved.' : 'It is our confirmation with a sample car, marked as a test.'}
          </p>
          {answer(true)}
        </form>
      )}

      <details className="mt-6" open={!on}>
        <summary className="text-sm font-semibold text-slate-900 cursor-pointer">How to set it up</summary>
        <ol className="mt-3 space-y-1.5 text-sm text-slate-600 list-decimal pl-5 leading-relaxed">
          <li>
            Open an account at{' '}
            <a href="https://resend.com" target="_blank" rel="noopener" className="font-semibold text-primary underline">
              resend.com
            </a>{' '}
            and add the domain carvinlookup.us there. Leave click tracking and open tracking off, so that the link to a report
            goes straight to our site.
          </li>
          <li>Resend shows a few DNS records. Add them in Cloudflare (carvinlookup.us → DNS) and wait until Resend says the domain is verified.</li>
          <li>In Resend, create an API key with “Sending access”.</li>
          <li>Paste the key above, save, and send yourself a test email.</li>
        </ol>
      </details>
      <details className="mt-4">
        <summary className="text-sm font-semibold text-slate-900 cursor-pointer">For the follow-up emails (Admin → Follow-ups)</summary>
        <ol className="mt-3 space-y-1.5 text-sm text-slate-600 list-decimal pl-5 leading-relaxed">
          <li>
            In Resend, add mail.carvinlookup.us as a second domain, and its DNS records in Cloudflare. Offers then come from an address of
            their own, so a spam complaint about one hurts your order emails less. Leave click tracking and open tracking off here too.
          </li>
          <li>
            In Cloudflare → DNS, add a TXT record with the name <code className="font-mono text-xs">_dmarc</code> and the content{' '}
            <code className="font-mono text-xs break-all">v=DMARC1; p=none;</code>. Gmail and Yahoo ask for one from everybody who sends many emails.
          </li>
          <li>
            In Resend → Webhooks, add <code className="font-mono text-xs break-all">https://carvinlookup.us/api/webhooks/resend</code> with the
            events email.bounced, email.complained and email.suppressed. Paste its signing secret above.
          </li>
          <li>Ask Resend’s support whether the line under the preview button is enough permission for these emails.</li>
        </ol>
      </details>
      <details className="mt-4">
        <summary className="text-sm font-semibold text-slate-900 cursor-pointer">Stripe&apos;s receipts</summary>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed">
          The site asks Stripe to email its receipt for the first payment of every order. Stripe wants complete public business details
          before it sends receipts, so check them once: in Stripe open Settings → Business → Business details → Public details and fill in
          the legal business name, support address, support email and privacy policy URL (https://carvinlookup.us/privacy). To have Stripe
          also email a receipt for each monthly payment, switch on “Successful payments” in Stripe: Settings → Business → Customer
          emails.
        </p>
      </details>
    </div>
  );
}
