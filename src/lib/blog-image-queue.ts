// Pictures for finished posts, added a few at a time.
//
// Drawing costs Workers AI neurons and 10,000 a day are free: about four
// pictures. So the automation saves a post with its three briefs (settings row
// `blog_images:<post id>`) and this queue works through them on the hourly
// heartbeat, inside the daily budget set in /admin/blog: posts going live soon
// first, covers before pictures inside the article. A brief that fits a stored
// picture reuses it and costs nothing, so the library fills the gaps as it grows.

import { asc, eq, like } from 'drizzle-orm';
import { getDb, type Env } from '@/db';
import { posts, settings } from '@/db/schema';
import { deleteSetting, getBlogSchedule, readSetting, writeSetting } from '@/lib/settings';
import { loadLibrary } from '@/lib/image-library';
import {
  BLOG_IMAGE_URL_RE,
  IMAGE_PATH,
  cleanAlt,
  drawImage,
  findLibraryImage,
  friendlyImageError,
  imagesStatus,
  insertImages,
  isAllowanceError,
  librarySimilarity,
  neuronsPerImage,
  type ImagePlan,
  type PostImage,
} from '@/lib/blog-images';

const KEY = 'blog_images:';
const USAGE_KEY = 'blog_image_usage';
/** Posts this close to going live come first (and may reuse library pictures inside the article). */
const SOON_MS = 36 * 3600_000;
/** Posts updated per heartbeat: each takes three D1 queries and the Free plan allows 50 per request. */
const MAX_POSTS = 8;

/** Remember the pictures a post still needs (an empty list forgets it). */
export async function queueImages(env: Partial<Env>, postId: string, plans: ImagePlan[]): Promise<void> {
  if (plans.length) await writeSetting(env, KEY + postId, { plans });
  else await deleteSetting(env, KEY + postId);
}

export async function queuedImages(env: Partial<Env>, postId: string): Promise<ImagePlan[]> {
  return (await readSetting<{ plans?: ImagePlan[] }>(env, KEY + postId))?.plans || [];
}

// --- Daily neuron budget (UTC day, like Cloudflare's free allowance) ---------

const today = () => new Date().toISOString().slice(0, 10);

export async function neuronsUsedToday(env: Partial<Env>): Promise<number> {
  const u = await readSetting<{ day?: string; neurons?: number }>(env, USAGE_KEY);
  return u?.day === today() ? u.neurons || 0 : 0;
}

export async function addNeurons(env: Partial<Env>, neurons: number): Promise<void> {
  if (neurons > 0) await writeSetting(env, USAGE_KEY, { day: today(), neurons: (await neuronsUsedToday(env)) + neurons });
}

/** How many pictures today's budget still pays for. */
export async function drawsLeftToday(env: Partial<Env>): Promise<number> {
  const { imageNeuronsPerDay } = await getBlogSchedule(env);
  const left = imageNeuronsPerDay - (await neuronsUsedToday(env));
  return Math.max(0, Math.floor(left / neuronsPerImage(imagesStatus(env).model)));
}

export interface FillSummary {
  drawn: number;
  reused: number;
  /** Briefs still waiting (for budget, or for a fitting picture). */
  waiting: number;
  notes: string[];
}

interface Job {
  id: string;
  slug: string;
  at: string;
  cover: string | null;
  plans: ImagePlan[];
  placed: PostImage[];
  saved: boolean;
}

/** Add pictures to scheduled and live posts that still miss some. */
export async function fillQueue(env: Partial<Env>, opts: { draws?: number; posts?: number } = {}): Promise<FillSummary> {
  const out: FillSummary = { drawn: 0, reused: 0, waiting: 0, notes: [] };
  const status = imagesStatus(env);
  if (!env.DB || !status.configured) return { ...out, notes: [status.problem || 'D1 not bound'] };
  const db = getDb(env as { DB: D1Database });

  const rows = await db.select({ key: settings.key, value: settings.value }).from(settings).where(like(settings.key, `${KEY}%`));
  if (!rows.length) return out;
  const briefs = new Map(rows.map((r) => [r.key.slice(KEY.length), (r.value as { plans?: ImagePlan[] }).plans || []]));
  const live = await db
    .select({ id: posts.id, slug: posts.slug, at: posts.published_at, cover: posts.cover_image })
    .from(posts)
    .where(eq(posts.status, 'published'))
    .orderBy(asc(posts.published_at));
  const soon = new Date(Date.now() + SOON_MS).toISOString();
  const jobs: Job[] = live
    .filter((p) => briefs.get(p.id)?.length)
    .map((p) => ({ ...p, at: p.at || '', plans: briefs.get(p.id)!, placed: [], saved: true }));
  const tasks = jobs
    .flatMap((job) => job.plans.map((plan) => ({ job, plan, rank: (job.at > soon ? 2 : 0) + (plan.cover ? 0 : 1) })))
    .sort((a, b) => a.rank - b.rank || (a.job.at < b.job.at ? -1 : 1));
  if (!tasks.length) return out;

  const library = await loadLibrary(env);
  const nearby = tasks.filter((t) => t.rank < 2).slice(0, 60);
  const similarity = await librarySimilarity(env, nearby.map((t) => t.plan), library);
  let draws = Math.min(opts.draws ?? 2, await drawsLeftToday(env));

  const save = async (job: Job) => {
    const cover = job.placed.find((i) => i.cover)?.url ?? job.cover;
    const inline = job.placed.filter((i) => !i.cover);
    const [row] = inline.length ? await db.select({ body: posts.body }).from(posts).where(eq(posts.id, job.id)).limit(1) : [];
    await db
      .update(posts)
      .set({ cover_image: cover, ...(row ? { body: insertImages(row.body, inline) } : {}) })
      .where(eq(posts.id, job.id));
    await queueImages(env, job.id, job.plans);
    Object.assign(job, { cover, placed: [], saved: true });
  };

  for (const { job, plan, rank } of tasks) {
    const place = (image: PostImage) => {
      job.placed.push({ ...image, cover: plan.cover });
      job.plans = job.plans.filter((p) => p !== plan);
      job.saved = false;
    };
    const touched = jobs.filter((j) => !j.saved).length;
    if (plan.cover && job.cover) {
      job.plans = job.plans.filter((p) => p !== plan);
      job.saved = false;
      continue;
    }
    // Later posts wait: the library will offer a better match closer to their day.
    const n = nearby.findIndex((t) => t.plan === plan);
    if (n >= 0 && (touched < (opts.posts ?? MAX_POSTS) || !job.saved)) {
      const taken = new Set(job.placed.map((i) => i.url.slice(IMAGE_PATH.length)));
      if (job.cover?.startsWith(IMAGE_PATH)) taken.add(job.cover.slice(IMAGE_PATH.length));
      let hit = findLibraryImage(library, plan, Boolean(plan.cover), taken, similarity?.[n]);
      if (hit && job.plans.length < 3) {
        // Part of this post's pictures are already in its body: never show one twice.
        const [row] = await db.select({ body: posts.body }).from(posts).where(eq(posts.id, job.id)).limit(1);
        for (const m of (row?.body || '').matchAll(BLOG_IMAGE_URL_RE)) taken.add(m[1]);
        hit = findLibraryImage(library, plan, Boolean(plan.cover), taken, similarity?.[n]);
      }
      if (hit) {
        place({ url: IMAGE_PATH + hit.file, alt: cleanAlt(hit.alt), section: plan.section, reused: true });
        hit.uses++;
        if (plan.cover) hit.isCover = true;
        out.reused++;
        continue;
      }
    }
    if (rank === 3 || draws <= 0) {
      out.waiting++;
      continue;
    }
    draws--;
    try {
      await addNeurons(env, neuronsPerImage(status.model));
      const image = await drawImage(env, plan, job.slug, plan.cover ? 1 : 2 + (job.plans.length % 2));
      place(image);
      out.drawn++;
      await save(job); // a drawn picture cost money: keep it even if the rest fails
    } catch (err) {
      out.waiting++;
      out.notes.push(`${job.slug}: ${friendlyImageError(err)}`);
      if (isAllowanceError(err)) await addNeurons(env, (await getBlogSchedule(env)).imageNeuronsPerDay);
      draws = 0;
    }
  }
  for (const job of jobs) if (!job.saved) await save(job);
  return out;
}
