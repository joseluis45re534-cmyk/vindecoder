import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getEnv } from '@/lib/cf';
import { exampleMail, isExample, KINDS, notReady } from '@/lib/followup-admin';
import { setFollowupSwitches, stop } from '@/lib/followups';
import type { FollowupKind } from '@/lib/followup-template';
import { getSender, MailError, sendMail } from '@/lib/mail';
import { shortError } from '@/lib/short-error';
import { isEmail } from '@/lib/visitor';

export const runtime = 'edge';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Which example they want to see: ?kind=findings&finding=damage&offer=1, or the same in the body. */
function example(kind: unknown, finding: unknown, offer: boolean) {
  if (!KINDS.includes(kind as FollowupKind) || typeof finding !== 'string' || !isExample(finding)) return null;
  return { kind: kind as FollowupKind, finding, offer };
}

// One of the emails, to look at.
export async function GET(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return fail('Unauthorized', 401);
  const q = new URL(request.url).searchParams;
  const e = example(q.get('kind'), q.get('finding'), q.get('offer') === '1');
  return e ? NextResponse.json(exampleMail(env, e.kind, e.finding, e.offer), { headers: { 'Cache-Control': 'no-store' } }) : fail('Unknown email');
}

// POST { action: 'switch', on? | discount? } | { action: 'test', to, kind, finding, offer }
//    | { action: 'stop', id | email }
export async function POST(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return fail('Unauthorized', 401);
  const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  try {
    if (body.action === 'switch') {
      const change = { ...(typeof body.on === 'boolean' && { on: body.on }), ...(typeof body.discount === 'boolean' && { discount: body.discount }) };
      const why = change.on ? await notReady(env) : null;
      if (why) return fail(why, 409);
      if (!(await setFollowupSwitches(env, change))) return fail('Could not save the setting.', 503);
      return NextResponse.json({ message: 'Saved.' });
    }
    if (body.action === 'test') {
      const to = typeof body.to === 'string' ? body.to.trim() : '';
      const e = example(body.kind, body.finding, body.offer === true);
      if (!isEmail(to) || !e) return fail('Please check the email address.');
      const sender = await getSender(env);
      if (!sender) return fail('Save a Resend key first, in Settings → Emails.', 409);
      try {
        await sendMail({ ...sender, from: sender.followupFrom }, { to, ...exampleMail(env, e.kind, e.finding, e.offer) }, `test/${crypto.randomUUID()}`);
      } catch (err) {
        return fail(`Not sent. ${err instanceof MailError ? err.message : 'Something went wrong.'}`, 409);
      }
      return NextResponse.json({ message: `Sent to ${to}. If it doesn't arrive within a few minutes, look in the spam folder.` });
    }
    if (body.action === 'stop') {
      const who = typeof body.id === 'string' ? { id: body.id } : typeof body.email === 'string' && isEmail(body.email.trim()) ? { emails: [body.email] } : null;
      if (!who) return fail('Please check the email address.');
      const found = await stop(env, who, 'stopped');
      return found ? NextResponse.json({ message: 'Stopped. They get no more of these emails.' }) : fail('This address was stopped before.', 404);
    }
    return fail('Unknown request');
  } catch (err) {
    console.error('[admin] follow-ups could not be changed:', shortError(err));
    return fail("The database didn't answer. Please try again.", 503);
  }
}
