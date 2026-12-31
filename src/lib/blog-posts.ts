// Public blog data — our own posts from the D1 `posts` table, written by the
// in-house pipeline (DataForSEO keywords -> content-pipeline.ts drafts ->
// blog-runner.ts / admin review). /blog, /blog/[slug], sitemap.ts, llms.txt and
// llms-full.txt all read from here, so they can never disagree.

import { and, desc, eq, isNull, lte, or, sql } from 'drizzle-orm';
import { getEnv } from '@/lib/cf';
import { getDb } from '@/db';
import { posts } from '@/db/schema';
import { excerpt, minutesToRead } from '@/lib/markdown';
import { isBlogImageUrl } from '@/lib/blog-images';
import { pageByWords, POSTS_FOR_PAGE } from '@/lib/post-links';

/** A post without its text: what the index, "Read next", the sitemap and llms.txt need. */
export interface BlogSummary {
  slug: string;
  title: string;
  description: string;
  keyword: string | null;
  coverImage: string | null;
  publishedAt: string; // ISO
  updatedAt: string; // ISO, never before publishedAt
  readingMinutes: number;
}

export interface BlogPost extends BlogSummary {
  body: string; // Markdown
  author: string;
  aiAssisted: boolean;
  reviewedBy: string | null;
}

/** D1 stores either ISO strings or SQLite "YYYY-MM-DD HH:MM:SS" (UTC). */
function iso(s: string | null | undefined): string | null {
  if (!s) return null;
  const t = Date.parse(s.includes('T') ? s : `${s.replace(' ', 'T')}Z`);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

type Row = Pick<
  typeof posts.$inferSelect,
  'slug' | 'title' | 'description' | 'keyword' | 'cover_image' | 'published_at' | 'created_at' | 'updated_at'
>;

function toSummary(r: Row, opening: string, spaces: number): BlogSummary | null {
  const publishedAt = iso(r.published_at) ?? iso(r.created_at);
  if (!publishedAt) return null;
  const updatedAt = iso(r.updated_at);
  return {
    slug: r.slug,
    title: r.title,
    description: r.description || excerpt(opening, 155),
    keyword: r.keyword ?? null,
    // Our own stored illustration (/blog-img/…) or an absolute https URL.
    coverImage: r.cover_image && (/^https:\/\//.test(r.cover_image) || isBlogImageUrl(r.cover_image)) ? r.cover_image : null,
    publishedAt,
    // A scheduled post was last saved before it went live.
    updatedAt: updatedAt && updatedAt > publishedAt ? updatedAt : publishedAt,
    readingMinutes: minutesToRead(spaces),
  };
}

/** Live = status "published" with a publish time that is not in the future (scheduled posts wait). */
const isLive = (p: BlogSummary) => Date.parse(p.publishedAt) <= Date.now();

/**
 * Every live post, newest first, without the article text (4,000 words each).
 * `ok` is false when the database isn't reachable (e.g. local dev without D1):
 * callers must not treat that as "the blog is empty" (no noindex flip, no empty
 * sitemap section on an outage).
 */
export async function listPublishedPosts(): Promise<{ posts: BlogSummary[]; ok: boolean }> {
  try {
    const env = await getEnv();
    if (!env.DB) return { posts: [], ok: false };
    const db = getDb(env as { DB: D1Database });
    const rows = await db
      .select({
        slug: posts.slug,
        title: posts.title,
        description: posts.description,
        keyword: posts.keyword,
        cover_image: posts.cover_image,
        published_at: posts.published_at,
        created_at: posts.created_at,
        updated_at: posts.updated_at,
        opening: sql<string>`CASE WHEN coalesce(${posts.description}, '') = '' THEN substr(${posts.body}, 1, 3000) ELSE '' END`,
        spaces: sql<number>`length(${posts.body}) - length(replace(${posts.body}, ' ', ''))`,
      })
      .from(posts)
      .where(and(eq(posts.status, 'published'), or(isNull(posts.published_at), lte(posts.published_at, new Date().toISOString()))))
      .orderBy(desc(posts.published_at))
      .limit(5000);
    const list = rows
      .map((r) => toSummary(r, r.opening, r.spaces))
      .filter((p): p is BlogSummary => p !== null && isLive(p))
      .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1));
    return { posts: list, ok: true };
  } catch (err) {
    console.error('[blog] listing posts failed:', (err as Error).message);
    return { posts: [], ok: false };
  }
}

const MAX_UNLISTED = 4; // posts a page shows on top of its hand-picked ones

/**
 * The live posts a page points to: the ones post-links.ts lists for it, in that order, then the newest that no list names
 * and that belong here by the words in their address. An empty list when D1 is unreachable: these links are an extra on
 * the page that asks.
 */
export async function postsForPage(path: string): Promise<{ slug: string; title: string }[]> {
  if (!POSTS_FOR_PAGE[path]) return [];
  try {
    const env = await getEnv();
    if (!env.DB) return [];
    const rows = await getDb(env as { DB: D1Database })
      .select({ slug: posts.slug, title: posts.title })
      .from(posts)
      .where(and(eq(posts.status, 'published'), or(isNull(posts.published_at), lte(posts.published_at, new Date().toISOString()))))
      .orderBy(desc(posts.published_at))
      .limit(5000);
    const picked = POSTS_FOR_PAGE[path].flatMap((s) => rows.find((r) => r.slug === s) ?? []);
    return [...picked, ...rows.filter((r) => pageByWords(r.slug) === path).slice(0, MAX_UNLISTED)];
  } catch (err) {
    console.error('[blog] related posts failed:', (err as Error).message);
    return [];
  }
}

const COMMON = new Set('the and for with from that this what when where which how can you your its are was car cars vehicle used buy buying check get does guide every'.split(' '));
const topicWords = (p: Pick<BlogSummary, 'title' | 'keyword'>) =>
  new Set(
    `${p.keyword || ''} ${p.title}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !COMMON.has(w))
      .map((w) => w.replace(/s$/, '')),
  );

/** The posts closest in topic to this one; the newest fill up what is missing. */
export function relatedPosts(post: BlogSummary, list: BlogSummary[], max = 3): BlogSummary[] {
  const want = topicWords(post);
  return list
    .filter((p) => p.slug !== post.slug)
    .map((p, n) => ({ p, n, score: [...topicWords(p)].filter((w) => want.has(w)).length }))
    .sort((a, b) => b.score - a.score || a.n - b.n)
    .slice(0, max)
    .map((x) => x.p);
}

/** One live post by slug; null if it doesn't exist or isn't published. Throws if D1 is unreachable. */
export async function getPublishedPost(slug: string): Promise<BlogPost | null> {
  const env = await getEnv();
  if (!env.DB) throw new Error('D1 not bound');
  const db = getDb(env as { DB: D1Database });
  const [row] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1);
  if (!row || row.status !== 'published') return null;
  const p = toSummary(row, row.body, row.body.split(' ').length - 1);
  if (!p || !isLive(p)) return null;
  return {
    ...p,
    body: row.body,
    author: row.author || 'CarVinLookup Editorial',
    aiAssisted: row.ai_assisted !== false,
    reviewedBy: row.reviewed_by ?? null,
  };
}
