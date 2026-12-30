// The emails after a free preview, and after a payment page somebody left without paying. Off until
// an admin switches them on (/admin/followups, D1 setting `followups`).
//
// One row per address in D1 `followups`, one car at a time, at most four emails in 30 days:
//
//   findings   1 hour after the preview              the discount starts, when it is switched on
//   checkout   1 hour after opening the payment page at the full price, unless they have the discount
//   risks      1 day after the one before            the discount starts, if it hasn't
//   last       1 day before the discount ends        without one: 5 days after "risks"
//
// The car can change until the first email is out or a payment page was opened. A purchase, an
// unsubscribe, a bounce or a complaint ends everything. The purchase is looked up again in the same
// statement that writes a mail down, so a buyer never gets "you didn't finish".
//
// Only people who saw the line on the preview form get in, and only in the U.S.: other countries want
// a box that people tick themselves. Nothing here may cost a preview or a sale, so the functions the
// site calls never throw. Logs hold no address and no mail id.

import { and, eq, gte, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { getDb, type DB, type Env } from '@/db';
import { followupMails, followups } from '@/db/schema';
import { siteUrl } from '@/lib/cf';
import { CONSENT_MODE, CONSENT_VERSION, FOLLOWUP } from '@/lib/followup-terms';
import { followupMail, planOf, type FollowupCar, type FollowupKind } from '@/lib/followup-template';
import { getSender, MailError, sendMail, type Sender } from '@/lib/mail';
import { getCachedDecode } from '@/lib/report-cache';
import { readSetting, readSettingOrThrow, writeSetting } from '@/lib/settings';
import { shortError } from '@/lib/short-error';
import type { PreviewResult } from '@/lib/vincheck';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** A run that dies halfway frees its people after this long. */
const LEASE_MS = 10 * MINUTE;
/** Each costs five queries, and D1's Free plan allows 50 per request. */
const PEOPLE_PER_RUN = 6;
/** Resend's Free plan sends 100 a day. The rest belongs to order confirmations. */
const MAILS_PER_DAY = 60;
/** Start nobody new after this long, so that the last one is done well before the lease is over. */
const START_MS = 60_000;
/** Resend remembers a key for 24 hours. After that, asking again could send a mail twice. */
const SAME_KEY_MS = 20 * HOUR;
/** A mail that is this late (we were switched off, or the mail service was down) isn't sent any more. */
const TOO_LATE_MS = 3 * DAY;

type Row = typeof followups.$inferSelect;
export type EndedWhy = NonNullable<Row['ended_why']>;
const FOR_GOOD: EndedWhy[] = ['unsubscribed', 'bounced', 'complained', 'stopped'];

const norm = (email: string) => email.trim().toLowerCase();
const db = (env: Partial<Env>): DB | null => (env.DB ? getDb(env as Env) : null);

// ---------- The two switches ----------

const SETTING = 'followups';
export interface FollowupSwitches {
  on: boolean;
  discount: boolean;
}

/** Both off when nothing is stored, or when the database doesn't answer. */
export async function followupSwitches(env: Partial<Env>, read = readSetting): Promise<FollowupSwitches> {
  const s = await read<Partial<FollowupSwitches>>(env, SETTING);
  return { on: s?.on === true, discount: s?.discount === true };
}

export async function setFollowupSwitches(env: Partial<Env>, change: Partial<FollowupSwitches>): Promise<boolean> {
  return writeSetting(env, SETTING, { ...(await followupSwitches(env, readSettingOrThrow)), ...change });
}

// ---------- What the site tells us ----------

/** What the emails need to know about a car, from its free preview. */
export function carOf(p: Partial<PreviewResult>): FollowupCar {
  const n = p.recordsFound;
  return {
    year: String(p.year ?? ''), make: p.make ?? '', model: p.model ?? '',
    damage: n?.accidentOrDamage ?? 0, atAuction: p.provider === 'clearvin',
    auctions: n?.auctionRecords ?? 0, photos: n?.photos ?? 0, recalls: n?.recalls ?? 0,
    titles: n?.titleRecords ?? 0, odometer: n?.odometerReadings ?? 0,
  };
}

/** Somebody who saw the line on the form got their preview: the first email is due in an hour. Does
 *  nothing while a round is on, except that a newer car takes the place of one we haven't written
 *  about. Never throws. */
export async function enroll(env: Partial<Env>, who: { email: string; vin: string; country: string | null; site: string; preview: Partial<PreviewResult> }): Promise<void> {
  try {
    const d = db(env);
    if (!d || who.country !== 'US' || !who.preview.make || !(await followupSwitches(env)).on) return;
    const now = Date.now();
    const round = {
      vin: who.vin, car: carOf(who.preview), round_at: now, state: 'waiting' as const, ended_why: null, step: 'findings' as const,
      checkout: null, plan_id: null, next_at: now + HOUR, lease_until: 0, offer_until: null, bought_order: null,
      consent_at: now, consent_version: CONSENT_VERSION, consent_mode: CONSENT_MODE, country: who.country, site: who.site,
    };
    await d
      .insert(followups)
      .values({ id: crypto.randomUUID(), email: norm(who.email), ...round })
      .onConflictDoUpdate({
        target: followups.email,
        set: round,
        setWhere: and(
          isNull(followups.blocked_at),
          or(
            lt(followups.round_at, now - FOLLOWUP.roundDays * DAY),
            and(
              eq(followups.state, 'waiting'),
              isNull(followups.checkout),
              lt(followups.lease_until, now),
              sql`${followups.vin} <> ${who.vin}`,
              sql`NOT EXISTS (SELECT 1 FROM followup_mails m WHERE m.followup_id = ${followups.id} AND m.round_at = ${followups.round_at})`,
            ),
          ),
        ),
      });
  } catch (err) {
    console.error('[followups] a preview could not be noted:', shortError(err));
  }
}

/** Somebody opened the payment page. Only for people who are in already. Never throws. */
export async function checkoutOpened(env: Partial<Env>, email: string, vin: string, planId: string): Promise<void> {
  try {
    const d = db(env);
    if (!d) return;
    const me = and(eq(followups.email, norm(email)), eq(followups.state, 'waiting'), isNull(followups.checkout));
    const [row] = await d.select({ vin: followups.vin }).from(followups).where(me).limit(1);
    if (!row) return;
    const other = row.vin === vin ? null : ((await getCachedDecode(env, vin)) as Partial<PreviewResult> | null);
    if (row.vin !== vin && !other?.make) return; // we couldn't say which car it is
    await d
      .update(followups)
      .set({ checkout: 'due', plan_id: planId, next_at: Date.now() + HOUR, ...(other && { vin, car: carOf(other) }) })
      .where(me);
  } catch (err) {
    console.error('[followups] a checkout could not be noted:', shortError(err));
  }
}

/** Whose emails a purchase has to end when it is made under another address: the row of the address that
 *  agreed to them in this browser. People type anything for a preview and their real address when they
 *  pay. Its id goes into the payment's metadata. Never throws. */
export async function followedAs(env: Partial<Env>, email: string): Promise<string | undefined> {
  try {
    const [row] = (await db(env)?.select({ id: followups.id }).from(followups).where(eq(followups.email, norm(email))).limit(1)) ?? [];
    return row?.id;
  } catch (err) {
    console.error('[followups] an address could not be looked up:', shortError(err));
  }
}

/** Somebody paid: under this address, on a page they opened from one of our emails (`mailId`), or in the
 *  browser in which another address agreed to them (`person`, see followedAs()). A discount promised to
 *  another address stays: links get forwarded, and that person hasn't bought. A checkout from before the
 *  round began changes nothing. Never throws. */
export async function boughtBy(env: Partial<Env>, email: string, order: { id: string; at: number }, from: { mailId?: string; person?: string } = {}): Promise<void> {
  const { mailId, person } = from;
  try {
    await db(env)
      ?.update(followups)
      .set({ state: 'ended', next_at: null, bought_order: order.id, offer_until: sql`CASE WHEN ${followups.email} = ${norm(email)} THEN NULL ELSE ${followups.offer_until} END`, ended_why: sql`CASE WHEN ${followups.blocked_at} IS NULL THEN 'bought' ELSE ${followups.ended_why} END` })
      .where(
        and(
          lt(followups.round_at, order.at + 1000), // Stripe counts in whole seconds
          isNull(followups.bought_order),
          or(
            eq(followups.email, norm(email)),
            person ? eq(followups.id, person) : undefined,
            mailId ? sql`${followups.id} = (SELECT m.followup_id FROM followup_mails m WHERE m.id = ${mailId})` : undefined,
          ),
        ),
      );
  } catch (err) {
    console.error('[followups] a purchase could not be noted:', shortError(err));
  }
}

/** Ends the emails to somebody, for good (an admin stops people who asked for it). Throws when the
 *  database doesn't answer: whoever asks must not hear "done" then. An address we don't know yet is
 *  remembered too: it may have marked an order mail as spam, and look up a car next month. */
export async function stop(env: Partial<Env>, who: { mailId: string } | { emails: string[] } | { id: string }, why: EndedWhy): Promise<boolean> {
  const d = db(env);
  if (!d) throw new Error('There is no database.');
  const forGood = FOR_GOOD.includes(why);
  if ('emails' in who && forGood) {
    const now = Date.now();
    const set = { state: 'ended' as const, next_at: null, ended_why: why, blocked_at: now };
    const nobody = { vin: '', car: {}, round_at: 0, consent_at: 0, consent_version: 'none', consent_mode: CONSENT_MODE, country: '', site: '' };
    const [first, ...rest] = [...new Set(who.emails.map(norm))].map((email) =>
      d
        .insert(followups)
        .values({ id: crypto.randomUUID(), email, ...nobody, ...set })
        .onConflictDoUpdate({ target: followups.email, set, setWhere: isNull(followups.blocked_at) })
        .returning({ id: followups.id }),
    );
    return Boolean(first) && (await d.batch([first, ...rest])).some((r) => r.length > 0);
  }
  const rows = await d
    .update(followups)
    .set({ state: 'ended', next_at: null, ended_why: why, ...(forGood && { blocked_at: Date.now() }) })
    .where(
      and(
        'mailId' in who
          ? sql`${followups.id} = (SELECT m.followup_id FROM followup_mails m WHERE m.id = ${who.mailId})`
          : 'id' in who
            ? eq(followups.id, who.id)
            : inArray(followups.email, who.emails.map(norm)),
        forGood ? isNull(followups.blocked_at) : eq(followups.state, 'waiting'),
      ),
    )
    .returning({ id: followups.id });
  return rows.length > 0;
}

// ---------- Links in the emails ----------

export interface Offer {
  /** ms */
  until: number;
  /** The only address it works for. Never send it to a browser: links get forwarded. */
  email: string;
}

/** The discount that belongs to the link of an email. Null when there is none, or it is over. */
export async function offerOf(env: Partial<Env>, mailId: string): Promise<Offer | null> {
  const [row] =
    (await db(env)
      ?.select({ until: followups.offer_until, email: followups.email })
      .from(followupMails)
      .innerJoin(followups, eq(followups.id, followupMails.followup_id))
      .where(eq(followupMails.id, mailId))
      .limit(1)) ?? [];
  return row?.until && row.until > Date.now() ? { until: row.until, email: row.email } : null;
}

/** "j•••@gmail.com" */
const masked = (email: string) => email.replace(/^(.).*(?=@)/, '$1•••');

/** Somebody opened the car's page from one of our emails. Null when it isn't one, or is about another car. */
export async function openedFrom(env: Partial<Env>, mailId: string, vin: string) {
  const d = db(env);
  if (!d) return null;
  const [mail] = await d
    .select({ kind: followupMails.kind, clicked: followupMails.clicked_at, plan: followups.plan_id, at: followupMails.asked_at, offered: followups.offer_until })
    .from(followupMails)
    .innerJoin(followups, eq(followups.id, followupMails.followup_id))
    .where(and(eq(followupMails.id, mailId), eq(followupMails.vin, vin)))
    .limit(1);
  if (!mail) return null;
  if (!mail.clicked) await d.update(followupMails).set({ clicked_at: Date.now() }).where(and(eq(followupMails.id, mailId), isNull(followupMails.clicked_at)));
  const offer = await offerOf(env, mailId);
  return { plan: planOf(mail.kind, mail.plan, (mail.offered ?? 0) > mail.at).id, offer: offer && { until: offer.until, to: masked(offer.email) } };
}

// ---------- Sending ----------

export interface FollowupRun {
  due: number;
  sent: number;
  failed: number;
  error?: string;
}

/** They paid since the round began, own this car's report already, or still have reports to use. */
const hasBought = sql`(
  EXISTS (SELECT 1 FROM orders o WHERE o.email = f.email AND o.status = 'paid' AND (o.report_id = f.vin OR o.created_at >= datetime(f.round_at / 1000, 'unixepoch')))
  OR EXISTS (SELECT 1 FROM report_packs p WHERE p.email = f.email
    AND p.reports - p.refunded > (SELECT count(*) FROM orders u WHERE u.pack_id = p.id AND u.status = 'paid')))`;

/** Writes the mail down, unless the person bought or was stopped since we took them. A second try gets
 *  the row of the first one, and with it the same id. */
async function note(d: DB, p: Row, kind: FollowupKind, now: number) {
  const [mail] = await d.all<{ id: string; asked_at: number; refused: number; sent_at: number | null }>(sql`
    INSERT INTO followup_mails (id, followup_id, round_at, kind, vin, asked_at)
    SELECT ${crypto.randomUUID()}, f.id, f.round_at, ${kind}, f.vin, ${now} FROM followups f
    WHERE f.id = ${p.id} AND f.state = 'waiting' AND f.lease_until = ${p.lease_until} AND f.vin = ${p.vin} AND NOT ${hasBought}
    ON CONFLICT (followup_id, round_at, kind) DO UPDATE SET vin = excluded.vin
    RETURNING id, asked_at, refused, sent_at`);
  return mail;
}

/** One person's next mail. Throws a MailError that is `later` when no more mails can go out now. */
async function sendNext(env: Partial<Env>, d: DB, p: Row, sender: Sender, discount: boolean): Promise<'sent' | 'failed' | null> {
  const now = Date.now();
  const kind: FollowupKind = p.checkout === 'due' ? 'checkout' : p.step;
  const mine = and(eq(followups.id, p.id), eq(followups.lease_until, p.lease_until));
  const mail = await note(d, p, kind, now);
  if (!mail) {
    // Paid under this address, but nobody told us (an order from before, or a report from the balance).
    await d.update(followups).set({ state: 'ended', ended_why: 'bought', next_at: null, offer_until: null }).where(and(mine, eq(followups.state, 'waiting'), sql`EXISTS (SELECT 1 FROM followups f WHERE f.id = ${p.id} AND ${hasBought})`));
    return null;
  }

  // The discount begins with the first mail that names it, never with the one after a payment page.
  const starts = discount && !p.offer_until && (kind === 'findings' || kind === 'risks');
  const offer = starts ? now + FOLLOWUP.offerDays * DAY : p.offer_until;
  // Saved before the mail goes out. The answer may never reach us, and the mail then promised something
  // the page wouldn't know.
  if (starts) await d.update(followups).set({ offer_until: offer }).where(and(mine, eq(followups.state, 'waiting'), isNull(followups.offer_until)));
  const site = p.site || siteUrl(env);
  const campaign = new URLSearchParams({ m: mail.id, utm_source: 'carvinlookup', utm_medium: 'email', utm_campaign: `followup-${kind}` });
  const unsubscribe = `m=${mail.id}`;

  /** Unknown: it may have gone out. Asking again with a new key could send it twice. */
  const unknown = mail.sent_at === null && now - mail.asked_at > SAME_KEY_MS;
  if (!mail.sent_at && !unknown) {
    const { subject, html, text } = followupMail({
      kind, vin: p.vin, car: p.car as FollowupCar, site, now, askedAt: p.consent_at, offerUntil: offer, planId: p.plan_id,
      reportUrl: `${site}/report/${p.vin}?${campaign}`, unsubscribeUrl: `${site}/unsubscribe?${unsubscribe}`,
    });
    try {
      await sendMail(
        { ...sender, from: sender.followupFrom },
        { to: p.email, subject, html, text, headers: { 'List-Unsubscribe': `<${site}/api/unsubscribe?${unsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } },
        `followup/${mail.id}/${mail.refused}`,
      );
    } catch (err) {
      const e = err instanceof MailError ? err : new MailError(shortError(err));
      if (!e.refused) {
        await d.update(followups).set({ lease_until: 0 }).where(mine); // the same mail again in the next run
      } else {
        await d.batch([
          d.update(followupMails).set({ refused: sql`${followupMails.refused} + 1`, asked_at: Date.now() }).where(eq(followupMails.id, mail.id)),
          e.later
            ? d.update(followups).set({ lease_until: 0 }).where(mine)
            : d.update(followups).set({ lease_until: 0, state: 'ended', ended_why: 'refused', next_at: null }).where(and(mine, eq(followups.state, 'waiting'))),
        ]);
      }
      throw e;
    }
  }

  // What comes next. A payment page opened, or an unsubscribe, while the mail was on its way wins.
  const last = (offer && offer > now ? offer : now + 6 * DAY) - DAY;
  const [step, at]: [Row['step'], number | null] =
    kind === 'last' ? ['last', null] : kind === 'risks' || p.step === 'last' ? ['last', Math.max(last, now + 12 * HOUR)] : ['risks', now + DAY];
  await d.batch([
    d.update(followupMails).set({ sent_at: now }).where(and(eq(followupMails.id, mail.id), isNull(followupMails.sent_at), sql`${unknown ? 0 : 1}`)),
    d
      .update(followups)
      .set({
        lease_until: 0,
        step,
        next_at: sql`CASE WHEN ${followups.next_at} = ${p.next_at} THEN ${at} ELSE ${followups.next_at} END`,
        ...(kind === 'checkout' && { checkout: 'sent' as const }),
        state: sql`CASE WHEN ${at === null ? 1 : 0} AND ${followups.next_at} = ${p.next_at} THEN 'ended' ELSE ${followups.state} END`,
        ended_why: sql`CASE WHEN ${at === null ? 1 : 0} AND ${followups.next_at} = ${p.next_at} THEN 'done' ELSE ${followups.ended_why} END`,
      })
      .where(mine),
  ]);
  return unknown ? 'failed' : 'sent';
}

const RUN = 'followups_run';
export interface LastRun extends FollowupRun {
  at: number;
}

/** The hourly run (/api/cron/followups). Never throws. */
export async function sendDue(env: Partial<Env>): Promise<FollowupRun> {
  const run: FollowupRun = { due: 0, sent: 0, failed: 0 };
  const started = Date.now();
  try {
    const d = db(env);
    if (!d) throw new Error('There is no database.');
    const { on, discount } = await followupSwitches(env, readSettingOrThrow);
    const sender = on ? await getSender(env) : null;
    if (on && !sender) run.error = 'There is no mail key yet.';
    if (sender) {
      const today = Date.UTC(new Date(started).getUTCFullYear(), new Date(started).getUTCMonth(), new Date(started).getUTCDate());
      const [, [{ n }]] = await d.batch([
        d.update(followups).set({ state: 'ended', ended_why: 'late', next_at: null }).where(and(lt(followups.next_at, started - TOO_LATE_MS), lt(followups.lease_until, started))),
        d.select({ n: sql<number>`count(*)` }).from(followupMails).where(gte(followupMails.sent_at, today)),
      ]);
      const room = Math.min(PEOPLE_PER_RUN, MAILS_PER_DAY - n);
      // Taken in one statement, so two runs at the same moment never have the same person.
      const people = room < 1 ? [] : await d
        .update(followups)
        .set({ lease_until: started + LEASE_MS })
        .where(sql`${followups.id} IN (SELECT id FROM followups WHERE next_at <= ${started} AND lease_until < ${started} AND state = 'waiting' ORDER BY next_at LIMIT ${room})`)
        .returning();
      run.due = people.length;
      for (const p of people) {
        if (Date.now() - started > START_MS) break; // the rest is free again when the lease is over
        try {
          const how = await sendNext(env, d, p, sender, discount);
          if (how) run[how]++;
        } catch (err) {
          run.failed++;
          run.error = shortError(err);
          console.error('[followups] a mail did not go out:', run.error);
          if (err instanceof MailError && err.later) {
            await d.update(followups).set({ lease_until: 0 }).where(and(eq(followups.lease_until, p.lease_until), inArray(followups.id, people.map((x) => x.id))));
            break; // the key, the domain or a limit: the others would fail too
          }
        }
      }
    }
  } catch (err) {
    run.error = shortError(err);
    console.error('[followups] the run failed:', run.error);
  }
  await writeSetting(env, RUN, { at: started, ...run } satisfies LastRun);
  return run;
}

export const lastRun = (env: Partial<Env>) => readSetting<LastRun>(env, RUN);
