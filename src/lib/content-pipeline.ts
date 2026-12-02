// Keyword-driven blog content pipeline.
//
// Philosophy: this does NOT try to evade AI-content detectors. It produces
// genuinely useful, original, E-E-A-T-rich drafts and gates them behind a
// quality scorer + human review. That is what Google's "scaled content abuse"
// policy rewards and what gets a page cited by LLMs — the durable strategy.
//
// The writing model is configurable — an OpenAI-compatible Responses API (e.g.
// Codex models via the VNAI Pro gateway) or Claude; see src/lib/ai-writer.ts.

import type { Env } from '@/db';
import { writeText } from '@/lib/ai-writer';
import { IMAGES_PER_POST, libraryFor, type ImagePlan, type LibraryImage } from '@/lib/blog-images';

export interface ContentBrief {
  keyword: string;
  title: string;
  intent: 'informational' | 'commercial' | 'transactional' | 'navigational';
  outline: string[];
  description: string;
}

export interface GeneratedPost {
  title: string;
  slug: string;
  description: string;
  keyword: string;
  body: string; // markdown
  qualityScore: number;
  qualityNotes: string[];
  /** Which model wrote it, e.g. "gpt-6.1-sol via api.vibi.top". */
  model?: string;
  /** The writer's three illustration briefs (cover first). */
  images: ImagePlan[];
  /** Set once the images are drawn (src/lib/blog-images.ts). */
  coverImage?: string | null;
  imageNotes?: string[];
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 70);
}

const SYSTEM_PROMPT = `You are the editorial writer for CarVinLookup, a U.S. vehicle-history-report service (VIN checks built on NMVTIS title data plus insurance, salvage, lien, and odometer records; NICB's VINCheck is a separate free tool, NOT a source of our reports).

Write genuinely helpful articles for used-car buyers. Requirements:
- Original, specific, and accurate. Cite the real U.S. systems by name (NMVTIS, NICB, DMV, title brands like salvage/rebuilt/flood/junk).
- First-hand, practical guidance a buyer can act on. Concrete steps, real numbers, real edge cases.
- Plain, direct American English. No fluff, no keyword stuffing, no "in today's world" filler.
- Demonstrate experience and expertise (E-E-A-T). Be honest about limitations.
- Output GitHub-flavored Markdown. Use ## and ### headings, short paragraphs, bullet lists, and at most one comparison table when it genuinely helps.
- Naturally link to "/#vin-search" once where a VIN check is the obvious next step. Do not over-link. Where relevant you may also link our guides: /salvage-check, /odometer-check, /lien-check, /flood-damage-check, /stolen-vehicle-check, /recalls, /vin-decoder, /how-to.
- Do NOT fabricate statistics or cite sources you are unsure of. Prefer durable, verifiable claims.
- NEVER invent people, quotes, testimonials, reviews, "case studies", or anecdotes about named or unnamed buyers presented as real. Use clearly hypothetical examples ("For example, if a seller…") instead.
- Do not state prices, fees, or features of CarVinLookup or of any competitor, and do not write comparisons against named competitors.
- Do not claim the report includes NICB data, and never call any data "official".`;

const IMAGES_JSON_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    additionalProperties: false,
    required: ['prompt', 'alt', 'section', 'reuse'],
    properties: {
      prompt: { type: 'string' },
      alt: { type: 'string' },
      section: { type: 'string' },
      reuse: { type: 'string' },
    },
  },
};

const POST_SCHEMA = {
  name: 'blog_post',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['title', 'description', 'body', 'images'],
    properties: {
      title: { type: 'string' },
      description: { type: 'string' },
      body: { type: 'string' },
      images: IMAGES_JSON_SCHEMA,
    },
  },
};

const IMAGE_PLAN_SCHEMA = {
  name: 'blog_images',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['images'],
    properties: { images: IMAGES_JSON_SCHEMA },
  },
};

// What the writer must follow when it describes the illustrations. The image
// model gets these scenes wrapped in a house style (buildPrompt in
// blog-images.ts) and draws whatever is named, so briefs say only what IS there.
const IMAGE_RULES = `"images" — exactly ${IMAGES_PER_POST} illustrations:
- images[0] is the cover for the whole article: set "section" to "".
- images[1] and images[2] each illustrate a DIFFERENT ## section: set "section" to that heading's exact text.
- "prompt": one or two sentences a photographer could shoot: ONE clear subject in a simple, physically ordinary setting that shows what the section is about (a buyer seen from behind walking around a parked sedan, water stains on a car's carpet, worn brake pedal rubber, rows of cars at an auction yard, a hand running along a door edge…). Prefer side views and close-ups, with badges and plates out of the shot. Any person appears only as hands or from behind. Ordinary unnamed vehicles: never a real brand or model.
- The image model can't write: anything with lettering comes out as nonsense. So a VIN plate, label, sticker, document, form, book, phone or computer screen, gauge or sign must not be in the scene, even when the article is about one. Show the place or the action instead: for reading a VIN, a person from behind leaning toward the windshield of a parked car; for paperwork, two people shaking hands beside a car.
- Make the three pictures clearly different: images[0] is a wide shot with a whole car or place in it; images[1] and images[2] use different subjects and distances from it and from each other.
- Say only what is in the frame. Never write "no…", "without…" or "avoid…": the image model draws the things you name.
- "alt": a plain description of what the picture shows, under 120 characters, without "image of" or "photo of".
- "reuse": an id from the picture library below when that picture already shows what this section (or the cover) needs, else "". Reusing saves money, so prefer it when the picture truly fits the text; never force an unrelated one. Use each id at most once, and an id marked [cover taken] only for images[1] or images[2]. Always fill in prompt and alt too.`;

/** The stored pictures the writer may reuse, as "P1: what it shows". */
function libraryPrompt(offered: LibraryImage[]): string {
  if (!offered.length) return 'Picture library: empty, so set every "reuse" to "".';
  return `Picture library:\n${offered.map((i, n) => `P${n + 1}${i.isCover ? ' [cover taken]' : ''}: ${i.alt}`).join('\n')}`;
}

function toPlans(raw: unknown, offered: LibraryImage[]): ImagePlan[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object')
    .map((x) => ({
      prompt: typeof x.prompt === 'string' ? x.prompt.trim().slice(0, 600) : '',
      alt: typeof x.alt === 'string' ? x.alt.trim().slice(0, 160) : '',
      section: typeof x.section === 'string' ? x.section.trim().slice(0, 200) : '',
      reuse: typeof x.reuse === 'string' ? offered[Number(/^P(\d+)$/.exec(x.reuse.trim())?.[1]) - 1]?.file : undefined,
    }))
    .filter((p) => p.prompt)
    .slice(0, IMAGES_PER_POST);
}

/**
 * Image briefs for an article that already exists (e.g. posts published before
 * images were added). The body's ## headings are what "section" refers to.
 */
export async function planImages(
  env: Partial<Env>,
  title: string,
  body: string,
  library: LibraryImage[] = [],
): Promise<ImagePlan[]> {
  const offered = libraryFor(library, `${title} ${body.slice(0, 3000)}`);
  const headings = body
    .split('\n')
    .map((l) => /^##\s+(.+?)\s*#*\s*$/.exec(l.trim())?.[1])
    .filter((h): h is string => Boolean(h));
  const user = `Plan the illustrations for this published article on CarVinLookup.

Title: ${title}
Its ## headings (use these exact texts for "section"):
${headings.map((h) => `- ${h}`).join('\n') || '- (none)'}

Article (Markdown):
${body.slice(0, 12000)}

Return JSON {"images": [...]} where:
${IMAGE_RULES}

${libraryPrompt(offered)}`;
  const { text } = await writeText(env, {
    system: 'You are the photo editor for a U.S. used-car buying guide. You brief a photographer; you never invent facts.',
    user,
    maxTokens: 1500,
    jsonSchema: IMAGE_PLAN_SCHEMA,
  });
  try {
    return toPlans((JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as { images?: unknown }).images, offered);
  } catch {
    return [];
  }
}

/** Generate a draft article from a keyword. */
export async function generatePost(
  env: Partial<Env>,
  keyword: string,
  intent: ContentBrief['intent'] = 'informational',
  library: LibraryImage[] = []
): Promise<GeneratedPost> {
  const offered = libraryFor(library, keyword);
  const user = `Write a complete, publish-ready article targeting the search intent of: "${keyword}".

Audience: U.S. used-car buyers. Intent: ${intent}.

Return your answer as JSON with exactly these keys and nothing else:
{
  "title": "compelling, specific H1 (50-60 chars, includes the topic naturally)",
  "description": "meta description, 150-160 chars, compelling, includes the keyword naturally",
  "body": "the full article in GitHub-flavored Markdown, 700-1100 words, starting at ## (no H1 in the body)",
  "images": [ { "prompt": "…", "alt": "…", "section": "", "reuse": "" }, { … }, { … } ]
}

${IMAGE_RULES}

${libraryPrompt(offered)}`;

  const { text: raw, model } = await writeText(env, {
    system: SYSTEM_PROMPT,
    user,
    maxTokens: 6000,
    jsonSchema: POST_SCHEMA,
  });

  // Tolerant JSON extraction (model may wrap in prose or fences).
  const jsonStart = raw.indexOf('{');
  const jsonEnd = raw.lastIndexOf('}');
  let parsed: { title: string; description: string; body: string; images?: unknown };
  try {
    parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));
  } catch {
    // Fallback: treat the whole thing as the body.
    parsed = { title: keyword, description: '', body: raw };
  }

  const { score, notes } = scoreQuality(parsed.body, keyword);

  return {
    title: parsed.title || keyword,
    slug: slugify(parsed.title || keyword),
    description: parsed.description || '',
    keyword,
    body: parsed.body || '',
    qualityScore: score,
    qualityNotes: notes,
    model,
    images: toPlans(parsed.images, offered),
  };
}

/**
 * Heuristic quality gate (QRG-aligned). Not a detector-evasion tool — it checks
 * whether a draft is substantive enough to publish, and flags thin/spammy output
 * for human revision. Score 0-100; we recommend human review below ~75.
 */
export function scoreQuality(body: string, keyword: string): { score: number; notes: string[] } {
  const notes: string[] = [];
  let score = 100;

  const words = body.trim().split(/\s+/).filter(Boolean).length;
  if (words < 600) {
    score -= 25;
    notes.push(`Thin: ${words} words (aim for 700+).`);
  } else if (words > 1600) {
    score -= 8;
    notes.push(`Long: ${words} words — tighten.`);
  }

  const headings = (body.match(/^#{2,3}\s/gm) || []).length;
  if (headings < 3) {
    score -= 12;
    notes.push('Few subheadings — add structure (H2/H3).');
  }

  // Keyword should appear, but not be stuffed.
  const kw = keyword.toLowerCase();
  const density =
    (body.toLowerCase().split(kw).length - 1) / Math.max(words / 100, 1);
  if (density === 0) {
    score -= 10;
    notes.push('Primary keyword never appears.');
  } else if (density > 3) {
    score -= 15;
    notes.push('Keyword stuffing — reduce repetition.');
  }

  // Reward domain authority signals.
  const authority = /(NMVTIS|NICB|DMV|salvage|odometer|lien|title brand)/i.test(body);
  if (!authority) {
    score -= 12;
    notes.push('Missing authoritative U.S. data references (NMVTIS/NICB/DMV).');
  }

  // Invented people / testimonials / case studies are banned site-wide (CLAUDE.md).
  // Flag likely ones hard enough that the draft can't auto-publish.
  if (/case stud(y|ies)|testimonial|\b(buyer|customer|consumer|reader|driver) named [A-Z]|["“][^"”]{10,}["”]\s*[—–-]\s*[A-Z][a-z]+(\s+[A-Z]\.)?/i.test(body)) {
    score -= 40;
    notes.push('Possible invented testimonial, quote, or case study — rewrite as a clearly hypothetical example.');
  }
  // Prices or "statistics" without any source link need a human check.
  if (/\$\d|\b\d{1,3}(\.\d+)?\s?%/.test(body) && !/\]\(https?:\/\//.test(body)) {
    score -= 15;
    notes.push('Prices or percentages with no cited source link — verify or remove.');
  }

  // Penalize obvious filler.
  if (/in today'?s world|in this day and age|when it comes to/i.test(body)) {
    score -= 6;
    notes.push('Contains filler phrasing.');
  }

  score = Math.max(0, Math.min(100, score));
  if (score >= 75 && notes.length === 0) notes.push('Passes quality gate.');
  return { score, notes };
}
