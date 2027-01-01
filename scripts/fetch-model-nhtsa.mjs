// Generates src/lib/model-nhtsa.ts from NHTSA's public APIs: the crash-test
// ratings, recall campaigns and owner complaints shown on
// /vin-check/[brand]/[model]. A model page is indexed only when it has this
// data (src/lib/model-pages.ts decides).
//
//   node scripts/fetch-model-nhtsa.mjs                     writes the file
//   ONLY=honda,ford node scripts/fetch-model-nhtsa.mjs     dry run: prints, writes nothing
//   NAMES=1 node scripts/fetch-model-nhtsa.mjs             prints which NHTSA names each model
//                                                          matched (cheap; run it after editing
//                                                          ALIASES / NOT_VARIANT_OF)
//
// Names. NHTSA files one model under several names — body styles ("F-250 CREW
// CAB"), trims ("RX 350", "RX 450H"), hybrids and EVs ("KONA ELECTRIC") — so an
// exact-name lookup for "F-250" or "RX" finds nothing. For every make and model
// year we read NHTSA's own name lists (the 5-Star Safety Ratings model list,
// and the product catalogue for recalls and for complaints), keep the names
// that are versions of the model (matcher() below), query each one, and
// de-duplicate recalls by campaign number and complaints by ODI number. The page
// lists the names every figure covers, so readers see what is counted.
//
// Recalls don't start from a name. The recalls API spells models its own way
// ("MODEL X", "XC90", "GLE 350"), rejects catalogue names, and says nothing when
// a name is missing, so a search by name alone put at least 14 models too low until 31
// Dec 2026: the Mercedes GLE, GLS and EQS pages even said "no recall campaigns".
// The Department of Transportation's list of all campaigns names the company
// that filed each one (and says what is wrong, how many vehicles it covers and
// how many percent of them were repaired), so we read the vehicle list of EVERY
// campaign the maker filed (campaignsBy()). The search by name still follows, because it finds what
// other companies filed for the model (van converters, equipment makers).
//
// Politeness (same rules as fetch-brand-recalls.mjs): at most CONCURRENCY
// requests in flight and at least MIN_GAP_MS between request starts, a hard
// back-off on 403/429/5xx, and a same-day response cache so an aborted run
// resumes. Any request that still fails aborts the run, so a partial data file
// is never written.

import fs from 'node:fs';
import path from 'node:path';
import { complaintPart, recallPart, unknownParts } from './nhtsa-parts.mjs';

const API = 'https://api.nhtsa.gov';
const FIRST_YEAR = 2020;
const LAST_YEAR = 2024;
const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);
const OUT = path.join(process.cwd(), 'src', 'lib', 'model-nhtsa.ts');
// Small companion file (retrieved date + per-model totals) for the sitemap and llms.txt, so
// they don't bundle the full data the model page needs.
const OUT_STATS = path.join(process.cwd(), 'src', 'lib', 'model-nhtsa-stats.ts');
// What owners complain about per brand, over all its models: the brand pages' "What to check" paragraph.
const OUT_BRANDS = path.join(process.cwd(), 'src', 'lib', 'brand-complaints.ts');
const BRAND_PARTS = 5;
// Generic client name — no site or personal details in requests to outside services.
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; model-data-refresh/1.0)' };
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const NAMES_ONLY = process.env.NAMES === '1';

// ---------------------------------------------------------------------------
// Which pages exist: /vin-check/[brand]/[model] needs the brand in brands.ts
// and the model in the window-sticker catalogue (src/lib/window-stickers.ts).
const read = (f) => fs.readFileSync(path.join(process.cwd(), 'src', 'lib', f), 'utf8');
const BRAND_NAMES = new Map([...read('brands.ts').matchAll(/slug: '([^']+)', name: '([^']+)'/g)].map((m) => [m[1], m[2]]));
const ALL_MAKES = [...read('window-stickers.ts').matchAll(/\{ slug: '([^']+)', name: '([^']+)', models: \[(.*?)\] \}/g)]
  .filter((m) => BRAND_NAMES.has(m[1]))
  .map((m) => ({
    slug: m[1],
    make: BRAND_NAMES.get(m[1]), // NHTSA make name, as the brand page spells it
    models: [...m[3].matchAll(/\['([^']+)', '([^']+)'\]/g)].map((x) => ({ slug: x[1], name: x[2] })),
  }));
const MODEL_PAGES = ALL_MAKES.reduce((n, m) => n + m.models.length, 0);
if (MODEL_PAGES < 150) throw new Error(`Parsed only ${MODEL_PAGES} model pages from window-stickers.ts — has its format changed?`);
const MAKES = ALL_MAKES.filter((m) => !ONLY || ONLY.has(m.slug));

// ---------------------------------------------------------------------------
// Name matching.
// Matching form: capitals, "(…)" dropped, single spaces, "F- PACE" → "F-PACE".
const norm = (s) => String(s).toUpperCase().replace(/\([^)]*\)/g, ' ').replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ').trim();
// Display form keeps "(SUPER CREW)" but merges spellings that differ only in spacing or case.
const shown = (s) => String(s).toUpperCase().replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ').trim();
const uniq = (a) => [...new Set(a)];

// Other NHTSA names for a model that it lists under a different spelling. A
// one-letter Mercedes alias takes trims: "C 300", "C43", "E 450 4MATIC", "G63".
const ALIASES = {
  'mazda:MX-5 Miata': ['MX-5'],
  'porsche:718 Cayman': ['CAYMAN', '718 GT4'],
  'porsche:718 Boxster': ['BOXSTER', '718 SPYDER'],
  'audi:RS6': ['RS 6'],
  'mercedes-benz:C-Class': ['C'],
  'mercedes-benz:E-Class': ['E'],
  'mercedes-benz:S-Class': ['S'],
  'mercedes-benz:G-Class': ['G'],
  'mercedes-benz:AMG GT': ['GT'],
  'mercedes-benz:Sprinter': ['ESPRINTER'],
  'volkswagen:ID.4': ['ID 4'],
  // NHTSA's catalogue says "GOLF GTI" and "JETTA GLI", its recall lists only "GTI" and "GLI".
  'volkswagen:Golf': ['GTI'],
  'volkswagen:Jetta': ['GLI'],
  // The recall lists file the Hardtop and the Convertible as "COOPER", the ratings and complaints by body style.
  'mini:Cooper': ['HARDTOP', 'CONVERTIBLE', 'JCW', 'JOHN COOPER WORKS'],
  'mini:Clubman': ['COOPER CLUBMAN', 'COOPER S CLUBMAN'],
  'mini:Countryman': ['COOPER COUNTRYMAN', 'COOPER S COUNTRYMAN'],
};
// Prefixes NHTSA sometimes puts before a model name ("RAM 1500 CREW CAB",
// "AUDI Q5", "AMG C43", "NEW RANGE ROVER"); the make's own name is always stripped.
const PREFIXES = { 'mercedes-benz': ['MERCEDES-AMG', 'AMG'], 'land-rover': ['NEW'], genesis: ['ELECTRIFIED'] };
// Never counted for any model: police-only versions sold to agencies.
const EXCLUDE_ALL = ['POLICE', 'PURSUIT', 'INTERCEPT'];
// Separately sold vehicles whose NHTSA name starts with (or contains) a
// model's name — not versions of it. Matched as substrings of the name with
// spaces and hyphens ignored, since NHTSA's data sets spell names differently
// ("MUSTANG MACH-E" in the catalogue, "MUSTANG MACH E" in recall records).
const NOT_VARIANT_OF = {
  'ford:Mustang': ['MACH'], // the recall data writes "MUSTANG MACH E"
  'ford:Bronco': ['BRONCO SPORT'],
  'nissan:Rogue': ['ROGUE SPORT'],
  'toyota:Corolla': ['COROLLA CROSS'],
  'toyota:Prius': ['PRIUS C', 'PRIUS V'],
  'hyundai:Ioniq': ['IONIQ 5', 'IONIQ 6'],
  'chevrolet:Equinox': ['EQUINOX EV'],
  'land-rover:Range Rover': ['EVOQUE'],
  'land-rover:Discovery': ['DISCOVERY SPORT'],
  'volkswagen:Atlas': ['ATLAS CROSS SPORT'],
  'audi:e-tron': ['E-TRON GT'],
  'audi:Q8': ['E-TRON'],
  'jeep:Wagoneer': ['WAGONEER S'],
  'ram:1500': ['PROMASTER'],
  'ram:2500': ['PROMASTER'],
  'ram:3500': ['PROMASTER'],
  'mercedes-benz:S-Class': ['MAYBACH'],
  'mini:Cooper': ['CLUBMAN', 'COUNTRYMAN'],
};

/** (nhtsaName) => whether NHTSA's name is a version of this model. */
function matcher(makeSlug, makeName, modelName, siblingNames) {
  const M = norm(modelName);
  const bases = [M, ...(ALIASES[`${makeSlug}:${modelName}`] || []).map(norm)];
  const compact = (s) => s.replace(/[\s-]/g, '');
  const not = [...EXCLUDE_ALL, ...(NOT_VARIANT_OF[`${makeSlug}:${modelName}`] || [])].map((t) => compact(norm(t)));
  const prefixes = [norm(makeName), ...(PREFIXES[makeSlug] || [])];
  // A name that starts with a LONGER listed sibling's name belongs to that
  // sibling: "OUTLANDER SPORT ..." is an Outlander Sport, not an Outlander.
  const longer = siblingNames.filter((s) => s !== M && (s.startsWith(`${M} `) || s.startsWith(`${M}-`)));
  const series = /^(\d) SERIES$/.exec(M)?.[1]; // BMW: "330E", "M340I" are 3 Series
  const seriesRe = series ? new RegExp(`^M?${series}\\d\\d[A-Z]*( |$)`) : null;
  return (raw) => {
    let n = norm(raw);
    const p = prefixes.find((x) => n.startsWith(`${x} `));
    if (p) n = n.slice(p.length + 1);
    if (not.some((t) => compact(n).includes(t))) return false;
    if (longer.some((s) => n === s || n.startsWith(`${s} `) || n.startsWith(`${s}-`))) return false;
    for (const b of bases) {
      if (n === b || n.startsWith(`${b} `) || n.startsWith(`${b}-`)) return true; // F-250 CREW CAB, GLE-CLASS
      const rest = n.startsWith(b) ? n.slice(b.length) : null;
      if (rest && /^[A-Z]+$/.test(b) && /^\d/.test(rest)) return true; // RX350, FORTE5
      if (rest && /\d$/.test(b) && /^[A-Z]/.test(rest)) return true; // SILVERADO 2500HD, 300C
    }
    return !!seriesRe && seriesRe.test(n);
  };
}

// ---------------------------------------------------------------------------
// Polite NHTSA client with a same-day cache (node_modules/.cache, never committed).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CACHE_DIR = path.join(process.cwd(), 'node_modules', '.cache', 'fetch-model-nhtsa');
// The day of the run (UTC). DAY=2026-12-31 goes on with that day's answers, for a run that lasts past midnight.
const DAY = process.env.DAY || new Date().toISOString().slice(0, 10);
const CACHE_FILE = path.join(CACHE_DIR, `${DAY}.jsonl`);
fs.mkdirSync(CACHE_DIR, { recursive: true });
const cache = new Map();
if (fs.existsSync(CACHE_FILE)) {
  for (const line of fs.readFileSync(CACHE_FILE, 'utf8').split('\n')) {
    if (!line) continue;
    try { const { u, j } = JSON.parse(line); cache.set(u, j); } catch { /* torn last line from an abort */ }
  }
  console.error(`resuming with ${cache.size} cached NHTSA responses from ${CACHE_FILE}`);
}
const remember = (u, j) => { cache.set(u, j); fs.appendFileSync(CACHE_FILE, `${JSON.stringify({ u, j })}\n`); };

const CONCURRENCY = Math.max(1, Number(process.env.CONCURRENCY) || 6);
const MIN_GAP_MS = 350;
let inFlight = 0;
let nextStart = 0;
let requests = 0;
const waiters = [];
async function acquire() {
  while (inFlight >= CONCURRENCY) await new Promise((r) => waiters.push(r));
  inFlight++;
  const at = Math.max(Date.now(), nextStart);
  nextStart = at + MIN_GAP_MS;
  if (at > Date.now()) await sleep(at - Date.now());
}
function release() {
  inFlight--;
  waiters.shift()?.();
}

/** GET a JSON URL; `reduce` trims the body to what we use before it is cached. 400/404 → null.
 *  Concurrent calls for one URL share a single request (models of a make share campaigns). */
const pending = new Map();
function getJson(url, reduce = (j) => j) {
  if (cache.has(url)) return Promise.resolve(cache.get(url));
  if (!pending.has(url)) pending.set(url, fetchJson(url, reduce).finally(() => pending.delete(url)));
  return pending.get(url);
}
async function fetchJson(url, reduce, tries = 8) {
  for (let i = 0; i < tries; i++) {
    let status = 0;
    let body;
    await acquire();
    try {
      requests++;
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(90000) });
      status = res.status;
      if (res.ok) body = await res.json();
    } catch { status = 0; /* timeout / network — retry */ } finally {
      release();
    }
    if (body !== undefined) { const r = reduce(body); remember(url, r); return r; }
    if (status === 400 || status === 404) { remember(url, null); return null; }
    // 403/429 = throttled; 5xx = NHTSA's gateway is struggling. Back off hard.
    await sleep((status === 403 || status === 429 || status >= 500 ? 15000 : 5000) * (i + 1));
  }
  throw new Error(`NHTSA request failed after retries (aborting, no file written — re-run to resume from the cache): ${url}`);
}
const enc = encodeURIComponent;

// ---------------------------------------------------------------------------
// NHTSA name lists per make and year.
const ratingModels = (make, y) =>
  getJson(`${API}/SafetyRatings/modelyear/${y}/make/${enc(make)}`, (j) => uniq((j?.Results || []).map((r) => r.Model).filter(Boolean)))
    .then((x) => x || []);
async function productNames(make, y, issueType) {
  const r = await getJson(
    `${API}/products/vehicle/models?modelYear=${y}&make=${enc(make)}&issueType=${issueType}&max=500`,
    (j) => ({ rows: (j?.results || []).length, names: uniq((j?.results || []).map((x) => x.model).filter(Boolean)) }),
  );
  if (r && r.rows >= 500) throw new Error(`Product catalogue may be truncated: ${make} ${y} issueType=${issueType} returned ${r.rows} rows (no file written)`);
  return r?.names || [];
}
const lists = (make) =>
  Promise.all(YEARS.map(async (y) => {
    const [ratings, recalls, complaints] = await Promise.all([ratingModels(make, y), productNames(make, y, 'r'), productNames(make, y, 'c')]);
    return { y, ratings, recalls, complaints };
  }));

// ---------------------------------------------------------------------------
// Records.
const star = (v) => (/^[1-5]$/.test(String(v)) ? Number(v) : null);
const range = (vals) => {
  const v = vals.filter((x) => x !== null);
  return v.length ? [Math.min(...v), Math.max(...v)] : null;
};
// Recall dates come as DD/MM/YYYY.
const recallDate = (d) => { const m = String(d).match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? `${m[3]}-${m[2]}-${m[1]}` : ''; };
// Complaint components are comma-separated top-level names; some names contain ", " themselves.
const complaintComponents = (c) => String(c).split(/,(?! )/).map((x) => x.trim()).filter(Boolean);

// The recalls API matches its OWN spelling of a model exactly and answers HTTP
// 400 for any other: "MODEL X", "XC90", "F-250 SD" work, while the catalogue's
// "MODEL X (ALL VARIANTS)" and "XC90 T6 AWD" don't. So for recalls we also try
// the model's plain name and aliases, recall-style forms of each catalogue name
// (as in fetch-brand-recalls.mjs: "F-150 (SUPER CREW) LIGHTNING BEV" → "F-150
// LIGHTNING"), and finally every matching name in the vehicle lists of the
// campaigns read (/recalls/campaignNumber). The complaints API maps a
// catalogue name to its vehicle (each XC90 trim returns the same complaints);
// it gets the plain names too. Unknown names cost one cached HTTP 400 each.
function recallNamesFor(productName) {
  const u = norm(productName);
  const tag = u.match(/\s(GAS|DIESEL|FFV|CNG|BEV|EV|PHEV|HEV)$/)?.[1];
  const base = tag ? u.slice(0, -(tag.length + 1)).trim() : u;
  const out = new Set([u, base]);
  if (tag === 'BEV' || tag === 'EV') for (const s of ['ELECTRIC', 'EV']) out.add(`${base} ${s}`);
  if (tag === 'PHEV') for (const s of ['PHEV', 'PLUG-IN HYBRID', '4XE']) out.add(`${base} ${s}`);
  if (tag === 'HEV') for (const s of ['HYBRID', 'HEV']) out.add(`${base} ${s}`);
  return [...out];
}
/** The model's own name and its aliases (one-letter trim aliases like Mercedes "C" are for matching only). */
const plainNames = (mk, model) =>
  uniq([model.name, ...(ALIASES[`${mk.slug}:${model.name}`] || [])].map((n) => n.toUpperCase()).filter((n) => n.length > 1));

// Parent companies whose recall filings count as the maker's own (as in fetch-brand-recalls.mjs).
const MAKER_TOKENS = {
  ford: ['FORD'], lincoln: ['FORD', 'LINCOLN'],
  chevrolet: ['GENERAL MOTORS'], gmc: ['GENERAL MOTORS'], cadillac: ['GENERAL MOTORS'], buick: ['GENERAL MOTORS'],
  toyota: ['TOYOTA'], lexus: ['TOYOTA', 'LEXUS'], honda: ['HONDA'], acura: ['HONDA', 'ACURA'],
  nissan: ['NISSAN'], infiniti: ['NISSAN', 'INFINITI'], bmw: ['BMW'],
  'mercedes-benz': ['MERCEDES', 'DAIMLER'], audi: ['VOLKSWAGEN', 'AUDI'], volkswagen: ['VOLKSWAGEN'], porsche: ['PORSCHE', 'VOLKSWAGEN'],
  jeep: ['CHRYSLER', 'FCA', 'STELLANTIS'], dodge: ['CHRYSLER', 'FCA', 'STELLANTIS'], ram: ['CHRYSLER', 'FCA', 'STELLANTIS'],
  chrysler: ['CHRYSLER', 'FCA', 'STELLANTIS'],
  hyundai: ['HYUNDAI'], kia: ['KIA'], subaru: ['SUBARU', 'FUJI'], mazda: ['MAZDA'],
  tesla: ['TESLA'], volvo: ['VOLVO'], 'land-rover': ['JAGUAR', 'LAND ROVER'], jaguar: ['JAGUAR', 'LAND ROVER'],
  mitsubishi: ['MITSUBISHI'], mini: ['BMW'], genesis: ['HYUNDAI'], fiat: ['CHRYSLER', 'FCA', 'STELLANTIS'],
};

// A brand whose recalls NHTSA partly files under its parent: make "HYUNDAI", model "GENESIS G70".
const FILED_UNDER = { genesis: 'HYUNDAI' };

const warnings = [];

// ---------------------------------------------------------------------------
// Every campaign a maker filed, with the vehicles it covers.
const ALL_CAMPAIGNS = 'https://data.transportation.gov/resource/6axg-epim.json'; // "Recalls Data", one row per campaign
const CAMPAIGN_LIMIT = 50000;
// Companies with a maker's name that build no cars (Volvo Trucks, Daimler Coaches, Mitsubishi Fuso Truck, Hyundai Translead).
const NO_CARS = /\b(TRUCKS?|BUS|COACHES|TRANSLEAD)\b/i;

/** One campaign and the vehicles of our model years it covers; null when the recalls API doesn't know the number. */
const campaign = (id) =>
  getJson(`${API}/recalls/campaignNumber?campaignNumber=${enc(id)}`, (j) => {
    const rows = j?.results || [];
    if (!rows.length) return null;
    return {
      id, comp: rows[0].Component || '', date: rows[0].ReportReceivedDate || '', maker: rows[0].Manufacturer || '',
      park: rows.some((r) => r.parkIt), outside: rows.some((r) => r.parkOutSide), ota: rows.some((r) => r.overTheAirUpdate),
      cars: rows.map((r) => ({ y: Number(r.ModelYear), make: r.Make || '', model: r.Model || '' })).filter((r) => YEARS.includes(r.y)),
    };
  });

/** NHTSA's complete list. A model year can start on January 2 of the year before, so older campaigns can't cover our years. */
async function allCampaigns() {
  const where = `report_received_date >= '${FIRST_YEAR - 1}-01-01T00:00:00'`;
  const all = await getJson(
    `${ALL_CAMPAIGNS}?$select=nhtsa_id,manufacturer,defect_summary,potentially_affected,completion_rate&$where=${enc(where)}&$order=nhtsa_id&$limit=${CAMPAIGN_LIMIT}`,
    (j) => (Array.isArray(j) ? j.map((r) => ({ id: r.nhtsa_id || '', maker: r.manufacturer || '', text: r.defect_summary || '', size: Number(r.potentially_affected) || 0, ...(r.completion_rate !== undefined && { rate: Number(r.completion_rate) }) })) : []),
  );
  if (!all || all.length < 5000 || all.length >= CAMPAIGN_LIMIT) throw new Error(`The list of all campaigns has ${all?.length ?? 0} rows — is it still complete? (no file written)`);
  return all;
}
const filedBy = (mk, all) => {
  const tokens = MAKER_TOKENS[mk.slug] || [mk.make.toUpperCase()];
  return all.filter((r) => r.id && tokens.some((t) => r.maker.toUpperCase().includes(t)) && !NO_CARS.test(r.maker));
};

async function campaignsBy(mk, all) {
  const ids = uniq(filedBy(mk, all).map((r) => r.id));
  if (!ids.length) throw new Error(`No campaign filed by ${mk.make} in the list of all campaigns — check MAKER_TOKENS (no file written)`);
  const read = await Promise.all(ids.map(campaign));
  const unknown = ids.filter((_, i) => !read[i]);
  if (unknown.length) warnings.push(`${mk.make}: ${unknown.length} of ${ids.length} campaigns have no record in the recalls API: ${unknown.slice(0, 12).join(', ')}`);
  return read.filter(Boolean);
}

// A second opinion on the finished figures. The text of each campaign names the cars as well ("certain
// 2020-2021 GLE350 and GLS450 vehicles"), so every recall whose text names one of our models for our years
// should be in the data. A few aren't, because NHTSA's vehicle list leaves the model out and the pages follow
// that list. A model that lacks many of them means that its name isn't recognized (add an ALIAS).
const YEAR_RANGE = /((?:19|20)\d\d)(?:\s*(?:-|–|to|through)\s*((?:19|20)\d\d))?/g;
/** The cars a text names in its first sentence, for our model years: ["GLE350", "GLS450"]. */
function carsNamedIn(text) {
  const s = text.replace(/\s+/g, ' ').split(/\. (?=[A-Z])/)[0];
  const marks = [...s.matchAll(YEAR_RANGE)];
  const out = [];
  let ours = false; // whether a year named since the last car is one of ours ("2020, 2022-2023 X5")
  marks.forEach((m, i) => {
    ours ||= Number(m[1]) <= LAST_YEAR && Number(m[2] || m[1]) >= FIRST_YEAR;
    const cars = s.slice(m.index + m[0].length, marks[i + 1]?.index ?? s.length)
      .split(/,|;| and | or | vehicles?\b| equipped| with | built| manufactured/)
      .map((x) => x.replace(/^\s*(and|or|certain|model year)\b/i, '').trim()).filter((x) => /[A-Z0-9]/i.test(x) && !/^(and|or|certain)$/i.test(x));
    if (!cars.length) return;
    if (ours) out.push(...cars);
    ours = false;
  });
  return out;
}
function compareWithTexts(all) {
  // "24V…" are recalls of vehicles; "24E…" recall parts, name the cars they fit and list none.
  const texts = all.filter((r) => /^\d\dV/.test(r.id)).map((r) => ({ ...r, cars: carsNamedIn(r.text) }));
  let named = 0, have = 0;
  const lines = [];
  for (const mk of MAKES) {
    const siblingNames = mk.models.map((m) => norm(m.name));
    const own = filedBy(mk, texts);
    for (const model of mk.models) {
      const match = matcher(mk.slug, mk.make, model.name, siblingNames);
      const ids = own.filter((c) => c.cars.some(match)).map((c) => c.id);
      const ours = new Set(data[`${mk.slug}/${model.slug}`].campaigns.map((c) => c.id));
      const lost = ids.filter((id) => !ours.has(id));
      named += ids.length; have += ids.length - lost.length;
      if (lost.length) lines.push([lost.length, `${mk.slug}/${model.slug}: ${lost.length} of ${ids.length} not in the data: ${lost.slice(0, 8).join(', ')}`]);
    }
  }
  console.error(`\nrecall texts name our models ${named} times, the data has ${have} of them (${((100 * have) / named).toFixed(1)}%); not in the data:\n  ${lines.sort((a, b) => b[0] - a[0]).map((l) => l[1]).join('\n  ')}`);
}

// What is wrong, in NHTSA's own words. A recall text says who recalls which cars, what can go wrong, and which
// safety rule that breaks ("As such, these vehicles fail to comply with…"). The pages show the middle part:
// whole sentences, word for word.
const NO_END = /(?:\b(?:Inc|Corp|Co|Ltd|No|Nos|U\.S|U\.S\.A|N\.A|S\.p\.A|vs|approx|St|Mfg|Bros|etc)|(?:^|[\s(])[A-Z])\.$/;
function sentencesOf(text) {
  const out = [];
  for (const block of text.trim().split(/(?<=[.!?]["”)]?)\s{2,}|[\r\n]+/)) {
    let cur = '';
    for (const piece of block.replace(/\s+/g, ' ').split(/(?<=[.!?]["”)]?) (?=["“(]?[A-Z0-9])/)) {
      cur = cur ? `${cur} ${piece}` : piece;
      if (NO_END.test(cur)) continue;
      out.push(cur.trim());
      cur = '';
    }
    out.push(cur.trim());
  }
  return out.filter(Boolean);
}
const NOT_THE_FAULT = [
  /\b(?:is|are) (?:re-?)?(?:recalling|issuing|conducting|notifying)\b|\) recalled certain\b|\bexpanded (?:the|this) recall\b|\balso included\b|^On [A-Z][a-z]+ \d{1,2}, \d{4}, an additional\b/i, // who recalls what
  /^As such\b|\b(?:comply|conform|meet)\b.*(?:Federal Motor Vehicle Safety Standard|FMVSS)/i, // the rule it breaks
  /^(?:Please|For a (?:complete|full)|See|Refer to|Note)\b|\bnumber for this recall is\b|\bare not affected\.$/i, // where to read on
  /^[^.]{0,50}\b(?:LLC|Inc|Corp|Ltd)\.$|^["“]?(?:[A-Z][\w-]*[ ,]*){1,5}\.["”]$/, // a company or the title of a rule, cut off
];
const MAX_FAULT = 260; // letters; longer texts end after the last whole sentence that fits
const MIN_YEAR_PART = 3; // complaints a part needs before we say that it leads in one model year
function whatIsWrong(text) {
  const all = sentencesOf(text);
  const fault = all.filter((s) => !NOT_THE_FAULT.some((re) => re.test(s)));
  let out = '';
  for (const s of fault.length ? fault : all.slice(0, 1)) {
    if (out && out.length + s.length >= MAX_FAULT) break;
    out = out ? `${out} ${s}` : s;
  }
  return out.replace(/ (?=[,;.](?: |$))/g, ''); // NHTSA's "(ESC) , traction control"
}

/** What the list of all campaigns adds to one: the fault, how many vehicles (of all its models) it covers and, in percent, how many of them were repaired. */
let campaignTexts;
function faultAndSize(id) {
  campaignTexts ??= new Map(everyCampaign.map((r) => [r.id, r]));
  const r = campaignTexts.get(id);
  const fault = whatIsWrong(r?.text || '');
  if (!fault) warnings.push(`${id}: no text in the list of all campaigns`);
  return { fault, ...(r?.size ? { vehicles: r.size } : {}), ...(r?.rate >= 0 && r.rate <= 100 ? { repaired: Math.round(r.rate * 10) / 10 } : {}) };
}

const ODI = Symbol('complaints'); // a symbol, so that JSON.stringify leaves it out of the data file
async function modelData(mk, model, yearLists, siblingNames, filed) {
  const match = matcher(mk.slug, mk.make, model.name, siblingNames);
  const makerTokens = MAKER_TOKENS[mk.slug] || [mk.make.toUpperCase()];
  const MAKE = norm(mk.make);
  const plain = plainNames(mk, model);
  const names = new Set(); // NHTSA names that contributed a record
  const campaigns = new Map(); // id → campaign (years = model years it covers)
  const recallKnown = new Set(); // years in which the recalls API knew at least one of the names
  const recallTried = new Set(); // "year|name" already queried
  const seenOdi = new Map(); // ODI number → the parts it names
  const areas = new Map();

  const addCampaign = (c, y) => {
    if (!c.id) return;
    const e = campaigns.get(c.id) || { id: c.id, date: recallDate(c.date), part: recallPart(c.comp), maker: c.maker, years: new Set(), park: false, outside: false, ota: false };
    e.years.add(y);
    e.park ||= c.park;
    e.outside ||= c.outside;
    e.ota ||= c.ota;
    campaigns.set(c.id, e);
  };
  /** Query the recalls API for these names in year y (each name once per year). */
  const queryRecalls = async (y, list) => {
    const todo = uniq(list).filter((n) => !recallTried.has(`${y}|${n}`));
    todo.forEach((n) => recallTried.add(`${y}|${n}`));
    const res = await Promise.all(todo.map((n) =>
      getJson(`${API}/recalls/recallsByVehicle?make=${enc(mk.make)}&model=${enc(n)}&modelYear=${y}`, (j) => ({
        count: typeof j?.Count === 'number' ? j.Count : null,
        items: (j?.results || []).map((r) => ({
          id: r.NHTSACampaignNumber, comp: r.Component || '', date: r.ReportReceivedDate || '', maker: r.Manufacturer || '',
          park: !!r.parkIt, outside: !!r.parkOutSide, ota: !!r.overTheAirUpdate,
        })),
      })).then((x) => ({ n, x })),
    ));
    for (const { n, x } of res) {
      if (!x) continue; // HTTP 400: the recalls data has no such name that year
      recallKnown.add(y);
      if (x.count !== null && x.count !== x.items.length) warnings.push(`${mk.make} ${n} ${y}: recalls Count ${x.count} but ${x.items.length} results`);
      if (x.items.length) names.add(shown(n));
      for (const c of x.items) addCampaign(c, y);
    }
  };

  // What the maker filed for this model, and the names the recalls API knows it by.
  const spelled = new Set();
  const isMake = (car) => norm(car.make) === MAKE || (norm(car.make) === FILED_UNDER[mk.slug] && norm(car.model).startsWith(`${MAKE} `));
  const take = (c) => {
    for (const car of c.cars) {
      if (!isMake(car) || !match(car.model)) continue;
      addCampaign(c, car.y);
      recallKnown.add(car.y);
      names.add(shown(car.model));
      spelled.add(car.model);
    }
  };
  filed.forEach(take);

  const years = await Promise.all(yearLists.map(async (L) => {
    const y = L.y;
    const rNames = L.ratings.filter(match);
    const pNames = L.recalls.filter(match);
    const cMatched = L.complaints.filter(match);
    const cNames = cMatched.length ? cMatched : plain;
    // NHTSA lists the model this year. The recalls API answers HTTP 400 — not a
    // count of 0 — when a name has no recalls that year, so a listed model with
    // no answers has 0 recalls; an unlisted, unanswered year stays null.
    const listed = rNames.length > 0 || pNames.length > 0 || cMatched.length > 0;

    const ids = uniq((await Promise.all(rNames.map((n) =>
      getJson(`${API}/SafetyRatings/modelyear/${y}/make/${enc(mk.make)}/model/${enc(n)}`, (j) => (j?.Results || []).map((r) => r.VehicleId).filter(Boolean)),
    ))).flatMap((x) => x || []));
    const rated = (await Promise.all(ids.map((id) =>
      getJson(`${API}/SafetyRatings/VehicleId/${id}`, (j) => {
        const r = j?.Results?.[0];
        return r ? { o: star(r.OverallRating), f: star(r.OverallFrontCrashRating), s: star(r.OverallSideCrashRating), r: star(r.RolloverRating) } : null;
      }),
    ))).filter(Boolean);
    if (rated.length) for (const n of rNames) names.add(shown(n));

    await queryRecalls(y, [...plain, ...spelled, ...pNames, ...pNames.flatMap(recallNamesFor).filter(match)]);

    const complaintLists = await Promise.all(cNames.map((n) =>
      getJson(`${API}/complaints/complaintsByVehicle?make=${enc(mk.make)}&model=${enc(n)}&modelYear=${y}`, (j) => ({
        count: typeof j?.count === 'number' ? j.count : null,
        items: (j?.results || []).map((r) => ({ odi: r.odiNumber, comp: r.components || '' })),
      })).then((x) => ({ n, x })),
    ));
    let complaintKnown = false;
    const yearOdi = new Set();
    const yearParts = new Map();
    for (const { n, x } of complaintLists) {
      if (!x) continue;
      complaintKnown = true;
      if (x.count !== null && x.count !== x.items.length) warnings.push(`${mk.make} ${n} ${y}: complaints count ${x.count} but ${x.items.length} results`);
      if (x.items.length) names.add(shown(n));
      for (const c of x.items) {
        if (!c.odi) continue;
        const parts = uniq(complaintComponents(c.comp).filter((x) => !/^(UNKNOWN OR OTHER|OTHER\/I AM NOT SURE|NONE)$/i.test(x)).map(complaintPart));
        if (!yearOdi.has(c.odi)) for (const part of parts) yearParts.set(part, (yearParts.get(part) || 0) + 1);
        yearOdi.add(c.odi);
        if (seenOdi.has(c.odi)) continue;
        seenOdi.set(c.odi, parts);
        for (const part of parts) areas.set(part, (areas.get(part) || 0) + 1);
      }
    }

    const [lead, second] = [...yearParts].sort((a, b) => b[1] - a[1]);

    return {
      year: y,
      overall: range(rated.map((r) => r.o)),
      front: range(rated.map((r) => r.f)),
      side: range(rated.map((r) => r.s)),
      rollover: range(rated.map((r) => r.r)),
      versions: ids.length,
      complaints: complaintKnown || listed ? yearOdi.size : null,
      complaintPart: lead && lead[1] >= MIN_YEAR_PART && lead[1] > (second?.[1] ?? 0) ? { part: lead[0], count: lead[1] } : null,
      listed,
    };
  }));

  // Campaigns the search by name found on top (filed by other companies): read
  // their vehicle lists too, and query any matching name we haven't tried —
  // until nothing new.
  const read = new Set(filed.map((c) => c.id));
  for (let round = 0; round < 4; round++) {
    const ids = [...campaigns.keys()].filter((id) => !read.has(id));
    if (!ids.length) break;
    ids.forEach((id) => read.add(id));
    for (const [i, c] of (await Promise.all(ids.map(campaign))).entries()) {
      // A campaign number NHTSA just returned must resolve; a failure here would hide names.
      if (!c) throw new Error(`Campaign ${ids[i]} lookup failed (aborting, no file written — re-run to resume from the cache)`);
      take(c);
    }
    await Promise.all(YEARS.map((y) => queryRecalls(y, [...spelled])));
  }

  for (const yr of years) {
    yr.recalls = recallKnown.has(yr.year) || yr.listed ? [...campaigns.values()].filter((c) => c.years.has(yr.year)).length : null;
  }

  const list = [...campaigns.values()]
    .map((c) => ({
      id: c.id,
      date: c.date,
      part: c.part,
      years: [...c.years].sort(),
      ...faultAndSize(c.id),
      ...(makerTokens.some((t) => c.maker.toUpperCase().includes(t)) ? {} : { by: c.maker }),
      ...(c.park ? { doNotDrive: true } : {}),
      ...(c.outside ? { parkOutside: true } : {}),
      ...(c.ota ? { overTheAir: true } : {}),
    }))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id));
  for (const c of list) if (c.date && !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(c.date)) warnings.push(`${mk.make} ${model.name}: odd recall date ${c.date}`);

  return {
    names: [...names].sort(),
    years: years.map((y) => ({
      year: y.year, overall: y.overall, front: y.front, side: y.side, rollover: y.rollover,
      versions: y.versions, recalls: y.recalls, complaints: y.complaints,
      ...(y.complaintPart ? { complaintPart: y.complaintPart } : {}),
    })),
    campaigns: list,
    complaintsTotal: seenOdi.size,
    [ODI]: seenOdi,
    complaintAreas: [...areas.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6)
      .map(([part, count]) => ({ part, count })),
  };
}

// ---------------------------------------------------------------------------
const started = Date.now();
const data = {};
const everyCampaign = await allCampaigns();
for (const mk of MAKES) {
  const yearLists = await lists(mk.make);
  const filed = await campaignsBy(mk, everyCampaign);
  const siblingNames = mk.models.map((m) => norm(m.name));
  if (NAMES_ONLY) {
    const used = new Set();
    const cars = filed.flatMap((c) => c.cars).filter((car) => norm(car.make) === norm(mk.make));
    console.log(`\n== ${mk.make}`);
    for (const model of mk.models) {
      const match = matcher(mk.slug, mk.make, model.name, siblingNames);
      const pick = (k) => uniq(yearLists.flatMap((L) => L[k].filter(match)));
      const r = pick('ratings'); const p = pick('recalls'); const c = pick('complaints'); const l = uniq(cars.map((car) => car.model).filter(match));
      [...r, ...p, ...c, ...l].forEach((n) => used.add(n));
      console.log(`  ${model.name.padEnd(18)} ratings: ${r.join(' | ') || '-'}\n  ${''.padEnd(18)} recalls: ${p.join(' | ') || '-'}\n  ${''.padEnd(18)} campaigns: ${l.join(' | ') || '-'}\n  ${''.padEnd(18)} complaints: ${c.join(' | ') || '-'}`);
    }
    const unused = uniq([...yearLists.flatMap((L) => [...L.ratings, ...L.recalls, ...L.complaints]), ...cars.map((car) => car.model)]).filter((n) => !used.has(n)).sort();
    console.log(`  (names no listed model took: ${unused.join('; ')})`);
    continue;
  }
  const rows = await Promise.all(mk.models.map(async (model) => [model.slug, await modelData(mk, model, yearLists, siblingNames, filed)]));
  for (const [slug, d] of rows) {
    data[`${mk.slug}/${slug}`] = d;
    const rated = d.years.filter((y) => y.overall).length;
    console.error(`${`${mk.slug}/${slug}`.padEnd(32)} rated ${rated}/5 yrs, ${d.campaigns.length} recalls, ${d.complaintsTotal} complaints  [${requests} requests, ${Math.round((Date.now() - started) / 60000)} min]`);
  }
}

if (unknownParts.size) warnings.push(`no plain name in nhtsa-parts.mjs for: ${[...unknownParts].join(', ')}`);
if (warnings.length) console.error(`\nwarnings:\n  ${warnings.join('\n  ')}`);
if (!NAMES_ONLY) compareWithTexts(everyCampaign);
if (NAMES_ONLY || ONLY) {
  console.error(`\nDRY RUN — nothing written (${requests} requests).`);
  process.exit(0);
}
const missing = ALL_MAKES.flatMap((m) => m.models.map((x) => `${m.slug}/${x.slug}`)).filter((k) => !data[k]);
if (missing.length) throw new Error(`No data assembled for ${missing.join(', ')} (no file written)`);

const today = DAY;
// Each model is one JSON text: a page reads only its own, which is about three times faster than one big object
// (these pages mostly start cold, for crawlers, and the Free plan limits the computing time).
const quoted = (s) => `'${s.replace(/[\\']/g, '\\$&')}'`;
const body = Object.entries(data).map(([k, v]) => `  '${k}': ${quoted(JSON.stringify(v))},`).join('\n');
const ts = `// GENERATED by scripts/fetch-model-nhtsa.mjs from NHTSA's public APIs on ${today} — do not edit by hand.
// Sources (api.nhtsa.gov): 5-Star Safety Ratings (SafetyRatings), recalls (campaignNumber for every campaign
// the maker filed, from data.transportation.gov's list, plus recallsByVehicle) and owner complaints
// (complaintsByVehicle) for model years ${FIRST_YEAR}–${LAST_YEAR}, across every NHTSA name that is a
// version of the model (names lists them). Recalls are unique campaigns; complaints are unverified
// owner reports, counted once per ODI number. Star ranges span the versions NHTSA rated that year.
// The retrieved date, the year range and per-model totals are in ./model-nhtsa-stats.ts.

/** Lowest and highest star rating among the versions NHTSA rated (whole stars, 1–5). */
export type StarRange = [number, number];

export interface NhtsaYear {
  year: number;
  overall: StarRange | null;
  front: StarRange | null;
  side: StarRange | null;
  rollover: StarRange | null;
  /** Versions NHTSA lists for ratings that year (cab, drive, powertrain…). */
  versions: number;
  /** Recall campaigns covering this model year; null when NHTSA neither lists the model that year nor has a record for it. */
  recalls: number | null;
  /** Owner complaints for this model year; null when NHTSA neither lists the model that year nor has a record for it. */
  complaints: number | null;
  /** The part named in the most of them, when one leads outright with ${MIN_YEAR_PART} or more. */
  complaintPart?: { part: string; count: number };
}

export interface NhtsaCampaign {
  /** NHTSA campaign number, e.g. "24V123000". */
  id: string;
  /** Report received date, YYYY-MM-DD. */
  date: string;
  /** The recalled part in plain words (scripts/nhtsa-parts.mjs). */
  part: string;
  years: number[];
  /** What is wrong: whole sentences from NHTSA's recall text, word for word. */
  fault: string;
  /** Vehicles the campaign covers, over all its models and years. */
  vehicles?: number;
  /** Percent of them repaired, as the maker last reported it to NHTSA; missing when it hasn't reported. */
  repaired?: number;
  /** Filed by a company other than the maker (a converter or equipment maker). */
  by?: string;
  /** NHTSA's "park it" (do not drive) and "park outside" advisories. */
  doNotDrive?: boolean;
  parkOutside?: boolean;
  /** NHTSA marks the remedy as an over-the-air software update. */
  overTheAir?: boolean;
}

export interface ModelNhtsa {
  /** NHTSA names the figures cover (body styles, trims, hybrids…). */
  names: string[];
  years: NhtsaYear[];
  /** Newest first. */
  campaigns: NhtsaCampaign[];
  complaintsTotal: number;
  /** The parts named in the most complaints (one complaint can name several; each counts once per part). */
  complaintAreas: { part: string; count: number }[];
}

/** One ModelNhtsa per page as JSON; read it with modelNhtsa() in ./model-pages.ts. */
export const MODEL_NHTSA_JSON: Record<string, string> = {
${body}
};
`;
const isRated = (y) => !!(y.overall || y.front || y.side || y.rollover);
const stats = Object.entries(data)
  .map(([k, v]) => `  ${JSON.stringify(k)}: { ratedYears: ${v.years.filter(isRated).length}, campaigns: ${v.campaigns.length}, complaints: ${v.complaintsTotal} },`)
  .join('\n');
const statsTs = `// GENERATED by scripts/fetch-model-nhtsa.mjs on ${today} — do not edit by hand. Totals per model from
// ./model-nhtsa.ts, kept apart so the sitemap and llms.txt can decide which model pages are indexed
// (src/lib/model-index.ts) without bundling the full data.

export const MODEL_NHTSA_RETRIEVED = '${today}';
export const MODEL_NHTSA_YEARS = { first: ${FIRST_YEAR}, last: ${LAST_YEAR} } as const;

export interface ModelNhtsaStats {
  /** Model years with at least one NHTSA crash-test rating. */
  ratedYears: number;
  /** Unique recall campaigns, ${FIRST_YEAR}–${LAST_YEAR}. */
  campaigns: number;
  /** Unique owner complaints, ${FIRST_YEAR}–${LAST_YEAR}. */
  complaints: number;
}

export const MODEL_NHTSA_STATS: Record<string, ModelNhtsaStats> = {
${stats}
};
`;
// A complaint about two of our models counts once for the brand.
const brandLines = MAKES.map((mk) => {
  const all = new Map(mk.models.flatMap((m) => [...data[`${mk.slug}/${m.slug}`][ODI]]));
  const parts = new Map();
  for (const named of all.values()) for (const part of named) parts.set(part, (parts.get(part) || 0) + 1);
  const top = [...parts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, BRAND_PARTS).map(([part, count]) => ({ part, count }));
  return `  ${JSON.stringify(mk.slug)}: ${JSON.stringify({ complaints: all.size, parts: top })},`;
}).join('\n');
const brandsTs = `// GENERATED by scripts/fetch-model-nhtsa.mjs on ${today} — do not edit by hand. Owner complaints to NHTSA per brand,
// over the models and model years of ./model-nhtsa.ts, counted once per ODI number. Unverified owner reports, no rate.

export interface BrandComplaints {
  complaints: number;
  /** The parts named in the most complaints (one complaint can name several). */
  parts: { part: string; count: number }[];
}

export const BRAND_COMPLAINTS: Record<string, BrandComplaints> = {
${brandLines}
};
`;
fs.writeFileSync(OUT, ts);
fs.writeFileSync(OUT_STATS, statsTs);
fs.writeFileSync(OUT_BRANDS, brandsTs);
console.error(`\nwrote ${OUT}, ${OUT_STATS} and ${OUT_BRANDS} (${Object.keys(data).length} models, ${requests} requests, ${Math.round((Date.now() - started) / 60000)} min)`);
