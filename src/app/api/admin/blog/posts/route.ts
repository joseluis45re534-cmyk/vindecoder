import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/db';
import { keywords, posts } from '@/db/schema';
import { uniqueSlug } from '@/lib/blog-runner';
import {
  BLOG_IMAGE_URL_RE,
  IMAGE_PATH,
  IMAGES_PER_POST,
  hasBlogImages,
  illustrateDraft,
  imagesStatus,
  isBlogImageUrl,
  stripBlogImages,
} from '@/lib/blog-images';
import { loadLibrary, setReusable } from '@/lib/image-library';
import { planImages } from '@/lib/content-pipeline';
import { writerStatus } from '@/lib/ai-writer';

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
    coverImage?: string | null;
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
    // Only our own stored illustrations (/blog-img/…) are accepted as a cover.
    cover_image: typeof b.coverImage === 'string' && isBlogImageUrl(b.coverImage) ? b.coverImage : null,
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
// recorded in reviewed_by), unpublish (back to "in review"), delete, or
// images (illustrate a post that has none yet; with replace: true, swap the
// pictures it has for a fresh set and keep the old ones out of future posts).
export async function PATCH(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: 'D1 database not bound.' }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { id?: string; action?: string; replace?: boolean };
  if (!body.id || !['publish', 'unpublish', 'delete', 'images'].includes(body.action || '')) {
    return NextResponse.json({ error: 'id and action (publish | unpublish | delete | images) are required' }, { status: 400 });
  }

  const db = getDb(env as { DB: D1Database });
  const [post] = await db.select().from(posts).where(eq(posts.id, body.id)).limit(1);
  if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 });

  const now = new Date().toISOString();
  if (body.action === 'images') {
    const replacing = hasBlogImages(post.body, post.cover_image);
    if (replacing && !body.replace) {
      return NextResponse.json({ error: 'This post already has images.' }, { status: 409 });
    }
    const img = imagesStatus(env);
    if (!img.configured) return NextResponse.json({ error: img.problem }, { status: 503 });
    const writer = writerStatus(env);
    if (!writer.configured) return NextResponse.json({ error: writer.problem }, { status: 503 });
    try {
      const old = new Set([...post.body.matchAll(BLOG_IMAGE_URL_RE)].map((m) => m[1]));
      if (post.cover_image?.startsWith(IMAGE_PATH)) old.add(post.cover_image.slice(IMAGE_PATH.length));
      const text = replacing ? stripBlogImages(post.body) : post.body;
      const library = (await loadLibrary(env)).filter((i) => !old.has(i.file));
      const plans = await planImages(env, post.title, text, library);
      const art = await illustrateDraft(env, { body: text, plans, baseName: post.slug, library });
      if (replacing && art.images.length < IMAGES_PER_POST) {
        return NextResponse.json(
          {
            error: `Only ${art.images.length} of ${IMAGES_PER_POST} new images worked, so the post keeps its current ones. Any new picture is saved in the library for next time. ${art.errors.join(' | ')}`.trim(),
          },
          { status: 502 }
        );
      }
      if (!art.images.length) {
        return NextResponse.json({ error: `No image was created. ${art.errors.join(' | ')}`.trim() }, { status: 502 });
      }
      await db.update(posts).set({ body: art.body, cover_image: art.coverImage, updated_at: now }).where(eq(posts.id, post.id));
      // The admin rejected these pictures: don't offer them to other posts.
      await Promise.allSettled([...old].map((f) => setReusable(env, f, false)));
      return NextResponse.json({
        ok: true,
        slug: post.slug,
        images: art.images.length,
        imagesReused: art.images.filter((i) => i.reused).length,
        imageErrors: art.errors,
      });
    } catch (err) {
      return NextResponse.json({ error: String(err instanceof Error ? err.message : err) }, { status: 500 });
    }
  }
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
