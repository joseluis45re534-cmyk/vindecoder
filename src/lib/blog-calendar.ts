// The publishing calendar: which finished post goes live when.
//
// A scheduled post is simply a `published` row whose published_at is in the
// future. The public pages hide it until that moment (blog-posts.ts), so nothing
// has to run on the minute and a post can't be missed because a cron didn't fire.

import { and, asc, eq, gt } from 'drizzle-orm';
import type { getDb } from '@/db';
import { posts } from '@/db/schema';
import { nextSlots, type BlogSchedule } from '@/lib/blog-schedule';

type Db = ReturnType<typeof getDb>;
type Pace = Pick<BlogSchedule, 'timeOfDay' | 'postsPerDay' | 'timezone'>;

/** Automatic drafts keep this much distance: time to add pictures and to look them over. */
export const AUTO_LEAD_MS = 12 * 3600_000;

export interface Slot {
  id: string;
  at: string;
}

/** Posts waiting for their publishing time, soonest first. */
export async function scheduledPosts(db: Db, now = new Date()): Promise<Slot[]> {
  const rows = await db
    .select({ id: posts.id, at: posts.published_at })
    .from(posts)
    .where(and(eq(posts.status, 'published'), gt(posts.published_at, now.toISOString())))
    .orderBy(asc(posts.published_at), asc(posts.id));
  return rows.map((r) => ({ id: r.id, at: r.at || '' }));
}

async function saveSlots(db: Db, slots: Slot[], extra: { reviewed_by?: string } = {}): Promise<void> {
  // One D1 call per 50 posts (the Free plan allows 50 queries per request).
  for (let i = 0; i < slots.length; i += 50) {
    const updates = slots
      .slice(i, i + 50)
      .map((s) => db.update(posts).set({ status: 'published', published_at: s.at, ...extra }).where(eq(posts.id, s.id)));
    await db.batch(updates as [(typeof updates)[0], ...typeof updates]);
  }
}

/**
 * Give posts the next free publishing times, in the order of `ids`. Posts that
 * were already on the calendar move to their new place.
 */
export async function schedulePosts(
  db: Db,
  pace: Pace,
  ids: string[],
  opts: { leadMs?: number; reviewedBy?: string } = {},
): Promise<Slot[]> {
  const now = new Date();
  const moving = new Set(ids);
  const taken = (await scheduledPosts(db, now)).filter((p) => !moving.has(p.id)).map((p) => p.at);
  const times = nextSlots(pace, ids.length, taken, new Date(now.getTime() + (opts.leadMs ?? 0)));
  const slots = ids.map((id, i) => ({ id, at: times[i] }));
  await saveSlots(db, slots, opts.reviewedBy ? { reviewed_by: opts.reviewedBy } : {});
  return slots;
}

/** Re-lay the whole calendar in its current order: after the pace changed, or to close gaps. */
export async function relayCalendar(db: Db, pace: Pace): Promise<Slot[]> {
  const now = new Date();
  const current = await scheduledPosts(db, now);
  const times = nextSlots(pace, current.length, [], now);
  const slots = current.map((p, i) => ({ id: p.id, at: times[i] }));
  await saveSlots(db, slots.filter((s, i) => s.at !== current[i].at));
  return slots;
}

/**
 * Two runs finishing together can pick the same time. The first (by id) keeps
 * it, the others move to the next free one; every caller computes the same
 * answer, so doing this twice is harmless.
 */
export async function resolveClashes(db: Db, pace: Pace): Promise<void> {
  const now = new Date();
  const used = new Set<string>();
  const clashing = (await scheduledPosts(db, now)).filter((p) => {
    if (!used.has(p.at)) {
      used.add(p.at);
      return false;
    }
    return true;
  });
  if (!clashing.length) return;
  const times = nextSlots(pace, clashing.length, used, new Date(now.getTime() + AUTO_LEAD_MS));
  await saveSlots(db, clashing.map((p, i) => ({ id: p.id, at: times[i] })));
}
