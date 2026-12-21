'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { Loader2, Lock, ShieldCheck } from 'lucide-react';
import { formatPrice } from '@/lib/pricing';
import { SUPPORT_EMAIL } from '@/lib/site';
import { TRIAL } from '@/lib/stripe-billing';
import { reportItem, track } from '@/lib/track';
import NmvtisDisclaimer from '@/components/legal/NmvtisDisclaimer';

const FEE = formatPrice(TRIAL.feeCents, TRIAL.currency);
const MONTHLY = formatPrice(TRIAL.recurringCents, TRIAL.currency);
const FEE_VALUE = TRIAL.feeCents / 100; // for Google's begin_checkout event

// The trial CTA: a required consent checkbox that spells out the renewal terms gates a
// single "Start for $1 today" button that opens hosted Stripe Checkout. Keep the price
// and the automatic renewal in the consent itself, at normal text size and above the
// button; how to cancel goes right under it. Stripe's page repeats them (payPageAgreement()).
// Account-first: if the user isn't signed in, checkout returns 401 and we route
// them to register, then resume automatically here (via ?checkout=1).
export default function TrialCheckout({ reportId }: { reportId: string }) {
    const reduce = useReducedMotion();
    const search = useSearchParams();
    const [consent, setConsent] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const resumed = useRef(false);

    const doCheckout = useCallback(async () => {
        setLoading(true);
        setError('');
        track('checkout_started', { reportId, value: FEE_VALUE, currency: 'USD', items: reportItem(FEE_VALUE) }); // funnel: reached hosted checkout
        try {
            const res = await fetch('/api/checkout/stripe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ planId: 'trial', reportId }),
            });
            if (res.status === 401) {
                // Not signed in — create an account, then come back and resume.
                const next = encodeURIComponent(`/report/${reportId}?checkout=1`);
                window.location.href = `/register?next=${next}`;
                return;
            }
            const data = (await res.json()) as { url?: string; error?: string };
            if (res.ok && data.url) window.location.href = data.url;
            else setError(data.error || 'Checkout failed');
        } catch {
            setError('Network error — please try again.');
        } finally {
            setLoading(false);
        }
    }, [reportId]);

    // Resume checkout once, automatically, after returning from register/sign-in.
    useEffect(() => {
        if (!resumed.current && search.get('checkout') === '1') {
            resumed.current = true;
            doCheckout();
        }
    }, [search, doCheckout]);

    const start = () => {
        if (consent && !loading) doCheckout();
    };

    const interactive = !reduce && consent;

    return (
        <div>
            <label className="flex items-start gap-3 mb-4 cursor-pointer rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700 select-none">
                <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-primary cursor-pointer rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                />
                <span>
                    I agree to pay <strong className="font-bold text-slate-900">{FEE} today</strong>, then{' '}
                    <strong className="font-bold text-slate-900">{MONTHLY} every month</strong> after {TRIAL.days} days.
                    It renews automatically until I cancel and covers this vehicle only.
                </span>
            </label>

            <motion.button
                type="button"
                onClick={start}
                disabled={!consent || loading}
                whileHover={interactive ? { scale: 1.02 } : undefined}
                whileTap={interactive ? { scale: 0.97 } : undefined}
                aria-label="Start your report for $1 today"
                className="w-full flex items-center justify-center gap-2 font-bold py-3.5 rounded-xl bg-accent text-white shadow-md shadow-accent/25 transition-[filter,opacity] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2"
            >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Lock className="w-4 h-4" aria-hidden="true" />}
                Start for $1 today
            </motion.button>

            {error && (
                <p className="text-xs text-red-600 text-center mt-2" role="alert">
                    {error}
                </p>
            )}

            <p className="text-xs leading-relaxed text-slate-600 mt-3 text-center">
                Cancel anytime in your account or by emailing {SUPPORT_EMAIL}. Cancel within {TRIAL.days} days and you
                pay only the {FEE}.
            </p>
            {/* ClearVin requires the agreement line and the NMVTIS disclaimer at checkout. The full
                text opens here too, so nobody has to leave the page to read it. */}
            <p className="text-xs leading-relaxed text-slate-600 mt-3 text-center">
                By clicking <strong className="font-semibold">Start for $1 today</strong> you agree to our{' '}
                <Link href="/terms" target="_blank" className="font-semibold text-primary underline">Terms of Service</Link> and the{' '}
                <Link href="/terms#nmvtis-disclaimer" target="_blank" className="font-semibold text-primary underline">NMVTIS disclaimer</Link>.
                After the payment you will be redirected to your vehicle report.
            </p>
            <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
                <summary className="cursor-pointer select-none px-3 py-2.5 text-xs font-semibold text-slate-700 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                    Read the NMVTIS disclaimer
                </summary>
                <div className="max-h-64 overflow-y-auto border-t border-slate-200 px-3 py-3 text-[11px] leading-relaxed space-y-2 [&_a]:underline [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:space-y-1">
                    <NmvtisDisclaimer />
                </div>
            </details>
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 mt-2">
                <ShieldCheck className="w-3.5 h-3.5 text-security" aria-hidden="true" /> Secured by Stripe · cancel anytime
            </p>
        </div>
    );
}
