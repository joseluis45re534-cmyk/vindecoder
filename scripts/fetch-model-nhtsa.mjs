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
// de-duplicate recalls by campaign number and complaints by ODI number. The
// recalls API spells models its own way ("MODEL X", "XC90", "F-250 SD") and
// rejects catalogue names, so recalls also try the plain model name, recall-
// style forms of the catalogue names, and every matching name in the vehicle
// lists of the campaigns found (see recallNamesFor()). The page lists the names
// every figure covers, so readers see what is counted.
//
// Politeness (same rules as fetch-brand-recalls.mjs): at most CONCURRENCY
// requests in flight and at least MIN_GAP_MS between request starts, a hard
// back-off on 403/429/5xx, and a same-day response cache so an aborted run
// resumes. Any request that still fails aborts the run, so a partial data file
// is never written.

import fs from 'node:fs';
import path from 'node:path';

const API = 'https://api.nhtsa.gov';
const FIRST_YEAR = 2020;
const LAST_YEAR = 2024;
const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);
const OUT = path.join(process.cwd(), 'src', 'lib', 'model-nhtsa.ts');
// Small companion file (retrieved date + per-model totals) for the sitemap and llms.txt, so
// they don't bundle the full data the model page needs.
const OUT_STATS = path.join(process.cwd(), 'src', 'lib', 'model-nhtsa-stats.ts');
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
};
// Prefixes NHTSA sometimes puts before a model name ("RAM 1500 CREW CAB",
// "AUDI Q5", "AMG C43"); the make's own name is always stripped.
const PREFIXES = { 'mercedes-benz': ['MERCEDES-AMG', 'AMG'] };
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
  'mercedes-benz:S-Class': ['MAYBACH'],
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
const CACHE_FILE = path.join(CACHE_DIR, `${new Date().toISOString().slice(0, 10)}.jsonl`);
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
const SMALL = new Set(['and', 'or', 'of', 'the', 'a', 'for', 'to', 'in', 'on', 'with', 'than']);
const ACRONYMS = new Set([
  'ABS', 'AC', 'ACC', 'ADAS', 'AEB', 'AWD', 'BCM', 'BEV', 'CNG', 'CV', 'DC', 'DRL', 'ECM', 'EGR', 'ESC', 'EV', 'EVAP', 'FWD',
  'GPS', 'HEV', 'HID', 'HV', 'HVAC', 'LED', 'LPG', 'OBD', 'PCM', 'PHEV', 'RWD', 'SRS', 'TCM', 'TPMS', 'USB', 'VIN',
]);
/** NHTSA's capitals → "Fuel/Propulsion System", "Electronic Stability Control (ESC): Control Module", "Module/BCM". */
function label(s) {
  return String(s).trim().toLowerCase().split(/\s+/).map((w, i) =>
    w.replace(/[a-z0-9]+/g, (tok) => {
      const up = tok.toUpperCase();
      if (ACRONYMS.has(up) || /^\d+v$/.test(tok)) return up; // SRS, ADAS, 12V
      if (i > 0 && SMALL.has(tok) && tok === w.replace(/[^a-z0-9]/g, '')) return tok; // "and", "of" as whole words
      return tok[0].toUpperCase() + tok.slice(1);
    }),
  ).join(' ');
}
/** "AIR BAGS:FRONTAL:DRIVER SIDE:INFLATOR" → "Air Bags: Frontal". */
const recallComponent = (c) => label(String(c).split(':').slice(0, 2).map((x) => x.trim()).filter(Boolean).join(': '));
// Complaint components are comma-separated top-level names; some names contain ", " themselves.
const complaintComponents = (c) => String(c).split(/,(?! )/).map((x) => x.trim()).filter(Boolean);

// The recalls API matches its OWN spelling of a model exactly and answers HTTP
// 400 for any other: "MODEL X", "XC90", "F-250 SD" work, while the catalogue's
// "MODEL X (ALL VARIANTS)" and "XC90 T6 AWD" don't. So for recalls we also try
// the model's plain name and aliases, recall-style forms of each catalogue name
// (as in fetch-brand-recalls.mjs: "F-150 (SUPER CREW) LIGHTNING BEV" → "F-150
// LIGHTNING"), and finally every matching name in the vehicle lists of the
// campaigns found (/recalls/campaignNumber). The complaints API maps a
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
  mitsubishi: ['MITSUBISHI'],
};

const warnings = [];

async function modelData(mk, model, yearLists, siblingNames) {
  const match = matcher(mk.slug, mk.make, model.name, siblingNames);
  const makerTokens = MAKER_TOKENS[mk.slug] || [mk.make.toUpperCase()];
  const MAKE = norm(mk.make);
  const plain = plainNames(mk, model);
  const names = new Set(); // NHTSA names that contributed a record
  const campaigns = new Map(); // id → campaign (years = model years it covers)
  const recallKnown = new Set(); // years in which the recalls API knew at least one of the names
  const recallTried = new Set(); // "year|name" already queried
  const seenOdi = new Set();
  const areas = new Map();

  const addCampaign = (c, y) => {
    if (!c.id) return;
    const e = campaigns.get(c.id) || { id: c.id, date: recallDate(c.date), component: recallComponent(c.comp), maker: c.maker, years: new Set(), park: false, outside: false, ota: false };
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

    await queryRecalls(y, [...plain, ...pNames, ...pNames.flatMap(recallNamesFor).filter(match)]);

    const complaintLists = await Promise.all(cNames.map((n) =>
      getJson(`${API}/complaints/complaintsByVehicle?make=${enc(mk.make)}&model=${enc(n)}&modelYear=${y}`, (j) => ({
        count: typeof j?.count === 'number' ? j.count : null,
        items: (j?.results || []).map((r) => ({ odi: r.odiNumber, comp: r.components || '' })),
      })).then((x) => ({ n, x })),
    ));
    let complaintKnown = false;
    const yearOdi = new Set();
    for (const { n, x } of complaintLists) {
      if (!x) continue;
      complaintKnown = true;
      if (x.count !== null && x.count !== x.items.length) warnings.push(`${mk.make} ${n} ${y}: complaints count ${x.count} but ${x.items.length} results`);
      if (x.items.length) names.add(shown(n));
      for (const c of x.items) {
        if (!c.odi) continue;
        yearOdi.add(c.odi);
        if (seenOdi.has(c.odi)) continue;
        seenOdi.add(c.odi);
        for (const comp of uniq(complaintComponents(c.comp))) areas.set(comp, (areas.get(comp) || 0) + 1);
      }
    }

    return {
      year: y,
      overall: range(rated.map((r) => r.o)),
      front: range(rated.map((r) => r.f)),
      side: range(rated.map((r) => r.s)),
      rollover: range(rated.map((r) => r.r)),
      versions: ids.length,
      complaints: complaintKnown || listed ? yearOdi.size : null,
      listed,
    };
  }));

  // Recall names the catalogue doesn't use: read the vehicle list of every
  // campaign found, attribute the campaign to each matching model year it
  // lists, and query any matching name we haven't tried — until nothing new.
  const fetched = new Set();
  for (let round = 0; round < 4; round++) {
    const ids = [...campaigns.keys()].filter((id) => !fetched.has(id));
    if (!ids.length) break;
    ids.forEach((id) => fetched.add(id));
    const records = await Promise.all(ids.map((id) =>
      getJson(`${API}/recalls/campaignNumber?campaignNumber=${enc(id)}`, (j) => (j?.results || [])
        .map((r) => ({ y: Number(r.ModelYear), make: r.Make || '', model: r.Model || '' }))
        .filter((r) => YEARS.includes(r.y))).then((rows) => ({ id, rows })),
    ));
    const found = new Set(); // matching names in the vehicle lists — tried in every year of the range
    for (const { id, rows } of records) {
      // A campaign number NHTSA just returned must resolve; a failure here would hide names.
      if (!rows) throw new Error(`Campaign ${id} lookup failed (aborting, no file written — re-run to resume from the cache)`);
      for (const r of rows) {
        if (norm(r.make) !== MAKE || !match(r.model)) continue;
        campaigns.get(id).years.add(r.y);
        recallKnown.add(r.y);
        found.add(r.model);
      }
    }
    await Promise.all(YEARS.map((y) => queryRecalls(y, [...found])));
  }

  for (const yr of years) {
    yr.recalls = recallKnown.has(yr.year) || yr.listed ? [...campaigns.values()].filter((c) => c.years.has(yr.year)).length : null;
  }

  const list = [...campaigns.values()]
    .map((c) => ({
      id: c.id,
      date: c.date,
      component: c.component,
      years: [...c.years].sort(),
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
    })),
    campaigns: list,
    complaintsTotal: seenOdi.size,
    complaintAreas: [...areas.entries()]
      .filter(([c]) => !/^UNKNOWN OR OTHER$/i.test(c))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6)
      .map(([c, count]) => ({ component: label(c), count })),
  };
}

// ---------------------------------------------------------------------------
const started = Date.now();
const data = {};
for (const mk of MAKES) {
  const yearLists = await lists(mk.make);
  const siblingNames = mk.models.map((m) => norm(m.name));
  if (NAMES_ONLY) {
    const used = new Set();
    console.log(`\n== ${mk.make}`);
    for (const model of mk.models) {
      const match = matcher(mk.slug, mk.make, model.name, siblingNames);
      const pick = (k) => uniq(yearLists.flatMap((L) => L[k].filter(match)));
      const r = pick('ratings'); const p = pick('recalls'); const c = pick('complaints');
      [...r, ...p, ...c].forEach((n) => used.add(n));
      console.log(`  ${model.name.padEnd(18)} ratings: ${r.join(' | ') || '-'}\n  ${''.padEnd(18)} recalls: ${p.join(' | ') || '-'}\n  ${''.padEnd(18)} complaints: ${c.join(' | ') || '-'}`);
    }
    const unused = uniq(yearLists.flatMap((L) => [...L.ratings, ...L.recalls, ...L.complaints])).filter((n) => !used.has(n)).sort();
    console.log(`  (names no listed model took: ${unused.join('; ')})`);
    continue;
  }
  const rows = await Promise.all(mk.models.map(async (model) => [model.slug, await modelData(mk, model, yearLists, siblingNames)]));
  for (const [slug, d] of rows) {
    data[`${mk.slug}/${slug}`] = d;
    const rated = d.years.filter((y) => y.overall).length;
    console.error(`${`${mk.slug}/${slug}`.padEnd(32)} rated ${rated}/5 yrs, ${d.campaigns.length} recalls, ${d.complaintsTotal} complaints  [${requests} requests, ${Math.round((Date.now() - started) / 60000)} min]`);
  }
}

if (warnings.length) console.error(`\nwarnings:\n  ${warnings.join('\n  ')}`);
if (NAMES_ONLY || ONLY) {
  console.error(`\nDRY RUN — nothing written (${requests} requests).`);
  process.exit(0);
}
const missing = ALL_MAKES.flatMap((m) => m.models.map((x) => `${m.slug}/${x.slug}`)).filter((k) => !data[k]);
if (missing.length) throw new Error(`No data assembled for ${missing.join(', ')} (no file written)`);

const today = new Date().toISOString().slice(0, 10);
const body = Object.entries(data).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n');
const ts = `// GENERATED by scripts/fetch-model-nhtsa.mjs from NHTSA's public APIs on ${today} — do not edit by hand.
// Sources (api.nhtsa.gov): 5-Star Safety Ratings (SafetyRatings), recalls (recallsByVehicle) and owner
// complaints (complaintsByVehicle) for model years ${FIRST_YEAR}–${LAST_YEAR}, across every NHTSA name that is a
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
}

export interface NhtsaCampaign {
  /** NHTSA campaign number, e.g. "24V123000". */
  id: string;
  /** Report received date, YYYY-MM-DD. */
  date: string;
  component: string;
  years: number[];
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
  /** Most-reported complaint components (one complaint can name several). */
  complaintAreas: { component: string; count: number }[];
}

export const MODEL_NHTSA: Record<string, ModelNhtsa> = {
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
fs.writeFileSync(OUT, ts);
fs.writeFileSync(OUT_STATS, statsTs);
console.error(`\nwrote ${OUT} and ${OUT_STATS} (${Object.keys(data).length} models, ${requests} requests, ${Math.round((Date.now() - started) / 60000)} min)`);
