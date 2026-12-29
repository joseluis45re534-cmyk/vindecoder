import { NextResponse } from 'next/server';
import { cleanRef, countDay, declinedCookies, findAffiliate, readRef, refCookie } from '@/lib/affiliates';
import { getEnv } from '@/lib/cf';
import { clientIp, ipBucket } from '@/lib/ip';
import { allowRequestAtomic } from '@/lib/rate-limit';
import { shortError } from '@/lib/short-error';

export const runtime = 'edge';

/** Clicks one network can add to the counters in an hour. */
const PER_HOUR = 30;

// Somebody opened one of our pages through an affiliate's link (AnalyticsTracker.tsx). Remembers the
// affiliate in a cookie and counts the click, once per visitor and campaign. A code nobody has, or a
// database that doesn't answer, changes nothing for the visitor.
export async function POST(request: Request) {
    const answer = NextResponse.json({ ok: true });
    const body = ((await request.json().catch(() => null)) ?? {}) as { code?: unknown; sub?: unknown };
    const ref = cleanRef(body.code, body.sub);
    if (!ref) return answer;
    try {
        const env = await getEnv();
        const affiliate = await findAffiliate(env, ref.code);
        if (!affiliate) return answer;
        const known = readRef(request);
        if (!declinedCookies(request)) answer.headers.append('Set-Cookie', refCookie(ref, new URL(request.url).protocol === 'https:'));
        if (known?.code === ref.code && known.sub === ref.sub) return answer; // the page was reloaded
        if (await allowRequestAtomic(env, 'ref', ipBucket(clientIp(request)), PER_HOUR)) await countDay(env, affiliate.id, ref.sub, 'clicks');
    } catch (err) {
        console.error('An affiliate click could not be saved:', shortError(err));
    }
    return answer;
}
