// Generates src/lib/recall-ranking.ts, the figures on /most-recalled-cars, and for the brand pages
// src/lib/brand-model-recalls.ts (their recall tables) and src/lib/brand-recall-lists.ts (each brand's
// newest recalls, the older ones that many cars still need, and its do-not-drive and park-outside warnings).
// For /years-to-avoid it compares the model years of each model by owner complaints: src/lib/model-years-compared.ts
// and its summary src/lib/model-years-stats.ts.
// It also writes the table people can download: public/data/nhtsa-recalls-complaints-by-model-year.csv.
//
//   node scripts/build-recall-ranking.mjs          writes the six files (about 5 seconds)
//   PRINT=1 node scripts/build-recall-ranking.mjs  prints the figures, writes nothing
//
// Run it right after scripts/fetch-model-nhtsa.mjs (and its SPAN=older run), which fetches the recalls of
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
import { comparableYears, leadingYears } from '../src/lib/model-years.ts'; // Node 22.18 or newer reads the types away
import { modelMakes } from './model-list.mjs';

const PRINT = process.env.PRINT === '1';
const lib = (f) => path.join(process.cwd(), 'src', 'lib', f);
const read = (f) => fs.readFileSync(lib(f), 'utf8');
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; model-data-refresh/1.0)' };

const TOP = 25; // models in the main table (ties with the last place are added)
const TOP_YEARS = 10; // single model years
const TOP_OLDER = 15; // models in the table of the older cars
const FEWEST_MAX = 1; // "fewest recalls" lists models with at most this many campaigns
const NEWEST = 6; // recalls listed on a brand page
const MATURE_MONTHS = 18; // a recall must be this old before its share of repaired cars says anything: repairs take time
const FEW = 75; // "many cars still need it": fewer than this percent repaired
const OPEN_ON_BRAND = 5; // such recalls listed on a brand page, and the vehicles one must cover to get there
const OPEN_MIN_VEHICLES = 1000;
const OPEN_IN_RANKING = 10; // such recalls on /most-recalled-cars, by number of vehicles
const STANDS_OUT = { complaints: 100, times: 2 }; // a model year stands out with this many early complaints, and this many times those of any other year
const MAKERS_FROM = 2020; // the company table counts campaigns filed since January 1 of this year

// ---------------------------------------------------------------------------
// The models.
const models = (file) => Object.fromEntries(
  read(file).split(/\r?\n/).flatMap((l) => {
    const m = l.match(/^ {2}'([^']+)': '(\{.*\})',$/); // one JSON text per model
    return m ? [[m[1], JSON.parse(m[2].replace(/\\(.)/g, '$1'))]] : [];
  }),
);
const DATA = models('model-nhtsa.ts');
const OLDER = models('model-older.ts');
const stats = read('model-nhtsa-stats.ts');
const RETRIEVED = stats.match(/MODEL_NHTSA_RETRIEVED = '(\d{4}-\d\d-\d\d)'/)?.[1];
const [, FIRST, LAST] = (stats.match(/MODEL_NHTSA_YEARS = \{ first: (\d{4}), last: (\d{4}) \}/) || []).map(Number);
const keys = Object.keys(DATA);
if (keys.length < 150 || !RETRIEVED || !FIRST || !LAST) throw new Error(`Read ${keys.length} models from model-nhtsa.ts — has its format changed?`);
const olderStats = read('model-older-stats.ts');
const OLDER_RETRIEVED = olderStats.match(/MODEL_OLDER_RETRIEVED = '(\d{4}-\d\d-\d\d)'/)?.[1];
const [, OLDER_FIRST, OLDER_LAST] = (olderStats.match(/MODEL_OLDER_YEARS = \{ first: (\d{4}), last: (\d{4}) \}/) || []).map(Number);
if (Object.keys(OLDER).length < 150 || !OLDER_RETRIEVED || OLDER_LAST !== FIRST - 1) throw new Error(`Read ${Object.keys(OLDER).length} models from model-older.ts — has its format changed?`);
const split = (key) => { const [brand, model] = key.split('/'); return { brand, model }; };
/** Recalls reported before this day are at least MATURE_MONTHS old: the first of the month, so the pages can name it. */
const MATURE_BEFORE = (() => {
  const [y, m] = RETRIEVED.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 - MATURE_MONTHS, 1)).toISOString().slice(0, 10);
})();

const tally = (list) => [...list.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

/** The model year or years the most campaigns cover. */
const peakOf = (years) => {
  const most = Math.max(0, ...years.map((y) => y.recalls ?? 0));
  return most > 0 ? { recalls: most, years: years.filter((y) => y.recalls === most).map((y) => y.year) } : null;
};
/** The part named in the most campaigns, when one leads outright with 2 or more. */
const partOf = (list) => {
  const parts = tally(list.map((c) => c.part).filter(Boolean));
  return parts.length > 0 && parts[0][1] >= 2 && parts[0][1] > (parts[1]?.[1] ?? 0) ? { name: parts[0][0], recalls: parts[0][1] } : null;
};
const ranked = keys
  .map((key) => {
    const d = DATA[key];
    return {
      key, ...split(key), recalls: d.campaigns.length,
      peak: peakOf(d.years),
      part: partOf(d.campaigns),
      software: d.campaigns.filter((c) => c.overTheAir).length,
      byOthers: d.campaigns.filter((c) => c.by).length,
      listed: d.years.some((y) => y.recalls !== null),
      soldAllYears: d.years.every((y) => y.recalls !== null),
      names: d.names,
    };
  })
  .sort((a, b) => b.recalls - a.recalls || a.key.localeCompare(b.key));
const withRank = ranked.map((r) => ({ ...r, rank: ranked.findIndex((x) => x.recalls === r.recalls) + 1 }));
const top = withRank.filter((r) => r.rank <= TOP);
const counted = ranked.filter((r) => r.listed).length;

// The same for the cars before those years. A model that came out later has fewer years in which to be recalled.
const olderCampaigns = (d) => [...d.named, ...d.others];
const olderRanked = Object.entries(OLDER)
  .filter(([, d]) => d.years.some((y) => y.recalls !== null))
  .map(([key, d]) => ({ key, ...split(key), recalls: d.recalls, peak: peakOf(d.years), part: partOf(olderCampaigns(d)) }))
  .sort((a, b) => b.recalls - a.recalls || a.key.localeCompare(b.key));
const topOlder = olderRanked
  .map((r) => ({ ...r, rank: olderRanked.findIndex((x) => x.recalls === r.recalls) + 1 }))
  .filter((r) => r.rank <= TOP_OLDER);
const olderOf = new Map(olderRanked.map((r) => [r.key, r]));
// The models of each brand, most recalls first; then those no longer sold in the newer years (Ford Focus), by the recalls of their older cars.
const byBrand = {};
const newestDate = (key) => [...(DATA[key]?.campaigns ?? []), ...(OLDER[key] ? olderCampaigns(OLDER[key]) : [])].map((c) => c.date).sort().at(-1) ?? '';
for (const r of [...ranked.filter((r) => r.listed), ...olderRanked.filter((o) => !ranked.find((r) => r.key === o.key)?.listed)]) {
  (byBrand[r.brand] ??= []).push({
    model: r.model, recalls: r.listed ? r.recalls : null, byOthers: r.byOthers ?? 0, part: r.part?.name ?? '', latest: newestDate(r.key), older: olderOf.get(r.key)?.recalls ?? null,
  });
}
const tracked = Object.values(byBrand).flat().length;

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
// The warnings of the older cars (`named` has them all). A recall that covers both spans stands in both lists, each with its own years.
const olderWarned = (test) => {
  const found = new Map();
  for (const [key, d] of Object.entries(OLDER)) for (const c of d.named.filter(test)) {
    const e = found.get(c.id) || { id: c.id, date: c.date, part: c.part, fault: c.fault, repaired: c.repaired, cars: [] };
    e.cars.push({ ...split(key), years: c.years });
    found.set(c.id, e);
  }
  return [...found.values()].sort(newestFirst);
};
const doNotDriveOlder = olderWarned((c) => c.doNotDrive);
const parkOutsideOlder = olderWarned((c) => c.parkOutside && !c.doNotDrive);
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

// Every recall of both spans, with all the model years we follow. The text of an older one can stand with another model; if none
// has it, NHTSA's title does.
const every = new Map();
for (const key of new Set([...keys, ...Object.keys(OLDER)])) {
  for (const c of [...(OLDER[key] ? olderCampaigns(OLDER[key]) : []), ...(DATA[key]?.campaigns ?? [])]) {
    const e = every.get(c.id) ?? { id: c.id, date: c.date, part: c.part, fault: '', vehicles: c.vehicles, repaired: c.repaired, cars: [] };
    e.fault ||= c.fault || '';
    e.title ||= c.title;
    for (const flag of ['by', 'doNotDrive', 'parkOutside', 'overTheAir']) if (c[flag]) e[flag] = c[flag];
    const car = e.cars.find((x) => x.key === key);
    if (car) car.years.push(...c.years);
    else e.cars.push({ key, ...split(key), years: [...c.years] });
    every.set(c.id, e);
  }
}

// What a brand page says about the brand as a whole. Each recall counts once, however many of the brand's models it covers.
const brandLists = Object.fromEntries(Object.keys(byBrand).map((brand) => {
  const ofBrand = (c) => c.cars.some((x) => x.brand === brand);
  const own = [...campaigns.values()].filter(ofBrand).sort(newestFirst);
  const before = [...every.values()].filter((c) => ofBrand(c) && !campaigns.has(c.id)).sort(newestFirst); // only older cars
  const item = ({ id }) => brandItem(every.get(id));
  const brandItem = ({ cars, title, doNotDrive, parkOutside, overTheAir, ...c }) => ({
    ...c, fault: c.fault || (title ? `${title}.` : ''),
    cars: cars.filter((x) => x.brand === brand).map((x) => ({ model: x.model, years: x.years })),
    ...(doNotDrive && { doNotDrive }), ...(parkOutside && { parkOutside }), ...(overTheAir && { overTheAir }),
  });
  const most = tally(own.map((c) => c.part).filter(Boolean)).filter(([, n]) => n > 1);
  const newest = [...own, ...before].sort(newestFirst).slice(0, NEWEST); // a new recall can concern only older cars
  const open = stillNeeded
    .filter((c) => own.includes(c) && c.vehicles >= OPEN_MIN_VEHICLES && !newest.includes(c) && !c.doNotDrive && !c.parkOutside)
    .sort((a, b) => notRepaired(b) - notRepaired(a)).slice(0, OPEN_ON_BRAND);
  const openOlder = before
    .filter((c) => c.repaired !== undefined && c.date < MATURE_BEFORE && fewRepaired(c) && c.vehicles >= OPEN_MIN_VEHICLES && !newest.includes(c) && !c.doNotDrive && !c.parkOutside)
    .sort((a, b) => notRepaired(b) - notRepaired(a)).slice(0, OPEN_ON_BRAND);
  const warnings = (list) => [...list.filter((c) => c.doNotDrive), ...list.filter((c) => c.parkOutside && !c.doNotDrive)].map(item);
  return [brand, {
    recalls: own.length,
    parts: most.slice(0, 3).filter(([, n]) => n > (most[3]?.[1] ?? 0)).map(([part, recalls]) => ({ part, recalls })),
    newest: newest.map(item),
    open: open.map(item),
    warned: warnings(own),
    openOlder: openOlder.map(item),
    warnedOlder: warnings(before),
  }];
}));

// ---------------------------------------------------------------------------
// NHTSA's list of all campaigns.
const LIST = 'https://data.transportation.gov/resource/6axg-epim.json';
const LIMIT = 50000;
async function campaignList(select, where) {
  const q = Object.entries({ select, where, order: 'nhtsa_id', limit: LIMIT }).map(([k, v]) => `$${k}=${encodeURIComponent(v)}`).join('&');
  let rows;
  for (const wait of [5, 20, 60, 0]) { // the server answers some requests for the whole list with HTTP 500
    const res = await fetch(`${LIST}?${q}`, { headers: UA, signal: AbortSignal.timeout(90000) }).catch((e) => ({ ok: false, status: e.message }));
    rows = res.ok ? await res.json().catch(() => undefined) : undefined;
    if (rows) break;
    if (!wait) throw new Error(`The list of all campaigns answered HTTP ${res.status} (no file written)`);
    await new Promise((r) => setTimeout(r, wait * 1000));
  }
  if (!Array.isArray(rows) || rows.length < 5000 || rows.length >= LIMIT) throw new Error(`The list of all campaigns has ${rows?.length} rows — is it still complete? (no file written)`);
  return rows;
}
// One download a day (UTC) is enough: runs after that read the copy.
const COPY = path.join(process.cwd(), 'node_modules', '.cache', 'build-recall-ranking', `${new Date().toISOString().slice(0, 10)}.json`);
let all;
if (fs.existsSync(COPY)) all = JSON.parse(fs.readFileSync(COPY, 'utf8'));
else {
  all = await campaignList('nhtsa_id,manufacturer,report_received_date,recall_type,potentially_affected,do_not_drive,fire_risk_when_parked', `report_received_date >= '${OLDER_FIRST - 1}-01-01T00:00:00'`);
  fs.mkdirSync(path.dirname(COPY), { recursive: true });
  fs.writeFileSync(COPY, JSON.stringify(all));
}
const byId = new Map(all.map((r) => [r.nhtsa_id, r]));

// Both NHTSA sources must agree on the warnings: a mismatch means one of them is read wrongly.
const olderAll = new Map(Object.values(OLDER).flatMap(olderCampaigns).map((c) => [c.id, c])); // `named` has every warning
const mismatch = [...new Map([...olderAll, ...campaigns]).values()].filter((c) => {
  const r = byId.get(c.id);
  return r && ((r.do_not_drive === 'Yes') !== !!c.doNotDrive || (r.fire_risk_when_parked === 'Yes') !== !!c.parkOutside);
});
const notListed = [...new Set([...campaigns.keys(), ...olderAll.keys()])].filter((id) => !byId.has(id));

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
  models: tracked, newer: counted, campaigns: campaigns.size,
  top: { names: top[0].names.length, smallest: sizes[0], middle: sizes[Math.floor(sizes.length / 2)], largest: sizes.at(-1), sized: sizes.length },
  software: software.software ? { brand: software.brand, model: software.model, updates: software.software, recalls: software.recalls } : null,
  older: { models: olderRanked.length, campaigns: new Set(Object.values(OLDER).flatMap((d) => olderCampaigns(d).map((c) => c.id))).size },
};

const makes = modelMakes();
const names = new Map(makes.flatMap((m) => m.models.map((x) => [`${m.slug}/${x.slug}`, x.name])));
const brandNames = new Map(makes.map((m) => [m.slug, m.name]));
const everyModel = [...new Set([...keys, ...Object.keys(OLDER)])];
for (const key of everyModel) if (!names.has(key) || !brandNames.has(split(key).brand)) throw new Error(`No name for ${key} (no file written)`);

// The model year owners complained about most, at the same age: as on the model's own page (model-years.ts decides which models can be compared).
const yearsCompared = everyModel
  .flatMap((key) => {
    const all = [...(OLDER[key]?.years ?? []), ...(DATA[key]?.years ?? [])];
    const years = comparableYears(all);
    const lead = years && leadingYears(years, (y) => y.early);
    if (!lead) return [];
    const after = years.filter((y) => y.early < lead.most);
    const next = Math.max(...after.map((y) => y.early));
    const [first] = lead.top;
    const row = {
      ...split(key), name: `${brandNames.get(split(key).brand)} ${names.get(key)}`,
      years: lead.top.map((y) => y.year), complaints: lead.most,
      next: { years: after.filter((y) => y.early === next).map((y) => y.year), complaints: next },
      part: lead.top.length === 1 && first.earlyPart ? first.earlyPart : null,
      total: all.reduce((n, y) => n + (y.complaints ?? 0), 0),
    };
    return [{ row, years, began: all.find((y) => y.recalls !== null || y.complaints !== null).year }];
  })
  .sort((a, b) => a.row.name.localeCompare(b.row.name, 'en', { numeric: true }));
const times = ({ row }) => row.complaints / Math.max(1, row.next.complaints);
const standOut = yearsCompared
  .filter((m) => m.row.years.length === 1 && m.row.complaints >= STANDS_OUT.complaints && times(m) >= STANDS_OUT.times)
  .sort((a, b) => times(b) - times(a));
const spanCompared = (() => {
  const years = yearsCompared.flatMap((m) => m.years.map((y) => y.year));
  return { from: Math.min(...years), to: Math.max(...years) };
})();
// Models NHTSA has for the first time after the first year of our data: how often does their first model year lead, and how often would it by chance?
const newModels = yearsCompared.filter((m) => m.began > OLDER_FIRST && m.years[0].year === m.began);
const leadsAt = (i) => newModels.filter((m) => m.row.years.includes(m.years[i].year)).length;
// Models with a count for every one of the years: whether cars of some years collect more complaints than others.
const everyYear = yearsCompared.filter((m) => m.years.length === spanCompared.to - spanCompared.from + 1);
const byYear = Array.from({ length: spanCompared.to - spanCompared.from + 1 }, (_, i) => ({
  year: spanCompared.from + i, complaints: everyYear.reduce((n, m) => n + m.years[i].early, 0),
})).sort((a, b) => b.complaints - a.complaints);
const yearsSummary = {
  models: yearsCompared.length, brands: new Set(yearsCompared.map((m) => m.row.brand)).size, ...spanCompared, standOut: STANDS_OUT,
  newModels: { models: newModels.length, first: leadsAt(0), second: leadsAt(1), chance: Math.round(newModels.reduce((n, m) => n + 1 / m.years.length, 0)) },
  everyYear: { models: everyYear.length, most: byYear[0], fewest: byYear.at(-1) },
  parts: tally(yearsCompared.flatMap((m) => (m.row.part ? [m.row.part.part] : []))).slice(0, 3).map(([part, n]) => ({ part, models: n })),
};

// The table to download: one row per model and model year, the same counts as on the model pages.
const CSV = path.join(process.cwd(), 'public', 'data', 'nhtsa-recalls-complaints-by-model-year.csv');
const field = (v) => (v === null || v === undefined ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
const rows = everyModel
  .flatMap((key) => {
    const { brand } = split(key);
    const row = (day) => (y) => [brandNames.get(brand), names.get(key), y.year, y.recalls, y.complaints, y.early, y.complaintPart?.part, day];
    return [...(OLDER[key]?.years ?? []).map(row(OLDER_RETRIEVED)), ...(DATA[key]?.years ?? []).map(row(RETRIEVED))].filter((r) => r[3] !== null || r[4] !== null);
  })
  .sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1], 'en', { numeric: true }) || a[2] - b[2]);
const csv = [['make', 'model', 'model_year', 'recalls', 'owner_complaints', 'owner_complaints_first_3_years', 'part_named_most_in_complaints', 'retrieved'], ...rows].map((r) => r.map(field).join(',')).join('\r\n') + '\r\n';
summary.rows = rows.length;
if (notListed.length) console.error(`${notListed.length} campaigns are missing from the list of all campaigns: ${notListed.slice(0, 10).join(', ')}`);
if (mismatch.length) console.error(`NHTSA's two sources disagree on the warnings of ${mismatch.length} campaigns: ${mismatch.slice(0, 10).map((c) => c.id).join(', ')}`);

if (PRINT) {
  const car = (c) => `${c.brand}/${c.model}`;
  console.log(`${tracked} of ${keys.length} models, ${counted} of them in ${FIRST}–${LAST}, ${campaigns.size} campaigns, retrieved ${RETRIEVED}`);
  for (const r of top) console.log(String(r.rank).padStart(3), car(r).padEnd(28), String(r.recalls).padStart(3), '| most:', r.peak.years.join('/'), r.peak.recalls, '| part:', r.part ? `${r.part.name} ${r.part.recalls}` : '-', '| software', r.software);
  console.log(`${olderRanked.length} models of ${OLDER_FIRST}–${OLDER_LAST}, ${summary.older.campaigns} campaigns:`);
  for (const r of topOlder) console.log(String(r.rank).padStart(3), car(r).padEnd(28), String(r.recalls).padStart(3), '| most:', r.peak.years.join('/'), r.peak.recalls, '| part:', r.part ? `${r.part.name} ${r.part.recalls}` : '-');
  console.log(`table to download: ${rows.length} rows, ${Math.round(csv.length / 1024)} KB`);
  console.log('model years:', topYears.map((y) => `${y.year} ${car(y)} ${y.recalls}`).join(', '));
  console.log('model years compared:', JSON.stringify(yearsSummary));
  for (const m of standOut) console.log('  ', m.row.years.join('/'), m.row.name.padEnd(26), String(m.row.complaints).padStart(5), `${times(m).toFixed(1)}x`, m.row.next.years.join('/'), m.row.next.complaints, '|', m.row.part?.part);
  console.log('fewest:', fewest.map((r) => `${car(r)} ${r.recalls}`).join(', '));
  console.log('parts:', parts.map((p) => p.join(' ')).join(', '));
  console.log('do not drive:', doNotDrive.length, '| park outside:', parkOutside.length, `| ${OLDER_FIRST}–${OLDER_LAST}:`, doNotDriveOlder.length, parkOutsideOlder.length);
  console.log(`repaired, recalls before ${MATURE_BEFORE}:`, JSON.stringify(repairs));
  for (const c of openRecalls) console.log('  ', c.id, String(c.vehicles).padStart(8), String(c.repaired).padStart(5), c.part, '|', c.cars.map((x) => `${x.brand}/${x.model}`).join(' '));
  console.log(`companies since ${MAKERS_FROM}, through ${through}:`); for (const m of makers) console.log('  ', m.name.padEnd(20), String(m.recalls).padStart(4), `${(m.vehicles / 1e6).toFixed(1)}M`.padStart(7), m.peak.year, m.peak.recalls);
  console.log(JSON.stringify(summary));
  for (const [brand, b] of Object.entries(brandLists)) console.log('  ', brand.padEnd(14), String(b.recalls).padStart(4), 'recalls | newest', b.newest[0]?.date, '| warnings', b.warned.length, '| older: open', b.openOlder.length, 'warnings', b.warnedOlder.length, '|', b.parts.map((p) => `${p.part} ${p.recalls}`).join(', '));
  process.exit(0);
}

const lines = (list) => list.map((x) => `  ${JSON.stringify(x)},`).join('\n');
const ts = `// GENERATED by scripts/build-recall-ranking.mjs on ${today} — do not edit by hand.
// Models: the recall campaigns in ./model-nhtsa.ts (model years ${FIRST}–${LAST}, retrieved ${RETRIEVED})
// and ./model-older.ts (model years ${OLDER_FIRST}–${OLDER_LAST}, retrieved ${OLDER_RETRIEVED}).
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

/** The ${TOP_OLDER} models with the most campaigns for model years ${OLDER_FIRST}–${OLDER_LAST} (ties included). */
export const MOST_RECALLED_OLDER: RankedModel[] = [
${lines(short(topOlder, ['brand', 'model', 'rank', 'recalls', 'peak', 'part']))}
];

/** The same counts per model and model year as a file (${OLDER_FIRST}–${LAST}). */
export const RECALL_DATA_FILE = '/data/${path.basename(CSV)}';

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

/** The same warning for model years ${OLDER_FIRST}–${OLDER_LAST}. */
export const DO_NOT_DRIVE_OLDER: WarnedCampaign[] = [
${lines(doNotDriveOlder)}
];

/** NHTSA tells owners to park these cars outside until they are repaired. */
export const PARK_OUTSIDE: WarnedCampaign[] = [
${lines(parkOutside)}
];

/** The same warning for model years ${OLDER_FIRST}–${OLDER_LAST}. */
export const PARK_OUTSIDE_OLDER: WarnedCampaign[] = [
${lines(parkOutsideOlder)}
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
const yearsNote = `// GENERATED by scripts/build-recall-ranking.mjs on ${today} — do not edit by hand.
// Owners' complaints to NHTSA in ./model-nhtsa.ts (retrieved ${RETRIEVED}) and ./model-older.ts (retrieved ${OLDER_RETRIEVED}), by model year.
// The years of one model are compared at the same age: the complaints filed by the end of the second year after the model year.
// Which models and years can be compared: ./model-years.ts. Counts are not rates.
`;
const yearsTs = `${yearsNote}
import type { ComparedModel } from '@/lib/model-years-stats';

/** Every model whose years can be compared, by name. */
export const MODEL_YEARS_COMPARED: ComparedModel[] = [
${lines(yearsCompared.map((m) => m.row))}
];
`;
const yearsStatsTs = `${yearsNote}// A small file, for the pages and texts that need only the summary; all models are in ./model-years-compared.ts.

export interface ComparedModel {
  brand: string;
  model: string;
  /** "Toyota Prius". */
  name: string;
  /** The model year with the most early complaints, now and then two with the same number. */
  years: number[];
  complaints: number;
  /** The model year or years that come next. */
  next: { years: number[]; complaints: number };
  /** The part named in the most of those early complaints, when one leads outright. */
  part: { part: string; count: number } | null;
  /** All complaints about the model, over all its model years in our data. */
  total: number;
}

/** The day this file was made. */
export const YEARS_COMPARED_BUILT = '${today}';

/** \`from\`–\`to\`: the model years compared. \`newModels\`: models NHTSA has for the first time after ${OLDER_FIRST}; in how many of them the first or the second
 *  model year leads, and in how many the first one would by chance. \`everyYear\`: models with a count for every year, and the years with the
 *  most and the fewest complaints over all of them. \`parts\`: the parts named most on the leading years. */
export const YEARS_COMPARED = ${JSON.stringify(yearsSummary)};

/** Model years with at least ${STANDS_OUT.complaints} early complaints and at least ${STANDS_OUT.times} times those of any other year of the model, the largest lead first. */
export const YEARS_STAND_OUT: ComparedModel[] = [
${lines(standOut.map((m) => m.row))}
];
`;
const brandTs = `// GENERATED by scripts/build-recall-ranking.mjs on ${today} — do not edit by hand.
// The recall campaigns in ./model-nhtsa.ts (model years ${FIRST}–${LAST}, retrieved ${RETRIEVED}) and ./model-older.ts
// (${OLDER_FIRST}–${OLDER_LAST}, retrieved ${OLDER_RETRIEVED}), counted per model for the tables on the brand pages, so that
// those pages don't load the full data. The counts equal the model pages'.

export interface BrandModelRecalls {
  model: string;
  /** Recalls for model years ${FIRST}–${LAST}; null when NHTSA doesn't list the model for them (no longer sold). */
  recalls: number | null;
  /** Of those, recalls filed by companies other than the maker (e.g. van converters). */
  byOthers: number;
  /** The part named in the most of them, when one leads outright with 2 or more; else ''. For a model no longer sold, over its older cars. */
  part: string;
  /** Report received date of the newest recall for any of the model years (YYYY-MM-DD), '' without one. */
  latest: string;
  /** Recalls for model years ${OLDER_FIRST}–${OLDER_LAST}; null when NHTSA doesn't list the model for them. */
  older: number | null;
}

/** Every model we have a page for and NHTSA lists, by brand, most recalls first; models no longer sold come last. */
export const RECALLS_BY_BRAND: Record<string, BrandModelRecalls[]> = {
${Object.entries(byBrand).map(([brand, list]) => `  ${JSON.stringify(brand)}: [\n${list
  .map((r) => `    ${JSON.stringify(r)},`)
  .join('\n')}\n  ],`).join('\n')}
};
`;
const listTs = `// GENERATED by scripts/build-recall-ranking.mjs on ${today} — do not edit by hand.
// The recall campaigns in ./model-nhtsa.ts (model years ${FIRST}–${LAST}, retrieved ${RETRIEVED}) and ./model-older.ts
// (model years ${OLDER_FIRST}–${OLDER_LAST}, retrieved ${OLDER_RETRIEVED}) put together per brand,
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
  /** The same two lists for the recalls that cover ${OLDER_FIRST}–${OLDER_LAST} models, but none of the newer ones. */
  openOlder: BrandRecall[];
  warnedOlder: BrandRecall[];
}

export const BRAND_RECALL_LISTS_JSON: Record<string, string> = {
${Object.entries(brandLists).map(([brand, b]) => `  '${brand}': '${JSON.stringify(b).replace(/[\\']/g, '\\$&')}',`).join('\n')}
};
`;
fs.writeFileSync(lib('recall-ranking.ts'), ts);
fs.writeFileSync(lib('brand-model-recalls.ts'), brandTs);
fs.writeFileSync(lib('brand-recall-lists.ts'), listTs);
fs.writeFileSync(lib('model-years-compared.ts'), yearsTs);
fs.writeFileSync(lib('model-years-stats.ts'), yearsStatsTs);
fs.mkdirSync(path.dirname(CSV), { recursive: true });
fs.writeFileSync(CSV, csv);
console.error(`wrote brand-model-recalls.ts and brand-recall-lists.ts (${Object.keys(byBrand).length} brands) and ${lib('recall-ranking.ts')} (${top.length} models, ${doNotDrive.length} do-not-drive and ${parkOutside.length} park-outside campaigns, ${makers.length} companies)`);
