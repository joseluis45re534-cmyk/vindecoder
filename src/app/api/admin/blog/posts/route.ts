import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/db';
import { keywords, posts } from '@/db/schema';
import { uniqueSlug } from '@/lib/blog-runner';

export const runtime = 'edge';

// Save a draft from the admin content studio as a post: "in review" by default,
// or published right away when the admin chooses (a human approved it).
export async function POST(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: 'D1 database not bound.' }, { status: 503 });

  const b = (await request.json().catch(() => ({}))) as {
    title?: string;
    slug?: string;
    description?: string;
    keyword?: string;
    body?: string;
    qualityScore?: number;
    publish?: boolean;
  };
  const title = (b.title || '').trim().slice(0, 200);
  const body = (b.body || '').trim();
  if (!title || body.length < 200) return NextResponse.json({ error: 'A title and a full article body are required.' }, { status: 400 });

  const db = getDb(env as { DB: D1Database });
  const base = (b.slug || title)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s-]+/g, '-')
    .slice(0, 70);
  const slug = await uniqueSlug(db, base);
  const now = new Date().toISOString();
  const publish = b.publish === true;
  const keyword = (b.keyword || '').trim() || null;
  const id = crypto.randomUUID();
  await db.insert(posts).values({
    id,
    slug,
    title,
    description: (b.description || '').trim().slice(0, 300) || null,
    keyword,
    body,
    status: publish ? 'published' : 'in_review',
    ai_assisted: true,
    quality_score: typeof b.qualityScore === 'number' ? b.qualityScore : null,
    reviewed_by: publish ? 'CarVinLookup editor' : null,
    published_at: publish ? now : null,
    updated_at: now,
  });
  // A studio draft for a backlog keyword closes that keyword out.
  if (keyword) await db.update(keywords).set({ status: 'done', post_id: id }).where(eq(keywords.term, keyword));
  return NextResponse.json({ ok: true, id, slug, status: publish ? 'published' : 'in_review' });
}

// Editorial actions on a post from /admin/blog: publish (a human approved it —
// recorded in reviewed_by), unpublish (back to "in review"), or delete.
export async function PATCH(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: 'D1 database not bound.' }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { id?: string; action?: string };
  if (!body.id || !['publish', 'unpublish', 'delete'].includes(body.action || '')) {
    return NextResponse.json({ error: 'id and action (publish | unpublish | delete) are required' }, { status: 400 });
  }

  const db = getDb(env as { DB: D1Database });
  const [post] = await db.select().from(posts).where(eq(posts.id, body.id)).limit(1);
  if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });

  const now = new Date().toISOString();
  if (body.action === 'delete') {
    await db.delete(posts).where(eq(posts.id, post.id));
    return NextResponse.json({ ok: true, deleted: post.slug });
  }
  if (body.action === 'publish') {
    await db
      .update(posts)
      .set({ status: 'published', published_at: post.published_at || now, reviewed_by: 'CarVinLookup editor', updated_at: now })
      .where(eq(posts.id, post.id));
    return NextResponse.json({ ok: true, status: 'published', slug: post.slug });
  }
  await db.update(posts).set({ status: 'in_review', updated_at: now }).where(eq(posts.id, post.id));
  return NextResponse.json({ ok: true, status: 'in_review', slug: post.slug });
}
