// Public blog data — our own posts from the D1 `posts` table, written by the
// in-house pipeline (DataForSEO keywords -> content-pipeline.ts drafts ->
// blog-runner.ts / admin review). /blog, /blog/[slug], sitemap.ts, llms.txt and
// llms-full.txt all read from here, so they can never disagree.

import { desc, eq } from 'drizzle-orm';
import { getEnv } from '@/lib/cf';
import { getDb } from '@/db';
import { posts } from '@/db/schema';
import { excerpt, readingMinutes } from '@/lib/markdown';
import { isBlogImageUrl } from '@/lib/blog-images';

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  keyword: string | null;
  body: string; // Markdown
  coverImage: string | null;
  author: string;
  aiAssisted: boolean;
  reviewedBy: string | null;
  publishedAt: string; // ISO
  updatedAt: string; // ISO
  excerpt: string;
  readingMinutes: number;
}

type Row = typeof posts.$inferSelect;

/** D1 stores either ISO strings or SQLite "YYYY-MM-DD HH:MM:SS" (UTC). */
function iso(s: string | null | undefined): string | null {
  if (!s) return null;
  const t = Date.parse(s.includes('T') ? s : `${s.replace(' ', 'T')}Z`);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

function toPost(r: Row): BlogPost | null {
  const publishedAt = iso(r.published_at) ?? iso(r.created_at);
  if (!publishedAt) return null;
  return {
    slug: r.slug,
    title: r.title,
    description: r.description || excerpt(r.body, 155),
    keyword: r.keyword ?? null,
    body: r.body,
    // Our own stored illustration (/blog-img/…) or an absolute https URL.
    coverImage: r.cover_image && (/^https:\/\//.test(r.cover_image) || isBlogImageUrl(r.cover_image)) ? r.cover_image : null,
    author: r.author || 'CarVinLookup Editorial',
    aiAssisted: r.ai_assisted !== false,
    reviewedBy: r.reviewed_by ?? null,
    publishedAt,
    updatedAt: iso(r.updated_at) ?? publishedAt,
    excerpt: excerpt(r.body),
    readingMinutes: readingMinutes(r.body),
  };
}

/** Live = status "published" with a publish time that is not in the future. */
const isLive = (p: BlogPost) => Date.parse(p.publishedAt) <= Date.now();

/**
 * Every live post, newest first. `ok` is false when the database isn't
 * reachable (e.g. local dev without D1) — callers must not treat that as
 * "the blog is empty" (no noindex flip, no empty sitemap section on an outage).
 */
export async function listPublishedPosts(): Promise<{ posts: BlogPost[]; ok: boolean }> {
  try {
    const env = await getEnv();
    if (!env.DB) return { posts: [], ok: false };
    const db = getDb(env as { DB: D1Database });
    const rows = await db.select().from(posts).where(eq(posts.status, 'published')).orderBy(desc(posts.published_at)).limit(1000);
    const list = rows
      .map(toPost)
      .filter((p): p is BlogPost => p !== null && isLive(p))
      .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1));
    return { posts: list, ok: true };
  } catch (err) {
    console.error('[blog] listing posts failed:', (err as Error).message);
    return { posts: [], ok: false };
  }
}

/** One live post by slug; null if it doesn't exist or isn't published. Throws if D1 is unreachable. */
export async function getPublishedPost(slug: string): Promise<BlogPost | null> {
  const env = await getEnv();
  if (!env.DB) throw new Error('D1 not bound');
  const db = getDb(env as { DB: D1Database });
  const [row] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1);
  if (!row || row.status !== 'published') return null;
  const p = toPost(row);
  return p && isLive(p) ? p : null;
}
