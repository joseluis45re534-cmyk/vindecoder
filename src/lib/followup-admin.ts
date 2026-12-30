// What /admin/followups shows and does. The rules and the sending are in followups.ts.

import { sql } from 'drizzle-orm';
import { getDb, type Env } from '@/db';
import { siteUrl } from '@/lib/cf';
import { DAY, followupSwitches, lastRun, type EndedWhy, type LastRun } from '@/lib/followups';
import { FOLLOWUP } from '@/lib/followup-terms';
import { carName, followupMail, type FollowupCar, type FollowupKind } from '@/lib/followup-template';
import { senderStatus } from '@/lib/mail';
import { FIRST_CHOICE, planFor } from '@/lib/pricing';
import { SAMPLE_REPORTS } from '@/lib/sample-reports';
import { readSettingOrThrow } from '@/lib/settings';

/** The numbers look back this far, and a sale counts this long after an email. */
export const RESULT_DAYS = 30;
export const SALE_DAYS = 7;
const PEOPLE = 100;
/** The hourly Worker has missed at least one run by then. */
const RUN_LATE_MS = 2.5 * 3_600_000;

export interface FollowupPerson {
  id: string;
  email: string;
  car: string;
  vin: string;
  state: 'waiting' | 'ended';
  why: EndedWhy | null;
  /** The next email, when there is one. */
  next: FollowupKind | null;
  next_at: number | null;
  offer_until: number | null;
  sent: number;
  clicked: number;
  blocked: boolean;
}

export interface Sales {
  count: number;
  cents: number;
}

export interface FollowupOverview {
  on: boolean;
  discount: boolean;
  /** What has to be there before the emails can go out. */
  ready: { key: boolean; webhook: boolean; from: string; run: LastRun | null; runLate: boolean };
  kinds: { kind: FollowupKind; sent: number; clicked: number }[];
  ended: { unsubscribed: number; bounced: number; complained: number };
  waiting: number;
  /** `click`: after they opened a link of ours. `address`: only the address is the same, so they might have bought anyway. */
  sales: { click: Sales; address: Sales };
  people: FollowupPerson[];
}

/** Throws when the database doesn't answer. */
export async function followupOverview(env: Partial<Env>): Promise<FollowupOverview> {
  if (!env.DB) throw new Error('There is no database.');
  const d = getDb(env as Env);
  const now = Date.now();
  const from = now - RESULT_DAYS * DAY;
  const [switches, sender, run, kinds, [totals], sales, people] = await Promise.all([
    followupSwitches(env, readSettingOrThrow),
    senderStatus(env),
    lastRun(env),
    d.all<{ kind: FollowupKind; sent: number; clicked: number }>(
      sql`SELECT kind, count(*) AS sent, count(clicked_at) AS clicked FROM followup_mails WHERE sent_at >= ${from} GROUP BY kind`,
    ),
    d.all<{ waiting: number; unsubscribed: number; bounced: number; complained: number }>(sql`
      SELECT coalesce(sum(state = 'waiting'), 0) AS waiting,
        coalesce(sum(ended_why = 'unsubscribed' AND blocked_at >= ${from}), 0) AS unsubscribed,
        coalesce(sum(ended_why = 'bounced' AND blocked_at >= ${from}), 0) AS bounced,
        coalesce(sum(ended_why = 'complained' AND blocked_at >= ${from}), 0) AS complained
      FROM followups WHERE round_at > 0`), // the others never got one of these emails
    // First payments only: a monthly renewal is no answer to an email. Refunded reports are taken off.
    d.all<{ click: number; cents: number }>(sql`
      SELECT max(m.clicked_at IS NOT NULL AND m.clicked_at <= p.at) AS click, p.amount_cents * (p.reports - p.refunded) / p.reports AS cents
      FROM (SELECT *, strftime('%s', created_at) * 1000 + 999 AS at FROM report_packs WHERE created_at >= datetime(${from} / 1000, 'unixepoch') AND substr(id, 1, 3) = 'cs_') p
      JOIN followups f ON f.email = p.email OR f.bought_order = p.id
      JOIN followup_mails m ON m.followup_id = f.id AND m.sent_at <= p.at AND m.sent_at > p.at - ${SALE_DAYS * DAY}
      GROUP BY p.id`),
    d.all<Omit<FollowupPerson, 'car' | 'blocked'> & { car: string; step: FollowupKind; checkout: string | null; blocked_at: number | null }>(sql`
      SELECT f.id, f.email, f.car, f.vin, f.state, f.ended_why AS why, f.step, f.checkout, f.next_at, f.offer_until, f.blocked_at,
        (SELECT count(sent_at) FROM followup_mails m WHERE m.followup_id = f.id AND m.round_at = f.round_at) AS sent,
        (SELECT count(clicked_at) FROM followup_mails m WHERE m.followup_id = f.id AND m.round_at = f.round_at) AS clicked
      FROM followups f ORDER BY f.round_at DESC LIMIT ${PEOPLE}`),
  ]);
  const sum = (click: number): Sales => {
    const of = sales.filter((s) => s.click === click);
    return { count: of.length, cents: of.reduce((n, s) => n + s.cents, 0) };
  };
  return {
    ...switches,
    ready: { key: Boolean(sender.keyHint), webhook: sender.webhook, from: sender.followupFrom, run, runLate: !run || now - run.at > RUN_LATE_MS },
    kinds: KINDS.map((kind) => kinds.find((k) => k.kind === kind) ?? { kind, sent: 0, clicked: 0 }),
    ended: { unsubscribed: totals.unsubscribed, bounced: totals.bounced, complained: totals.complained },
    waiting: totals.waiting,
    sales: { click: sum(1), address: sum(0) },
    people: people.map(({ step, checkout, blocked_at, car, ...p }) => ({
      ...p,
      car: carName(JSON.parse(car) as FollowupCar) || p.vin || 'none',
      next: p.state === 'waiting' ? (checkout === 'due' ? 'checkout' : step) : null,
      blocked: blocked_at !== null,
    })),
  };
}

/** Why the emails can't be switched on yet, or null. */
export async function notReady(env: Partial<Env>): Promise<string | null> {
  const [sender, run] = [await senderStatus(env), await lastRun(env)];
  if (!sender.keyHint) return 'There is no mail key yet. Add it in Settings → Emails.';
  if (!sender.webhook) return 'The webhook secret is missing. Without it nobody tells us about bounces and spam complaints. Add it in Settings → Emails.';
  if (!run || Date.now() - run.at > RUN_LATE_MS) return 'The hourly run has not come by in the last hours, so nothing would go out.';
  return null;
}

// ---------- Looking at the emails ----------

export const KINDS: FollowupKind[] = ['findings', 'checkout', 'risks', 'last'];

const CARS: Record<string, Partial<FollowupCar>> = {
  damage: { damage: 2, auctions: 1, photos: 12, titles: 3, odometer: 5, recalls: 6 },
  auction: { auctions: 2, photos: 9, titles: 2 },
  recalls: { recalls: 6 },
  none: {},
};
export const isExample = (finding: string): boolean => Object.hasOwn(CARS, finding);

/** One of the emails, about a sample report's car with made-up findings. Marked as a test. */
export function exampleMail(env: Partial<Env>, kind: FollowupKind, finding: string, offer: boolean) {
  const { vin, year, make, model } = SAMPLE_REPORTS.find((s) => s.make === 'Ford') ?? SAMPLE_REPORTS[0];
  const site = siteUrl(env);
  const now = Date.now();
  return followupMail({
    test: true, kind, vin, site, now, askedAt: now - DAY,
    car: { year: String(year), make, model, damage: 0, atAuction: true, auctions: 0, photos: 0, recalls: 0, titles: 0, odometer: 0, ...CARS[finding] },
    reportUrl: `${site}/report/${vin}`,
    unsubscribeUrl: `${site}/unsubscribe`,
    // The email after the payment page names the discount only when they have it already.
    offerUntil: offer ? now + (kind === 'last' ? 1 : FOLLOWUP.offerDays) * DAY : null,
    planId: (offer ? planFor(1, false) : FIRST_CHOICE).id,
  });
}
