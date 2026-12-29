'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { leastFor, PAYOUT_METHODS, PAYOUT_NOTE } from '@/lib/affiliate-terms';
import { formatPrice } from '@/lib/pricing';

export const FIELD =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary';

/** How an affiliate wants to be paid. */
export function MethodSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
    return (
        <select className={FIELD} {...props}>
            <option value="">Choose one</option>
            {Object.entries(PAYOUT_METHODS).map(([key, name]) => <option key={key} value={key}>{name}{key === 'swift' && `, from ${formatPrice(leastFor(key))}`}</option>)}
        </select>
    );
}

/** Sends one request about the signed-in affiliate. Answers what went wrong, or ''. */
export async function send(body: Record<string, unknown>): Promise<string> {
    try {
        const res = await fetch('/api/affiliate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (res.ok) return '';
        return ((await res.json().catch(() => ({}))) as { error?: string }).error || 'That could not be saved. Please try again.';
    } catch {
        return 'Network error. Please try again.';
    }
}

export default function ApplyForm({ site }: { site: string }) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [code, setCode] = useState('');

    const submit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const form = Object.fromEntries(new FormData(e.currentTarget));
        setBusy(true);
        const wrong = await send({ action: 'apply', ...form, agree: form.agree === 'on' });
        setError(wrong);
        setBusy(false);
        if (wrong) return;
        // The answer takes the form's place, and is much shorter: without this the footer is on the screen.
        window.scrollTo(0, 0);
        router.refresh();
    };
    const field = (name: string, label: string, hint?: string, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
        <div>
            <label htmlFor={name} className="block text-sm font-semibold text-slate-700 mb-1.5">{label}</label>
            <input id={name} name={name} required maxLength={200} className={FIELD} aria-describedby={hint ? `${name}-hint` : undefined} {...more} />
            {hint && <p id={`${name}-hint`} className="text-xs text-slate-500 mt-1.5">{hint}</p>}
        </div>
    );

    return (
        <form onSubmit={submit} className="space-y-5">
            {field('name', 'Your name or company', undefined, { autoComplete: 'name', maxLength: 80 })}
            {field('website', 'Website or channel', 'The address of the page, channel or profile where you would link to us.')}
            <div>
                <label htmlFor="promotes" className="block text-sm font-semibold text-slate-700 mb-1.5">How will you tell people about us?</label>
                <textarea id="promotes" name="promotes" required rows={3} maxLength={1000} className={FIELD} />
            </div>
            {field('country', 'Country you live in', undefined, { autoComplete: 'country-name', maxLength: 60 })}
            {field('code', 'Name for your link', `3 to 30 letters, digits or hyphens. It can't be changed later. Your link: ${site}/?ref=${code.trim().toLowerCase() || 'your-name'}`, {
                value: code, onChange: (e) => setCode(e.target.value), pattern: '[A-Za-z0-9\\-]{3,30}', maxLength: 30, autoCapitalize: 'none', spellCheck: false,
            })}
            <div>
                <label htmlFor="payout_method" className="block text-sm font-semibold text-slate-700 mb-1.5">How should we pay you? (optional, you can choose later)</label>
                <MethodSelect id="payout_method" name="payout_method" />
            </div>
            {field('payout_email', 'Payout email (optional, you can add it later)', `For Payoneer or Wise, the email of your account there. ${PAYOUT_NOTE}`, { type: 'email', required: false })}
            <label className="flex items-start gap-3 text-sm text-slate-700">
                <input type="checkbox" name="agree" required className="mt-0.5 h-5 w-5 shrink-0" />
                <span>
                    I have read the <Link href="/affiliates/terms" target="_blank" className="font-semibold text-primary underline">affiliate terms</Link> and agree
                    to them. I will say clearly next to my links that I earn a commission.
                </span>
            </label>
            {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg" role="alert">{error}</p>}
            <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-2 bg-primary text-white font-bold px-6 py-3 rounded-xl hover:brightness-110 disabled:opacity-50 transition">
                {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                Send application
            </button>
        </form>
    );
}
