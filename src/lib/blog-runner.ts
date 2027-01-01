// The drafting engine for blog automation: used by the scheduled cron route and
// the admin "Run now" button, so their behavior can never diverge.
//
// One call writes one article (4,000+ words take two to five minutes). The
// hourly heartbeat works through the drafts of the current run one at a time,
// then spends what is left of the picture budget.

import { and, desc, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { getDb, type Env } from '@/db';
import { keywords, posts } from '@/db/schema';
import { generatePost } from '@/lib/content-pipeline';
import { isNoCreditError, writerStatus } from '@/lib/ai-writer';
import { fillQueue, queueImages, type FillSummary } from '@/lib/blog-image-queue';
import { loadLibrary } from '@/lib/image-library';
import { AUTO_LEAD_MS, resolveClashes, scheduledPosts, schedulePosts } from '@/lib/blog-calendar';
import { isDue } from '@/lib/blog-schedule';
import { getBlogSchedule, readSettingOrThrow, setBlogSchedule } from '@/lib/settings';
import { isRetiredBlogSlug } from '@/lib/retired-blog-slugs';
import { competingKeywords } from '@/lib/keyword-discovery';

export interface RunResult {
  keyword: string;
  title?: string;
  slug?: string;
  words?: number;
  qualityScore?: number;
  /** "scheduled": on the calendar, live at `publishAt`. */
  status?: 'scheduled' | 'in_review';
  publishAt?: string;
  /** What the quality gate found, when the draft waits for review. */
  notes?: string[];
  error?: string;
  /** The AI account is empty: trying again is pointless until it is topped up. */
  noCredit?: boolean;
}

type Db = ReturnType<typeof getDb>;

// Ensure a unique slug (posts.slug is UNIQUE): base, base-2, base-3, …
export async function uniqueSlug(db: Db, base: string): Promise<string> {
  const root = base || 'post';
  for (let n = 1; n <= 50; n++) {
    const candidate = n === 1 ? root : `${root}-${n}`;
    // Old blog URLs that now redirect elsewhere are reserved.
    if (isRetiredBlogSlug(candidate)) continue;
    const exists = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, candidate)).limit(1);
    if (!exists.length) return candidate;
  }
  return `${root}-${crypto.randomUUID().slice(0, 6)}`;
}

// While a keyword is being written, its post_id holds "claim:<start time>".
const CLAIM = 'claim:';
const CLAIM_MS = 20 * 60_000;

/**
 * Take the best queued keyword (DataForSEO score first, then oldest) in one
 * statement, so two runs can never write the same article. A claim left behind
 * by a run that died is released after 20 minutes.
 */
async function claimKeyword(db: Db): Promise<typeof keywords.$inferSelect | null> {
  const now = Date.now();
  const stale = CLAIM + new Date(now - CLAIM_MS).toISOString();
  await db
    .update(keywords)
    .set({ status: 'queued', post_id: null })
    .where(and(eq(keywords.status, 'drafting'), or(isNull(keywords.post_id), lt(keywords.post_id, stale))));
  const best = db
    .select({ id: keywords.id })
    .from(keywords)
    .where(eq(keywords.status, 'queued'))
    .orderBy(desc(keywords.priority), keywords.created_at)
    .limit(1);
  const [kw] = await db
    .update(keywords)
    .set({ status: 'drafting', post_id: CLAIM + new Date(now).toISOString() })
    .where(eq(keywords.id, sql`(${best})`))
    .returning();
  return kw || null;
}

/** Skip the queued keywords that would compete with a page, a post or each other. */
async function weedQueue(db: Db): Promise<void> {
  const queue = await db
    .select({ id: keywords.id, term: keywords.term, source: keywords.source })
    .from(keywords)
    .where(eq(keywords.status, 'queued'))
    .orderBy(desc(keywords.priority), keywords.created_at);
  if (!queue.length) return;
  const written = await db.select({ keyword: posts.keyword }).from(posts);
  const out = competingKeywords(queue, written.map((p) => p.keyword));
  if (!out.length) return;
  // D1 takes at most 100 values in one query.
  for (let i = 0; i < out.length; i += 90) {
    const ids = out.slice(i, i + 90).map((k) => k.id);
    await db.update(keywords).set({ status: 'skipped' }).where(and(inArray(keywords.id, ids), eq(keywords.status, 'queued')));
  }
  console.log(`Skipped ${out.length} keyword(s) that a page or post already answers: ${out.slice(0, 20).map((k) => `"${k.term}"`).join(', ')}`);
}

/**
 * Write the next article from the keyword backlog. It goes on the publishing
 * calendar when auto-publish is on and it clears the quality threshold, else it
 * waits "in review". Its picture briefs are queued (see blog-image-queue.ts).
 * Null when no keyword is queued. Throws only on missing prerequisites.
 */
export async function draftNext(env: Partial<Env>): Promise<RunResult | null> {
  const writer = writerStatus(env);
  if (!writer.configured) throw new Error(writer.problem || 'Blog-writing AI is not configured');
  if (!env.DB) throw new Error('D1 not bound');

  const db = getDb(env as { DB: D1Database });
  const sched = await getBlogSchedule(env, readSettingOrThrow); // never publish by the defaults
  await weedQueue(db);
  const kw = await claimKeyword(db);
  if (!kw) return null;

  try {
    const draft = await generatePost(env, kw.term, kw.intent || 'informational', await loadLibrary(env));
    const slug = await uniqueSlug(db, draft.slug);
    const id = crypto.randomUUID();
    await db.insert(posts).values({
      id,
      slug,
      title: draft.title,
      description: draft.description,
      keyword: kw.term,
      body: draft.body,
      status: 'in_review',
      ai_assisted: true,
      quality_score: draft.qualityScore,
    });
    await db.update(keywords).set({ status: 'done', post_id: id }).where(eq(keywords.id, kw.id));
    await queueImages(env, id, draft.images);

    const result: RunResult = { keyword: kw.term, title: draft.title, slug, words: draft.words, qualityScore: draft.qualityScore, status: 'in_review' };
    if (!sched.autoPublish || draft.qualityScore < sched.minQualityToPublish) return { ...result, notes: draft.qualityNotes };
    await schedulePosts(db, sched, [id], { leadMs: AUTO_LEAD_MS });
    await resolveClashes(db, sched);
    const publishAt = (await scheduledPosts(db)).find((p) => p.id === id)?.at;
    return { ...result, status: 'scheduled', publishAt };
  } catch (err) {
    // Back in the queue, so the keyword is tried again in a later run.
    await db.update(keywords).set({ status: 'queued', post_id: null }).where(and(eq(keywords.id, kw.id), eq(keywords.status, 'drafting')));
    const message = String(err instanceof Error ? err.message : err);
    console.error(`Blog draft failed for "${kw.term}" (${writer.label}): ${message}`);
    return { keyword: kw.term, error: message, noCredit: isNoCreditError(message) };
  }
}

export interface HeartbeatSummary {
  ok: true;
  /** A new writing run started with this call. */
  started: boolean;
  draft: RunResult | null;
  /** Drafts of the current run still to write (one per heartbeat). */
  pending: number;
  pictures: FillSummary;
}

/**
 * What the hourly cron does: start a writing run when the schedule says so,
 * write one draft of the current run, then add pictures to posts that miss some.
 * `force` starts a run right now, even when the schedule is off.
 */
export async function heartbeat(env: Partial<Env>, opts: { force?: boolean; posts?: number } = {}): Promise<HeartbeatSummary> {
  const sched = await getBlogSchedule(env);
  const wait = sched.mode === 'on_trigger' && sched.pending > 0; // finish the current run first
  const started = Boolean(opts.force) || (isDue(sched) && !wait);
  let pending = started ? sched.qtyPerRun : sched.enabled ? sched.pending : 0;
  let draft: RunResult | null = null;
  if (started) await setBlogSchedule(env, { pending, lastRunAt: new Date().toISOString() });

  if (pending > 0 && writerStatus(env).configured) {
    // Counted before the work, so a draft that keeps failing costs one try, not one per hour.
    pending--;
    await setBlogSchedule(env, { pending });
    draft = await draftNext(env);
    if (!draft || draft.noCredit) {
      pending = 0;
      await setBlogSchedule(env, { pending });
    }
  }

  let pictures: FillSummary = { drawn: 0, reused: 0, waiting: 0, notes: [] };
  try {
    pictures = await fillQueue(env, { draws: 2, posts: opts.posts });
  } catch (err) {
    console.error('Filling the picture queue failed:', err);
    pictures.notes.push(String(err instanceof Error ? err.message : err));
  }
  return { ok: true, started, draft, pending, pictures };
}
