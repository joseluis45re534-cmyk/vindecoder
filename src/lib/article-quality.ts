// Quality gate for blog drafts. Not a detector-evasion tool: it checks that an
// article is long, structured and sourced enough to publish, and flags the
// things a language model gets wrong (unsourced numbers, state rules from
// memory, invented testimonials, claims about our own report). Score 0-100;
// anything below the admin's threshold (80 by default) waits for a person.
//
// Pure functions, no imports with side effects: easy to test and cheap to run.

/** The owner's minimum for every article (visible words, sources list excluded). */
export const MIN_WORDS = 4000;
export const FAQ_HEADING = 'Frequently asked questions';
export const SOURCES_HEADING = 'Sources and further reading';

const IMAGE = /!\[[^\]]*\]\([^)]*\)/g;
const LINK = /\[([^\]]*)\]\([^)]*\)/g;
const sourcesSplit = new RegExp(`^## ${SOURCES_HEADING}\\s*$`, 'm');

/** The article without its sources list: the part a reader reads. */
function mainPart(md: string): string {
  return md.replace(/\r\n?/g, '\n').split(sourcesSplit)[0];
}

/** Words a reader sees: no URLs, images, table rules or Markdown marks. */
export function visibleWords(md: string): number {
  return mainPart(md)
    .replace(IMAGE, ' ')
    .replace(LINK, '$1')
    .replace(/^[ \t]*\|?(?:[ \t]*:?-{2,}:?[ \t]*\|?)+[ \t]*$/gm, ' ')
    .replace(/[|#>*_`]/g, ' ')
    .split(/\s+/)
    .filter((w) => /[a-z0-9]/i.test(w)).length;
}

const STATES =
  'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wyoming';
// Maine and Wisconsin are left out: the Used Car Rule exception is a verified fact.
const STATE_RULE = new RegExp(
  `[^.!?\\n]*\\b(?:${STATES})\\b[^.!?\\n]*\\b(?:law|laws|requires?|must|illegal|prohibits?|within \\d+|days|fee|threshold|percent|statute|deadline)\\b[^.!?\\n]*`,
  'g',
);
// A rule that links the state's own office is sourced. The writer is offered a
// state page only together with the verified fact that cites it (factPack()).
const FEDERAL_HOST = /(?:^|\.)(?:nhtsa|ftc|usa|ojp|justice|fbi|consumerfinance|cbp|epa|energy|dot|gsa|house|congress|ecfr|fueleconomy)\.gov$/i;
const STATE_HOST = /\.gov$|\.state\.[a-z]{2}\.us$|(?:^|\.)[a-z]{2}\.us$/i;
const SOURCED = '\u0002';
const markStateSources = (md: string) =>
  md.replace(/\[([^\]]*)\]\((?:https?:\/\/([^/)\s]+))?[^)]*\)/g, (_, label: string, host?: string) =>
    host && STATE_HOST.test(host) && !FEDERAL_HOST.test(host) ? label + SOURCED : label,
  );

// Prices, percentages and "one in five"-style statistics.
const NUMBERS =
  /\$\s?\d|\b(?!100\s?(?:%|percent))\d{1,3}(?:\.\d+)?\s?(?:%|percent\b)|\b\d[\d,.]*\s?(?:million|billion)\b|\bone (?:in|out of) (?:two|three|four|five|six|seven|eight|nine|ten|\d+)\b/i;
const HYPOTHETICAL = /\b(?:for example|example|suppose|imagine|hypothetical(?:ly)?|made-up|let's say|say (?:the|you|a|your)|pretend|assume|illustrat\w+)\b/i;

const FILLER =
  /in today'?s (?:world|market|fast)|in this day and age|when it comes to|it'?s (?:important|worth|crucial) (?:to note|noting)|navigat(?:e|ing) the (?:world|complex)|delve|look no further|peace of mind|game.?changer|the world of/gi;

const REPORT_BRANDS = /\b(?:carfax|autocheck|bumper\.com|epicvin|faxvin|vinaudit|carvertical|clearvin|kelley blue book|kbb)\b/i;

/** Blocks (paragraphs, lists, tables) that state a number with no source and no "for example". */
export function unsourcedNumbers(md: string): string[] {
  const blocks = mainPart(md).split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const flagged: string[] = [];
  let heading = '';
  blocks.forEach((b, i) => {
    if (b.startsWith('#')) heading = b;
    if (!NUMBERS.test(b.replace(LINK, '$1'))) return;
    const context = `${heading}\n${blocks[i - 1] || ''}\n${b}`;
    if (/\]\(https?:\/\//.test(b) || HYPOTHETICAL.test(context)) return;
    flagged.push(b.replace(/\s+/g, ' ').slice(0, 140));
  });
  return flagged;
}

/** Sentences that appear more than once: padding. */
function repeatedSentences(md: string): number {
  const seen = new Set<string>();
  let n = 0;
  for (const s of mainPart(md).replace(LINK, '$1').split(/(?<=[.!?])\s+|\n+/)) {
    const key = s.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
    if (key.split(' ').length < 8) continue;
    if (seen.has(key)) n++;
    seen.add(key);
  }
  return n;
}

const SMALL_WORDS = new Set(
  'a an the to for of on in by my your is are with and or how what do does can i you it vs from number tell been has have get find out when where which that this not without should will long before after need safe way'.split(' '),
);
const stem = (w: string) => (w.length > 4 ? w.replace(/(ing|ers|er|es|ed|s|e)$/, '') : w);

export function scoreQuality(body: string, keyword: string): { score: number; notes: string[]; words: number } {
  const notes: string[] = [];
  let score = 100;
  const lose = (points: number, note: string) => {
    score -= points;
    notes.push(note);
  };
  const text = mainPart(body);
  const words = visibleWords(body);

  // --- Length and structure ---
  if (words < MIN_WORDS) lose(25, `Too short: ${words.toLocaleString('en-US')} words (minimum ${MIN_WORDS.toLocaleString('en-US')}).`);
  const h2 = (text.match(/^##\s/gm) || []).length;
  const h3 = (text.match(/^###\s/gm) || []).length;
  if (h2 < 8) lose(10, `Only ${h2} main sections (aim for 10 or more).`);
  if (h3 < 6) lose(5, `Only ${h3} subheadings.`);
  if (!/^\|.+\|\s*\n\|?\s*:?-{2,}/m.test(text)) lose(5, 'No comparison table.');
  if (!/^\s*\d+[.)]\s/m.test(text)) lose(5, 'No numbered steps.');
  if (!/^\s*[-*+]\s/m.test(text)) lose(5, 'No bullet list or checklist.');
  const questions = (text.split(new RegExp(`^## ${FAQ_HEADING}`, 'm'))[1]?.match(/^###\s/gm) || []).length;
  if (!questions) lose(21, 'No FAQ: the questions and answers are missing.');
  else if (questions < 4) lose(5, `Only ${questions} question${questions === 1 ? '' : 's'} in the FAQ (aim for 6).`);

  // --- Topic: the search's meaningful words must appear early; no stuffing ---
  const kw = keyword.toLowerCase().trim();
  const early = new Set(text.slice(0, 4000).toLowerCase().split(/[^a-z0-9]+/).map(stem));
  const missing = kw.split(/[^a-z0-9]+/).filter((w) => w && !SMALL_WORDS.has(w) && !early.has(stem(w)));
  if (missing.length) lose(10, `The opening never mentions: ${missing.join(', ')}.`);
  const exact = text.toLowerCase().split(kw).length - 1;
  if (exact > 12 && exact / Math.max(words / 100, 1) > 1) lose(15, `Keyword stuffing: "${keyword}" appears ${exact} times.`);

  // --- Evidence ---
  const links = new Set([...text.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1]));
  if (links.size < 3) lose(10, `Only ${links.size} cited source${links.size === 1 ? '' : 's'} (aim for 5 or more).`);
  if (!/\]\(\/#vin-search\)/.test(text)) lose(3, 'Never links to the VIN search.');
  const own = new Set([...text.matchAll(/\]\((\/(?!blog-img\/)[^)\s]*)\)/g)].map((m) => m[1]));
  if (own.size < 3) lose(5, `Only ${own.size} link${own.size === 1 ? '' : 's'} to our own pages (aim for 5 or more).`);
  const numbers = unsourcedNumbers(body);
  if (numbers.length) lose(21, `Prices or statistics without a source: ${numbers.slice(0, 3).map((n) => `"${n}"`).join(' | ')}`);
  const rule = (markStateSources(text).match(STATE_RULE) || []).find((s) => !s.includes(SOURCED));
  if (rule) lose(21, `State-specific rule to verify: "${rule.trim().slice(0, 160)}"`);

  // --- Banned site-wide (CLAUDE.md): invented people, claims about our report, competitors ---
  if (
    /case stud(?:y|ies)|testimonial|\b(?:buyer|customer|consumer|reader|driver|seller|owner) named [A-Z]|["“][^"”\n]{10,}["”][ \t]*[—–-][ \t]*[A-Z][a-z]+(?:\s+[A-Z]\.)?/.test(text)
  ) {
    lose(40, 'Possible invented testimonial, quote or case study: rewrite as a clearly hypothetical example.');
  }
  if (/\b(?:in my|in our|i've|we've|we) (?:years of|experience|tested|inspected|interviewed|surveyed|analy[sz]ed)\b/i.test(text)) {
    lose(21, 'Claims first-hand experience or testing that did not happen.');
  }
  // "Our report does not include repair history" is true and welcome; the positive claim is not.
  const claims = text.match(
    /[^.\n]*\b(?:our|carvinlookup(?:'s)?) (?:vehicle history )?(?:reports?|checks?|data)\b[^.\n]{0,90}\b(?:nicb|service history|repair history|maintenance records|police (?:accident )?reports?|airbag)\b[^.\n]*/gi,
  );
  if (claims?.some((c) => !/\b(?:not|never|no|without|separate)\b|n't\b/i.test(c))) {
    lose(21, 'Says our report contains something it does not.');
  }
  // It has theft records, lien records, recall campaigns for the model year and the damage named in
  // auction listings: no theft flag, no accident records, and nothing that says what is still open.
  const about = /\b(?:our|carvinlookup(?:['’]s)?) (?:(?:own|full|paid|vehicle history|vin) )*(?:reports?|checks?)\b/i;
  const denied = /\b(?:not|never|no|without|separate)\b|n['’]t\b/i;
  const wrong = text.split(/\n|(?<=[.!?])\s/).find((s) =>
    about.test(s) && !denied.test(s) &&
    (/\b(?:theft flags?|theft[- ]risk|open liens?|accident (?:history|records?|reports?))\b/i.test(s) ||
      // "Our report lists the campaigns; NHTSA's lookup shows which open recalls the car still has" is right.
      (/\bopen (?:(?:nhtsa|safety) )*recalls?\b/i.test(s) && !/\b(?:campaigns?|look ?up)\b/i.test(s))));
  if (wrong) lose(21, `Says our report shows something it does not: "${wrong.trim().slice(0, 160)}"`);
  if (/\bofficial (?:nmvtis|vehicle history|vin|title) (?:reports?|checks?|data|records?)\b/i.test(text)) lose(21, 'Calls report data "official".');
  const brand = text.match(REPORT_BRANDS);
  if (brand) lose(21, `Names another report company (${brand[0]}).`);

  // --- Slips a reader would see at once: letters from another alphabet, an instruction to the editor ---
  const foreign = text.match(/[^\n]{0,30}[\u0370-\u1FFF\u2E80-\uDFFF\uF900-\uFAFF\uFF00-\uFFEF][^\n]{0,30}/);
  if (foreign) lose(21, `Letters from another alphabet: "${foreign[0].trim()}"`);
  const leaked = text.match(/[^.\n]*\b(?:when publishing|before publishing|as an ai\b|stray space|insert (?:link|image|source) here|word count)[^.\n]*/i);
  if (leaked) lose(21, `An editing instruction was left in the text: "${leaked[0].trim().slice(0, 120)}"`);

  // --- Writing ---
  const filler = text.match(FILLER) || [];
  if (filler.length > 1) lose(6, `Filler phrases: ${[...new Set(filler.map((f) => f.toLowerCase()))].slice(0, 4).join(', ')}.`);
  const repeats = repeatedSentences(body);
  if (repeats > 2) lose(10, `${repeats} sentences are repeated.`);

  score = Math.max(0, Math.min(100, score));
  if (!notes.length) notes.push('Passes quality gate.');
  return { score, notes, words };
}
