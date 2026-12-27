// A buyer's Stripe subscriptions: a monthly plan, or the trials sold until December 2026, one per
// vehicle. Used by the account page (list them),
// the billing portal (may this person open it?) and checkout (which Stripe customer to reuse).
//
// Until Dec 2026 every checkout made its own Stripe customer, so one buyer can have several.
//
// Whose subscription it is: the account e-mail our server wrote into its metadata at checkout.
// The e-mail on the Stripe customer proves nothing, because customers can change it on Stripe's
// billing page, to somebody else's too.
//
// A sale without an account carries `guest` in its metadata: its e-mail was typed, not confirmed.
// Whoever proves that the address is theirs manages the subscription (Stripe's own login link for
// customers works the same way), but a new purchase never goes on that Stripe customer: the saved
// card on it could be a stranger's who mistyped their own address.

import type Stripe from 'stripe';
import { getPlan, type Plan } from '@/lib/pricing';
import { shortError } from '@/lib/short-error';

const norm = (email?: string | null) => (email ?? '').trim().toLowerCase();

export const customerOf = (s: Stripe.Subscription): string => (typeof s.customer === 'string' ? s.customer : s.customer.id);

/** The VIN a subscription was bought for ('' if it has none). */
export const vinOf = (s: Stripe.Subscription): string => (s.metadata.reportId ?? '').toUpperCase();

/** What a subscription adds every month. Undefined for a trial of before, which covers one vehicle. */
export const planOf = (s: Stripe.Subscription): Plan | undefined => getPlan(s.metadata.planId);

/** The monthly plan that will renew, if there is one. */
export const runningPlan = (all: Stripe.Subscription[]): Plan | undefined =>
    all.filter((s) => !s.ended_at && !s.cancel_at).map(planOf).find((p) => p?.monthly);

/** Who bought it. Sales before 8 July 2026 have no account e-mail in the metadata, but their
 *  checkout keeps the e-mail it was paid with, whatever happens to the customer later. */
async function buyerOf(stripe: Stripe, s: Stripe.Subscription): Promise<string> {
    if (s.metadata.email) return norm(s.metadata.email);
    const [checkout] = (await stripe.checkout.sessions.list({ subscription: s.id, limit: 1 })).data;
    return norm(checkout?.customer_details?.email);
}

export interface BuyerBilling {
    /** The ones that still bill come first, then cancelled ones running out, then ended ones;
     *  each group newest first. */
    subscriptions: Stripe.Subscription[];
    /** False when Stripe's search failed, so a subscription may be missing from the list. */
    complete: boolean;
    /** The Stripe customer a new purchase can go on, when the buyer already has one. */
    customerId?: string;
}

/** Everything this buyer pays for at Stripe. Pass the e-mail of the session. With one from the
 *  browser the answer may only be used to refuse a second sale, never shown or acted on: anyone
 *  can type anyone's address. Throws when Stripe can't be reached. */
export async function buyerBilling(stripe: Stripe, email: string): Promise<BuyerBilling> {
    const me = norm(email);
    const [sold, customers] = await Promise.all([
        // Every subscription sold to this account, ended ones too, whatever e-mail Stripe has for
        // it now. A new one can take a minute to show up in Stripe's search.
        stripe.subscriptions
            .search({ query: `metadata["email"]:${JSON.stringify(me)}`, limit: 100 })
            .then((r) => r.data)
            .catch((err) => {
                console.error('Stripe subscription search failed:', shortError(err));
                return null;
            }),
        // What the customers with this e-mail have running, up to the second.
        stripe.customers.list({ email, limit: 100, expand: ['data.subscriptions'] }).then((r) => r.data),
    ]);

    const running = customers.flatMap((c) => c.subscriptions?.data ?? []);
    // The search lags. Where only the search calls a plan running, ask for that customer's own
    // list: a plan cancelled a moment ago must not look active, and one bought a moment ago on a
    // customer whose e-mail was changed must not be missing.
    const behind = new Set(
        (sold ?? []).filter((s) => !s.ended_at && !running.some((r) => r.id === s.id)).map(customerOf),
    );
    const asked = await Promise.all(
        [...behind].map((customer) => stripe.subscriptions.list({ customer, status: 'all', limit: 100 }).then((r) => r.data)),
    );

    // Each one once, and the search's copy only when there is no fresher one.
    const byId = new Map([...(sold ?? []), ...asked.flat(), ...running].map((s) => [s.id, s]));
    const all = [...byId.values()];
    const buyers = await Promise.all(all.map((s) => buyerOf(stripe, s)));
    const rank = (s: Stripe.Subscription) => (s.ended_at ? 2 : s.cancel_at ? 1 : 0);
    const subscriptions = all
        // 'incomplete_expired': the first payment never went through, so nothing was sold.
        .filter((s, i) => buyers[i] === me && s.status !== 'incomplete_expired')
        .sort((a, b) => rank(a) - rank(b) || b.created - a.created);

    return {
        subscriptions,
        complete: sold !== null,
        // Only a customer with a subscription that proves it is this buyer's: the e-mail alone
        // could be a stranger's doing, and so could a guest sale (see the top of this file). And
        // only from the list, which leaves out deleted ones.
        customerId: customers.find((c) => subscriptions.some((s) => customerOf(s) === c.id && !s.metadata.guest))?.id,
    };
}
