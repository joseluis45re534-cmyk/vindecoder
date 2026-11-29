import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/db';
import { posts } from '@/db/schema';

export const runtime = 'edge';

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
