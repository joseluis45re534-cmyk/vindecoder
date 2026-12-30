// Our own mail, sent through Resend. The key and the sender's address come from /admin/settings →
// Emails (D1 setting `mail_sender`); the key can also be the secret RESEND_API_KEY. Without a key
// the site sends no mail itself: src/lib/order-email.ts says what a buyer gets then.

import { eq } from 'drizzle-orm';
import { getDb, type Env } from '@/db';
import { settings } from '@/db/schema';
import { writeSetting } from '@/lib/settings';
import { shortError } from '@/lib/short-error';
import { SITE_NAME, SUPPORT_EMAIL } from '@/lib/site';

const SETTING = 'mail_sender';
const DEFAULT_FROM = `${SITE_NAME} <reports@carvinlookup.us>`;
/** The follow-ups (src/lib/followups.ts) come from a domain of their own: people who mark an offer as
 *  spam must not send somebody else's order confirmation there. */
const DEFAULT_FOLLOWUP_FROM = `${SITE_NAME} <updates@mail.carvinlookup.us>`;
const ANSWER_MS = 10_000;

// ---------- Who sends ----------

interface StoredSender {
  key?: string;
  from?: string;
  followupFrom?: string;
  /** Signs what Resend tells /api/webhooks/resend about bounces and complaints. */
  webhookSecret?: string;
}

/** Throws when the database doesn't answer, unlike readSetting(): "no key" would be the wrong
 *  answer, and a buyer would get the wrong mail. */
async function stored(env: Partial<Env>): Promise<StoredSender> {
  if (!env.DB) return {};
  const [row] = await getDb(env as Env).select({ value: settings.value }).from(settings).where(eq(settings.key, SETTING)).limit(1);
  return (row?.value ?? {}) as StoredSender;
}

export interface Sender {
  key: string;
  from: string;
  followupFrom: string;
  base: string;
}

/** Null without a key. Throws when the database doesn't answer. */
export async function getSender(env: Partial<Env>): Promise<Sender | null> {
  const s = await stored(env);
  const key = s.key || env.RESEND_API_KEY;
  if (!key) return null;
  return { key, from: s.from || DEFAULT_FROM, followupFrom: s.followupFrom || DEFAULT_FOLLOWUP_FROM, base: (env.RESEND_API_BASE || 'https://api.resend.com').replace(/\/$/, '') };
}

/** For the admin box: never the key itself, only its first and last characters. */
export async function senderStatus(env: Partial<Env>) {
  const s = await stored(env);
  const key = s.key || env.RESEND_API_KEY;
  return {
    keyHint: key ? `${key.slice(0, 4)}••••${key.slice(-4)}` : null,
    keySource: s.key ? ('db' as const) : key ? ('env' as const) : null,
    from: s.from || DEFAULT_FROM,
    followupFrom: s.followupFrom || DEFAULT_FOLLOWUP_FROM,
    webhook: Boolean(s.webhookSecret || env.RESEND_WEBHOOK_SECRET),
  };
}

/** Throws when the database doesn't answer. */
export const webhookSecret = async (env: Partial<Env>): Promise<string | undefined> => (await stored(env)).webhookSecret || env.RESEND_WEBHOOK_SECRET;

/** Changes the key, the sender or both. `key: ''` removes the key. False when the database refused. */
export async function saveSender(env: Partial<Env>, change: StoredSender): Promise<boolean> {
  try {
    return await writeSetting(env, SETTING, { ...(await stored(env)), ...change });
  } catch (err) {
    console.error('Saving the mail sender failed:', shortError(err));
    return false;
  }
}

/** "Name <mail@example.com>" from what an admin typed; null when it is no such thing. */
export function cleanFrom(typed: string): string | null {
  const [, name = SITE_NAME, address] = /^(?:([\p{L}\p{N} .&'_-]+?)\s*<)?([^\s<>]+)>?$/u.exec(typed.trim()) ?? [];
  if (!address || !/^[\w.+-]+@[a-z\d-]+(\.[a-z\d-]+)+$/i.test(address) || name.length > 60) return null;
  return `${name.trim()} <${address}>`;
}

// ---------- Sending ----------

/** A mail that a mail service didn't take. */
export class MailError extends Error {
  /** Only a limit was reached, or our account there isn't ready (key, domain): nothing is wrong
   *  with the mail, and it can go out later. */
  readonly later: boolean;
  /** The service said no, so nothing went out. Not set when it didn't answer: the mail may be on its way then. */
  readonly refused: boolean;
  constructor(message: string, { later = false, refused = false } = {}) {
    super(message);
    this.later = later;
    this.refused = refused;
  }
}

/** Sends one mail. Two calls with the same `once` within 24 hours send it only once. */
export async function sendMail(sender: Sender, mail: { to: string; subject: string; html: string; text: string; headers?: Record<string, string> }, once: string): Promise<void> {
  const { to, subject, html, text, headers } = mail;
  const res = await fetch(`${sender.base}/emails`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sender.key}`, 'Content-Type': 'application/json', 'User-Agent': 'CarVinLookup/1.0', 'Idempotency-Key': once },
    body: JSON.stringify({ from: sender.from, to: [to], reply_to: SUPPORT_EMAIL, subject, html, text, headers }),
    signal: AbortSignal.timeout(ANSWER_MS),
  }).catch((err) => {
    throw new MailError(noAnswer('Resend', err));
  });
  if (res.ok) return;
  const { name, message } = (await res.json().catch(() => ({}))) as { name?: string; message?: string };
  if (res.status === 409) {
    // Used before for a mail with other contents. We change the key after every refusal, so that
    // mail was taken and only the answer never reached us.
    if (name === 'invalid_idempotent_request') return;
    throw new MailError('Resend is still working on this mail.', { later: true }); // our request before this one
  }
  throw new MailError(`Resend answered ${res.status}${message ? `: ${message}` : '.'}`, { later: [401, 403, 429].includes(res.status) || /api key/i.test(message ?? ''), refused: res.status < 500 });
}

/** Why a request got no answer, in words. */
export const noAnswer = (who: string, err: unknown): string =>
  (err as Error)?.name === 'TimeoutError' ? `${who} didn't answer within ${ANSWER_MS / 1000} seconds.` : `${who} couldn't be reached.`;
