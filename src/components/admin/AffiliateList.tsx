'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminError, adminFetch } from '@/lib/admin-fetch';
import type { AdminRow } from '@/lib/affiliate-program';
import { AFFILIATE, payoutMethodName } from '@/lib/affiliate-terms';
import { formatPrice } from '@/lib/pricing';

type Row = AdminRow & { why: string | null };

const BUTTON = 'text-sm font-semibold px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50';
const MAIN = 'text-sm font-bold px-3.5 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50';
const INPUT = 'px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white';
const STATUS: Record<string, string> = { applied: 'bg-amber-50 text-amber-700', approved: 'bg-emerald-50 text-emerald-700', paused: 'bg-slate-100 text-slate-600', declined: 'bg-slate-100 text-slate-600' };

/** What deserves a second look before money goes out. */
function warnings(a: Row): string[] {
  return [
    a.clicks >= 100 && a.checkouts === 0 && `${a.clicks} clicks and nobody opened the payment page`,
    a.sales >= 5 && a.refunded / a.sales > 0.2 && `${a.refunded} of ${a.sales} payments refunded`,
    a.status === 'approved' && a.sales > 0 && Date.now() - Date.parse(a.checked_at ?? '2020-01-01') > 31 * 86_400_000 && 'Their pages were not looked at this month',
    !a.why && !a.tax_form_at && 'No tax form noted: ask your accountant whether you need one before you pay',
  ].filter((w): w is string => Boolean(w));
}

type Answer = { message?: string; error?: string };

export default function AffiliateList({ rows }: { rows: Row[] }) {
  // Up here, because an affiliate moves to another list when they are approved, and the answer
  // ("no mail went out: tell them yourself") must stay readable.
  const [last, setLast] = useState<Answer & { name?: string }>({});
  const answered = (a: Row) => (answer: Answer) => setLast({ ...answer, name: a.name ?? a.code });
  const held = rows.filter((a) => a.ready >= AFFILIATE.minPayoutCents && a.why);
  const applied = rows.filter((a) => a.status === 'applied');
  const due = rows.filter((a) => !a.why);
  const others = rows.filter((a) => a.status !== 'applied');
  return (
    <>
      {last.message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"><strong>{last.name}:</strong> {last.message}</p>}
      {applied.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-bold text-slate-900">Applications ({applied.length})</h3>
          {applied.map((a) => <Item key={a.id} a={a} open onAnswer={answered(a)} />)}
        </section>
      )}
      <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
        <h3 className="font-bold text-slate-900">To pay now</h3>
        {due.length === 0 ? <p className="text-sm text-slate-500 mt-1">Nobody can be paid right now.</p> : (
          <>
            <p className="text-sm text-slate-600 mt-1">
              {due.length} {due.length === 1 ? 'affiliate' : 'affiliates'}, {formatPrice(due.reduce((n, a) => n + a.ready, 0))} in all. Send each payment the way it says, then write it down below. For bank details, let Wise, Mercury or Payoneer ask them by email.
            </p>
            <ul className="text-sm mt-3 space-y-1">{due.map((a) => <li key={a.id}><strong>{formatPrice(a.ready)}</strong> by {payoutMethodName(a.payout_method)} to {a.name}, {a.payout_email} ({a.code}{a.status === 'paused' ? ', paused: look before you pay' : ''})</li>)}</ul>
            <a href="/api/admin/affiliates" download className={`${BUTTON} inline-block mt-4`}>Download the list (CSV)</a>
          </>
        )}
        {held.length > 0 && <ul className="text-sm text-slate-600 mt-3 space-y-1">{held.map((a) => <li key={a.id}>{a.name} has {formatPrice(a.ready)} ready, but: {a.why}</li>)}</ul>}
      </section>
      <section className="space-y-3">
        <h3 className="font-bold text-slate-900">Affiliates ({others.length})</h3>
        {others.length === 0 && <p className="text-sm text-slate-500">None yet. People apply at /affiliates.</p>}
        {others.map((a) => <Item key={a.id} a={a} onAnswer={answered(a)} />)}
      </section>
    </>
  );
}

function Item({ a, open = false, onAnswer }: { a: Row; open?: boolean; onAnswer: (answer: Answer) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Answer>({});
  const [rates, setRates] = useState({ once: a.once_percent?.toString() ?? '', monthly: a.monthly_percent?.toString() ?? '', note: a.note ?? '', sure: false });
  const [fix, setFix] = useState({ amount: '', reason: '' });
  const [pay, setPay] = useState({ amount: a.ready > 0 ? (a.ready / 100).toFixed(2) : '', reference: '', sure: false });

  const act = async (action: string, more: Record<string, unknown> = {}) => {
    setBusy(true);
    try {
      const res = await adminFetch('/api/admin/affiliates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: a.id, action, ...more }) });
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      setAnswer(res.ok ? body : { error: adminError(res, body, 'That did not work.') });
      onAnswer(res.ok ? body : {});
      if (res.ok) {
        // Empty again: a second click must not pay or correct twice.
        setPay({ amount: '', reference: '', sure: false });
        setFix({ amount: '', reason: '' });
        router.refresh();
      }
    } catch {
      setAnswer({ error: 'No answer. Reload the page and look before you try again.' });
    } finally {
      setBusy(false);
    }
  };
  // Only a real web address becomes a link: they typed it themselves.
  const site = /^https?:\/\//i.test(a.website ?? '') ? a.website! : `https://${a.website}`;

  return (
    <details open={open} className="bg-white rounded-2xl border border-slate-100 shadow-sm">
      <summary className="px-5 py-4 cursor-pointer flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-bold text-slate-900">{a.name}</span>
        <span className="font-mono text-xs text-slate-500">?ref={a.code}</span>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS[a.status]}`}>{a.status}</span>
        <span className="text-slate-600">{a.clicks} clicks, {a.checkouts} checkouts, {a.sales} payments</span>
        <span className="text-slate-600 ml-auto">Waiting {formatPrice(a.waiting)} · Ready <strong className="text-slate-900">{formatPrice(a.ready)}</strong> · Paid {formatPrice(a.paid)}</span>
      </summary>
      <div className="px-5 pb-5 space-y-4 text-sm text-slate-700">
        {warnings(a).map((w) => <p key={w} className="rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2">{w}</p>)}
        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
          <div><dt className="text-slate-500">Email</dt><dd>{a.email}</dd></div>
          <div><dt className="text-slate-500">Website or channel</dt><dd className="break-all"><a href={site} target="_blank" rel="noreferrer nofollow" className="text-blue-600 underline">{a.website}</a></dd></div>
          <div className="sm:col-span-2"><dt className="text-slate-500">How they promote</dt><dd>{a.promotes}</dd></div>
          <div><dt className="text-slate-500">Country</dt><dd>{a.country}</dd></div>
          <div><dt className="text-slate-500">Pay by, payout email</dt><dd>{payoutMethodName(a.payout_method)}, {a.payout_email ?? 'no email yet'}</dd></div>
          <div><dt className="text-slate-500">Applied, terms of</dt><dd>{a.created_at.slice(0, 10)}, {a.terms_version}</dd></div>
          <div><dt className="text-slate-500">Pages last looked at</dt><dd>{a.checked_at?.slice(0, 10) ?? 'never'}</dd></div>
          {a.why && a.status !== 'applied' && <div><dt className="text-slate-500">Not on the payment list</dt><dd>{a.why}</dd></div>}
        </dl>
        <div className="flex flex-wrap gap-2">
          {a.status !== 'approved' && <button type="button" disabled={busy} className={MAIN} onClick={() => act('approve')}>{a.status === 'paused' ? 'Make active again' : 'Approve'}</button>}
          {a.status === 'applied' && <button type="button" disabled={busy} className={BUTTON} onClick={() => act('decline')}>Decline</button>}
          {a.status === 'approved' && <button type="button" disabled={busy} className={BUTTON} onClick={() => act('pause')}>Pause</button>}
          {a.status !== 'applied' && <button type="button" disabled={busy} className={BUTTON} onClick={() => act('checked')}>I looked at their pages</button>}
          {a.status !== 'applied' && <button type="button" disabled={busy} className={BUTTON} onClick={() => act('tax-form')}>{a.tax_form_at ? `Tax form received ${a.tax_form_at.slice(0, 10)} (undo)` : 'Tax form received'}</button>}
        </div>
        {a.status !== 'applied' && (
          <form className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4" onSubmit={(e) => { e.preventDefault(); void act('details', rates); }}>
            <label className="space-y-1"><span className="block text-slate-500">Paid once, %</span><input className={`${INPUT} w-24`} inputMode="numeric" placeholder="usual" value={rates.once} onChange={(e) => setRates({ ...rates, once: e.target.value })} /></label>
            <label className="space-y-1"><span className="block text-slate-500">Monthly, %</span><input className={`${INPUT} w-24`} inputMode="numeric" placeholder="usual" value={rates.monthly} onChange={(e) => setRates({ ...rates, monthly: e.target.value })} /></label>
            <label className="space-y-1 flex-1 min-w-52"><span className="block text-slate-500">Note, only you see it</span><input className={`${INPUT} w-full`} value={rates.note} onChange={(e) => setRates({ ...rates, note: e.target.value })} /></label>
            <label className="flex items-center gap-2 py-2"><input type="checkbox" checked={rates.sure} onChange={(e) => setRates({ ...rates, sure: e.target.checked })} /> lower rate: I told them 30 days ago</label>
            <button type="submit" disabled={busy} className={BUTTON}>Save</button>
          </form>
        )}
        {a.status !== 'applied' && a.payout_email && (
          <form className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4" onSubmit={(e) => { e.preventDefault(); void act('paid', { cents: Math.round(Number(pay.amount) * 100), reference: pay.reference, sure: pay.sure }); }}>
            <label className="space-y-1"><span className="block text-slate-500">You sent, $</span><input required className={`${INPUT} w-28`} inputMode="decimal" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></label>
            <label className="space-y-1 flex-1 min-w-52"><span className="block text-slate-500">Transfer number</span><input required className={`${INPUT} w-full font-mono`} value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} /></label>
            <label className="flex items-center gap-2 py-2"><input type="checkbox" checked={pay.sure} onChange={(e) => setPay({ ...pay, sure: e.target.checked })} /> also if it is more than is ready</label>
            <button type="submit" disabled={busy} className={BUTTON}>Write down the payout</button>
          </form>
        )}
        {a.status !== 'applied' && (
          <form className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4" onSubmit={(e) => { e.preventDefault(); void act('correct', { cents: Math.round(Number(fix.amount) * 100), reason: fix.reason }); }}>
            <label className="space-y-1"><span className="block text-slate-500">Correct the balance, $</span><input required className={`${INPUT} w-28`} placeholder="5.00 or -5.00" value={fix.amount} onChange={(e) => setFix({ ...fix, amount: e.target.value })} /></label>
            <label className="space-y-1 flex-1 min-w-52"><span className="block text-slate-500">Reason, they read it</span><input required className={`${INPUT} w-full`} value={fix.reason} onChange={(e) => setFix({ ...fix, reason: e.target.value })} /></label>
            <button type="submit" disabled={busy} className={BUTTON}>Correct</button>
          </form>
        )}
        <p role="status" className={answer.error ? 'text-red-600' : 'text-emerald-700'}>{answer.error ?? answer.message}</p>
      </div>
    </details>
  );
}

/** Takes a payout off the list: the transfer came back, or it was written down by mistake. */
export function UndoPayout({ id, reference }: { id: string; reference: string }) {
  const [step, setStep] = useState<'' | 'sure' | 'busy'>('');
  const [answer, setAnswer] = useState('');
  const undo = async () => {
    setStep('busy');
    try {
      const res = await adminFetch('/api/admin/affiliates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action: 'unpaid', reference }) });
      const body = (await res.json().catch(() => ({}))) as Answer;
      // No refresh: this row would go, and the answer with it.
      setAnswer(res.ok ? `${body.message} Reload the page to see the new balance.` : adminError(res, body, 'That did not work.'));
    } catch {
      setAnswer('No answer. Reload the page and look before you try again.');
    }
    setStep('');
  };
  if (answer) return <span role="status">{answer}</span>;
  return step === 'sure'
    ? <button type="button" className={BUTTON} onClick={undo}>Yes, put the money back in their balance</button>
    : <button type="button" disabled={step === 'busy'} className={BUTTON} onClick={() => setStep('sure')}>Undo</button>;
}
