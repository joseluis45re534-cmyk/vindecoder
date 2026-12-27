import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { spendReport } from '@/lib/packs';
import { allowRequestAtomic } from '@/lib/rate-limit';
import { markVinUnlocked } from '@/lib/report-cache';
import { shortError } from '@/lib/short-error';
import { whoIsSignedIn } from '@/lib/signed-in';
import { isValidVin, normalizeVin } from '@/lib/vincheck';

export const runtime = 'edge';

/** A VIN nobody has a report for gives its report back, so without a limit one report could be sent
 *  through any number of made-up VINs. */
const UNLOCKS_PER_HOUR = 20;

// Opens a vehicle with a report the account has already paid for. Only for somebody who is signed
// in: a payment's session id opens its own report, but people share those links, so it never
// spends the rest of the pack.
export async function POST(request: Request) {
    const env = await getEnv();
    const body = (await request.json().catch(() => null)) as { vin?: unknown } | null;
    const vin = normalizeVin(typeof body?.vin === 'string' ? body.vin : '');
    if (!isValidVin(vin)) return NextResponse.json({ error: 'Invalid VIN.' }, { status: 400 });

    const again = () => NextResponse.json({ error: "We couldn't open this report just now. Please try again in a moment." }, { status: 503 });
    const user = await whoIsSignedIn();
    if (user === undefined) return again();
    if (!user?.email) return NextResponse.json({ error: 'Please sign in to use your reports.', signIn: true }, { status: 401 });

    let spent: Awaited<ReturnType<typeof spendReport>>;
    try {
        if (!(await allowRequestAtomic(env, 'unlock', user.email.toLowerCase(), UNLOCKS_PER_HOUR))) {
            return NextResponse.json({ error: 'Too many reports opened in the last hour. Please try again later.' }, { status: 429 });
        }
        spent = await spendReport(env, user.email, vin);
        if (spent === 'none') return NextResponse.json({ error: 'You have no reports left.', left: 0 }, { status: 402 });
    } catch (err) {
        console.error('[unlock] failed:', vin, shortError(err));
        return again();
    }
    // Only the "Unlocked" label on /account.
    if (spent === 'taken') await markVinUnlocked(env, vin).catch((err) => console.error('[unlock] the label was not saved:', vin, shortError(err)));
    return NextResponse.json({ success: true });
}
