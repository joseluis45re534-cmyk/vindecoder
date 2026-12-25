import { createLinkClient } from '@/lib/supabase/client';
import { saveEmail } from '@/lib/visitor';

/** What went wrong with a sign-in, in words for the visitor. */
export function signInError(err: unknown): string {
    const { code = '', message = '' } = (err ?? {}) as { code?: string; message?: string };
    if (/failed to fetch|networkerror|load failed|fetch failed/i.test(message)) {
        return "We couldn't reach the sign-in service. Please try again in a moment.";
    }
    // One email a minute per address, and so many an hour for the whole site.
    if (code === 'over_email_send_rate_limit') {
        return /after \d+ second/.test(message)
            ? 'We just sent a link to this address. Please check your inbox and your spam folder.'
            : "We can't send more emails right now. Please try again in an hour.";
    }
    if (code === 'over_request_rate_limit') return 'Too many attempts. Please wait a few minutes and try again.';
    if (code === 'email_address_invalid' || code === 'validation_failed') return 'Please check your email address.';
    if (code === 'invalid_credentials') return 'Incorrect email or password.';
    if (code === 'email_not_confirmed') return 'Please sign in with an emailed link instead. It confirms your address.';
    return 'Something went wrong. Please try again in a moment.';
}

/** Mails a sign-in link that comes back to `next`, a path on this site. For somebody new, opening
 *  it creates the account. Returns what went wrong, or nothing when the email is on its way. */
export async function sendSignInLink(email: string, next: string): Promise<string | undefined> {
    const { error } = await createLinkClient().auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/link?next=${encodeURIComponent(next)}` },
    });
    if (error) return signInError(error);
    saveEmail(email); // /auth/link knows by this that the link was asked for here
}
