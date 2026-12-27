'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2, ShieldCheck, CheckCircle2 } from 'lucide-react';
import EmailLinkForm from '@/components/auth/EmailLinkForm';
import { createClient } from '@/lib/supabase/client';
import { safeNext } from '@/lib/safe-next';
import { signInError } from '@/lib/sign-in';
import { savedEmail } from '@/lib/visitor';

const PERKS = ['All your reports in one place', 'Use your unused reports', 'Secure & private'];

/** Why someone was sent here instead of being signed in. */
const NOTICES: Record<string, string> = {
    link: 'That link is too old or was already used. Enter your email and we will send you a new one.',
    password: 'Please sign in with an emailed link. It shows that this address is yours.',
};

// Signing in and signing up are the same emailed link: it creates the account if there is none.
function Form({ mode }: { mode: 'login' | 'register' }) {
    const params = useSearchParams();
    const isRegister = mode === 'register';
    const next = safeNext(params.get('next'), '/account');
    const notice = NOTICES[params.get('notice') ?? ''];
    const [email, setEmail] = useState('');
    const [withPassword, setWithPassword] = useState(false);

    useEffect(() => setEmail((now) => now || savedEmail()), []);

    return (
        <div className="min-h-[80vh] flex items-center justify-center bg-slate-50 px-4 py-16">
            <div className="w-full max-w-md">
                <div className="text-center mb-6">
                    <span className="inline-flex w-12 h-12 rounded-2xl bg-primary/10 text-primary items-center justify-center mb-4">
                        <ShieldCheck className="w-6 h-6" aria-hidden="true" />
                    </span>
                    <h1 className="font-display text-2xl font-bold text-slate-900">
                        {isRegister ? 'Create your account' : 'Sign in'}
                    </h1>
                    <p className="text-sm text-slate-500 mt-1.5">
                        {next.startsWith('/report/') && 'Use the email you paid with. '}
                        We&apos;ll email you a link that signs you in, no password needed.
                    </p>
                </div>

                {notice && (
                    <p role="status" className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-slate-700">
                        {notice}
                    </p>
                )}

                <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-900/5 p-6 sm:p-7 space-y-4">
                    {withPassword ? (
                        <PasswordForm next={next} email={email} onEmail={setEmail} />
                    ) : (
                        <EmailLinkForm next={next} email={email} onEmail={setEmail} />
                    )}
                    {!isRegister && (
                        <p className="text-center text-sm text-slate-500">
                            {!withPassword && <span>New here? The same link creates your account. </span>}
                            <button
                                type="button"
                                onClick={() => setWithPassword(!withPassword)}
                                className="font-semibold text-primary hover:underline"
                            >
                                {withPassword ? 'Email me a link instead' : 'Use my password'}
                            </button>
                        </p>
                    )}
                </div>

                {isRegister && (
                    <ul className="mt-6 flex flex-col items-center gap-2">
                        {PERKS.map((p) => (
                            <li key={p} className="flex items-center gap-2 text-sm text-slate-500">
                                <CheckCircle2 className="w-4 h-4 text-emerald-500" aria-hidden="true" /> {p}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}

const FIELD =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary';

/** For people who chose a password before the emailed links came (see signed-in.ts). */
function PasswordForm({ next, email, onEmail }: { next: string; email: string; onEmail: (email: string) => void }) {
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    /** Returns what went wrong, or nothing when the next page is on its way. */
    const signIn = async (): Promise<string | undefined> => {
        const { auth } = createClient();
        const { error } = await auth.signInWithPassword({ email: email.trim(), password });
        if (error) return signInError(error);
        const me = (await (await fetch('/api/account/me', { cache: 'no-store' })).json()) as { authenticated?: boolean };
        if (!me.authenticated) {
            // Our server takes passwords from older accounts only.
            await auth.signOut({ scope: 'local' });
            return 'This account signs in with an emailed link.';
        }
        window.location.assign(next); // a full page load, so the header shows the account too
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        const problem = await signIn().catch(() => 'Something went wrong. Please try again in a moment.');
        if (!problem) return; // keep the spinner until that page shows
        setError(problem);
        setLoading(false);
    };

    return (
        <form onSubmit={submit} className="space-y-4">
            <div>
                <label htmlFor="email" className="block text-xs font-semibold text-slate-600 mb-1.5">Email</label>
                <input
                    id="email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => onEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={FIELD}
                />
            </div>
            <div>
                <label htmlFor="password" className="block text-xs font-semibold text-slate-600 mb-1.5">Password</label>
                <input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={FIELD}
                />
            </div>
            {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg" role="alert">{error}</p>}
            <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 bg-primary text-white text-sm font-bold py-3 rounded-xl hover:brightness-110 disabled:opacity-50 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2"
            >
                {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>Sign in</span>
            </button>
        </form>
    );
}

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
    return (
        <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center"><Loader2 className="w-7 h-7 animate-spin text-primary" /></div>}>
            <Form mode={mode} />
        </Suspense>
    );
}
