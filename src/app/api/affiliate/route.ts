import { NextResponse } from 'next/server';
import { apply, changePayout } from '@/lib/affiliate-program';
import { getEnv } from '@/lib/cf';
import { allowRequestAtomic } from '@/lib/rate-limit';
import { shortError } from '@/lib/short-error';
import { whoIsSignedIn } from '@/lib/signed-in';

export const runtime = 'edge';

/** Applications and address changes one account can send in an hour. */
const PER_HOUR = 10;

// POST { action: 'apply', name, website, promotes, country, code, payout_method?, payout_email?, agree } | { action: 'payout', payout_method, payout_email }.
// Always about the signed-in account's own row: nothing in the request names an affiliate.
export async function POST(request: Request) {
    const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
    const user = await whoIsSignedIn();
    if (user === undefined) return fail("We couldn't check your account just now. Please try again in a moment.", 503);
    if (!user?.email) return fail('Please sign in again.', 401);
    const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    try {
        const env = await getEnv();
        if (!(await allowRequestAtomic(env, 'affiliate', user.id, PER_HOUR))) return fail('Too many changes. Please try again in an hour.', 429);
        const wrong =
            body.action === 'apply' ? await apply(env, user.email, body)
            : body.action === 'payout' ? await changePayout(env, user.email, body.payout_email, body.payout_method)
            : 'Unknown request';
        return wrong ? fail(wrong) : NextResponse.json({ ok: true });
    } catch (err) {
        console.error('An affiliate request failed:', shortError(err));
        return fail('That could not be saved. Please try again in a moment.', 503);
    }
}
