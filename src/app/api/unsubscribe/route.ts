import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { stop } from '@/lib/followups';
import { isUuid } from '@/lib/ip';
import { shortError } from '@/lib/short-error';

export const runtime = 'edge';

// Unsubscribes from the follow-up emails: the button on /unsubscribe, and the one that Gmail and Apple
// Mail show themselves (RFC 8058: a POST with List-Unsubscribe=One-Click in it, as a form of either kind,
// and no redirect as the answer).
// An id that isn't ours changes nothing and gets the same answer. Writes once per person at most.
export async function POST(request: Request) {
  const body = await request.text().catch(() => '');
  const oneClick = body.includes('One-Click');
  const m = new URL(request.url).searchParams.get('m') ?? new URLSearchParams(body).get('m');
  const page = (state: string) => new NextResponse(null, { status: 303, headers: { Location: `/unsubscribe?${state}` } });
  try {
    if (isUuid(m)) await stop(await getEnv(), { mailId: m }, 'unsubscribed');
  } catch (err) {
    console.error('ACTION NEEDED: an unsubscribe could not be saved:', shortError(err));
    return oneClick ? new NextResponse(null, { status: 503 }) : page(`m=${m}&failed=1`);
  }
  return oneClick ? new NextResponse(null, { status: 200 }) : page('done=1');
}

// Opening the address must not unsubscribe anybody: mail scanners open every link.
export async function GET(request: Request) {
  const m = new URL(request.url).searchParams.get('m');
  return new NextResponse(null, { status: 303, headers: { Location: `/unsubscribe${isUuid(m) ? `?m=${m}` : ''}` } });
}
