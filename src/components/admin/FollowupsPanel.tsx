'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Send } from 'lucide-react';
import { adminError, adminFetch } from '@/lib/admin-fetch';
import { easternTime } from '@/lib/eastern-time';
import type { FollowupOverview, FollowupPerson, Sales } from '@/lib/followup-admin';
import type { FollowupKind } from '@/lib/followup-template';
import { formatPrice, OFFER_PERCENT, planFor, withOffer } from '@/lib/pricing';

const CARD = 'bg-white rounded-2xl border border-slate-100 shadow-sm p-5 sm:p-6';
const BUTTON = 'inline-flex items-center gap-2 text-sm font-semibold px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50';
const INPUT = 'px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white';
const KIND: Record<FollowupKind, string> = {
  findings: '1. What the preview found',
  checkout: '2. Payment not finished',
  risks: '3. Risks and seller questions',
  last: '4. Last email',
};
const FINDING: Record<string, string> = { damage: 'Damage at auction', auction: 'At auction, no damage', recalls: 'Recalls only', none: 'Nothing found' };
const WHY: Record<NonNullable<FollowupPerson['why']>, string> = {
  done: 'all sent', bought: 'bought', unsubscribed: 'unsubscribed', bounced: 'address does not work', complained: 'marked as spam',
  stopped: 'stopped by you', refused: 'mail service refused it', late: 'too late to send',
};

type Answer = { message?: string; error?: string };

async function post(body: Record<string, unknown>): Promise<Answer> {
  try {
    const res = await adminFetch('/api/admin/followups', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const answer = (await res.json().catch(() => ({}))) as Answer;
    return res.ok ? answer : { error: adminError(res, answer, 'That did not work. Please try again.') };
  } catch {
    return { error: 'No answer. Reload the page and look before you try again.' };
  }
}

const Said = ({ answer }: { answer: Answer }) =>
  answer.error || answer.message ? (
    <p role={answer.error ? 'alert' : 'status'} className={`text-sm mt-3 ${answer.error ? 'text-red-600' : 'text-emerald-700'}`}>{answer.error ?? answer.message}</p>
  ) : null;

export default function FollowupsPanel({ data }: { data: FollowupOverview }) {
  return (
    <>
      <Switches data={data} />
      <Results data={data} />
      <Examples hasKey={data.ready.key} discount={data.discount} />
      <People people={data.people} />
    </>
  );
}

function Switches({ data }: { data: FollowupOverview }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Answer>({});
  const { ready } = data;
  const change = async (body: { on?: boolean; discount?: boolean }) => {
    setBusy(true);
    const said = await post({ action: 'switch', ...body });
    setAnswer(said);
    setBusy(false);
    if (said.message) router.refresh();
  };
  const settings = <Link href="/admin/settings" className="font-semibold text-primary underline">Settings → Emails</Link>;
  const needs: [boolean, React.ReactNode][] = [
    [ready.key, ready.key ? 'The mail key is saved.' : <>No mail key yet. Add it in {settings}.</>],
    [ready.webhook, ready.webhook ? 'Resend tells us about bounces and spam complaints.' : <>The webhook secret is missing, so nobody tells us about bounces and spam complaints. Add it in {settings}.</>],
    [
      !ready.runLate,
      ready.run ? `The hourly run came by on ${easternTime(ready.run.at)}: ${ready.run.sent} sent, ${ready.run.failed} failed.${ready.runLate ? ' It should come every hour.' : ''}` : 'The hourly run has never come by.',
    ],
  ];
  const one = planFor(1, false);
  return (
    <section className={CARD}>
      <div className="space-y-5">
        <Switch label="Send the emails" on={data.on} busy={busy} onChange={(on) => change({ on })}>
          {data.on
            ? `The preview form says so to every visitor. ${data.waiting} ${data.waiting === 1 ? 'person is' : 'people are'} waiting for the next email. They come from ${ready.from}.`
            : 'Off: the preview form doesn’t mention emails, nobody is added, and nothing goes out.'}
        </Switch>
        <Switch label={`Offer ${OFFER_PERCENT}% off`} on={data.discount} busy={busy} onChange={(discount) => change({ discount })}>
          {`On reports paid once, for 7 days, only for the address we wrote to: one report costs ${formatPrice(withOffer(one).cents)} instead of ${formatPrice(one.cents)}. `}
          {data.discount ? 'Switching it off starts no new offers. People who have one keep it until it ends.' : 'Switch it on once you know what one report costs you. Until then the same emails go out at the full price.'}
        </Switch>
      </div>
      <Said answer={answer} />
      <ul className="mt-5 border-t border-slate-100 pt-4 space-y-2 text-sm text-slate-600">
        {needs.map(([ok, what], i) => (
          <li key={i} className="flex items-start gap-2">
            {ok ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" aria-label="Done" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" aria-label="Missing" />}
            <span>{what}</span>
          </li>
        ))}
        {ready.run?.error && <li className="text-red-600">Last problem: {ready.run.error}</li>}
      </ul>
    </section>
  );
}

function Switch({ label, on, busy, onChange, children }: { label: string; on: boolean; busy: boolean; onChange: (on: boolean) => void; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="font-bold text-slate-900">{label}</p>
        <p className="text-sm text-slate-600 mt-0.5 leading-relaxed">{children}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled={busy}
        onClick={() => onChange(!on)}
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 ${on ? 'bg-emerald-600' : 'bg-slate-300'}`}
      >
        <span className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
      </button>
    </div>
  );
}

const money = (s: Sales) => `${s.count} ${s.count === 1 ? 'sale' : 'sales'}, ${formatPrice(s.cents)}`;

function Results({ data }: { data: FollowupOverview }) {
  const { ended, kinds, sales } = data;
  const sent = kinds.reduce((n, k) => n + k.sent, 0);
  return (
    <section className={CARD}>
      <h3 className="font-bold text-slate-900">Results of the last 30 days</h3>
      <dl className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['Sent', sent], ['Unsubscribed', ended.unsubscribed], ['Address does not work', ended.bounced], ['Marked as spam', ended.complained],
        ].map(([label, n]) => (
          <div key={label} className="flex flex-col-reverse rounded-xl bg-slate-50 px-3 py-3">
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="text-xl font-bold text-slate-900">{n}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-slate-500 text-left"><tr>{['Email', 'Sent', 'Clicked'].map((h) => <th key={h} className="py-2 pr-4 font-semibold">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            {kinds.map((k) => <tr key={k.kind}><td className="py-2 pr-4">{KIND[k.kind]}</td><td className="py-2 pr-4">{k.sent}</td><td className="py-2 pr-4">{k.clicked}</td></tr>)}
          </tbody>
        </table>
      </div>
      <h4 className="mt-5 text-sm font-bold text-slate-900">Sales within 7 days after an email</h4>
      <ul className="mt-2 space-y-1 text-sm text-slate-600">
        <li><strong className="text-slate-900">{money(sales.click)}</strong> after a click on one of the emails</li>
        <li><strong className="text-slate-900">{money(sales.address)}</strong> without a click, matched by the address only: these people might have bought anyway</li>
      </ul>
      <p className="text-xs text-slate-500 mt-2">Refunded reports are taken off, but not a refund of only part of a report’s price. Stripe’s fees, affiliate commissions and what a report costs you are not. Monthly renewals don’t count.</p>
    </section>
  );
}

function Examples({ hasKey, discount }: { hasKey: boolean; discount: boolean }) {
  const [kind, setKind] = useState<FollowupKind>('findings');
  const [finding, setFinding] = useState('damage');
  const [offer, setOffer] = useState(discount);
  const [mail, setMail] = useState<{ subject: string; html: string } | null>(null);
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Answer>({});

  useEffect(() => {
    let over = false;
    adminFetch(`/api/admin/followups?${new URLSearchParams({ kind, finding, offer: offer ? '1' : '0' })}`)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (over) return;
        if (res.ok) setMail(body as { subject: string; html: string });
        else setAnswer({ error: adminError(res, body as Answer, 'The email could not be loaded.') });
      })
      .catch(() => !over && setAnswer({ error: 'The email could not be loaded.' }));
    return () => { over = true; };
  }, [kind, finding, offer]);

  return (
    <section className={CARD}>
      <h3 className="font-bold text-slate-900">Look at the emails</h3>
      <p className="text-sm text-slate-600 mt-1">A sample car with made-up findings. A real email says only what that car’s free preview showed.</p>
      <div className="mt-4 flex flex-wrap items-end gap-3 text-sm">
        <label className="space-y-1"><span className="block text-slate-500">Email</span>
          <select className={INPUT} value={kind} onChange={(e) => setKind(e.target.value as FollowupKind)}>{Object.entries(KIND).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        </label>
        <label className="space-y-1"><span className="block text-slate-500">The preview showed</span>
          <select className={INPUT} value={finding} onChange={(e) => setFinding(e.target.value)}>{Object.entries(FINDING).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        </label>
        <label className="flex items-center gap-2 py-2"><input type="checkbox" checked={offer} onChange={(e) => setOffer(e.target.checked)} /> with {OFFER_PERCENT}% off</label>
      </div>
      {mail ? (
        <>
          <p className="mt-4 text-sm text-slate-600">Subject: <strong className="text-slate-900">{mail.subject}</strong></p>
          <iframe title="The email" sandbox="" srcDoc={mail.html} className="mt-3 h-[640px] w-full max-w-[680px] rounded-xl border border-slate-200 bg-white" />
        </>
      ) : (
        !answer.error && <Loader2 className="mt-6 w-5 h-5 animate-spin text-slate-400" aria-label="Loading" />
      )}
      <form
        className="mt-4 flex flex-wrap items-end gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setAnswer(await post({ action: 'test', to, kind, finding, offer }));
          setBusy(false);
        }}
      >
        <label className="space-y-1 flex-1 min-w-56 max-w-sm text-sm"><span className="block text-slate-500">Send this one as a test to</span>
          <input type="email" required value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@example.com" className={`${INPUT} w-full`} />
        </label>
        <button type="submit" disabled={busy || !hasKey} className={BUTTON}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />} Send a test
        </button>
        {!hasKey && <p className="text-xs text-slate-500 w-full">A test needs the mail key first.</p>}
      </form>
      <Said answer={answer} />
    </section>
  );
}

function People({ people }: { people: FollowupPerson[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [answer, setAnswer] = useState<Answer>({});
  const stop = async (who: { id: string } | { email: string }) => {
    setBusy(true);
    const said = await post({ action: 'stop', ...who });
    setAnswer(said);
    setBusy(false);
    if (said.message) {
      setEmail('');
      router.refresh();
    }
  };
  return (
    <section className={CARD}>
      <h3 className="font-bold text-slate-900">People</h3>
      <p className="text-sm text-slate-600 mt-1">The latest 100. Somebody asks you to stop writing? Stop them here. It is for good, and US law gives you 10 business days.</p>
      <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void stop({ email }); }}>
        <label className="space-y-1 flex-1 min-w-56 max-w-sm text-sm"><span className="block text-slate-500">Stop the emails to</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={`${INPUT} w-full`} />
        </label>
        <button type="submit" disabled={busy} className={BUTTON}>Stop for good</button>
      </form>
      <Said answer={answer} />
      {people.length === 0 ? <p className="mt-4 text-sm text-slate-500">Nobody yet.</p> : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead className="text-slate-500 text-left"><tr>{['Address', 'Car', 'Sent', 'Clicked', 'Next', 'Discount until', ''].map((h) => <th key={h} className="py-2 pr-4 font-semibold">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {people.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-4 break-all">{p.email}</td>
                  <td className="py-2.5 pr-4">{p.car}<span className="block font-mono text-xs text-slate-500">{p.vin}</span></td>
                  <td className="py-2.5 pr-4">{p.sent}</td>
                  <td className="py-2.5 pr-4">{p.clicked}</td>
                  <td className="py-2.5 pr-4">{p.next && p.next_at ? <>{KIND[p.next]}<span className="block text-xs text-slate-500">{easternTime(p.next_at)}</span></> : `None: ${p.why ? WHY[p.why] : 'ended'}`}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{p.offer_until ? easternTime(p.offer_until) : '–'}</td>
                  <td className="py-2.5">{!p.blocked && <button type="button" disabled={busy} onClick={() => stop({ id: p.id })} className={BUTTON}>Stop</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
