// What we know about a visitor without an account: the email they typed, and the payment that
// opens a report they bought. Both live in this browser's local storage. Its calls throw when a
// browser blocks site data, so every one is guarded.

import { getPlan, type Plan } from '@/lib/pricing';

const EMAIL_KEY = 'cvl_lead_email';
const CHECKOUT_KEY = 'cvl_checkout_'; // + VIN
const PAYMENT_KEY = 'cvl_payment_'; // + VIN
const PACK_KEY = 'cvl_pack';
const PLAN_KEY = 'cvl_plan';
const EMAILS_KEY = 'cvl_followups';

/** Looks like an email address. Stripe checks it more closely at checkout. */
export const isEmail = (v: string): boolean => v.length <= 200 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);

function read(key: string): string {
    try {
        return localStorage.getItem(key) ?? '';
    } catch {
        return '';
    }
}

function write(key: string, value: string): void {
    try {
        localStorage.setItem(key, value);
    } catch {
        /* storage blocked */
    }
}

/** The email for this page view, in case storage is blocked. */
let typed = '';

export const savedEmail = (): string => read(EMAIL_KEY) || typed;

export function saveEmail(email: string): void {
    typed = email;
    write(EMAIL_KEY, email);
}

/** Which text about our emails stood on the preview form when this address was entered there
 *  (CONSENT_VERSION), '' for none. Another address, typed at the checkout, hasn't agreed to them. */
export function emailTermsOf(email: string): string {
    const [version, of] = read(EMAILS_KEY).split(' ');
    return of && of === email.toLowerCase() ? version : '';
}
/** The address that agreed to our emails in this browser. */
export const agreedEmail = (): string | undefined => read(EMAILS_KEY).split(' ')[1] || undefined;
export const saveEmailTerms = (version: string, email: string): void => write(EMAILS_KEY, `${version} ${email.toLowerCase()}`);

/** A Stripe Checkout session, and the email it was opened with ('' when another browser opened it). */
export interface Payment {
    session: string;
    email: string;
}

function readPayment(key: string): Payment | undefined {
    const [session, email = ''] = read(key).split(' ');
    return session ? { session, email } : undefined;
}

/** Right before Stripe's page, which sends the buyer back with the session id only. */
export function saveCheckout(vin: string, { session, email }: Payment): void {
    write(CHECKOUT_KEY + vin.toUpperCase(), `${session} ${email.toLowerCase()}`);
}

/** The payment this browser made for a vehicle. It opens the report without signing in, exactly
 *  like the address Stripe sent the buyer back to. */
export const savedPayment = (vin: string): Payment | undefined => readPayment(PAYMENT_KEY + vin.toUpperCase());

/** Back from Stripe with this session. People share that address, so the email is only known in
 *  the browser that opened the checkout, and a session from elsewhere (perhaps a link that was cut
 *  off) never replaces a payment made here. */
export function savePayment(vin: string, session: string): Payment {
    const saved = savedPayment(vin);
    const known = [readPayment(CHECKOUT_KEY + vin.toUpperCase()), saved].find((p) => p?.session === session);
    const payment = known ?? { session, email: '' };
    if (known || !saved) write(PAYMENT_KEY + vin.toUpperCase(), `${payment.session} ${payment.email}`);
    return payment;
}

/** Our server says this payment doesn't open the report. True when we have another one for it. */
export function forgetPayment(vin: string, session: string): boolean {
    const saved = savedPayment(vin);
    if (saved && saved.session !== session) return true;
    try {
        localStorage.removeItem(PAYMENT_KEY + vin.toUpperCase());
    } catch {
        /* storage blocked */
    }
    return false;
}

/** Somebody without an account bought more than one report here: the next vehicle's checkout then
 *  reminds them to sign in for the rest. */
export const rememberPack = (): void => write(PACK_KEY, '1');
export const hasPack = (): boolean => read(PACK_KEY) === '1';

/** The pack the visitor chose last, here or on /pricing. */
export const savePlan = (plan: Plan): void => write(PLAN_KEY, plan.id);
export const savedPlan = (): Plan | undefined => getPlan(read(PLAN_KEY));

/** Signing out: the next person at this computer must not find these reports open. */
export function forgetVisitor(): void {
    typed = '';
    try {
        for (const key of Object.keys(localStorage)) {
            if ([EMAIL_KEY, PACK_KEY, PLAN_KEY, EMAILS_KEY].includes(key) || key.startsWith(CHECKOUT_KEY) || key.startsWith(PAYMENT_KEY)) localStorage.removeItem(key);
        }
    } catch {
        /* storage blocked */
    }
}
