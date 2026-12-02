// Blog illustrations: three per post — a cover plus two inside the article —
// drawn by Cloudflare Workers AI (FLUX.2 [dev] by default) from briefs the writer
// model returns with the draft, stored in R2 (binding BLOG_IMAGES) and served
// from /blog-img/<file> on our own domain (src/app/blog-img/[file]). A brief that
// matches a picture we already have reuses it (src/lib/image-library.ts).
//
// Images are optional: when the AI/R2 bindings are missing or a generation fails,
// the post is still saved — without that image — and the reason is reported. The
// automation draws a few a day inside Cloudflare's free allowance and keeps the
// remaining briefs for later (src/lib/blog-image-queue.ts).
// They are illustrations, not photos of a specific vehicle, and the page labels
// each one "AI-generated illustration".

import type { Env } from '@/db';

export const DEFAULT_IMAGE_MODEL = '@cf/black-forest-labs/flux-2-dev';
export const IMAGE_WIDTH = 1200;
export const IMAGE_HEIGHT = 672; // 16:9 in the multiples of 16 the model needs
export const IMAGE_PATH = '/blog-img/';
export const IMAGES_PER_POST = 3;
const FILE_RE = /^[a-z0-9][a-z0-9-]{0,118}\.(jpg|png|webp)$/;
const GEN_TIMEOUT_MS = 180_000;
// FLUX.2 [dev] bills 37.5 neurons per 512x512 pixels per step (measured: 1280x720
// at 22 steps = 2,900). 1200x672 at 21 steps = 2,423, so four pictures a day fit
// Cloudflare's free 10,000. A larger size or more steps means three.
const DEV_STEPS = 21;
/** A picture may appear in at most this many posts, so the blog doesn't look repetitive. */
const MAX_USES = 3;
/** Matches our image URLs inside Markdown; group 1 is the file name. */
export const BLOG_IMAGE_URL_RE = /\]\(\/blog-img\/([a-z0-9-]+\.(?:jpg|png|webp))\)/g;

/** What the writer model asks for: a scene, its alt text, and where it goes. */
export interface ImagePlan {
  prompt: string;
  alt: string;
  /** Exact text of the ## heading it illustrates; "" for the cover. */
  section: string;
  /** Library file the writer chose because it already shows this scene. */
  reuse?: string;
  /** The picture above the article (and in social previews). */
  cover?: boolean;
}

export interface PostImage {
  url: string;
  alt: string;
  section: string;
  /** True when it came from the library instead of being drawn. */
  reused?: boolean;
  cover?: boolean;
}

/** One stored picture (see src/lib/image-library.ts). */
export interface LibraryImage {
  file: string;
  alt: string;
  scene: string;
  model: string;
  /** False when an admin ruled it out or an older, weaker model drew it. */
  reusable: boolean;
  /** Number of posts showing it. */
  uses: number;
  /** Already some post's cover: covers are never repeated. */
  isCover: boolean;
}

/** Workers AI neurons one picture costs (10,000 a day are free). */
export function neuronsPerImage(model: string): number {
  if (model.includes('flux-2-dev')) return Math.ceil((37.5 * DEV_STEPS * IMAGE_WIDTH * IMAGE_HEIGHT) / (512 * 512));
  return 1400; // the smaller FLUX models: close enough for the daily budget
}

/** Briefs sent by the admin panel, checked and trimmed (they are stored and later drawn). */
export function toImagePlans(raw: unknown): ImagePlan[] {
  if (!Array.isArray(raw)) return [];
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  return raw
    .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object')
    .map((x, i) => ({
      prompt: str(x.prompt, 600),
      alt: str(x.alt, 160),
      section: str(x.section, 200),
      ...(typeof x.reuse === 'string' && isBlogImageFile(x.reuse) ? { reuse: x.reuse } : {}),
      cover: typeof x.cover === 'boolean' ? x.cover : i === 0,
    }))
    .filter((p) => p.prompt)
    .slice(0, IMAGES_PER_POST)
    .map(drawableBrief);
}

/** Models whose pictures stay out of new posts (distorted cars, garbled lettering). */
export function isLowQualityModel(model: string): boolean {
  return /klein-4b|schnell/.test(model);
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

// FLUX has no negative prompt: naming something ("no text, no plates") tends to
// draw it, and "no faces" smeared them. Say only what should be in the frame.
const STYLE =
  'Documentary photograph, 35mm lens, bright even daylight, well exposed, true-to-life color, realistic materials and everyday wear.';
const FRAME = 'Plain, unbranded vehicles with smooth blank surfaces. One clear subject, simple believable setting.';

const ABSENT =
  /\b(?:no|not|without|never|avoid(?:ing)?|free of|nothing|(?:out of|outside|beyond|off) (?:the )?(?:frame|shot|view|picture))\b/i;
/** A list item left over from "badges, plates and labels out of frame". */
const LOOSE_ITEM =
  /^(?:(?:and|with|but|keep|keeping|leave|leaving|any|all|the|license|visible|readable)\s+)*(?:faces?|badges?|plates?|labels?|screens?|documents?|phones?|lettering|logos?|text|writing|markings?|papers?|gauges?|signs?)$/i;

/**
 * The scene without the parts that say what is missing ("no readable plates",
 * "badges out of frame"). The writer adds them to half the briefs although it is
 * told not to. Keeps each sentence up to the clause that names something absent.
 */
export function frameOnly(scene: string): string {
  return scene
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?;])\s+/)
    .map((sentence) => {
      if (!ABSENT.test(sentence)) return sentence;
      const clauses = sentence.split(/,\s+(?:and\s+|but\s+)?|\s+(?=(?:and|with|but)\s)/i);
      const kept = clauses.slice(0, clauses.findIndex((c) => ABSENT.test(c)));
      while (kept.length && LOOSE_ITEM.test(kept[kept.length - 1])) kept.pop();
      // Clauses that were joined by "and"/"with" still start with that word.
      const text = kept.reduce((a, c) => (a ? a + (/^(?:and|with|but)\s/i.test(c) ? ' ' : ', ') + c : c), '');
      return text ? text.replace(/[.,;\s]+$/, '') + '.' : '';
    })
    .filter(Boolean)
    .join(' ');
}

/** Things the model covers in nonsense lettering, whatever the prompt says. */
const LETTERED =
  /\b(?:papers?|paperwork|documents?|receipts?|certificates?|clipboards?|notebooks?|checklists?|books?|booklets?|binders?|pages?|envelopes?|letters?|cards?|(?:smart)?phones?|tablets?|laptops?|computers?|monitors?|screens?|labels?|stickers?|signs?(?! of\b)|signage|odometers?|gauges?|(?:license|number|VIN) plates?|(?:vehicle|car|paper|plain) titles?)\b/i;
const NUMBER_SPOT = /\b(?:(?:small|stamped|metal|engraved) )*(?:vehicle identification|identification|VIN) (?:number|area|mark)s?\b/gi;
const VEHICLE =
  /\b(?:motorcycle|dirt bike|scooter|ATV|travel trailer|utility trailer|trailer|motorhome|camper van|camper|RV|pickup truck|pickup|truck|minivan|van|SUV|crossover|station wagon|hatchback|coupe|convertible)\b/i;

/** What to draw instead of a scene built around a document or a screen. */
const STAND_INS: { prompt: (v: string) => string; alt: (v: string) => string }[] = [
  {
    prompt: (v) => `Medium side view of two people, shown from the shoulders down, shaking hands beside a parked ${v} in soft daylight.`,
    alt: (v) => `Two people shaking hands beside a parked ${v}`,
  },
  {
    prompt: (v) => `Close side view of one hand passing a plain key to another hand, a parked ${v} softly blurred behind them, natural daylight.`,
    alt: (v) => `A hand passing a key to another hand, with a parked ${v} behind them`,
  },
  {
    prompt: (v) => `Medium view of two people seen from behind, looking over a parked ${v} together on a quiet street, one of them pointing at its side.`,
    alt: (v) => `Two people seen from behind looking over a parked ${v}`,
  },
  {
    prompt: (v) => `Close side view of a hand running along the painted bodywork of a parked ${v}, warm afternoon light.`,
    alt: (v) => `A hand running along the bodywork of a parked ${v}`,
  },
];

/** A brief the model can draw: nothing absent is named, and nothing that needs lettering. */
export function drawableBrief<T extends ImagePlan>(plan: T, n = 0): T {
  const prompt = frameOnly(plan.prompt).replace(NUMBER_SPOT, 'metal surface');
  if (prompt && !LETTERED.test(prompt)) return { ...plan, prompt };
  const vehicle = VEHICLE.exec(plan.prompt)?.[0] ?? 'sedan';
  if (plan.cover) {
    return {
      ...plan,
      prompt: `Wide shot of a parked ${vehicle} on a quiet residential street, a person seen from behind walking around it, soft morning light.`,
      alt: `A person walking around a parked ${vehicle} on a quiet street`,
    };
  }
  const pick = STAND_INS[([...(plan.alt || prompt)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) + n) % STAND_INS.length];
  return { ...plan, prompt: pick.prompt(vehicle), alt: pick.alt(vehicle) };
}

/** The writer's scene description wrapped in our house style. */
export function buildPrompt(subject: string): string {
  const scene = frameOnly(subject).slice(0, 600);
  return `${STYLE} ${scene}${/[.!?]$/.test(scene) ? '' : '.'} ${FRAME}`;
}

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
    if (model.includes('flux-2-dev')) form.append('steps', String(DEV_STEPS)); // klein's steps are fixed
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

/** Metadata travels in an HTTP header, so keep it plain ASCII. */
function ascii(s: string, max: number): string {
  return s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\x7e]/g, '')
    .slice(0, max);
}

const STOP = new Set(
  'the and for with from its are near under over into beside behind while that this used car vehicle photograph photo realistic generic plain ordinary close view showing seen'.split(
    ' ',
  ),
);
const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );
/** Share of meaningful words two descriptions have in common (0-1). */
function overlap(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  return n / (a.size + b.size - n);
}

function canUse(img: LibraryImage, asCover: boolean, taken: Set<string>): boolean {
  return img.reusable && !taken.has(img.file) && img.uses < MAX_USES && !(asCover && img.isCover);
}

const EMBED_MODEL = '@cf/baai/bge-base-en-v1.5';
// How close two descriptions must be in meaning (cosine similarity) to share a
// picture: a cover needs practically the same scene, a picture inside an article
// only a fitting one.
const SIMILAR_INLINE = 0.8;
const SIMILAR_COVER = 0.93;

/**
 * How closely each brief matches each stored picture in meaning, as
 * result[brief].get(file). Costs a few neurons. Null when the model can't be
 * reached: matching then falls back to shared words.
 */
export async function librarySimilarity(
  env: Partial<Env>,
  plans: ImagePlan[],
  library: LibraryImage[],
): Promise<Map<string, number>[] | null> {
  if (!env.AI || !plans.length || !library.length) return null;
  try {
    const texts = [...plans.map((p) => p.alt || p.prompt), ...library.map((i) => i.alt)];
    const vectors: number[][] = [];
    for (let i = 0; i < texts.length; i += 100) {
      const res = (await env.AI.run(EMBED_MODEL, { text: texts.slice(i, i + 100), pooling: 'cls' })) as { data?: number[][] };
      if (!res.data) throw new Error('no embeddings returned');
      for (const v of res.data) {
        const length = Math.sqrt(v.reduce((sum, x) => sum + x * x, 0)) || 1;
        vectors.push(v.map((x) => x / length));
      }
    }
    return plans.map(
      (_, p) =>
        new Map(library.map((img, i) => [img.file, vectors[p].reduce((sum, x, d) => sum + x * vectors[plans.length + i][d], 0)])),
    );
  } catch (err) {
    console.error('Picture matching fell back to words:', err);
    return null;
  }
}

/**
 * The stored picture to use for a brief, or null to draw a new one: the one the
 * writer picked from the library, else one described in nearly the same words,
 * else (with `similarity`) the closest one in meaning.
 */
export function findLibraryImage(
  library: LibraryImage[],
  plan: ImagePlan,
  asCover: boolean,
  taken: Set<string> = new Set(),
  similarity?: Map<string, number>,
): LibraryImage | null {
  const usable = library.filter((i) => canUse(i, asCover, taken));
  const picked = plan.reuse && usable.find((i) => i.file === plan.reuse);
  if (picked) return picked;
  if (similarity) {
    const close = usable
      .map((i) => ({ i, score: similarity.get(i.file) ?? 0 }))
      .filter((x) => x.score >= (asCover ? SIMILAR_COVER : SIMILAR_INLINE))
      .sort((a, b) => b.score - a.score)[0];
    if (close) return close.i;
  }
  const want = words(plan.alt);
  if (want.size < 3) return null;
  let best: LibraryImage | null = null;
  let bestScore = 0.6;
  for (const i of usable) {
    const score = overlap(want, words(i.alt));
    if (score > bestScore || (score === bestScore && !best)) {
      best = i;
      bestScore = score;
    }
  }
  return best;
}

/** The pictures worth offering the writer for a topic: most related first, then newest. */
export function libraryFor(library: LibraryImage[], topic: string, max = 60): LibraryImage[] {
  const want = words(topic);
  return library
    .filter((i) => canUse(i, false, new Set()))
    .map((i, n) => {
      const has = words(`${i.alt} ${i.scene}`);
      return { i, n, score: [...has].filter((w) => want.has(w)).length };
    })
    .sort((a, b) => b.score - a.score || a.n - b.n)
    .slice(0, max)
    .map((x) => x.i);
}

/** Cloudflare refused because the account's free daily neurons are gone. */
export const isAllowanceError = (err: unknown) => /4006|daily free allocation/i.test(String(err));

export function friendlyImageError(err: unknown): string {
  if (isAllowanceError(err)) {
    return "Cloudflare's free daily AI allowance is used up - it resets at 00:00 UTC, or turn on the Workers Paid plan.";
  }
  return (err instanceof Error ? err.message : String(err)).slice(0, 300);
}

/** Draw one brief and store it, which also adds it to the library. `n` only makes the file name tell them apart. */
export async function drawImage(env: Partial<Env>, plan: ImagePlan, baseName: string, n: number): Promise<PostImage> {
  const { model } = imagesStatus(env);
  const draw = () => runModel(env, model, buildPrompt(plan.prompt), Math.floor(Math.random() * 2_147_483_647));
  // "Capacity temporarily exceeded" (3040) happens on the big model: one retry.
  const bytes = await draw().catch(async (err: unknown) => {
    if (!/3040|capacity/i.test(String(err))) throw err;
    await new Promise((r) => setTimeout(r, 3000));
    return draw();
  });
  const type = detectImageType(bytes);
  if (!type) throw new Error('the model returned an unknown image format');
  const file = `${fileBase(baseName)}-${n}-${crypto.randomUUID().slice(0, 6)}.${type.ext}`;
  const alt = cleanAlt(plan.alt || '') || 'Illustration for this guide';
  await env.BLOG_IMAGES!.put(file, bytes, {
    httpMetadata: { contentType: type.contentType, cacheControl: 'public, max-age=31536000, immutable' },
    customMetadata: { alt: ascii(alt, 200), scene: ascii(plan.prompt, 600), model },
  });
  return { url: `${IMAGE_PATH}${file}`, alt, section: (plan.section || '').trim() };
}

export interface GeneratedImages {
  images: PostImage[];
  errors: string[];
  /** Briefs without a picture yet: failed, or over `maxDraws`. */
  pending: ImagePlan[];
  /** Pictures drawn or attempted (each costs neurons). */
  drawn: number;
}

/**
 * Up to three images, cover first: reused from the library when it already has
 * the scene, otherwise drawn (at most `maxDraws`) and stored. A failed image is
 * skipped, its reason added to `errors` and its brief to `pending`.
 */
export async function generateImages(
  env: Partial<Env>,
  plans: ImagePlan[],
  baseName: string,
  library: LibraryImage[] = [],
  maxDraws = IMAGES_PER_POST,
): Promise<GeneratedImages> {
  const wanted = plans.filter((p) => p && typeof p.prompt === 'string' && p.prompt.trim()).slice(0, IMAGES_PER_POST);
  const status = imagesStatus(env);
  if (!status.configured) return { images: [], errors: [status.problem || 'Images are not configured'], pending: wanted, drawn: 0 };
  if (!wanted.length) return { images: [], errors: ['The writer returned no image descriptions'], pending: [], drawn: 0 };

  // Pick reused pictures first, one by one, so a post never shows the same one twice.
  const similarity = await librarySimilarity(env, wanted, library);
  const taken = new Set<string>();
  let draws = 0;
  const jobs = wanted.map((plan, i) => {
    const hit = findLibraryImage(library, plan, plan.cover ?? i === 0, taken, similarity?.[i]);
    if (hit) taken.add(hit.file);
    return { plan, hit, draw: !hit && draws++ < maxDraws };
  });

  const settled = await Promise.allSettled(
    jobs.map(async ({ plan, hit, draw }, i): Promise<PostImage | null> => {
      if (hit) return { url: `${IMAGE_PATH}${hit.file}`, alt: cleanAlt(hit.alt), section: (plan.section || '').trim(), reused: true };
      return draw ? drawImage(env, plan, baseName, i + 1) : null;
    }),
  );

  const out: GeneratedImages = { images: [], errors: [], pending: [], drawn: jobs.filter((j) => j.draw).length };
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled' && r.value) out.images.push({ ...r.value, cover: jobs[i].plan.cover ?? i === 0 });
    else out.pending.push({ ...jobs[i].plan, cover: jobs[i].plan.cover ?? i === 0 });
    if (r.status === 'rejected') out.errors.push(`Image ${i + 1}: ${friendlyImageError(r.reason)}`);
  });
  return out;
}

/** The article without our illustrations (before drawing a fresh set). */
export function stripBlogImages(body: string): string {
  return body
    .replace(/^!\[[^\]\n]*\]\(\/blog-img\/[^)\s]+\)[ \t]*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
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
 * Generate and place a post's images: one becomes the cover (shown above the
 * article and used for social previews), the rest go inside the body.
 */
export async function illustrateDraft(
  env: Partial<Env>,
  opts: { body: string; plans: ImagePlan[]; baseName: string; library?: LibraryImage[]; maxDraws?: number },
): Promise<GeneratedImages & { body: string; coverImage: string | null }> {
  const made = await generateImages(env, opts.plans, opts.baseName, opts.library, opts.maxDraws);
  if (made.errors.length) console.error(`Blog images for "${opts.baseName}": ${made.errors.join(' | ')}`);
  const cover = made.images.find((i) => i.cover);
  return { ...made, body: insertImages(opts.body, made.images.filter((i) => i !== cover)), coverImage: cover?.url ?? null };
}
