import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { stop, type EndedWhy } from '@/lib/followups';
import { webhookSecret } from '@/lib/mail';
import { shortError } from '@/lib/short-error';

export const runtime = 'edge';

/** How far Resend's clock and ours may be apart. An older message could be a recorded one. */
const TOLERANCE_S = 5 * 60;

// Resend tells us here that a mail bounced or was marked as spam. That address gets no follow-up again,
// whichever of our mails it was. Resend itself stops writing to it as well, order confirmations included.
export async function POST(request: Request) {
  const env = await getEnv();
  try {
    const secret = await webhookSecret(env);
    if (!secret) return NextResponse.json({ error: 'Not configured' }, { status: 503 });
    const body = await request.text();
    if (!(await signed(request.headers, body, secret))) return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });

    const { type, data } = JSON.parse(body) as { type?: string; data?: { to?: unknown; bounce?: { type?: string } } };
    const why: EndedWhy | null =
      type === 'email.complained'
        ? 'complained'
        : // A temporary bounce, say a full mailbox, is no reason. Resend has given up on a suppressed address.
          type === 'email.suppressed' || (type === 'email.bounced' && data?.bounce?.type === 'Permanent')
          ? 'bounced'
          : null;
    const to = (Array.isArray(data?.to) ? data.to : []).filter((a): a is string => typeof a === 'string' && a.length <= 320).slice(0, 10); // we write to one address at a time
    if (why && to.length) await stop(env, { emails: to }, why);
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error('[resend] an event could not be handled:', shortError(err));
    return NextResponse.json({ error: 'Not handled' }, { status: 500 }); // Resend sends it again
  }
}

/** Resend signs with Svix: HMAC-SHA256 of "id.time.body" with the base64 key after "whsec_". */
async function signed(headers: Headers, body: string, secret: string): Promise<boolean> {
  const id = headers.get('svix-id');
  const time = headers.get('svix-timestamp');
  if (!id || !time || !(Math.abs(Date.now() / 1000 - Number(time)) <= TOLERANCE_S)) return false;
  const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', bytes(secret.replace(/^whsec_/, '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const content = new TextEncoder().encode(`${id}.${time}.${body}`);
  // Several while a key is being replaced: "v1,<base64> v1,<base64>".
  for (const part of (headers.get('svix-signature') ?? '').split(' ').slice(0, 5)) {
    const [version, signature] = part.split(',');
    if (version !== 'v1' || !/^[A-Za-z0-9+/]+=*$/.test(signature ?? '') || signature.length % 4) continue;
    if (await crypto.subtle.verify('HMAC', key, bytes(signature), content)) return true;
  }
  return false;
}
