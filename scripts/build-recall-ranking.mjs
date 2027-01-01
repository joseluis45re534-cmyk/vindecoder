// Generates src/lib/recall-ranking.ts, the figures on /most-recalled-cars, and for the brand pages
// src/lib/brand-model-recalls.ts (their recall tables) and src/lib/brand-recall-lists.ts (each brand's
// newest recalls, the older ones that many cars still need, and its do-not-drive and park-outside warnings):
//
//   node scripts/build-recall-ranking.mjs          writes the three files (about 5 seconds)
//   PRINT=1 node scripts/build-recall-ranking.mjs  prints the figures, writes nothing
//
// Run it right after scripts/fetch-model-nhtsa.mjs, which fetches the recalls of
// every model we have a page for. This script makes two requests of its own:
// NHTSA's list of all recall campaigns ("Recalls Data" on data.transportation.gov,
// updated daily) for the table by company and for how many vehicles a campaign
// covers. The model figures must equal those on the model pages, so they come from
// the same file and are never adjusted here.
//
// What the figures are: the number of recall CAMPAIGNS. One campaign can cover a
// handful of cars or millions, not every car of the years it names, and many of
// those cars have been repaired. So this ranks how often a model was recalled. It
// is no rate, no measure of how good a car is, and the page says so.

import fs from 'node:fs';
import path from 'node:path';

const PRINT = process.env.PRINT === '1';
const lib = (f) => path.join(process.cwd(), 'src', 'lib', f);
const read = (f) => fs.readFileSync(lib(f), 'utf8');
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; model-data-refresh/1.0)' };

const TOP = 25; // models in the main table (ties with the last place are added)
const TOP_YEARS = 10; // single model years
const FEWEST_MAX = 1; // "fewest recalls" lists models with at most this many campaigns
const NEWEST = 6; // recalls listed on a brand page
const MATURE_MONTHS = 18; // a recall must be this old before its share of repaired cars says anything: repairs take time
const FEW = 75; // "many cars still need it": fewer than this percent repaired
const OPEN_ON_BRAND = 5; // such recalls listed on a brand page, and the vehicles one must cover to get there
const OPEN_MIN_VEHICLES = 1000;
const OPEN_IN_RANKING = 10; // such recalls on /most-recalled-cars, by number of vehicles
const MAKERS_FROM = 2020; // the company table counts campaigns filed since January 1 of this year

// ---------------------------------------------------------------------------
// The models.
const DATA = Object.fromEntries(
  read('model-nhtsa.ts').split(/\r?\n/).flatMap((l) => {
    const m = l.match(/^ {2}'([^']+)': '(\{.*\})',$/); // one JSON text per model
    return m ? [[m[1], JSON.parse(m[2].replace(/\\(.)/g, '$1'))]] : [];
  }),
);
const stats = read('model-nhtsa-stats.ts');
const RETRIEVED = stats.match(/MODEL_NHTSA_RETRIEVED = '(\d{4}-\d\d-\d\d)'/)?.[1];
const [, FIRST, LAST] = (stats.match(/MODEL_NHTSA_YEARS = \{ first: (\d{4}), last: (\d{4}) \}/) || []).map(Number);
const keys = Object.keys(DATA);
if (keys.length < 150 || !RETRIEVED || !FIRST || !LAST) throw new Error(`Read ${keys.length} models from model-nhtsa.ts — has its format changed?`);
const split = (key) => { const [brand, model] = key.split('/'); return { brand, model }; };
/** Recalls reported before this day are at least MATURE_MONTHS old: the first of the month, so the pages can name it. */
const MATURE_BEFORE = (() => {
  const [y, m] = RETRIEVED.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 - MATURE_MONTHS, 1)).toISOString().slice(0, 10);
})();

const tally = (list) => [...list.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

const ranked = keys
  .map((key) => {
    const d = DATA[key];
    const years = d.years.filter((y) => y.recalls !== null);
    const most = Math.max(0, ...years.map((y) => y.recalls));
    const parts = tally(d.campaigns.map((c) => c.part).filter(Boolean));
    const leads = parts.length > 0 && parts[0][1] >= 2 && parts[0][1] > (parts[1]?.[1] ?? 0);
    return {
      key, ...split(key), recalls: d.campaigns.length,
      peak: most > 0 ? { recalls: most, years: years.filter((y) => y.recalls === most).map((y) => y.year) } : null,
      part: leads ? { name: parts[0][0], recalls: parts[0][1] } : null,
      software: d.campaigns.filter((c) => c.overTheAir).length,
      byOthers: d.campaigns.filter((c) => c.by).length,
      latest: d.campaigns.map((c) => c.date).sort().at(-1) ?? '',
      listed: d.years.some((y) => y.recalls !== null),
      soldAllYears: d.years.every((y) => y.recalls !== null),
      names: d.names,
    };
  })
  .sort((a, b) => b.recalls - a.recalls || a.key.localeCompare(b.key));
const withRank = ranked.map((r) => ({ ...r, rank: ranked.findIndex((x) => x.recalls === r.recalls) + 1 }));
const top = withRank.filter((r) => r.rank <= TOP);
const counted = ranked.filter((r) => r.listed).length;
const byBrand = {}; // the models of each brand, most recalls first
for (const r of ranked) if (r.listed) (byBrand[r.brand] ??= []).push(r);

const modelYears = keys
  .flatMap((key) => DATA[key].years.filter((y) => y.recalls).map((y) => ({ ...split(key), year: y.year, recalls: y.recalls })))
  .sort((a, b) => b.recalls - a.recalls || b.year - a.year || `${a.brand}/${a.model}`.localeCompare(`${b.brand}/${b.model}`));
const topYears = modelYears.filter((y) => y.recalls >= modelYears[TOP_YEARS - 1].recalls);

const fewest = ranked.filter((r) => r.soldAllYears && r.recalls <= FEWEST_MAX).sort((a, b) => a.recalls - b.recalls || a.key.localeCompare(b.key));

// Unique campaigns over all models, with the models and years each covers.
const campaigns = new Map();
for (const key of keys) for (const c of DATA[key].campaigns) {
  const e = campaigns.get(c.id) || { id: c.id, date: c.date, part: c.part, fault: c.fault, vehicles: c.vehicles, repaired: c.repaired, by: c.by, doNotDrive: false, parkOutside: false, overTheAir: false, cars: [] };
  e.doNotDrive ||= !!c.doNotDrive;
  e.parkOutside ||= !!c.parkOutside;
  e.overTheAir ||= !!c.overTheAir;
  e.cars.push({ ...split(key), years: c.years });
  campaigns.set(c.id, e);
}
const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
const warned = (test) => [...campaigns.values()].filter(test).sort(newestFirst)
  .map((c) => ({ id: c.id, date: c.date, part: c.part, fault: c.fault, repaired: c.repaired, cars: c.cars }));
const doNotDrive = warned((c) => c.doNotDrive);
const parkOutside = warned((c) => c.parkOutside && !c.doNotDrive);
const parts = tally([...campaigns.values()].map((c) => c.part).filter(Boolean)).slice(0, 10);

// How many of the recalled vehicles were repaired, by the makers' latest reports. NHTSA warns against ranking makers by it
// (parts can come late, old cars rarely see a dealer), so this only names recalls that many cars still need.
const mature = [...campaigns.values()].filter((c) => c.repaired !== undefined && c.date < MATURE_BEFORE);
const fewRepaired = (c) => Math.round(c.repaired) < FEW; // the pages print whole percents: no "75%" under "fewer than three in four"
const sized = mature.filter((c) => c.vehicles);
const repairs = {
  recalls: mature.length,
  few: mature.filter(fewRepaired).length,
  share: Math.round((10 * sized.reduce((n, c) => n + c.repaired * c.vehicles, 0)) / sized.reduce((n, c) => n + c.vehicles, 0)) / 10,
};
const stillNeeded = sized.filter(fewRepaired);
const openRecalls = [...stillNeeded].sort((a, b) => b.vehicles - a.vehicles).slice(0, OPEN_IN_RANKING)
  .map(({ id, date, part, fault, vehicles, repaired, cars }) => ({ id, date, part, fault, vehicles, repaired, cars }));
const notRepaired = (c) => c.vehicles * (100 - c.repaired);

// What a brand page says about the brand as a whole. Each recall counts once, however many of the brand's models it covers.
const brandLists = Object.fromEntries(Object.keys(byBrand).map((brand) => {
  const own = [...campaigns.values()].filter((c) => c.cars.some((x) => x.brand === brand)).sort(newestFirst);
  const item = ({ cars, doNotDrive, parkOutside, overTheAir, ...c }) => ({
    ...c, cars: cars.filter((x) => x.brand === brand).map((x) => ({ model: x.model, years: x.years })),
    ...(doNotDrive && { doNotDrive }), ...(parkOutside && { parkOutside }), ...(overTheAir && { overTheAir }),
  });
  const most = tally(own.map((c) => c.part).filter(Boolean)).filter(([, n]) => n > 1);
  const newest = own.slice(0, NEWEST);
  const open = stillNeeded
    .filter((c) => own.includes(c) && c.vehicles >= OPEN_MIN_VEHICLES && !newest.includes(c) && !c.doNotDrive && !c.parkOutside)
    .sort((a, b) => notRepaired(b) - notRepaired(a)).slice(0, OPEN_ON_BRAND);
  return [brand, {
    recalls: own.length,
    parts: most.slice(0, 3).filter(([, n]) => n > (most[3]?.[1] ?? 0)).map(([part, recalls]) => ({ part, recalls })),
    newest: newest.map(item),
    open: open.map(item),
    warned: [...own.filter((c) => c.doNotDrive), ...own.filter((c) => c.parkOutside && !c.doNotDrive)].map(item),
  }];
}));

// ---------------------------------------------------------------------------
// NHTSA's list of all campaigns.
const LIST = 'https://data.transportation.gov/resource/6axg-epim.json';
const LIMIT = 50000;
async function campaignList(select, where) {
  const q = Object.entries({ select, where, order: 'nhtsa_id', limit: LIMIT }).map(([k, v]) => `$${k}=${encodeURIComponent(v)}`).join('&');
  const res = await fetch(`${LIST}?${q}`, { headers: UA, signal: AbortSignal.timeout(90000) });
  if (!res.ok) throw new Error(`The list of all campaigns answered HTTP ${res.status} (no file written)`);
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length < 5000 || rows.length >= LIMIT) throw new Error(`The list of all campaigns has ${rows?.length} rows — is it still complete? (no file written)`);
  return rows;
}
const all = await campaignList('nhtsa_id,manufacturer,report_received_date,recall_type,potentially_affected,do_not_drive,fire_risk_when_parked', `report_received_date >= '${FIRST - 1}-01-01T00:00:00'`);
const byId = new Map(all.map((r) => [r.nhtsa_id, r]));

// Both NHTSA sources must agree on the warnings: a mismatch means one of them is read wrongly.
const mismatch = [...campaigns.values()].filter((c) => {
  const r = byId.get(c.id);
  return r && ((r.do_not_drive === 'Yes') !== c.doNotDrive || (r.fire_risk_when_parked === 'Yes') !== c.parkOutside);
});
const notListed = [...campaigns.keys()].filter((id) => !byId.has(id));

const sizes = DATA[top[0].key].campaigns.map((c) => Number(byId.get(c.id)?.potentially_affected)).filter((n) => n > 0).sort((a, b) => a - b);

// The companies behind the brands we cover, as they sign their recalls. Trucks,
// buses, motorhomes and small makers are left out; a company's figure still
// includes everything it files itself (vans, and motorcycles for BMW and Honda).
const COMPANIES = [
  ['Ford Motor Company', 'Ford', 'Ford, Lincoln'],
  ['Chrysler (FCA US, LLC)', 'Chrysler (FCA US)', 'Jeep, Ram, Dodge, Chrysler, Fiat'],
  ['General Motors, LLC', 'General Motors', 'Chevrolet, GMC, Cadillac, Buick'],
  ['Mercedes-Benz USA, LLC', 'Mercedes-Benz USA', 'Mercedes-Benz'],
  ['Daimler Vans USA, LLC', 'Daimler Vans USA', 'Sprinter and Metris vans'],
  ['Volkswagen Group of America, Inc.', 'Volkswagen Group', 'Volkswagen, Audi'],
  ['BMW of North America, LLC', 'BMW', 'BMW, MINI, motorcycles'],
  ['Hyundai Motor America', 'Hyundai', 'Hyundai, Genesis'],
  ['Nissan North America, Inc.', 'Nissan', 'Nissan, Infiniti'],
  ['Honda (American Honda Motor Co.)', 'Honda', 'Honda, Acura, motorcycles'],
  ['Kia America, Inc.', 'Kia', 'Kia'],
  ['Toyota Motor Engineering & Manufacturing', 'Toyota', 'Toyota, Lexus'],
  ['Jaguar Land Rover North America, LLC', 'Jaguar Land Rover', 'Jaguar, Land Rover'],
  ['Tesla, Inc.', 'Tesla', 'Tesla'],
  ['Porsche Cars North America, Inc.', 'Porsche', 'Porsche'],
  ['Volvo Car USA, LLC', 'Volvo Cars', 'Volvo'],
  ['Subaru of America, Inc.', 'Subaru', 'Subaru'],
  ['Mazda North American Operations', 'Mazda', 'Mazda'],
  ['Mitsubishi Motors North America, Inc.', 'Mitsubishi', 'Mitsubishi'],
];
const vehicleRecalls = all.filter((r) => r.recall_type === 'Vehicle' && r.report_received_date >= `${MAKERS_FROM}`);
const through = vehicleRecalls.map((r) => r.report_received_date.slice(0, 10)).sort().at(-1);
const makers = COMPANIES.map(([filer, name, brands]) => {
  const own = vehicleRecalls.filter((r) => r.manufacturer === filer);
  if (!own.length) throw new Error(`No recall filed by "${filer}" since ${MAKERS_FROM} — has NHTSA changed the name? (no file written)`);
  const years = tally(own.map((r) => r.report_received_date.slice(0, 4)));
  return { name, brands, recalls: own.length, vehicles: own.reduce((n, r) => n + (Number(r.potentially_affected) || 0), 0), peak: { year: Number(years[0][0]), recalls: years[0][1] } };
}).sort((a, b) => b.recalls - a.recalls || b.vehicles - a.vehicles);

// ---------------------------------------------------------------------------
const today = new Date().toISOString().slice(0, 10);
const short = (list, keep) => list.map((r) => Object.fromEntries(keep.map((k) => [k, r[k]])));
const software = [...top].sort((a, b) => b.software - a.software || b.recalls - a.recalls)[0];
const summary = {
  models: counted, campaigns: campaigns.size,
  top: { names: top[0].names.length, smallest: sizes[0], middle: sizes[Math.floor(sizes.length / 2)], largest: sizes.at(-1), sized: sizes.length },
  software: software.software ? { brand: software.brand, model: software.model, updates: software.software, recalls: software.recalls } : null,
};
if (notListed.length) console.error(`${notListed.length} campaigns are missing from the list of all campaigns: ${notListed.slice(0, 10).join(', ')}`);
if (mismatch.length) console.error(`NHTSA's two sources disagree on the warnings of ${mismatch.length} campaigns: ${mismatch.slice(0, 10).map((c) => c.id).join(', ')}`);

if (PRINT) {
  const car = (c) => `${c.brand}/${c.model}`;
  console.log(`${counted} of ${keys.length} models, ${campaigns.size} campaigns, retrieved ${RETRIEVED}`);
  for (const r of top) console.log(String(r.rank).padStart(3), car(r).padEnd(28), String(r.recalls).padStart(3), '| most:', r.peak.years.join('/'), r.peak.recalls, '| part:', r.part ? `${r.part.name} ${r.part.recalls}` : '-', '| software', r.software);
  console.log('model years:', topYears.map((y) => `${y.year} ${car(y)} ${y.recalls}`).join(', '));
  console.log('fewest:', fewest.map((r) => `${car(r)} ${r.recalls}`).join(', '));
  console.log('parts:', parts.map((p) => p.join(' ')).join(', '));
  console.log('do not drive:', doNotDrive.length, '| park outside:', parkOutside.length);
  console.log(`repaired, recalls before ${MATURE_BEFORE}:`, JSON.stringify(repairs));
  for (const c of openRecalls) console.log('  ', c.id, String(c.vehicles).padStart(8), String(c.repaired).padStart(5), c.part, '|', c.cars.map((x) => `${x.brand}/${x.model}`).join(' '));
  console.log(`companies since ${MAKERS_FROM}, through ${through}:`); for (const m of makers) console.log('  ', m.name.padEnd(20), String(m.recalls).padStart(4), `${(m.vehicles / 1e6).toFixed(1)}M`.padStart(7), m.peak.year, m.peak.recalls);
  console.log(JSON.stringify(summary));
  for (const [brand, b] of Object.entries(brandLists)) console.log('  ', brand.padEnd(14), String(b.recalls).padStart(4), 'recalls | newest', b.newest[0]?.date, '| warnings', b.warned.length, '|', b.parts.map((p) => `${p.part} ${p.recalls}`).join(', '));
  process.exit(0);
}

const lines = (list) => list.map((x) => `  ${JSON.stringify(x)},`).join('\n');
const ts = `// GENERATED by scripts/build-recall-ranking.mjs on ${today} — do not edit by hand.
// Models: the recall campaigns in ./model-nhtsa.ts (model years ${FIRST}–${LAST}, retrieved ${RETRIEVED}).
// Companies: NHTSA's list of all recall campaigns ("Recalls Data", data.transportation.gov).
// Counts are campaigns, not cars, and not a rate. Used by /most-recalled-cars.

export interface RecallModel { brand: string; model: string }

export interface RankedModel extends RecallModel {
  /** Place by number of campaigns; models with the same number share a place. */
  rank: number;
  recalls: number;
  /** The model year or years the most campaigns cover. */
  peak: { recalls: number; years: number[] };
  /** The part named in the most campaigns, when one leads outright. */
  part: { name: string; recalls: number } | null;
}

export interface WarnedCampaign {
  /** NHTSA campaign number. */
  id: string;
  /** Report received date, YYYY-MM-DD. */
  date: string;
  part: string;
  /** What is wrong, in NHTSA's words. */
  fault: string;
  /** Percent of the vehicles repaired, as the maker last reported it. */
  repaired?: number;
  cars: (RecallModel & { years: number[] })[];
}

/** A recall that many cars still need. */
export interface OpenRecall extends WarnedCampaign {
  vehicles: number;
  repaired: number;
}

export interface RecallCompany {
  name: string;
  brands: string;
  recalls: number;
  /** Vehicles covered, as the company estimated them; a vehicle counts once per campaign. */
  vehicles: number;
  peak: { year: number; recalls: number };
}

/** The day this file was made: the page's "last updated" date and its date in the sitemap. */
export const RECALL_RANKING_BUILT = '${today}';

export const RECALL_SUMMARY = ${JSON.stringify(summary)};

/** The ${TOP} most recalled models (ties included). */
export const MOST_RECALLED: RankedModel[] = [
${lines(short(top, ['brand', 'model', 'rank', 'recalls', 'peak', 'part']))}
];

/** Single model years with the most campaigns. */
export const MOST_RECALLED_YEARS: (RecallModel & { year: number; recalls: number })[] = [
${lines(topYears)}
];

/** Models NHTSA lists for every year with at most ${FEWEST_MAX} campaign. */
export const FEWEST_RECALLS: (RecallModel & { recalls: number })[] = [
${lines(short(fewest, ['brand', 'model', 'recalls']))}
];

/** Campaigns per part, over all models. */
export const RECALL_PARTS: { name: string; recalls: number }[] = [
${lines(parts.map(([name, recalls]) => ({ name, recalls })))}
];

/** NHTSA tells owners not to drive these cars until they are repaired. */
export const DO_NOT_DRIVE: WarnedCampaign[] = [
${lines(doNotDrive)}
];

/** NHTSA tells owners to park these cars outside until they are repaired. */
export const PARK_OUTSIDE: WarnedCampaign[] = [
${lines(parkOutside)}
];

/** Recalls reported before this day are at least ${MATURE_MONTHS} months old, so most repairs that will happen have happened. */
export const REPAIRS_BEFORE = '${MATURE_BEFORE}';
/** Those recalls: how many have a share of repaired vehicles, in how many it is under ${FEW} percent, and the share over all
 *  their vehicles (weighted by size, as NHTSA does it). */
export const RECALL_REPAIRS = ${JSON.stringify(repairs)};
export const FEW_REPAIRED = ${FEW};
/** A recall that many cars still need covers at least this many: a share of a handful of cars says little. */
export const STILL_NEEDED_VEHICLES = ${OPEN_MIN_VEHICLES};
/** The largest of those under ${FEW} percent. */
export const STILL_NEEDED: OpenRecall[] = [
${lines(openRecalls)}
];

/** Vehicle recalls filed since January 1, ${MAKERS_FROM}, by company. */
export const RECALL_COMPANIES_SINCE = ${MAKERS_FROM};
export const RECALL_COMPANIES_THROUGH = '${through}';
export const RECALL_COMPANIES: RecallCompany[] = [
${lines(makers)}
];
`;
const brandTs = `// GENERATED by scripts/build-recall-ranking.mjs on ${today} — do not edit by hand.
// The recall campaigns in ./model-nhtsa.ts (model years ${FIRST}–${LAST}, retrieved ${RETRIEVED}), counted per model for
// the tables on the brand pages, so that those pages don't load the full data. The counts equal the model pages'.

export interface BrandModelRecalls {
  model: string;
  recalls: number;
  /** Of those, recalls filed by companies other than the maker (e.g. van converters). */
  byOthers: number;
  /** The part named in the most recalls, when one leads outright with 2 or more; else ''. */
  part: string;
  /** Report received date of the newest recall (YYYY-MM-DD), '' without one. */
  latest: string;
}

/** Every model we have a page for and NHTSA lists, by brand, most recalls first. */
export const RECALLS_BY_BRAND: Record<string, BrandModelRecalls[]> = {
${Object.entries(byBrand).map(([brand, list]) => `  ${JSON.stringify(brand)}: [\n${list
  .map((r) => `    ${JSON.stringify({ model: r.model, recalls: r.recalls, byOthers: r.byOthers, part: r.part?.name ?? '', latest: r.latest })},`)
  .join('\n')}\n  ],`).join('\n')}
};
`;
const listTs = `// GENERATED by scripts/build-recall-ranking.mjs on ${today} — do not edit by hand.
// The recall campaigns in ./model-nhtsa.ts (model years ${FIRST}–${LAST}, retrieved ${RETRIEVED}) put together per brand,
// over all its models we have a page for. One JSON text per brand, because a page reads only its own.

export interface BrandRecall {
  /** NHTSA campaign number. */
  id: string;
  /** Report received date, YYYY-MM-DD. */
  date: string;
  part: string;
  /** What is wrong, in NHTSA's words. */
  fault: string;
  /** Vehicles in the whole recall, over all its models and years. */
  vehicles?: number;
  /** Percent of them repaired, as the maker last reported it to NHTSA. */
  repaired?: number;
  /** Filed by a company other than the maker. */
  by?: string;
  /** The brand's models in it, with their model years. */
  cars: { model: string; years: number[] }[];
  doNotDrive?: boolean;
  parkOutside?: boolean;
  overTheAir?: boolean;
}

export interface BrandRecallLists {
  /** Recalls that cover at least one of the brand's models; each counts once. */
  recalls: number;
  /** The parts named in the most of them: up to three, only those that lead outright. */
  parts: { part: string; recalls: number }[];
  newest: BrandRecall[];
  /** Up to ${OPEN_ON_BRAND} older recalls with fewer than ${FEW} percent repaired, those with the most cars left first; none that stands in
   *  the other two lists. */
  open: BrandRecall[];
  /** Every recall with a do-not-drive warning, then those with a park-outside warning, newest first. */
  warned: BrandRecall[];
}

export const BRAND_RECALL_LISTS_JSON: Record<string, string> = {
${Object.entries(brandLists).map(([brand, b]) => `  '${brand}': '${JSON.stringify(b).replace(/[\\']/g, '\\$&')}',`).join('\n')}
};
`;
fs.writeFileSync(lib('recall-ranking.ts'), ts);
fs.writeFileSync(lib('brand-model-recalls.ts'), brandTs);
fs.writeFileSync(lib('brand-recall-lists.ts'), listTs);
console.error(`wrote brand-model-recalls.ts and brand-recall-lists.ts (${Object.keys(byBrand).length} brands) and ${lib('recall-ranking.ts')} (${top.length} models, ${doNotDrive.length} do-not-drive and ${parkOutside.length} park-outside campaigns, ${makers.length} companies)`);
