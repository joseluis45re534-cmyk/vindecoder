import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getEnv, siteUrl } from '@/lib/cf';
import { cleanFrom, getSender, MailError, saveSender, sendMail } from '@/lib/mail';
import { emailStatus } from '@/lib/order-email';
import { orderMail } from '@/lib/order-email-template';
import { SAMPLE_REPORTS } from '@/lib/sample-reports';
import { CURRENCY, FIRST_CHOICE } from '@/lib/pricing';
import { isEmail } from '@/lib/visitor';

export const runtime = 'edge';

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

// POST { action: 'save', key?, from, followupFrom, webhookSecret? } | { action: 'remove-key' } | { action: 'test', to }.
// The key and the webhook secret go in and never come out again; the answer holds the key's first and last characters.
export async function POST(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return fail('Unauthorized', 401);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const field = (name: string) => (typeof body?.[name] === 'string' ? (body[name] as string).trim() : '');

  let message: string;
  if (body?.action === 'save') {
    const key = field('key');
    const from = cleanFrom(field('from'));
    const followupFrom = cleanFrom(field('followupFrom'));
    const webhookSecret = field('webhookSecret');
    if (key && !/^re_[\w-]{10,200}$/.test(key)) return fail('That is not a Resend key. It starts with re_ and has no spaces.');
    if (!from) return fail('Please write the sender like this: CarVinLookup <reports@carvinlookup.us>');
    if (!followupFrom) return fail('Please write the sender of the follow-ups like this: CarVinLookup <updates@mail.carvinlookup.us>');
    if (webhookSecret && !/^whsec_[A-Za-z0-9+/]{20,200}={0,2}$/.test(webhookSecret)) return fail('That is not a webhook secret. It starts with whsec_ and has no spaces.');
    if (!(await saveSender(env, { from, followupFrom, ...(key && { key }), ...(webhookSecret && { webhookSecret }) }))) return fail('Could not save the setting.', 503);
    message = key ? 'Saved. Send yourself a test email now, to see that it arrives.' : 'Saved.';
  } else if (body?.action === 'remove-key') {
    if (!(await saveSender(env, { key: '' }))) return fail('Could not save the setting.', 503);
    message = 'Key removed.';
  } else if (body?.action === 'test') {
    const to = field('to');
    if (!isEmail(to)) return fail('Please check the email address.');
    let sender;
    try {
      sender = await getSender(env);
    } catch {
      return fail("The database didn't answer. Please try again.", 503);
    }
    if (!sender) return fail('Save a Resend key first.', 409);
    try {
      await sendMail(sender, { to, ...sample(siteUrl(env)) }, `test/${crypto.randomUUID()}`);
    } catch (err) {
      return fail(`Not sent. ${err instanceof MailError ? err.message : 'Something went wrong.'}`, 409);
    }
    message = `Sent to ${to}. If it doesn't arrive within a few minutes, look in the spam folder.`;
  } else {
    return fail('Unknown request');
  }
  return NextResponse.json({ message, status: await emailStatus(env) });
}

/** What a buyer gets, with a sample report's car and made-up payment details. */
function sample(site: string) {
  const { vin, title } = SAMPLE_REPORTS[0];
  const now = Date.now();
  return orderMail({
    test: true,
    vin,
    vehicle: title,
    reportUrl: `${site}/report/${vin}`,
    site,
    plan: FIRST_CHOICE,
    paid: { cents: FIRST_CHOICE.cents, currency: CURRENCY, at: now, card: 'Visa ending in 4242', order: 'TEST-0001' },
    monthly: { cents: FIRST_CHOICE.cents, currency: CURRENCY, from: now + 30 * 86_400_000, first: false },
  });
}
