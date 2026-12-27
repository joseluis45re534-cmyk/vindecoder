'use client';

import { useId, useState } from 'react';
import { Loader2, MailCheck } from 'lucide-react';

// Signing in without a password: the link we mail signs the person in, and the first time it
// creates their account. Give onEmail to let them type the address, else it is fixed.
export default function EmailLinkForm({
    next,
    email,
    onEmail,
    fieldLabel = 'Email',
    label = 'Email me a sign-in link',
}: {
    /** Where the link leads, a path on this site. */
    next: string;
    email: string;
    onEmail?: (email: string) => void;
    fieldLabel?: string;
    label?: string;
}) {
    const id = useId();
    const [state, setState] = useState<'form' | 'sending' | 'sent'>('form');
    const [error, setError] = useState('');

    const send = async (e: React.FormEvent) => {
        e.preventDefault();
        setState('sending');
        setError('');
        let problem: string | undefined;
        try {
            // Loaded here: it brings Supabase's client along, which most visitors never need.
            const { sendSignInLink } = await import('@/lib/sign-in');
            problem = await sendSignInLink(email.trim(), next);
        } catch {
            problem = 'Something went wrong. Please try again in a moment.';
        }
        setError(problem ?? '');
        setState(problem ? 'form' : 'sent');
    };

    if (state === 'sent') {
        return (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-left" role="status">
                <p className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                    <MailCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" /> Check your email
                </p>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Open the link we sent to <strong className="font-semibold text-slate-800 break-words">{email.trim()}</strong>. It works
                    once. No email after a minute? Look in your spam folder, or{' '}
                    <button type="button" onClick={() => setState('form')} className="font-semibold text-primary underline">
                        send a new one
                    </button>
                    .
                </p>
            </div>
        );
    }

    return (
        <form onSubmit={send} className="space-y-3 text-left">
            {onEmail ? (
                <div>
                    <label htmlFor={id} className="block text-xs font-semibold text-slate-600 mb-1.5">{fieldLabel}</label>
                    <input
                        id={id}
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => onEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                    />
                </div>
            ) : (
                <p className="text-sm text-slate-600 leading-relaxed">
                    It goes to <strong className="font-semibold text-slate-800 break-words">{email.trim()}</strong>.
                </p>
            )}
            {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg" role="alert">{error}</p>}
            <button
                type="submit"
                disabled={state === 'sending'}
                className="w-full inline-flex items-center justify-center gap-2 bg-primary text-white text-sm font-bold py-3 rounded-xl hover:brightness-110 disabled:opacity-50 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2"
            >
                {state === 'sending' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{label}</span>
            </button>
        </form>
    );
}
