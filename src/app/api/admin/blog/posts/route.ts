import { NextResponse } from 'next/server';
import { eq, inArray } from 'drizzle-orm';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { getDb, type Env } from '@/db';
import { keywords, posts } from '@/db/schema';
import { uniqueSlug } from '@/lib/blog-runner';
import { schedulePosts } from '@/lib/blog-calendar';
import { addNeurons, queueImages, queuedImages } from '@/lib/blog-image-queue';
import {
  BLOG_IMAGE_URL_RE,
  IMAGE_PATH,
  IMAGES_PER_POST,
  hasBlogImages,
  illustrateDraft,
  imagesStatus,
  isBlogImageUrl,
  neuronsPerImage,
  stripBlogImages,
  toImagePlans,
} from '@/lib/blog-images';
import { loadLibrary, setReusable } from '@/lib/image-library';
import { planImages, slugify } from '@/lib/content-pipeline';
import { scoreQuality } from '@/lib/article-quality';
import { getBlogSchedule } from '@/lib/settings';
import { longJson } from '@/lib/long-response';
import { writerStatus } from '@/lib/ai-writer';

export const runtime = 'edge';

const EDITOR = 'CarVinLookup editor';
/** Most posts one "schedule" call accepts. */
const MAX_IDS = 200;

type Db = ReturnType<typeof getDb>;
type Post = typeof posts.$inferSelect;

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Save a draft from the admin content studio as a post: "in review" by default,
// or published right away when the admin chooses (a human approved it). Picture
// briefs that were not drawn yet (`images`) wait in the picture queue.
export async function POST(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return bad('Unauthorized', 401);
  if (!env.DB) return bad('D1 database not bound.', 503);

  const b = (await request.json().catch(() => ({}))) as {
    title?: string;
    slug?: string;
    description?: string;
    keyword?: string;
    body?: string;
    qualityScore?: number;
    coverImage?: string | null;
    images?: unknown;
    publish?: boolean;
  };
  const title = (b.title || '').trim().slice(0, 200);
  const body = (b.body || '').trim();
  if (!title || body.length < 200) return bad('A title and a full article body are required.');

  const db = getDb(env as { DB: D1Database });
  const slug = await uniqueSlug(db, slugify(b.slug || title));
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
    reviewed_by: publish ? EDITOR : null,
    published_at: publish ? now : null,
    updated_at: now,
  });
  await queueImages(env, id, toImagePlans(b.images));
  // A studio draft for a backlog keyword closes that keyword out.
  if (keyword) await db.update(keywords).set({ status: 'done', post_id: id }).where(eq(keywords.term, keyword));
  return NextResponse.json({ ok: true, id, slug, status: publish ? 'published' : 'in_review' });
}

// Editorial actions from /admin/blog:
//   publish    live now (a human approved it: recorded in reviewed_by)
//   schedule   `ids`, in order, get the next free publishing times; `reviewed`
//              says a person read them, and only then is that recorded
//   unpublish  back to "in review", off the calendar
//   edit       title, description and/or body; the quality score is redone
//   images     the pictures this post still misses; with replace: true a fresh
//              set, keeping the old ones out of future posts
//   delete     for good
export async function PATCH(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return bad('Unauthorized', 401);
  if (!env.DB) return bad('D1 database not bound.', 503);
  const db = getDb(env as { DB: D1Database });

  const b = (await request.json().catch(() => ({}))) as {
    id?: string;
    ids?: string[];
    action?: string;
    replace?: boolean;
    reviewed?: boolean;
    title?: string;
    description?: string;
    body?: string;
  };

  if (b.action === 'schedule') {
    const ids = [...new Set((Array.isArray(b.ids) ? b.ids : [b.id]).filter((x): x is string => typeof x === 'string' && x.length > 0))];
    if (!ids.length || ids.length > MAX_IDS) return bad(`Send between 1 and ${MAX_IDS} post ids.`);
    const found = new Map<string, Pick<Post, 'status' | 'published_at'>>();
    for (let i = 0; i < ids.length; i += 90) {
      const rows = await db
        .select({ id: posts.id, status: posts.status, published_at: posts.published_at })
        .from(posts)
        .where(inArray(posts.id, ids.slice(i, i + 90)));
      for (const r of rows) found.set(r.id, r);
    }
    const now = new Date().toISOString();
    if (ids.some((id) => !found.has(id))) return bad('Post not found', 404);
    if (ids.some((id) => found.get(id)!.status === 'published' && (found.get(id)!.published_at || '') <= now)) {
      return bad('A post that is already live cannot be scheduled. Unpublish it first.', 409);
    }
    const slots = await schedulePosts(db, await getBlogSchedule(env), ids, b.reviewed === true ? { reviewedBy: EDITOR } : {});
    return NextResponse.json({ ok: true, status: 'scheduled', slots });
  }

  if (!b.id || !['publish', 'unpublish', 'edit', 'images', 'delete'].includes(b.action || '')) {
    return bad('id and action (publish | schedule | unpublish | edit | images | delete) are required');
  }
  const [post] = await db.select().from(posts).where(eq(posts.id, b.id)).limit(1);
  if (!post) return bad('Post not found', 404);
  const now = new Date().toISOString();
  const upcoming = Boolean(post.published_at && post.published_at > now);

  if (b.action === 'images') {
    const img = imagesStatus(env);
    if (!img.configured) return bad(img.problem || 'Images are not configured', 503);
    const queued = b.replace ? [] : await queuedImages(env, post.id);
    if (!queued.length) {
      if (!b.replace && hasBlogImages(post.body, post.cover_image)) return bad('This post already has images.', 409);
      const writer = writerStatus(env);
      if (!writer.configured) return bad(writer.problem || 'The writer AI is not configured', 503);
    }
    return longJson(() => (queued.length ? addImages(env, db, post) : newImages(env, db, post)));
  }
  if (b.action === 'delete') {
    await db.delete(posts).where(eq(posts.id, post.id));
    await queueImages(env, post.id, []);
    return NextResponse.json({ ok: true, deleted: post.slug });
  }
  if (b.action === 'edit') {
    const title = typeof b.title === 'string' ? b.title.trim().slice(0, 200) : post.title;
    const body = typeof b.body === 'string' ? b.body.trim() : post.body;
    const description = typeof b.description === 'string' ? b.description.trim().slice(0, 300) || null : post.description;
    if (!title || body.length < 200) return bad('A title and a full article body are required.');
    const q = scoreQuality(body, post.keyword || title);
    await db
      .update(posts)
      .set({ title, description, body, quality_score: q.score, updated_at: now, ...(b.reviewed === true ? { reviewed_by: EDITOR } : {}) })
      .where(eq(posts.id, post.id));
    return NextResponse.json({ ok: true, slug: post.slug, status: post.status, qualityScore: q.score, qualityNotes: q.notes, words: q.words });
  }
  if (b.action === 'publish') {
    await db
      .update(posts)
      .set({ status: 'published', published_at: !post.published_at || upcoming ? now : post.published_at, reviewed_by: EDITOR, updated_at: now })
      .where(eq(posts.id, post.id));
    return NextResponse.json({ ok: true, status: 'published', slug: post.slug });
  }
  await db
    .update(posts)
    .set({ status: 'in_review', updated_at: now, ...(upcoming ? { published_at: null } : {}) })
    .where(eq(posts.id, post.id));
  return NextResponse.json({ ok: true, status: 'in_review', slug: post.slug });
}

/** Draw (or reuse) the briefs that still wait for this post, right away. */
async function addImages(env: Partial<Env>, db: Db, post: Post): Promise<object> {
  const plans = await queuedImages(env, post.id);
  const shown = new Set([...post.body.matchAll(BLOG_IMAGE_URL_RE)].map((m) => m[1]));
  if (post.cover_image?.startsWith(IMAGE_PATH)) shown.add(post.cover_image.slice(IMAGE_PATH.length));
  const library = (await loadLibrary(env)).filter((i) => !shown.has(i.file));
  const art = await illustrateDraft(env, { body: post.body, plans, baseName: post.slug, library });
  await addNeurons(env, art.drawn * neuronsPerImage(imagesStatus(env).model));
  if (!art.images.length) return { error: `No image was added. ${art.errors.join(' | ')}`.trim() };
  await db
    .update(posts)
    .set({ body: art.body, cover_image: art.coverImage ?? post.cover_image })
    .where(eq(posts.id, post.id));
  await queueImages(env, post.id, art.pending);
  return report(post, art);
}

/** Plan a whole new set for an article that has none, or whose pictures the admin rejected. */
async function newImages(env: Partial<Env>, db: Db, post: Post): Promise<object> {
  const replacing = hasBlogImages(post.body, post.cover_image);
  const old = new Set([...post.body.matchAll(BLOG_IMAGE_URL_RE)].map((m) => m[1]));
  if (post.cover_image?.startsWith(IMAGE_PATH)) old.add(post.cover_image.slice(IMAGE_PATH.length));
  const text = replacing ? stripBlogImages(post.body) : post.body;
  const library = (await loadLibrary(env)).filter((i) => !old.has(i.file));
  const plans = await planImages(env, post.title, text, library);
  const art = await illustrateDraft(env, { body: text, plans, baseName: post.slug, library });
  await addNeurons(env, art.drawn * neuronsPerImage(imagesStatus(env).model));
  if (replacing && art.images.length < IMAGES_PER_POST) {
    return {
      error: `Only ${art.images.length} of ${IMAGES_PER_POST} new images worked, so the post keeps its current ones. Any new picture is saved in the library for next time. ${art.errors.join(' | ')}`.trim(),
    };
  }
  if (!art.images.length) return { error: `No image was created. ${art.errors.join(' | ')}`.trim() };
  await db.update(posts).set({ body: art.body, cover_image: art.coverImage }).where(eq(posts.id, post.id));
  await queueImages(env, post.id, art.pending);
  // The admin rejected these pictures: don't offer them to other posts.
  await Promise.allSettled([...old].map((f) => setReusable(env, f, false)));
  return report(post, art);
}

function report(post: Post, art: Awaited<ReturnType<typeof illustrateDraft>>): object {
  return {
    ok: true,
    slug: post.slug,
    images: art.images.length,
    imagesReused: art.images.filter((i) => i.reused).length,
    imageErrors: art.errors,
  };
}
