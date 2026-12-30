import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { openedFrom } from '@/lib/followups';
import { isUuid } from '@/lib/ip';
import { shortError } from '@/lib/short-error';
import { isValidVin, normalizeVin } from '@/lib/vincheck';

export const runtime = 'edge';

// POST { m, vin }: the car's page was opened from one of our emails. The browser asks once the page is
// on the screen, so programs that only fetch the links of a mail don't count as a click. The answer lets
// the visitor past the email question and says which discount they have. It holds no address: links get
// forwarded. The report itself stays behind the payment as always.
//
// Writes at most once per email we sent, so it needs no limit of its own.
export async function POST(request: Request) {
  const body = ((await request.json().catch(() => null)) ?? {}) as { m?: unknown; vin?: unknown };
  const vin = normalizeVin(typeof body.vin === 'string' ? body.vin : '');
  if (!isUuid(body.m) || !isValidVin(vin)) return NextResponse.json({ error: 'Not a link of ours' }, { status: 400 });
  try {
    const link = await openedFrom(await getEnv(), body.m, vin);
    return link ? NextResponse.json(link) : NextResponse.json({ error: 'Not a link of ours' }, { status: 404 });
  } catch (err) {
    console.error('[followups] a link could not be looked up:', shortError(err));
    return NextResponse.json({ error: 'Please try again.' }, { status: 503 });
  }
}
