'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Loader2, Lock, ShieldCheck } from 'lucide-react';
import { countReports, formatPrice, planFor, FIRST_CHOICE, type Plan } from '@/lib/pricing';
import { SUPPORT_EMAIL } from '@/lib/site';
import { reportItem, track } from '@/lib/track';
import { hasPack, isEmail, saveCheckout, saveEmail, savedEmail, savedPlan, savePlan } from '@/lib/visitor';
import EmailLinkForm from '@/components/auth/EmailLinkForm';
import NmvtisDisclaimer from '@/components/legal/NmvtisDisclaimer';
import PlanPicker from '@/components/checkout/PlanPicker';

// The checkout on a vehicle's page: choose a pack, then hosted Stripe Checkout. No account needed:
// the button goes straight to payment, and SaveReportForm.tsx offers an account afterwards. The
// email is the one from the free preview. People type anything there, so it stays visible and
// editable: the reports are saved under it.
//
// A monthly plan is chosen at first, so its renewal terms stand in a box the buyer has to tick
// themselves, at normal text size and above the button. Never tick it for them, and never drop it
// while the plan is chosen for them. Stripe's page repeats the terms (payPageAgreement()).
export default function PackCheckout({ reportId, accountEmail, onLeft }: {
    reportId: string;
    accountEmail?: string;
    /** The account turned out to have reports left: show those instead of the checkout. */
    onLeft: (left: number) => void;
}) {
    const [plan, setPlan] = useState<Plan>(FIRST_CHOICE);
    const [email, setEmail] = useState(accountEmail ?? '');
    const [consent, setConsent] = useState(false);
    const [noConsent, setNoConsent] = useState(false); // pressed the button without the box
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [badEmail, setBadEmail] = useState(false);
    const [unlocked, setUnlocked] = useState(false); // this email already bought this vehicle
    const [monthlyOff, setMonthlyOff] = useState<string>(); // this account has a plan already
    const [boughtPack, setBoughtPack] = useState(false); // this browser bought several reports before
    const emailInput = useRef<HTMLInputElement>(null);
    const consentBox = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!accountEmail) {
            setEmail((now) => now || savedEmail());
            setBoughtPack(hasPack());
        }
        setPlan((now) => savedPlan() ?? now); // chosen on /pricing
    }, [accountEmail]);

    // The browser's Back button can bring this page back exactly as it was left, spinner included.
    useEffect(() => {
        const onShow = (e: PageTransitionEvent) => {
            if (e.persisted) setLoading(false);
        };
        window.addEventListener('pageshow', onShow);
        return () => window.removeEventListener('pageshow', onShow);
    }, []);

    const choose = (next: Plan) => {
        setPlan(next);
        savePlan(next);
        setConsent(false); // the box names a price: a new one needs a new tick
        setNoConsent(false);
        setError('');
    };

    const askForEmail = () => {
        setBadEmail(true);
        emailInput.current?.focus();
    };

    const price = formatPrice(plan.cents);

    const start = async () => {
        if (loading) return;
        const buyer = email.trim();
        setError('');
        setBadEmail(false);
        setUnlocked(false);
        if (!isEmail(buyer)) return askForEmail();
        if (plan.monthly && !consent) {
            setNoConsent(true);
            consentBox.current?.focus();
            return;
        }
        if (!accountEmail) saveEmail(buyer);
        setLoading(true);
        const value = plan.cents / 100;
        track('checkout_started', { reportId, plan: plan.id, value, currency: 'USD', items: reportItem(plan) }); // funnel: reached hosted checkout
        try {
            const res = await fetch('/api/checkout/stripe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                // A signed-in buyer is billed under their account's email whatever this says. It
                // counts only if they were signed out in the meantime.
                body: JSON.stringify({ planId: plan.id, reportId, email: buyer }),
            });
            const data = (await res.json()) as {
                url?: string; id?: string; error?: string; field?: string; signIn?: boolean; left?: number; hasPlan?: boolean;
            };
            if (res.ok && data.url) {
                if (data.id) saveCheckout(reportId, { session: data.id, email: buyer });
                window.location.href = data.url;
                return; // keep the spinner until Stripe's page shows
            }
            if (data.left) return onLeft(data.left);
            if (data.hasPlan) {
                const once = planFor(plan.reports, false);
                setPlan(once);
                setMonthlyOff(data.error);
                // The price on the button has changed: say so where the buyer is looking.
                setError(`${data.error} We switched this to a one-time payment of ${formatPrice(once.cents)}.`);
            } else if (data.signIn) setUnlocked(true);
            else if (data.field === 'email' && !accountEmail) askForEmail();
            else setError(data.error || 'Checkout failed');
        } catch {
            setError('Network error. Please try again.');
        }
        setLoading(false);
    };

    // Texts that change have an element of their own: a browser's translation replaces the bare ones, and
    // React then leaves the old price there or fails on removing them.
    const button = `Get full report · ${price}`;
    const signIn = `/login?next=${encodeURIComponent(`/report/${reportId}`)}`;

    return (
        <div>
            {boughtPack && (
                <p className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-sm leading-relaxed text-slate-700">
                    You bought several reports in this browser. If you still have some,{' '}
                    <Link href={signIn} className="font-semibold text-primary underline">sign in to use one here</Link> instead of paying again.
                </p>
            )}

            <PlanPicker plan={plan} onChange={choose} monthlyOff={monthlyOff} />

            <div className="mt-4 mb-4 flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
                <div>
                    <p className="text-sm font-semibold text-slate-700">Due today</p>
                    <p className="text-xs text-slate-600">
                        {plan.monthly ? `then ${price} every month until you cancel` : `one-time payment for ${countReports(plan.reports)}`}
                    </p>
                </div>
                <p className="text-right whitespace-nowrap">
                    {plan.monthly && (
                        <s className="mr-2 text-sm text-slate-500">
                            <span className="sr-only">Paid once: </span>
                            <span>{formatPrice(planFor(plan.reports, false).cents)}</span>
                        </s>
                    )}
                    <span className="font-display text-3xl font-bold text-slate-900">{price}</span>
                </p>
            </div>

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
                        Use an address you can open: your reports are saved under it. No account needed to pay.
                    </p>
                </div>
            )}

            {plan.monthly && (
                <div className="mb-4">
                    <label className={`flex items-start gap-3 cursor-pointer rounded-xl border bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700 select-none ${noConsent ? 'border-red-400' : 'border-slate-300'}`}>
                        <input
                            ref={consentBox}
                            type="checkbox"
                            checked={consent}
                            aria-invalid={noConsent || undefined}
                            onChange={(e) => {
                                setConsent(e.target.checked);
                                setNoConsent(false);
                            }}
                            className="mt-0.5 h-5 w-5 shrink-0 accent-primary cursor-pointer rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                        />
                        <span>
                            I agree to pay <strong className="font-bold text-slate-900">{`${price} today`}</strong> and{' '}
                            <strong className="font-bold text-slate-900">{`${price} every month`}</strong> for{' '}
                            <span>{countReports(plan.reports)}</span> a month. It renews automatically until I cancel, which I can do anytime in my account or by email.
                        </span>
                    </label>
                    {noConsent && (
                        <p className="text-xs text-red-600 mt-1.5" role="alert">
                            Please tick this box to start a monthly plan, or turn off Subscribe &amp; Save to pay once.
                        </p>
                    )}
                </div>
            )}

            <button
                type="button"
                onClick={start}
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 font-bold py-3.5 rounded-xl bg-accent text-white shadow-md shadow-accent/25 transition-[filter,opacity,transform] hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2"
            >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Lock className="w-4 h-4" aria-hidden="true" />}
                <span>{button}</span>
            </button>

            {error && (
                <p className="text-sm text-red-600 text-center mt-2" role="alert">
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
                {plan.reports > 1 && <span>One report opens this vehicle now. The rest stay in your account for other cars and don’t expire. </span>}
                <span>
                    {plan.monthly
                        ? `Cancel anytime in your account or by emailing ${SUPPORT_EMAIL}. Reports you haven’t used stay yours.`
                        : 'No subscription: your card is charged once.'}
                </span>
            </p>
            {!accountEmail && !boughtPack && (
                <p className="text-xs leading-relaxed text-slate-600 mt-3 text-center">
                    Already have unused reports, or this one?{' '}
                    <Link href={signIn} className="font-semibold text-primary underline">Sign in</Link>, no need to pay again.
                </p>
            )}
            <CheckoutAgreement button={button} />
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-600 mt-2">
                <ShieldCheck className="w-3.5 h-3.5 text-security" aria-hidden="true" /> Secured by Stripe
            </p>
        </div>
    );
}

/** ClearVin requires the agreement line and the NMVTIS disclaimer wherever a report is ordered. The
 *  full text opens here too, so nobody has to leave the page to read it. */
export function CheckoutAgreement({ button, paying = true }: { button: string; paying?: boolean }) {
    return (
        <>
            <p className="text-xs leading-relaxed text-slate-600 mt-3 text-center">
                By clicking <strong className="font-semibold">{button}</strong> you agree to our{' '}
                <Link href="/terms" target="_blank" className="font-semibold text-primary underline">Terms of Service</Link> and the{' '}
                <Link href="/terms#nmvtis-disclaimer" target="_blank" className="font-semibold text-primary underline">NMVTIS disclaimer</Link>.
                {paying && ' After the payment you will be redirected to your vehicle report.'}
            </p>
            <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
                <summary className="cursor-pointer select-none px-3 py-2.5 text-xs font-semibold text-slate-700 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                    Read the NMVTIS disclaimer
                </summary>
                <div className="max-h-64 overflow-y-auto border-t border-slate-200 px-3 py-3 text-[11px] leading-relaxed space-y-2 [&_a]:underline [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:space-y-1">
                    <NmvtisDisclaimer />
                </div>
            </details>
        </>
    );
}
