import { isAuthRetryableFetchError, type AuthError, type User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { inTime } from '@/lib/supabase/steady';

// Reports and subscriptions open by email address, so being signed in only counts when it shows
// that the person reads that address's mail. An emailed link shows it. A password doesn't:
// anyone can register a customer's address with a password of their own, and that password starts
// working once the customer opens the confirmation email. Supabase can't switch passwords off
// alone, so this check does it: every page and route asks signedInUser(), never Supabase directly.

/** Until the emailed links (25 Dec 2026) people chose a password when they signed up. Accounts
 *  confirmed by then keep it. */
const PASSWORDS_UNTIL = Date.parse('2026-12-25T21:00:00Z');

/** The ways to sign in, as Supabase names them in its tokens, that take reading the mail. */
const BY_MAIL = ['otp', 'magiclink', 'email/signup'];

/** How this session began. Read a token only after Supabase has checked that very one. */
function signInMethods(token: string): string[] {
    const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as {
        amr?: (string | { method: string })[];
    };
    return (claims.amr ?? []).map((m) => (typeof m === 'string' ? m : m.method));
}

/** Supabase was down, paused or had too many requests. Any other error is its answer: signed out. */
const unanswered = (err: AuthError | null) =>
    isAuthRetryableFetchError(err) || err?.name === 'AuthUnknownError' || err?.status === 429 || (err?.status ?? 0) >= 500;

/** The signed-in customer, or null. Never throws: a missing or broken Supabase setup just means
 *  that nobody is signed in. */
export const signedInUser = async (): Promise<User | null> => (await whoIsSignedIn()) ?? null;

/** The same, but undefined when somebody has a session and Supabase couldn't check it, or not in time. */
export const whoIsSignedIn = (): Promise<User | null | undefined> => inTime(look());

async function look(): Promise<User | null | undefined> {
    try {
        if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
        const { auth } = await createClient();
        // Load the session once, and take the person and the way they signed in from the same token.
        // A second look can load another session: a hand-made cookie that runs out in between gets
        // renewed, and then showed the customer from the first and an emailed link from the second.
        const { data: { session }, error: noSession } = await auth.getSession();
        if (!session) return unanswered(noSession) ? undefined : null;
        const { data: { user }, error: noUser } = await auth.getUser(session.access_token);
        if (unanswered(noUser)) return undefined;
        if (!user || Date.parse(user.email_confirmed_at ?? '') < PASSWORDS_UNTIL) return user;
        const methods = signInMethods(session.access_token);
        // Supabase always names them. Should it ever stop, customers must not be locked out.
        return !methods.length || methods.some((m) => BY_MAIL.includes(m)) ? user : null;
    } catch {
        return null;
    }
}
