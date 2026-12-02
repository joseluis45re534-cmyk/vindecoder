// The blog's image library: every illustration we have drawn, so a new post can
// reuse a picture that already shows the same scene instead of paying for
// another one.
//
// R2 itself is the index — each stored file carries what it shows (alt, scene,
// model) in its custom metadata — so there is no second list to fall out of step
// and no database migration. D1 `posts` says where each picture is used.

import type { Env } from '@/db';
import { getDb } from '@/db';
import { posts } from '@/db/schema';
import { BLOG_IMAGE_URL_RE, IMAGE_PATH, isBlogImageFile, isLowQualityModel, type LibraryImage } from '@/lib/blog-images';

const MAX_PAGES = 5; // × 1,000 files

/** Everything in the bucket, newest first, with where it is used. Throws if R2 or D1 can't be read. */
export async function listLibrary(env: Partial<Env>): Promise<LibraryImage[]> {
  const bucket = env.BLOG_IMAGES;
  if (!bucket || !env.DB) return [];

  const objects: R2Object[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    // `include` is missing from this version of the type but required to get metadata back.
    const res = await bucket.list({ cursor, include: ['customMetadata'] } as R2ListOptions);
    objects.push(...res.objects);
    if (!res.truncated) break;
    cursor = res.cursor;
  }

  const db = getDb(env as { DB: D1Database });
  const rows = await db.select({ cover: posts.cover_image, body: posts.body }).from(posts);
  const usedIn = new Map<string, number>();
  const covers = new Set<string>();
  for (const r of rows) {
    const files = new Set([...(r.body || '').matchAll(BLOG_IMAGE_URL_RE)].map((m) => m[1]));
    if (r.cover?.startsWith(IMAGE_PATH)) {
      const f = r.cover.slice(IMAGE_PATH.length);
      covers.add(f);
      files.add(f);
    }
    for (const f of files) usedIn.set(f, (usedIn.get(f) || 0) + 1);
  }

  return objects
    .filter((o) => isBlogImageFile(o.key))
    .sort((a, b) => b.uploaded.getTime() - a.uploaded.getTime())
    .map((o) => {
      const meta = o.customMetadata || {};
      const model = meta.model || '';
      return {
        file: o.key,
        alt: meta.alt || '',
        scene: meta.scene || '',
        model,
        reusable: meta.reuse !== 'no' && Boolean(meta.alt) && !isLowQualityModel(model),
        uses: usedIn.get(o.key) || 0,
        isCover: covers.has(o.key),
      };
    });
}

/** The library for a new post; if it can't be read, posts just draw new images. */
export async function loadLibrary(env: Partial<Env>): Promise<LibraryImage[]> {
  try {
    return await listLibrary(env);
  } catch (err) {
    console.error('Image library unavailable:', err);
    return [];
  }
}

/**
 * Allow or stop reuse of a picture in future posts. The file stays, so posts
 * that already show it keep working. Returns false if the file doesn't exist.
 */
export async function setReusable(env: Partial<Env>, file: string, reusable: boolean): Promise<boolean> {
  const bucket = env.BLOG_IMAGES;
  if (!bucket || !isBlogImageFile(file)) return false;
  const obj = await bucket.get(file);
  if (!obj) return false;
  // R2 can't edit metadata in place: store the same bytes again with the new flag.
  await bucket.put(file, await obj.arrayBuffer(), {
    httpMetadata: obj.httpMetadata,
    customMetadata: { ...obj.customMetadata, reuse: reusable ? 'yes' : 'no' },
  });
  return true;
}
