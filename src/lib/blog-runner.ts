// The shared batch engine for blog automation — used by both the scheduled cron
// route and the admin "Run now" button so their behavior can never diverge.

import { eq, desc } from 'drizzle-orm';
import { getDb, type Env } from '@/db';
import { keywords, posts } from '@/db/schema';
import { generatePost } from '@/lib/content-pipeline';
import { writerStatus } from '@/lib/ai-writer';
import { illustrateDraft } from '@/lib/blog-images';
import { loadLibrary } from '@/lib/image-library';
import { getBlogSchedule, setBlogSchedule } from '@/lib/settings';
import { isRetiredBlogSlug } from '@/lib/retired-blog-slugs';

export interface RunResult {
  keyword: string;
  slug?: string;
  qualityScore?: number;
  status?: 'published' | 'in_review';
  /** Illustrations placed in the post (cover included). */
  images?: number;
  /** How many of them came from the library instead of being drawn. */
  imagesReused?: number;
  /** Why an image is missing — the post is saved either way. */
  imageErrors?: string[];
  error?: string;
}

export interface BatchSummary {
  generated: number;
  published: number;
  inReview: number;
  skipped: boolean;
  results: RunResult[];
}

const MAX_QTY = 10;

type Db = ReturnType<typeof getDb>;

// Ensure a unique slug (posts.slug is UNIQUE): base, base-2, base-3, …
export async function uniqueSlug(db: Db, base: string): Promise<string> {
  const root = base || 'post';
  for (let n = 1; n <= 50; n++) {
    const candidate = n === 1 ? root : `${root}-${n}`;
    // Old blog URLs that now redirect elsewhere are reserved.
    if (isRetiredBlogSlug(candidate)) continue;
    const exists = await db.select().from(posts).where(eq(posts.slug, candidate)).limit(1);
    if (!exists.length) return candidate;
  }
  return `${root}-${crypto.randomUUID().slice(0, 6)}`;
}

/**
 * Generate up to `qty` posts from the queued-keyword backlog, publishing those
 * that clear the quality threshold (per the saved schedule) and holding the rest
 * for review. Stamps `lastRunAt`. Throws only on missing prerequisites.
 */
export async function runBatch(env: Partial<Env>, opts: { qty?: number; force?: boolean } = {}): Promise<BatchSummary> {
  const writer = writerStatus(env);
  if (!writer.configured) throw new Error(writer.problem || 'Blog-writing AI is not configured');
  if (!env.DB) throw new Error('D1 not bound');

  const db = getDb(env as { DB: D1Database });
  const sched = await getBlogSchedule(env);
  const qty = Math.max(1, Math.min(opts.qty ?? sched.qtyPerRun ?? 1, MAX_QTY));

  // Draft the highest-opportunity terms first (priority = DataForSEO score;
  // manual keywords default to 0, then fall back to oldest-first).
  const queued = await db
    .select()
    .from(keywords)
    .where(eq(keywords.status, 'queued'))
    .orderBy(desc(keywords.priority), keywords.created_at)
    .limit(qty);

  const results: RunResult[] = [];
  let published = 0;
  let inReview = 0;

  for (const kw of queued) {
    await db.update(keywords).set({ status: 'drafting' }).where(eq(keywords.id, kw.id));
    try {
      // Reloaded per post, so the second post of a run can reuse the first one's images.
      const library = await loadLibrary(env);
      const draft = await generatePost(env, kw.term, kw.intent || 'informational', library);
      // Images never block a post: on failure it is saved without them.
      const art = await illustrateDraft(env, { body: draft.body, plans: draft.images, baseName: draft.slug, library });
      const slug = await uniqueSlug(db, draft.slug);
      const shouldPublish = sched.autoPublish && draft.qualityScore >= sched.minQualityToPublish;
      const status: 'published' | 'in_review' = shouldPublish ? 'published' : 'in_review';
      const id = crypto.randomUUID();

      await db.insert(posts).values({
        id,
        slug,
        title: draft.title,
        description: draft.description,
        keyword: kw.term,
        body: art.body,
        cover_image: art.coverImage,
        status,
        ai_assisted: true,
        quality_score: draft.qualityScore,
        published_at: shouldPublish ? new Date().toISOString() : null,
      });
      await db.update(keywords).set({ status: 'done', post_id: id }).where(eq(keywords.id, kw.id));

      if (shouldPublish) published++;
      else inReview++;
      results.push({
        keyword: kw.term,
        slug,
        qualityScore: draft.qualityScore,
        status,
        images: art.images.length,
        imagesReused: art.images.filter((i) => i.reused).length,
        ...(art.errors.length ? { imageErrors: art.errors } : {}),
      });
    } catch (err) {
      // Re-queue so the keyword is retried next run.
      await db.update(keywords).set({ status: 'queued' }).where(eq(keywords.id, kw.id));
      const message = String(err instanceof Error ? err.message : err);
      console.error(`Blog draft failed for "${kw.term}" (${writer.label}): ${message}`);
      results.push({ keyword: kw.term, error: message });
    }
  }

  await setBlogSchedule(env, { lastRunAt: new Date().toISOString() });

  return {
    generated: results.filter((r) => !r.error).length,
    published,
    inReview,
    skipped: queued.length === 0,
    results,
  };
}
