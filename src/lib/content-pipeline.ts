// Keyword-driven blog content pipeline.
//
// Philosophy: this does NOT try to evade AI-content detectors. It produces
// genuinely useful, original, sourced articles and gates them behind a quality
// scorer + human review. That is what Google's "scaled content abuse" policy
// rewards and what gets a page cited by LLMs: the durable strategy.
//
// Every article is long-form: at least MIN_WORDS (4,000) words in 10-12
// sections, with a quick answer, takeaways, tables, steps, checklists, callouts,
// an FAQ and a sources list. The writer returns the parts as JSON; this file
// assembles them, so the structure never depends on the model's mood. Facts and
// links come from the verified pack in article-facts.ts, and any other link is
// dropped. If a draft comes back short, its thinnest sections are extended; if its
// questions are missing, the writer is asked for them on their own.
//
// The writing model is configurable: an OpenAI-compatible Responses API (e.g.
// Codex models via the VNAI Pro gateway) or Claude; see src/lib/ai-writer.ts.

import type { Env } from '@/db';
import { writeText, type WriterUsage } from '@/lib/ai-writer';
import { IMAGES_PER_POST, drawableBrief, libraryFor, type ImagePlan, type LibraryImage } from '@/lib/blog-images';
import { factPack, isAllowedPath, relatedContext, relatedPages, type SourceKey } from '@/lib/article-facts';
import { FAQ_HEADING, MIN_WORDS, SOURCES_HEADING, scoreQuality, visibleWords } from '@/lib/article-quality';
import { SRC } from '@/lib/sources';
import { SITE_URL } from '@/lib/site';

export type SearchIntent = 'informational' | 'commercial' | 'transactional' | 'navigational';

export interface GeneratedPost {
  title: string;
  slug: string;
  description: string;
  keyword: string;
  body: string; // markdown
  words: number;
  qualityScore: number;
  qualityNotes: string[];
  /** Which model wrote it, e.g. "gpt-6.1-sol via api.vibi.top". */
  model?: string;
  /** Tokens spent on the draft (and any extension rounds). */
  usage: WriterUsage;
  /** The writer's three illustration briefs (cover first). */
  images: ImagePlan[];
  /** Set once the images are drawn (src/lib/blog-images.ts). */
  coverImage?: string | null;
  imageNotes?: string[];
}

/** What the writer is asked for; drafts usually land a little under. */
const TARGET_WORDS = 4400;
const MAX_EXTENSIONS = 2;
/** Fewer sections than this is a broken answer, not a short article. */
const MIN_SECTIONS = 6;
/** With fewer usable questions than this, the writer is asked for the FAQ on its own. */
const MIN_QUESTIONS = 4;

export function slugify(s: string, max = 70): string {
  const full = s
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s-]+/g, '-');
  // Cut at a word, never in the middle of one.
  return full.length <= max ? full : full.slice(0, max + 1).replace(/-[^-]*$/, '');
}

const systemPrompt = (topic: string) => `You are the senior writer of CarVinLookup, a U.S. website about vehicle history and safe used-car buying. You write the most complete and practical article on the web about one question, for an ordinary American who is about to buy, sell or title a vehicle.

ACCURACY (the most important part)
- For laws, agencies, databases, deadlines, legal limits and statistics, use only the VERIFIED FACTS below. Each fact ends with its source key in braces, like {nicbBuying}. The first time you use a fact, link words of your own sentence to exactly that source, like this: [NICB warns that a flooded car can have a clean title](src:nicbBuying). Always a link around words; a bare key is not a citation. One link per claim; never cite a source for something it does not cover. The link sits inside the sentence that makes the point: never add a sentence just to point at a source or a page ("See what NICB says", "Our guide explains more").
- The facts are a reference, not an outline: use only the ones this article needs.
- Everything else must be durable, widely accepted practical knowledge (how to inspect, what to ask, how paperwork usually works), stated without invented numbers. If you are not sure something is true across the U.S., say that it varies and where to check, or leave it out.
- Never state a specific state's rule, fee, form, deadline or threshold.
- Never give prices, typical costs, percentages or statistics that are not in the facts. When a worked example needs numbers, use round ones and open it with "> **Example (made-up numbers):**".
- Never invent people, quotes, reviews, testimonials, case studies, surveys or tests, and never claim experience ("we inspected", "in my years as a mechanic").
- Say nothing about CarVinLookup's reports beyond the facts, nothing about its prices or subscriptions, and never name another vehicle-history company or price guide. Never call any report or data "official".
- This is general information, not legal, financial or mechanical advice: where money or law is at stake, say who to ask.

WRITING
- Write like a plain-spoken expert explaining it to a friend across the kitchen table: short sentences, active verbs, "you", concrete nouns. Explain a term of art once, in passing.
- Paragraphs of 2 to 4 sentences. Be specific: what it looks like, who does what, why it happens, what usually comes next, what to say, what can go wrong. Prefer one telling detail over three general warnings.
- Decide who the reader is (buyer, seller or owner) and address every instruction to that person.
- Commit. Hedge only where it truly depends, and then say on what. Give each warning once, in the section where it matters most. Send the reader to the state motor vehicle agency at most 3 times in the whole article, each time with the exact question to ask. Do not keep telling them to pause, verify, document or consult.
- Stay on the question. Get your length from the topic itself: how it works step by step, each common scenario and what to do in it, what each document or result looks like and means, what to say word for word, decision tables, timelines, exceptions, mistakes.
- No generic used-car sections (matching VINs, open recalls, mileage disclosure, the Buyers Guide, flood signs, a general inspection) unless the topic is about them: give one sentence and link our page instead. Hundreds of articles share this site, so each must be worth reading after the others.
- No detours either: nothing about motorcycles, imports, recalls, flood signs or payment scams in an article that is not about them.
- Every paragraph adds something new. Never restate a point from another section, never announce what you are about to say, no closing pep talk. Read each sentence back: it must be literally true and say what you mean.
- Do not use: "in today's world", "when it comes to", "it's important to note", "navigate", "delve", "crucial", "peace of mind", "game-changer", "look no further", "rest assured". Few em dashes, no emoji, no exclamation marks.

FORMAT (GitHub-flavored Markdown inside the JSON strings)
- Inside a section never use # or ##. Use ### subheadings that read like things people look up.
- Pick the format that fits: numbered steps for procedures, "- [ ] " checklists for things to do at the car or the DMV, tables for comparisons (2 to 4 columns, short cells), bullets for parallel items, prose for explanation. Put prose between two lists.
- Callouts are blockquotes that start with a bold label: "> **Tip:**", "> **Watch out:**", "> **Ask the seller:**", "> **Example (made-up numbers):**".
- No HTML, no images, no code blocks, and no links except the two kinds allowed below.

${factPack(topic)}`;

const str = { type: 'string' };
const list = (properties: Record<string, unknown>) => ({
  type: 'array',
  items: { type: 'object', additionalProperties: false, required: Object.keys(properties), properties },
});

const IMAGES_JSON_SCHEMA = list({ prompt: str, alt: str, section: str, reuse: str });

const FAQ_JSON_SCHEMA = list({ q: str, a: str });

const ARTICLE_SCHEMA = {
  name: 'article',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['plan', 'title', 'description', 'quickAnswer', 'intro', 'takeaways', 'faq', 'sections', 'images'],
    properties: {
      // Written first (schema order) and thrown away: planning stops sections from overlapping.
      plan: { type: 'array', items: str },
      title: str,
      description: str,
      quickAnswer: str,
      intro: str,
      takeaways: { type: 'array', items: str },
      // Before the sections: written last, the answers came out careless and sometimes wrong.
      faq: FAQ_JSON_SCHEMA,
      sections: list({ heading: str, markdown: str }),
      images: IMAGES_JSON_SCHEMA,
    },
  },
};

const FAQ_SCHEMA = {
  name: 'faq',
  schema: { type: 'object', additionalProperties: false, required: ['faq'], properties: { faq: FAQ_JSON_SCHEMA } },
};

const ADDITIONS_SCHEMA = {
  name: 'additions',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['additions'],
    properties: { additions: list({ heading: str, markdown: str }) },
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
- "prompt": one or two sentences a photographer could shoot: ONE clear subject in a simple, physically ordinary setting that shows what the section is about (water stains on a car's carpet, worn brake pedal rubber, rows of cars at an auction yard, a hand running along a door edge…). Prefer side views and close-ups, with badges and plates out of the shot. Any person appears only as hands or from behind. Ordinary unnamed vehicles: never a real brand or model.
- The image model can't write: anything with lettering comes out as nonsense. So a VIN plate, label, sticker, document, form, book, phone or computer screen, gauge or sign must not be in the scene, even when the article is about one. Show the place or the action instead: for reading a VIN, a person from behind leaning toward the windshield of a parked car; for paperwork, two people shaking hands beside a car.
- Make the three pictures clearly different: images[0] is a wide shot with a whole car or place in it; images[1] and images[2] use different subjects and distances from it and from each other.
- Say only what is in the frame. Never write "no…", "without…" or "avoid…": the image model draws the things you name.
- "alt": a plain description of what the picture shows, under 120 characters, without "image of" or "photo of".
- "reuse": an id from the picture library below when that picture already shows what this section (or the cover) needs, else "". Reusing saves money, so prefer it when the picture truly fits the text; never force an unrelated one. Use each id at most once, and an id marked [cover taken] only for images[1] or images[2]. Always fill in prompt and alt too.`;

// Left alone, the writer gives every article the same cover (a buyer walking
// around a sedan in a driveway). 12 x 11 combinations, picked by topic.
const COVER_VEHICLES = [
  'a blue compact sedan', 'a white pickup truck', 'a red hatchback', 'a silver crossover SUV', 'a dark green station wagon', 'a black coupe',
  'a beige minivan', 'a gray full-size SUV', 'an orange compact crossover', 'a cream-colored older sedan', 'a burgundy sedan', 'a light blue pickup truck',
];
const COVER_PLACES = [
  'a suburban driveway under big trees', 'a quiet city street with brick buildings', 'a used-car lot on a clear morning', 'a gravel farm lane',
  'a supermarket parking lot', 'the open bay of a small repair garage', 'a coastal road pull-out', 'an apartment parking area',
  'a residential street after light snow', 'a desert roadside under a wide sky', 'a leafy park entrance in autumn',
];

function coverSetting(topic: string): string {
  let h = 7;
  for (const c of topic.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 1_000_003;
  return `Cover setting, so covers differ between articles: ${COVER_VEHICLES[h % COVER_VEHICLES.length]} at ${COVER_PLACES[h % COVER_PLACES.length]}. When the article is about another kind of vehicle (a motorcycle, trailer, RV, damaged or very old car), show that one there instead, and let what is happening in the scene fit the topic.`;
}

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
    .slice(0, IMAGES_PER_POST)
    .map((p, i) => drawableBrief({ ...p, cover: i === 0 }, i));
}

/** The JSON object in a model answer (Claude may wrap it in prose or fences). */
function parseJson(raw: string): Record<string, unknown> {
  try {
    const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) as unknown;
    if (j && typeof j === 'object') return j as Record<string, unknown>;
  } catch {
    /* reported below */
  }
  throw new Error('The writer returned an unreadable draft (invalid JSON); nothing was saved.');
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
    .filter((h): h is string => Boolean(h) && h !== FAQ_HEADING && h !== SOURCES_HEADING && h !== TAKEAWAYS_HEADING);
  const user = `Plan the illustrations for this published article on CarVinLookup.

Title: ${title}
Its ## headings (use these exact texts for "section"):
${headings.map((h) => `- ${h}`).join('\n') || '- (none)'}

Article (Markdown):
${body.slice(0, 12000)}

Return JSON {"images": [...]} where:
${IMAGE_RULES}
${coverSetting(title)}

${libraryPrompt(offered)}`;
  const { text } = await writeText(env, {
    system: 'You are the photo editor for a U.S. used-car buying guide. You brief a photographer; you never invent facts.',
    user,
    maxTokens: 1500,
    jsonSchema: IMAGE_PLAN_SCHEMA,
  });
  try {
    return toPlans(parseJson(text).images, offered);
  } catch {
    return [];
  }
}

// --- Turning the writer's parts into one Markdown article -------------------

export const TAKEAWAYS_HEADING = 'Key takeaways';

const SOURCE_LABEL = new Map<string, string>(Object.values(SRC).map((s) => [s.href, s.label]));

/** "NICB — buying a used vehicle: cloning…" -> "NICB": link text for a citation that has none. */
const shortLabel = (key: SourceKey) => SRC[key].label.split(' — ')[0];

/** The URL a link may point to: a verified source or one of our own pages, else "". */
function allowedHref(target: string): string {
  const source = SRC[target.replace(/^src:\s*/, '') as SourceKey]?.href;
  if (source) return source;
  if (SOURCE_LABEL.has(target)) return target;
  const path = target.replace(SITE_URL, '').replace(/^https?:\/\/(?:www\.)?carvinlookup\.us/, '') || '/';
  const clean = path === '/' ? '/#vin-search' : path.replace(/\/+$/, '');
  return clean.startsWith('/') && isAllowedPath(clean) ? clean : '';
}

// An image | [text](target) or [text]{key} | a key with no link text: (src:key) or {key}
const LINKS = /!\[[^\]]*\]\([^)]*\)|\[([^\][]+)\](?:\(\s*(src:\s*\w+|[^)\s]+)(?:\s+"[^"]*")?\s*\)|\{(\w+)\})| ?(?:\(src:\s*(\w+)\)|\{(\w+)\})/g;

/**
 * Expand [text](src:key) to the real URL and keep only links an article may
 * carry: our verified sources and our own pages. Anything else becomes plain
 * text. A source is linked up to four times per article, one of our pages twice.
 * A key the writer left without link text becomes a short citation.
 */
export function cleanLinks(md: string, seen: Map<string, number> = new Map()): string {
  const lastAt = new Map<string, number>();
  return md.replace(LINKS, (whole, linkText: string, target: string, textKey: string, srcKey: string, bareKey: string, at: number) => {
    if (whole.startsWith('!')) return '';
    const text = linkText?.trim();
    const bare = srcKey || bareKey;
    const href = allowedHref(target || textKey || bare);
    // "{year}" in a message template is the writer's own text, not a source key.
    if (!href) return text || (bareKey && !/[a-z][A-Z]/.test(bareKey) ? whole : '');
    const uses = (seen.get(href) || 0) + 1;
    const repeated = uses > (href.startsWith('http') ? 4 : 2);
    if (bare) {
      const justLinked = at - (lastAt.get(href) ?? -1000) < 300;
      if (repeated || justLinked) return '';
    }
    if (repeated) return text;
    seen.set(href, uses);
    lastAt.set(href, at);
    return bare ? ` ([${shortLabel(bare as SourceKey)}](${href}))` : `[${text}](${href})`;
  });
}

/** One part's Markdown: real line breaks, ### at most, no raw HTML. */
function cleanMarkdown(md: string, seen: Map<string, number>): string {
  return cleanLinks(md.replace(/\r\n?/g, '\n'), seen)
    .replace(/^[ \t]*#{1,2}[ \t]+/gm, '### ')
    .replace(/<\/?[a-z][^>\n]*>/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

interface Article {
  title: string;
  description: string;
  quickAnswer: string;
  intro: string;
  takeaways: string[];
  sections: { heading: string; markdown: string }[];
  faq: { q: string; a: string }[];
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const rows = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object') : []);

/** The questions that can be printed. Now and then the writer repeats one, or puts it where its answer belongs. */
const toQuestions = (v: unknown) =>
  rows(v)
    .map((f) => ({ q: text(f.q ?? f.question).replace(/^#+\s*/, ''), a: text(f.a ?? f.answer) }))
    .filter((f, i, all) => f.q && visibleWords(f.a) > 15 && all.findIndex((x) => x.q === f.q && visibleWords(x.a) > 15) === i);

function toArticle(j: Record<string, unknown>): Article {
  const a: Article = {
    title: text(j.title).replace(/^#+\s*/, ''),
    description: text(j.description),
    quickAnswer: text(j.quickAnswer),
    intro: text(j.intro),
    takeaways: Array.isArray(j.takeaways) ? j.takeaways.map(text).filter(Boolean) : [],
    sections: rows(j.sections)
      .map((s) => ({ heading: text(s.heading).replace(/^#+\s*/, ''), markdown: text(s.markdown) }))
      .filter((s) => s.heading && s.markdown),
    faq: toQuestions(j.faq),
  };
  if (!a.title || !a.sections.length) throw new Error('The writer returned an incomplete draft; nothing was saved.');
  return a;
}

/** The finished article: quick answer, intro, takeaways, sections, FAQ, sources. */
export function assemble(a: Article): string {
  const seen = new Map<string, number>();
  const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();
  const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // The answer box and takeaways carry no links: they are what search and AI answers quote.
  const unlinked = (s: string) => oneLine(cleanLinks(s).replace(/ ?\(\[[^\]]+\]\([^)]*\)\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'));
  const parts = [
    a.quickAnswer && `> **Quick answer:** ${unlinked(a.quickAnswer).replace(/^\*{0,2}quick answer:?\*{0,2}\s*/i, '')}`,
    cleanMarkdown(a.intro, seen),
    a.takeaways.length > 0 &&
      `## ${TAKEAWAYS_HEADING}\n\n${a.takeaways.map((t) => `- ${unlinked(t.replace(/^[-*•]\s*/, ''))}`).join('\n')}`,
    ...a.sections.map((s) => {
      // Some drafts repeat the heading as the first line of the section, or above the text that extends it.
      const body = cleanMarkdown(s.markdown, seen).replace(/^###[ \t]+(.+)\n+/gm, (m, h: string) =>
        plain(h) === plain(s.heading) ? '' : m,
      );
      return `## ${s.heading}\n\n${body}`;
    }),
    a.faq.length > 0 &&
      `## ${FAQ_HEADING}\n\n${a.faq.map((f) => `### ${oneLine(f.q)}\n\n${cleanMarkdown(f.a, seen)}`).join('\n\n')}`,
  ].filter((p): p is string => Boolean(p));

  const body = linkVinSearch(parts.join('\n\n'));
  const cited = [...new Set([...body.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1]))];
  const sources = cited.length ? `${cited.map((u) => `- [${SOURCE_LABEL.get(u) || u}](${u})`).join('\n')}\n\n` : '';
  return `${body}\n\n## ${SOURCES_HEADING}\n\n${sources}*This guide is general information, not legal, financial or mechanical advice. Title and registration rules differ by state, so confirm them with your state's motor vehicle agency.*`;
}

/** Articles must lead to the VIN search: when the writer forgot, link the first mention of a check or report. */
export function linkVinSearch(body: string): string {
  if (body.includes('](/#vin-search)')) return body;
  const phrase = /\b(?:vehicle history (?:report|check|search)|title and history (?:report|check)|VIN (?:check|search|report)|history (?:report|check|search))\b/i;
  const lines = body.split('\n');
  const start = lines.findIndex((l) => l.startsWith('## ') && l !== `## ${TAKEAWAYS_HEADING}`);
  for (let i = Math.max(0, start); i < lines.length; i++) {
    // Plain paragraphs and list items only, and never inside an existing link.
    if (/^(#|\||>|!)/.test(lines[i])) continue;
    const m = phrase.exec(lines[i].replace(/\[[^\]]*\]\([^)]*\)/g, (l) => '\u0000'.repeat(l.length)));
    if (!m) continue;
    lines[i] = `${lines[i].slice(0, m.index)}[${m[0]}](/#vin-search)${lines[i].slice(m.index + m[0].length)}`;
    break;
  }
  return lines.join('\n');
}

function addUsage(a: WriterUsage, b: WriterUsage): WriterUsage {
  return { input: a.input + b.input, cached: a.cached + b.cached, output: a.output + b.output, reasoning: a.reasoning + b.reasoning };
}

/** Ask for more detail in the thinnest sections of a short draft and append it. */
async function extend(env: Partial<Env>, a: Article, words: number, topic: string): Promise<{ article: Article; usage: WriterUsage }> {
  const missing = MIN_WORDS + 250 - words;
  const each = 230;
  const count = Math.min(a.sections.length, Math.max(1, Math.ceil(missing / each)));
  const thin = a.sections
    .map((s, i) => ({ i, n: visibleWords(s.markdown) }))
    .sort((x, y) => x.n - y.n)
    .slice(0, count)
    .sort((x, y) => x.i - y.i)
    .map((x) => a.sections[x.i]);
  const user = `Your article "${a.title}" is ${words} words; the minimum is ${MIN_WORDS}. Extend ${count} of its sections.

All section headings (do not repeat what the others cover):
${a.sections.map((s) => `- ${s.heading}`).join('\n')}

For each section below, write ${each} to ${each + 60} more words that continue it with new, specific detail: the next step, what a result means, an edge case, a mistake to avoid, a short worked example. Start with a ### subheading that names the new detail, never with the section's own heading. Follow the same rules and format.

${thin.map((s) => `SECTION "${s.heading}" so far:\n${s.markdown}`).join('\n\n')}

Return JSON {"additions": [{"heading": exact section heading, "markdown": only the new text}]}.`;
  const res = await writeText(env, {
    system: systemPrompt(topic),
    user,
    maxTokens: 900 * count + 1000,
    headroom: 8000,
    jsonSchema: ADDITIONS_SCHEMA,
  });
  const additions = new Map(rows(parseJson(res.text).additions).map((x) => [text(x.heading).toLowerCase(), text(x.markdown)]));
  return {
    usage: res.usage,
    article: {
      ...a,
      sections: a.sections.map((s) => {
        const more = additions.get(s.heading.toLowerCase());
        return more ? { ...s, markdown: `${s.markdown}\n\n${more}` } : s;
      }),
    },
  };
}

/** How an FAQ answer is written, for the article itself and for a later call that asks for the FAQ alone. */
const FAQ_ANSWERS = `"a" is 45-90 words in plain sentences, and its FIRST sentence repeats the subject and verb of that same question as a true statement. q: "Can I drive it home the same day?" a: "You can drive it home the same day only if it is insured and ..." q: "Does a decoder show accidents?" a: "A decoder does not show accidents. It ..." Never open with "Yes", "No", "Usually" or "Maybe". Then the reason and the next step. The answer must not contradict the article, and nothing in it may belong to a different question.`;

/** Ask for the FAQ of a draft that came back without usable questions. */
async function askQuestions(env: Partial<Env>, a: Article, topic: string): Promise<{ article: Article; usage: WriterUsage }> {
  const user = `Your article "${a.title}" still needs its FAQ. The article:

${a.quickAnswer}

${a.sections.map((s) => `## ${s.heading}\n\n${s.markdown}`).join('\n\n')}

Return JSON {"faq": [...]} with 6 objects {"q", "a"}: things readers ask right after reading this, about this exact topic, that none of its sections answers. ${FAQ_ANSWERS}`;
  const res = await writeText(env, {
    system: systemPrompt(topic),
    user,
    maxTokens: 2000,
    headroom: 4000,
    jsonSchema: FAQ_SCHEMA,
  });
  const faq = toQuestions(parseJson(res.text).faq);
  return { usage: res.usage, article: faq.length > a.faq.length ? { ...a, faq } : a };
}

/**
 * Write a long-form draft for a keyword. `angle` narrows it when a page on our
 * site already covers the obvious version of the topic.
 */
export async function generatePost(
  env: Partial<Env>,
  keyword: string,
  intent: SearchIntent = 'informational',
  library: LibraryImage[] = [],
  angle = '',
): Promise<GeneratedPost> {
  const offered = libraryFor(library, keyword);
  const topic = `${keyword} ${angle}`;
  const ours = relatedPages(keyword);
  const user = `Write the article for this Google search: "${keyword}"
${angle ? `\nAngle: ${angle}\n` : ''}
Search intent: ${intent}. Reader: someone in the United States dealing with this right now.

${relatedContext(keyword)}

LENGTH: at least ${MIN_WORDS} words of article text, aim for ${TARGET_WORDS}. Shorter drafts are rejected. That means 10 or 11 sections of 330 to 400 words each, plus the FAQ.

Return JSON with exactly these keys:
- "plan": 10 or 11 strings, one per section in order: "heading: what only this section tells the reader" (under 25 words each). Each must answer a different question about this topic, with no overlap; most should be things a reader will not find on page one of Google. Then write every section in full, keeping to its own line of the plan.
- "title": the H1, 45-60 characters, plain and specific, with the topic in natural words. No year, no brand, no "everything/what you need to know", no "ultimate guide", no "explained".
- "description": meta description, 140-155 characters, says what the reader will learn.
- "quickAnswer": 45-70 words that answer the search completely on their own. No links.
- "intro": 2 or 3 paragraphs, 100-160 words: the situation the reader is in, what is at stake, what the article helps them decide. Not "in this article".
- "takeaways": 6 one-sentence points, each a concrete fact or action.
- "faq": 6 objects {"q", "a"}: things readers ask right after the main question, about this exact topic, that no section in your plan answers. ${FAQ_ANSWERS}
- "sections": 10 or 11 objects {"heading", "markdown"}. heading: sentence case, specific, no numbering. markdown: 330-400 words that open with a 1-2 sentence direct answer to the heading, then the detail.
  Across the article include at least 2 tables, 2 numbered procedures, 1 checklist of 8 or more items, and 4 callouts (one a worked example); one section on mistakes or edge cases; and one on what to do if something goes wrong.
- "images": see below.

LINKS: cite 4 to 9 different sources from the list, each only where it supports a claim, and link at least 5 different pages on our site where they help the reader: "/#vin-search" once, where checking the VIN is the natural next step${ours.length ? `, ${ours.join(', ')},` : ''} and others from the list. Link text describes the target.

${IMAGE_RULES}
${coverSetting(keyword)}

${libraryPrompt(offered)}`;

  const ask = () =>
    writeText(env, {
      system: systemPrompt(topic),
      user,
      // A real draft uses about 8,000 tokens, thinking included. Prepaid gateways reserve
      // credit for the whole budget before they start, so keep it close to that.
      maxTokens: 12000,
      headroom: 4000,
      jsonSchema: ARTICLE_SCHEMA,
    });
  let first = await ask();
  let parsed = parseJson(first.text);
  let article = toArticle(parsed);
  let usage = first.usage;
  // About once in fifty drafts the writer plans ten sections and returns one. There is nothing to extend, so ask again.
  if (article.sections.length < MIN_SECTIONS) {
    console.error(`"${keyword}": only ${article.sections.length} section(s) came back; asking again.`);
    first = await ask();
    parsed = parseJson(first.text);
    article = toArticle(parsed);
    usage = addUsage(usage, first.usage);
    if (article.sections.length < MIN_SECTIONS) {
      throw new Error(`The writer returned only ${article.sections.length} of 10 sections, twice; nothing was saved.`);
    }
  }
  // 2 of the 11 automatic drafts of 30 December 2026 to 1 January 2027 came back without usable questions and went live like that.
  if (article.faq.length < MIN_QUESTIONS) {
    console.error(`"${keyword}": ${article.faq.length} of ${rows(parsed.faq).length} questions can be used; asking for the FAQ again.`);
    try {
      const more = await askQuestions(env, article, topic);
      article = more.article;
      usage = addUsage(usage, more.usage);
    } catch (err) {
      // Keep the draft: the quality gate holds one without an FAQ for review.
      console.error(`The FAQ for "${keyword}" failed: ${err instanceof Error ? err.message : err}`);
    }
  }
  let body = assemble(article);

  for (let round = 0; round < MAX_EXTENSIONS && visibleWords(body) < MIN_WORDS; round++) {
    try {
      const more = await extend(env, article, visibleWords(body), topic);
      article = more.article;
      usage = addUsage(usage, more.usage);
      body = assemble(article);
    } catch (err) {
      // Keep the draft: the quality gate holds a short one for review.
      console.error(`Extending "${keyword}" failed: ${err instanceof Error ? err.message : err}`);
      break;
    }
  }

  const { score, notes, words } = scoreQuality(body, keyword);
  return {
    title: article.title,
    // The search phrase makes a short, stable URL; one-word topics use the title.
    slug: slugify(keyword.trim().split(/\s+/).length >= 3 ? keyword : article.title),
    description: article.description,
    keyword,
    body,
    words,
    qualityScore: score,
    qualityNotes: notes,
    model: first.model,
    usage,
    images: toPlans(parsed.images, offered),
  };
}
