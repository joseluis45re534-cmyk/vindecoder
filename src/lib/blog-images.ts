// Blog illustrations: three per post — a cover plus two inside the article —
// drawn by Cloudflare Workers AI (FLUX.2 [klein] 4B by default) from prompts the
// writer model returns with the draft, stored in R2 (binding BLOG_IMAGES) and
// served from /blog-img/<file> on our own domain (src/app/blog-img/[file]).
//
// Images are optional: when the AI/R2 bindings are missing or a generation fails,
// the post is still saved — without that image — and the reason is reported.
// They are illustrations, not photos of a specific vehicle: prompts forbid text,
// VINs, plates, logos and recognizable people, and the page labels each one
// "AI-generated illustration".

import type { Env } from '@/db';

export const DEFAULT_IMAGE_MODEL = '@cf/black-forest-labs/flux-2-klein-4b';
export const IMAGE_WIDTH = 1280;
export const IMAGE_HEIGHT = 720;
export const IMAGE_PATH = '/blog-img/';
export const IMAGES_PER_POST = 3;
const FILE_RE = /^[a-z0-9][a-z0-9-]{0,118}\.(jpg|png|webp)$/;
const GEN_TIMEOUT_MS = 90_000;

/** What the writer model asks for: a scene, its alt text, and where it goes. */
export interface ImagePlan {
  prompt: string;
  alt: string;
  /** Exact text of the ## heading it illustrates; "" for the cover. */
  section: string;
}

export interface PostImage {
  url: string;
  alt: string;
  section: string;
}

/** A stored file name we serve, e.g. "how-to-check-a-vin-1-k3x9qa.jpg". */
export function isBlogImageFile(file: string): boolean {
  return FILE_RE.test(file);
}

/** A site-relative URL of one of our stored illustrations. */
export function isBlogImageUrl(url: string): boolean {
  return url.startsWith(IMAGE_PATH) && isBlogImageFile(url.slice(IMAGE_PATH.length));
}

/** True when a post already carries our illustrations (cover or inline). */
export function hasBlogImages(body: string, cover?: string | null): boolean {
  return Boolean(cover) || body.includes(`](${IMAGE_PATH}`);
}

export interface ImagesStatus {
  configured: boolean;
  model: string;
  problem: string | null;
}

/** Whether posts get images, and why not. Safe to show in the admin. */
export function imagesStatus(env: Partial<Env>): ImagesStatus {
  const model = (env.BLOG_IMAGE_MODEL || DEFAULT_IMAGE_MODEL).trim();
  let problem: string | null = null;
  if ((env.BLOG_IMAGES_ENABLED || '').trim().toLowerCase() === 'false') problem = 'Turned off (BLOG_IMAGES_ENABLED=false).';
  else if (!env.AI) problem = 'Workers AI binding "AI" is missing on the Pages project.';
  else if (!env.BLOG_IMAGES) problem = 'R2 binding "BLOG_IMAGES" (bucket carvinlookup-blog-images) is missing on the Pages project.';
  return { configured: !problem, model, problem };
}

const STYLE = 'Realistic editorial photograph for a U.S. used-car buying guide, natural light, sharp detail, 16:9 composition.';
const RULES =
  'No text, letters, numbers, VIN characters, license plates, logos, brand badges, watermarks or paperwork with writing. No recognizable people or faces.';

/** The writer's scene description wrapped in our house style and hard rules. */
export function buildPrompt(subject: string): string {
  const scene = subject.replace(/\s+/g, ' ').trim().slice(0, 600);
  return `${STYLE} ${scene}${/[.!?]$/.test(scene) ? '' : '.'} ${RULES}`;
}

/** Alt text that can't break out of Markdown image syntax. */
export function cleanAlt(alt: string): string {
  return alt.replace(/[[\]()\n\r]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
}

/** Sniff the format from the first bytes (models return JPEG or PNG, sometimes WebP). */
export function detectImageType(b: Uint8Array): { contentType: string; ext: 'jpg' | 'png' | 'webp' } | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { contentType: 'image/jpeg', ext: 'jpg' };
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { contentType: 'image/png', ext: 'png' };
  if (
    b.length >= 12 &&
    String.fromCharCode(b[0], b[1], b[2], b[3]) === 'RIFF' &&
    String.fromCharCode(b[8], b[9], b[10], b[11]) === 'WEBP'
  ) {
    return { contentType: 'image/webp', ext: 'webp' };
  }
  return null;
}

function base64ToBytes(b64: string): Uint8Array {
  const raw = atob(b64.replace(/^data:[^,]*,/, '').replace(/\s+/g, ''));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Normalize the shapes Workers AI image models return into bytes. */
async function toBytes(out: unknown): Promise<Uint8Array> {
  if (out instanceof Uint8Array) return out;
  if (out instanceof ArrayBuffer) return new Uint8Array(out);
  if (out instanceof ReadableStream) return new Uint8Array(await new Response(out).arrayBuffer());
  const image = (out as { image?: unknown } | null)?.image;
  if (typeof image === 'string' && image) return base64ToBytes(image);
  throw new Error('the image model returned no image');
}

async function runModel(env: Partial<Env>, model: string, prompt: string, seed: number): Promise<Uint8Array> {
  const ai = env.AI;
  if (!ai) throw new Error('Workers AI binding "AI" is missing');
  let call: Promise<unknown>;
  if (model.includes('flux-2')) {
    // FLUX.2 models take multipart form data even for a prompt-only request.
    const form = new FormData();
    form.append('prompt', prompt);
    form.append('width', String(IMAGE_WIDTH));
    form.append('height', String(IMAGE_HEIGHT));
    form.append('seed', String(seed));
    const req = new Request('http://form.local', { method: 'POST', body: form });
    call = ai.run(model, { multipart: { body: req.body, contentType: req.headers.get('content-type') || 'multipart/form-data' } });
  } else if (model.includes('flux-1-schnell')) {
    call = ai.run(model, { prompt, steps: 8, seed });
  } else {
    call = ai.run(model, { prompt, width: IMAGE_WIDTH, height: IMAGE_HEIGHT, seed });
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no image within ${GEN_TIMEOUT_MS / 1000}s`)), GEN_TIMEOUT_MS);
  });
  try {
    return await toBytes(await Promise.race([call, timeout]));
  } finally {
    clearTimeout(timer);
  }
}

function fileBase(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80)
      .replace(/-+$/, '') || 'post'
  );
}

/**
 * Draw up to three images and store them in R2. Order is kept (the cover
 * first); a failed image is skipped and its reason added to `errors`.
 */
export async function generateImages(
  env: Partial<Env>,
  plans: ImagePlan[],
  baseName: string,
): Promise<{ images: PostImage[]; errors: string[] }> {
  const status = imagesStatus(env);
  if (!status.configured) return { images: [], errors: [status.problem || 'Images are not configured'] };
  const wanted = plans.filter((p) => p && typeof p.prompt === 'string' && p.prompt.trim()).slice(0, IMAGES_PER_POST);
  if (!wanted.length) return { images: [], errors: ['The writer returned no image descriptions'] };

  const base = fileBase(baseName);
  const settled = await Promise.allSettled(
    wanted.map(async (plan, i) => {
      const bytes = await runModel(env, status.model, buildPrompt(plan.prompt), Math.floor(Math.random() * 2_147_483_647));
      const type = detectImageType(bytes);
      if (!type) throw new Error('the model returned an unknown image format');
      const file = `${base}-${i + 1}-${crypto.randomUUID().slice(0, 6)}.${type.ext}`;
      const alt = cleanAlt(plan.alt || '') || 'Illustration for this guide';
      await env.BLOG_IMAGES!.put(file, bytes, {
        httpMetadata: { contentType: type.contentType, cacheControl: 'public, max-age=31536000, immutable' },
        customMetadata: { alt, model: status.model },
      });
      return { url: `${IMAGE_PATH}${file}`, alt, section: (plan.section || '').trim() };
    }),
  );

  const images: PostImage[] = [];
  const errors: string[] = [];
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') images.push(r.value);
    else errors.push(`Image ${i + 1}: ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`.slice(0, 300));
  });
  return { images, errors };
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[*_`#]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Place inline images into the Markdown: each after the first paragraph of the
 * ## section it names (or, if that heading isn't found, spread evenly across
 * the sections). Pure — easy to test.
 */
export function insertImages(body: string, inline: PostImage[]): string {
  if (!inline.length) return body;
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  const h2: { line: number; text: string }[] = [];
  let inFence = false;
  lines.forEach((l, i) => {
    if (l.trim().startsWith('```')) inFence = !inFence;
    const m = !inFence && /^##\s+(.+?)\s*#*\s*$/.exec(l.trim());
    if (m) h2.push({ line: i, text: norm(m[1]) });
  });

  const used = new Set<number>();
  const targets: { line: number; image: PostImage }[] = [];
  inline.forEach((image, j) => {
    const want = norm(image.section);
    let k = want ? h2.findIndex((h, idx) => !used.has(idx) && h.text === want) : -1;
    if (k < 0 && want) k = h2.findIndex((h, idx) => !used.has(idx) && (h.text.includes(want) || want.includes(h.text)));
    if (k < 0 && h2.length) {
      // Spread the leftovers: the (j+1)/(n+1) point of the article, skipping used sections.
      const ideal = Math.min(h2.length - 1, Math.floor(((j + 1) * h2.length) / (inline.length + 1)));
      const order = h2.map((_, idx) => idx).sort((a, b) => Math.abs(a - ideal) - Math.abs(b - ideal));
      k = order.find((idx) => !used.has(idx)) ?? -1;
    }
    if (k >= 0) {
      used.add(k);
      targets.push({ line: h2[k].line, image });
    } else {
      targets.push({ line: -1, image }); // no headings at all: after the first paragraph
    }
  });

  // Insertion point: after the first paragraph under the heading (or right
  // under the heading when the section opens with a list, table, quote or code).
  const after = (start: number): number => {
    let i = start + 1;
    while (i < lines.length && !lines[i].trim()) i++;
    if (i >= lines.length) return start;
    if (/^(#|```|\||>|[-*+]\s|\d+[.)]\s|!\[)/.test(lines[i].trim())) return start;
    while (i < lines.length && lines[i].trim() && !/^(#|```)/.test(lines[i].trim())) i++;
    return i - 1;
  };

  const inserts = targets
    .map((t) => ({ at: after(t.line), image: t.image }))
    .sort((a, b) => b.at - a.at); // bottom-up keeps earlier indexes valid
  for (const { at, image } of inserts) {
    lines.splice(at + 1, 0, '', `![${cleanAlt(image.alt)}](${image.url})`, '');
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * Generate and place a post's images: the first becomes the cover (shown above
 * the article and used for social previews), the rest go inside the body.
 */
export async function illustrateDraft(
  env: Partial<Env>,
  opts: { body: string; plans: ImagePlan[]; baseName: string },
): Promise<{ body: string; coverImage: string | null; images: PostImage[]; errors: string[] }> {
  const { images, errors } = await generateImages(env, opts.plans, opts.baseName);
  if (errors.length) console.error(`Blog images for "${opts.baseName}": ${errors.join(' | ')}`);
  const [cover, ...inline] = images;
  return { body: insertImages(opts.body, inline), coverImage: cover?.url ?? null, images, errors };
}
