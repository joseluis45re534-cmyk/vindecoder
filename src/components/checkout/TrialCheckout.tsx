'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Loader2, Lock, ShieldCheck } from 'lucide-react';
import { formatPrice } from '@/lib/pricing';
import { SUPPORT_EMAIL } from '@/lib/site';
import { TRIAL } from '@/lib/stripe-billing';
import { reportItem, track } from '@/lib/track';
import { isEmail, saveCheckout, saveEmail, savedEmail } from '@/lib/visitor';
import EmailLinkForm from '@/components/auth/EmailLinkForm';
import NmvtisDisclaimer from '@/components/legal/NmvtisDisclaimer';

const FEE = formatPrice(TRIAL.feeCents, TRIAL.currency);
const MONTHLY = formatPrice(TRIAL.recurringCents, TRIAL.currency);
const FEE_VALUE = TRIAL.feeCents / 100; // for Google's begin_checkout event

// The trial CTA: a required consent checkbox that spells out the renewal terms gates a
// single "Start for $1 today" button that opens hosted Stripe Checkout. Keep the price
// and the automatic renewal in the consent itself, at normal text size and above the
// button; how to cancel goes right under it. Stripe's page repeats them (payPageAgreement()).
// No account needed: the button goes straight to payment, and SaveReportForm.tsx offers an
// account afterwards. The email is the one from the free preview. People type anything there,
// so it stays visible and editable: the report is saved under it.
export default function TrialCheckout({ reportId, accountEmail }: { reportId: string; accountEmail?: string }) {
    const reduce = useReducedMotion();
    const [email, setEmail] = useState(accountEmail ?? '');
    const [consent, setConsent] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [badEmail, setBadEmail] = useState(false);
    const [unlocked, setUnlocked] = useState(false); // this email already bought this vehicle
    const emailInput = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!accountEmail) setEmail((now) => now || savedEmail());
    }, [accountEmail]);

    // The browser's Back button can bring this page back exactly as it was left, spinner included.
    useEffect(() => {
        const onShow = (e: PageTransitionEvent) => {
            if (e.persisted) setLoading(false);
        };
        window.addEventListener('pageshow', onShow);
        return () => window.removeEventListener('pageshow', onShow);
    }, []);

    const askForEmail = () => {
        setBadEmail(true);
        emailInput.current?.focus();
    };

    const start = async () => {
        if (!consent || loading) return;
        const buyer = email.trim();
        setError('');
        setBadEmail(false);
        setUnlocked(false);
        if (!isEmail(buyer)) return askForEmail();
        if (!accountEmail) saveEmail(buyer);
        setLoading(true);
        track('checkout_started', { reportId, value: FEE_VALUE, currency: 'USD', items: reportItem(FEE_VALUE) }); // funnel: reached hosted checkout
        try {
            const res = await fetch('/api/checkout/stripe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                // A signed-in buyer is billed under their account's email whatever this says. It
                // counts only if they were signed out in the meantime.
                body: JSON.stringify({ planId: 'trial', reportId, email: buyer }),
            });
            const data = (await res.json()) as { url?: string; id?: string; error?: string; field?: string; signIn?: boolean };
            if (res.ok && data.url) {
                if (data.id) saveCheckout(reportId, { session: data.id, email: buyer });
                window.location.href = data.url;
                return; // keep the spinner until Stripe's page shows
            }
            if (data.signIn) setUnlocked(true);
            else if (data.field === 'email' && !accountEmail) askForEmail();
            else setError(data.error || 'Checkout failed');
        } catch {
            setError('Network error — please try again.');
        }
        setLoading(false);
    };

    const interactive = !reduce && consent;

    return (
        <div>
            {!accountEmail && (
                <div className="mb-4">
                    <label htmlFor="checkout-email" className="block text-sm font-semibold text-slate-700 mb-1.5">Your email</label>
                    <input
                        ref={emailInput}
                        id="checkout-email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                            setEmail(e.target.value);
                            setBadEmail(false);
                            setUnlocked(false);
                        }}
                        placeholder="you@example.com"
                        aria-describedby="checkout-email-note"
                        aria-invalid={badEmail || undefined}
                        className={`w-full px-3.5 py-2.5 rounded-xl border bg-white text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary ${badEmail ? 'border-red-400' : 'border-slate-300'}`}
                    />
                    {badEmail && (
                        <p className="text-xs text-red-600 mt-1.5" role="alert">
                            Please enter a valid email address.
                        </p>
                    )}
                    <p id="checkout-email-note" className="text-xs leading-relaxed text-slate-600 mt-1.5">
                        Use an address you can open: your report is saved under it. No account needed to pay.
                    </p>
                </div>
            )}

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
            {unlocked && (
                <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3.5">
                    <p className="text-sm leading-relaxed text-slate-700 mb-2" role="alert">
                        You already unlocked this vehicle with this email, so there is nothing more to pay. We&apos;ll email you a
                        link that opens the report.
                    </p>
                    <EmailLinkForm next={`/report/${reportId}`} email={email} label="Email me the link" />
                </div>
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
