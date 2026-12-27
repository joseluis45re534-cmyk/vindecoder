'use client';

import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Loader2, MailCheck } from 'lucide-react';
import { createClient, createLinkClient } from '@/lib/supabase/client';
import { safeNext } from '@/lib/safe-next';
import { saveEmail, savedEmail } from '@/lib/visitor';

// The link in a sign-in email goes through Supabase, which checks it and sends the person here
// with the sign-in itself after the # of the address.
export default function EmailLink() {
    const started = useRef(false);
    const [asking, setAsking] = useState<{ session: Session; next: string }>();
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (started.current) return; // development runs effects twice, and a sign-in works once
        started.current = true;
        const { pathname, search, hash } = window.location;
        const next = safeNext(new URLSearchParams(search).get('next'), '/account');
        const refresh_token = new URLSearchParams(hash.slice(1)).get('refresh_token');
        // This address signs in whoever opens it, so take it out of the address bar and the
        // history. The token we read from it works once, and it is used up right below.
        window.history.replaceState(window.history.state, '', pathname + search);

        void (async () => {
            const session = refresh_token
                ? (await createLinkClient().auth.refreshSession({ refresh_token })).data.session
                : null;
            if (!session) return leave((await signedInAlready()) ? next : `/login?notice=link&next=${encodeURIComponent(next)}`);
            // Asked for in this browser: go on. Otherwise ask first, because a stranger can send
            // out a link to their own account, and what is bought there would be theirs.
            if (savedEmail().toLowerCase() === session.user.email) return enter(session, next);
            setAsking({ session, next });
        })().catch(() => leave('/login?notice=link'));
    }, []);

    return (
        <div className="min-h-[70vh] flex items-center justify-center bg-slate-50 px-4 py-16">
            {asking ? (
                <div className="w-full max-w-md text-center bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-900/5 p-7 sm:p-9">
                    <MailCheck className="w-10 h-10 mx-auto text-emerald-600" aria-hidden="true" />
                    <h1 className="font-display text-2xl font-bold text-slate-900 mt-4">Sign in to CarVinLookup</h1>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                        This link signs you in as{' '}
                        <strong className="font-semibold text-slate-900 break-words">{asking.session.user.email}</strong>. Not your
                        address? Then close this page.
                    </p>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                            setBusy(true);
                            enter(asking.session, asking.next).catch(() => leave('/login?notice=link'));
                        }}
                        className="mt-6 w-full inline-flex items-center justify-center gap-2 bg-primary text-white font-bold py-3 rounded-xl hover:brightness-110 disabled:opacity-50 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2"
                    >
                        {busy && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
                        <span>Sign in</span>
                    </button>
                </div>
            ) : (
                <p className="flex items-center gap-2 text-slate-600" role="status">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" aria-hidden="true" /> Signing you in…
                </p>
            )}
        </div>
    );
}

/** A full page load, so the header shows the account too. The Back button doesn't return here. */
const leave = (path: string) => window.location.replace(path);

async function enter(session: Session, next: string): Promise<void> {
    const { error } = await createClient().auth.setSession(session);
    if (!error) saveEmail(session.user.email ?? ''); // whose browser this is now, see below
    leave(error ? `/login?notice=link&next=${encodeURIComponent(next)}` : next);
}

/** Somebody who opens their link a second time is signed in from the first. Not when it is another
 *  account than the link was asked for: a car bought under that address would look unpaid here. */
async function signedInAlready(): Promise<boolean> {
    const me = (await (await fetch('/api/account/me', { cache: 'no-store' })).json()) as { email?: string };
    return Boolean(me.email) && [me.email, ''].includes(savedEmail().toLowerCase());
}
