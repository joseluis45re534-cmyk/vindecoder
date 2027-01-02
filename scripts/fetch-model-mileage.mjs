// Generates src/lib/model-mileage.ts, src/lib/mileage-stats.ts and the table people can download (public/data/): how many miles cars
// have, by model year, for every model page (/vin-check/[brand]/[model]) and for /average-car-mileage.
//
//   node scripts/fetch-model-mileage.mjs                   writes the files (about a quarter of an hour)
//   ONLY=honda,ford node scripts/fetch-model-mileage.mjs   dry run: prints, writes nothing
//   NAMES=1 node scripts/fetch-model-mileage.mjs           prints which of New York's names each model matched, and the names left
//                                                          over (read it after every run that brings new names)
//   LAST=2026-11 node scripts/fetch-model-mileage.mjs      the last of the twelve months (default: the month before this one)
//   DAY=2027-01-02                                         goes on with that day's answers
//
// Source: "Department of Motor Vehicles Vehicle Inspections", the open data of New York State (data.ny.gov): every inspection of the
// last five years with the odometer reading that the station entered. A car registered in New York has to be inspected at least once
// every 12 months, so twelve months hold nearly every private car of the state once.
//
// What counts: first inspections (not the second visit after a failed one) of cars with passenger plates and a reading above 0, which
// stands for a broken or missing odometer. The state says that some readings are wrong. That is why the site shows the middle value
// and the middle half of the cars: a few typing errors move an average, but not these.
//
// Terms (data.ny.gov/d/77gx-ii52, read on January 2, 2027): "use our government information however you wish, in private sector projects
// or in government collaborations". No attribution is asked for (we give it); the state's seal and graphics may not be used.
//
// Miles a year: the state's server finds the cars (by VIN) that were inspected in the same month of both years, works out how far each was
// driven in 365 days, and sends back only how many cars fall into each step of 500 miles. No VIN leaves the server. Comparing all cars of a
// model year with those of the year before would be simpler, but wrong for old cars: many that were driven far are scrapped in between, so the
// rest would look as if they were hardly driven (2011 cars: 4,500 miles a year instead of over 6,000).
//
// Names: New York writes them without spaces ("GRANDCHEROKEE", "RX350", "CRVHYBRID"). A name counts for a model when it is the model's
// name or starts with it, unless model-names.mjs or a longer model name of ours says that it is another car.
//
// Politeness: one question at a time (two for the miles in a year) with a pause, answers kept for the day, a long wait after a refusal,
// and a generic client name. A question about three months that takes too long is asked again month by month. Anything that still fails
// ends the run, so a partial file is never written.

import fs from 'node:fs';
import path from 'node:path';
import { modelMakes } from './model-list.mjs';
import { ALIASES, EXCLUDE_ALL, NOT_VARIANT_OF, PREFIXES } from './model-names.mjs';

const API = 'https://data.ny.gov/resource/vezn-fmmk.csv';
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; model-data-refresh/1.0)' }; // generic: no site or personal details
const OUT = path.join(process.cwd(), 'src', 'lib', 'model-mileage.ts');
const OUT_STATS = path.join(process.cwd(), 'src', 'lib', 'mileage-stats.ts');
const CSV = path.join(process.cwd(), 'public', 'data', 'typical-mileage-by-model-year.csv');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const NAMES_ONLY = process.env.NAMES === '1';
const DAY = process.env.DAY || new Date().toISOString().slice(0, 10);

const FIRST_YEAR = 2005;
/** The model pages go back as far as their other figures. */
const FIRST_MODEL_PAGE_YEAR = 2010;
/** Below this many cars the middle value is a matter of chance. */
const ENOUGH = 100;
const STEP = 1000;
/** The miles in a year of a model: cars of five model years together, and at least this many of them. */
const ENOUGH_AGAIN = 300;
const YEARS_TOGETHER = 5;
const YEAR_STEP = 500;
/** A page lists New York's names for its model when at least this share of the cars carries them. */
const NAMED = 0.005;

// ---------------------------------------------------------------------------
// The twelve months, in quarters.
const month = (y, m) => new Date(Date.UTC(y, m, 1));
const iso = (d) => d.toISOString().slice(0, 10);
const [ly, lm] = process.env.LAST ? process.env.LAST.split('-').map(Number) : [Number(DAY.slice(0, 4)), Number(DAY.slice(5, 7)) - 1];
/** [first day, last day] of `n` months, the last of them `back` months before the last one. */
const span = (back, n) => [iso(month(ly, lm - back - n)), iso(new Date(month(ly, lm - back) - 86400000))];
const PERIODS = [9, 6, 3, 0].map((back) => span(back, 3));
const [FROM] = PERIODS[0];
const [, TO] = PERIODS[3];
/** Cars of a model year get their first yearly inspection in the year after it, so the newest year that counts is the one before the last month. */
const LAST_YEAR = Number(TO.slice(0, 4)) - 1;

// ---------------------------------------------------------------------------
// New York's codes for the makes: the first letters of the name.
const CODES = { 'mercedes-benz': 'ME/BE', 'land-rover': 'LA/RO' };
const codeOf = (mk) => CODES[mk.slug] ?? mk.name.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
/** Ram was a model of Dodge until 2010, and New York files some later ones there, too. Genesis was a model of Hyundai until 2016. */
const ALSO_UNDER = { ram: ['DODGE'] };
/** New York's own words for a model, on top of model-names.mjs. */
const NY_NAMES = {
  'ram:1500': ['RAMPICKUP1500'], 'ram:2500': ['RAMPICKUP2500'], 'ram:3500': ['RAMPICKUP3500'],
  'jaguar:XJ': ['XJSERIES'], 'chevrolet:Avalanche': ['BLACKDIAMONDAVALANCHE'],
};
const NY_NOT = {
  'lincoln:MKT': ['TOWNCAR'], 'cadillac:XTS': ['XTSPRO'], // sold as limousines and hearses
  'chrysler:300': ['300M'],
  'cadillac:Escalade': ['ESCALADEIQ'], 'hyundai:Ioniq': ['IONIQ9'], 'bmw:iX': ['IX3'], 'audi:A6': ['ETRON'], // electric cars with a model of their own
};

const compact = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
/** (New York's name) => whether it is a version of this model. */
function matcher(mk, model) {
  const key = `${mk.slug}:${model.name}`;
  const own = compact(model.name);
  const bases = [model.name, ...(ALIASES[key] ?? []).filter((a) => !a.startsWith('!')), ...(NY_NAMES[key] ?? [])].map(compact);
  const not = [...EXCLUDE_ALL, ...(NOT_VARIANT_OF[key] ?? []), ...(NY_NOT[key] ?? [])].map(compact);
  const longer = mk.models.map((m) => compact(m.name)).filter((s) => s !== own && s.startsWith(own));
  const series = /^(\d)SERIES$/.exec(own)?.[1]; // "330I" is a 3 Series
  const prefixes = (PREFIXES[mk.slug] ?? []).map(compact); // "ELECTRIFIEDGV70" is a GV70
  return (full) => {
    if (not.some((t) => full.includes(t)) || longer.some((s) => full.startsWith(s))) return false;
    if (series && new RegExp(`^M?${series}\\d\\d[A-Z]*$`).test(full)) return true;
    return [full, ...prefixes.filter((p) => full.startsWith(p)).map((p) => full.slice(p.length))].some((name) => bases.some((b) => {
      if (name === b) return true;
      if (!name.startsWith(b)) return false;
      const rest = name.slice(b.length);
      if (/\d$/.test(b)) return /^[A-Z]/.test(rest); // "Q5SPORTBACK" is a Q5, "CX50" no CX-5 and "M340I" no M3
      if (b.length <= 2) return /^(\d|CLASS)/.test(rest); // "RX350" is an RX and "CCLASS" a C-Class, "CLA" isn't
      return true;
    }));
  };
}

// ---------------------------------------------------------------------------
// Asking, one question at a time.
const CACHE = path.join(process.cwd(), 'node_modules', '.cache', 'fetch-model-mileage', `${DAY}-${TO.slice(0, 7)}`);
fs.mkdirSync(CACHE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let requests = 0;

async function ask(name, query, tries, limitMs) {
  const file = path.join(CACHE, `${name.replace(/[^A-Za-z0-9-]/g, '_')}.csv`);
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  for (let i = 0; i < tries; i++) {
    let wait = 5000;
    try {
      requests++;
      const res = await fetch(`${API}?${new URLSearchParams(query)}`, { headers: UA, signal: AbortSignal.timeout(limitMs) });
      const text = await res.text();
      if (res.ok && text.startsWith('"')) {
        fs.writeFileSync(file, text);
        await sleep(500);
        return text;
      }
      if (res.status === 403 || res.status === 429) wait = 60000;
      console.error(`${name}: HTTP ${res.status}`);
    } catch (e) { console.error(`${name}: ${e.name === 'TimeoutError' ? 'too slow' : 'cut off'}`); }
    await sleep(wait * (i + 1));
  }
  return null;
}

const LIMIT = 400000;
/** Rows [model name, model year, thousand miles, cars] of one make. A question about all makes at once is too slow for the state's server. */
async function rowsOf(code, [from, to]) {
  const where = [
    "registration_class='PASSENGER'", "inspection_type='INITIAL INSPECTION'", 'odometer_reading>0', `model_year>=${FIRST_YEAR}`,
    `inspection_date between '${from}T00:00:00' and '${to}T23:59:59'`, `make_code='${code}'`,
  ].join(' and ');
  const columns = 'model_name, model_year, k';
  const query = { $select: `${columns.replace(/\bk$/, `floor(odometer_reading/${STEP}) as k`)}, count(*) as n`, $where: where, $group: columns, $order: columns, $limit: String(LIMIT) };
  const months = (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1;
  const text = await ask(`${code}-${from}-${to}`, query, months > 1 ? 1 : 5, months > 1 ? 75000 : 150000);
  if (text !== null) {
    const rows = text.trim().split('\n').slice(1).map((l) => l.trim().split(',').map((x) => x.replace(/^"|"$/g, '')));
    if (rows.length >= LIMIT) throw new Error(`The answer for ${code} was cut off at ${LIMIT} rows (no file written)`);
    return rows.map((r) => {
      const [name, year, k, n] = r;
      if (r.length !== 4 || ![year, k, n].every((x) => /^\d+$/.test(x))) throw new Error(`Can't read this row for ${code}: ${r.join(',')}`);
      return { name, year: +year, k: +k, n: +n };
    });
  }
  if (months === 1) throw new Error(`No answer for ${code}, ${from} (no file written; run again with DAY=${DAY} to go on)`);
  let single = []; // no push(...rows): a large make has more rows than a call can take
  for (let i = 0; i < months; i++) {
    const first = month(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1 + i);
    single = single.concat(await rowsOf(code, [iso(first), iso(new Date(month(first.getUTCFullYear(), first.getUTCMonth() + 1) - 86400000))]));
  }
  return single;
}
async function twelveMonths(code) {
  let rows = [];
  for (const p of PERIODS) rows = rows.concat(await rowsOf(code, p));
  return rows;
}

/** The cars of one make that were inspected in one month and in the same month a year earlier, as rows [model name, model year, steps of 500
 *  miles in 365 days, cars]. A reading that fell in between gives a step below 0. */
async function again(code, back) {
  const during = ([from, to]) => `inspection_date between '${from}T00:00:00' and '${to}T23:59:59'`;
  const [now, before] = [span(back, 1), span(back + 12, 1)];
  const isNew = `inspection_date > '${before[1]}T23:59:59'`;
  const query = `select model_name, model_year, vin, sum(case(${isNew}, odometer_reading, true, 0 - odometer_reading)) as miles, sum(case(${isNew}, 1, true, 0)) as new,
      count(*) as n, date_diff_d(max(inspection_date), min(inspection_date)) as days
    where registration_class='PASSENGER' and inspection_type='INITIAL INSPECTION' and odometer_reading>0 and model_year>=${FIRST_YEAR} and make_code='${code}' and (${during(now)} or ${during(before)})
    group by model_name, model_year, vin
    |> select model_name, model_year, floor(miles * 365 / days / ${YEAR_STEP}) as k, count(*) as cars where n = 2 and new = 1 group by model_name, model_year, k limit ${LIMIT}`;
  const text = await ask(`${code}-again-${now[0]}`, { $query: query }, 5, 150000);
  if (text === null) throw new Error(`No answer about the miles in a year for ${code}, ${now[0]} (no file written; run again with DAY=${DAY} to go on)`);
  return text.trim().split('\n').slice(1).map((l) => {
    const r = l.trim().split(',').map((x) => x.replace(/^"|"$/g, ''));
    const [name, year, k, n] = r;
    if (r.length !== 4 || ![year, k, n].every((x) => /^-?\d+$/.test(x))) throw new Error(`Can't read this row for ${code}: ${r.join(',')}`);
    return { name, year: +year, k: +k, n: +n };
  });
}
/** Four months of the twelve, spread over the year, two questions at a time. */
async function inAYear(code) {
  let rows = [];
  for (const two of [[9, 6], [3, 0]]) rows = rows.concat(...(await Promise.all(two.map((back) => again(code, back)))));
  return rows;
}

// ---------------------------------------------------------------------------
// [model year, a quarter of the cars have fewer miles, half have fewer, three quarters have fewer, cars], the miles in hundreds.
function byYear(rows, first = FIRST_YEAR, shares = [0.25, 0.5, 0.75], step = STEP) {
  const years = new Map();
  for (const r of rows) {
    if (r.year < first || r.year > LAST_YEAR) continue;
    if (!years.has(r.year)) years.set(r.year, new Map());
    const steps = years.get(r.year);
    steps.set(r.k, (steps.get(r.k) ?? 0) + r.n);
  }
  return [...years].sort((a, b) => a[0] - b[0]).map(([year, steps]) => {
    const list = [...steps].sort((a, b) => a[0] - b[0]);
    const cars = list.reduce((s, [, n]) => s + n, 0);
    const at = (share) => {
      let before = 0;
      for (const [k, n] of list) {
        if (before + n >= share * cars) return Math.round(((k + (share * cars - before) / n) * step) / 100);
        before += n;
      }
      return 0;
    };
    return [year, ...shares.map(at), cars];
  });
}

// The state adds the new inspections once a week: the last month has to be complete.
const newest = (await ask('newest', { $select: 'max(inspection_date) as d' }, 3, 90000))?.match(/\d{4}-\d\d-\d\d/)?.[0];
if (!newest || newest < TO) throw new Error(`The data ends on ${newest ?? '?'}, before ${TO}. Run again later, or with LAST=${iso(month(ly, lm - 2)).slice(0, 7)} (no file written)`);
console.error(`${FROM} to ${TO}; the newest inspection is from ${newest}`);

const makes = modelMakes().filter((m) => !ONLY || ONLY.has(m.slug));
const models = {};
const brands = {};
const few = [];
const everyCar = [];
const everyCarAgain = [];
const isRam = (r) => /^RAMPICKUP/.test(r.name);
/** The cars of one make, with those that New York files under another one's code. */
async function carsOf(mk, question) {
  let rows = (await question(codeOf(mk))).filter((r) => !(mk.slug === 'dodge' && isRam(r)));
  for (const code of ALSO_UNDER[mk.slug] ?? []) rows = rows.concat((await question(code)).filter(isRam));
  return rows;
}
/** The typical miles in a year of a model: [first model year, last one, hundreds of miles, cars]. The model years that are about three to
 *  seven years old, or else the five nearest ones that have enough cars together. */
function milesInAYear(rows) {
  const last = [LAST_YEAR - 2, LAST_YEAR - 1, LAST_YEAR];
  for (let y = LAST_YEAR - 3; y >= FIRST_MODEL_PAGE_YEAR + YEARS_TOGETHER - 1; y--) last.push(y);
  for (const to of last) {
    const some = rows.filter((r) => r.year <= to && r.year > to - YEARS_TOGETHER);
    if (sum(some) >= ENOUGH_AGAIN) {
      const inThem = some.map((r) => r.year);
      return [Math.min(...inThem), Math.max(...inThem), middleOf(some), sum(some)];
    }
  }
  return null;
}
const sum = (rows) => rows.reduce((s, r) => s + r.n, 0);
/** The middle value of cars of different model years together, in hundreds of miles. */
const middleOf = (rows) => byYear(rows.map((r) => ({ ...r, year: LAST_YEAR })), LAST_YEAR, [0.5], YEAR_STEP)[0][1];
for (const mk of makes) {
  const rows = await carsOf(mk, twelveMonths);
  const rowsAgain = NAMES_ONLY ? [] : await carsOf(mk, inAYear);
  everyCar.push(rows);
  everyCarAgain.push(rowsAgain);
  const names = new Map();
  for (const r of rows) names.set(r.name, (names.get(r.name) ?? 0) + r.n);
  const taken = new Map();
  for (const model of mk.models) {
    const fits = matcher(mk, model);
    const mine = [...names.keys()].filter((n) => n && fits(n));
    for (const n of mine) taken.set(n, [...(taken.get(n) ?? []), model.name]);
    const own = new Set(mine);
    const years = byYear(rows.filter((r) => own.has(r.name)), FIRST_MODEL_PAGE_YEAR).filter((y) => y[4] >= ENOUGH);
    const inYears = new Map();
    for (const r of rows) if (own.has(r.name) && years.some((y) => y[0] === r.year)) inYears.set(r.name, (inYears.get(r.name) ?? 0) + r.n);
    const total = [...inYears.values()].reduce((s, n) => s + n, 0);
    const yearly = milesInAYear(rowsAgain.filter((r) => fits(r.name) && years.some((y) => y[0] === r.year)));
    if (years.length) models[`${mk.slug}/${model.slug}`] = { names: [...inYears].filter(([, n]) => n >= NAMED * total).sort((a, b) => b[1] - a[1]).map(([n]) => n), years, inAYear: yearly };
    else few.push(`${mk.slug}/${model.slug}`);
    if (NAMES_ONLY || ONLY) console.log(`${mk.name} ${model.name}: ${mine.map((n) => `${n} ${names.get(n)}`).join(', ') || 'nothing'}${ONLY ? `\n   ${years.map((y) => `${y[0]}: ${y[1]}–${y[2]}–${y[3]} (${y[4]})`).join('  ')}\n   in a year: ${yearly ? `${yearly[0]}–${yearly[1]}: ${yearly[2]} (${yearly[3]})` : '-'}` : ''}`);
  }
  const twice = [...taken].filter(([, list]) => list.length > 1);
  if (twice.length) throw new Error(`One name counts for two models (add it to NOT_VARIANT_OF or NY_NOT): ${twice.map(([n, l]) => `${n}: ${l.join(', ')}`).join('; ')}`);
  if (NAMES_ONLY) console.log(`   left over in ${mk.name}: ${[...names].filter(([n, c]) => !taken.has(n) && c >= ENOUGH).sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n || '(no name)'} ${c}`).join(', ') || '-'}`);
  brands[mk.slug] = byYear(rows).filter((y) => y[4] >= ENOUGH);
  console.error(`${mk.name}: ${rows.reduce((s, r) => s + r.n, 0)} cars, ${requests} requests so far`);
}

if (ONLY || NAMES_ONLY) {
  console.error(`\nDRY RUN — nothing written (${requests} requests). Too few cars: ${few.join(', ') || 'none'}`);
  process.exit(0);
}

const all = byYear(everyCar.flat());
const rare = byYear(everyCar.flat(), FIRST_YEAR, [0.05]).map(([year, low]) => [year, low]);
const inYear = byYear(everyCarAgain.flat(), FIRST_YEAR, undefined, YEAR_STEP);
const found = everyCarAgain.flat().filter((r) => r.year <= LAST_YEAR);
// Next to each model's miles in a year: the cars of all makes from the same model years.
const allInYears = new Map();
for (const { inAYear: y } of Object.values(models)) {
  if (!y) continue;
  const key = `${y[0]}-${y[1]}`;
  if (!allInYears.has(key)) allInYears.set(key, middleOf(found.filter((r) => r.year >= y[0] && r.year <= y[1])));
  y.push(allInYears.get(key));
}
const count = Object.keys(models).length;
if (count < 300 || all.length !== LAST_YEAR - FIRST_YEAR + 1 || inYear.length !== all.length) {
  throw new Error(`Only ${count} models and ${all.length} model years have figures (miles in a year: ${inYear.length}). Has the data changed? (no file written)`);
}

const head = `// Generated by scripts/fetch-model-mileage.mjs. Don't edit by hand.
// Source: New York State, "Department of Motor Vehicles Vehicle Inspections" (data.ny.gov, open data), ${FROM} to ${TO}, read on ${DAY}.
// Passenger cars at their yearly inspection, no second visits. Each year is [model year, a quarter of the cars had fewer miles than this,
// half had fewer, three quarters had fewer, cars], the miles in hundreds. Years with fewer than ${ENOUGH} cars are left out.
`;
fs.writeFileSync(OUT_STATS, `${head}
/** Model year, lower quarter, middle value and upper quarter in hundreds of miles, cars. */
export type MileageYear = readonly [year: number, low: number, middle: number, high: number, cars: number];

export const MILEAGE_FROM = '${FROM}';
export const MILEAGE_TO = '${TO}';
export const MILEAGE_RETRIEVED = '${DAY}';
export const MILEAGE_ENOUGH = ${ENOUGH};
/** Models with figures. */
export const MILEAGE_MODELS = ${count};
/** Model pages without figures: too few cars. */
export const MILEAGE_WITHOUT: readonly string[] = ${JSON.stringify(few)};

/** The cars of all ${makes.length} makes that have a page. */
export const MILEAGE_ALL: readonly MileageYear[] = ${JSON.stringify(all)};

/** How far they are driven in a year: the same four figures for the cars that were inspected in the same month a year earlier (four of the
 *  twelve months), per 365 days. */
export const MILES_IN_A_YEAR: readonly MileageYear[] = ${JSON.stringify(inYear)};
/** The cars found again, and how many of them had a lower reading than a year before. */
export const CARS_AGAIN = { all: ${sum(found)}, lower: ${sum(found.filter((r) => r.k < 0))} };

/** Only one car in twenty had fewer miles than this: [model year, hundreds of miles]. */
export const MILEAGE_ALL_RARE: readonly (readonly [year: number, miles: number])[] = ${JSON.stringify(rare)};
`);
fs.writeFileSync(OUT, `${head}// Large, so only pages that are written at build time may import it; the figures for the cars of all makes are in ./mileage-stats.ts.

import type { MileageYear } from '@/lib/mileage-stats';

export interface ModelMileage {
  /** The names New York files the model under, the most common first; rare ones are counted but not listed. */
  names: string[];
  years: MileageYear[];
  /** The typical miles in a year: first and last model year of the cars, hundreds of miles, cars (at least ${ENOUGH_AGAIN}), and the same for all makes. */
  inAYear: readonly [from: number, to: number, miles: number, cars: number, all: number] | null;
}

/** All cars of a brand that has a page. */
export const MILEAGE_BRANDS: Record<string, readonly MileageYear[]> = {
${Object.entries(brands).map(([slug, years]) => `  '${slug}': ${JSON.stringify(years)},`).join('\n')}
};

/** By "brand/model"; the JSON is parsed when a page needs it. */
export const MODEL_MILEAGE_JSON: Record<string, string> = {
${Object.entries(models).map(([key, v]) => `  '${key}': '${JSON.stringify(v)}',`).join('\n')}
};
`);
const nameOf = new Map(makes.flatMap((mk) => mk.models.map((m) => [`${mk.slug}/${m.slug}`, [mk.name, m.name]])));
const rows = Object.entries(models).flatMap(([key, v]) => v.years.map(([year, low, middle, high, cars]) => [...nameOf.get(key), year, low * 100, middle * 100, high * 100, cars]));
fs.mkdirSync(path.dirname(CSV), { recursive: true });
fs.writeFileSync(CSV, `${[
  ['make', 'model', 'model_year', 'one_in_four_has_fewer_miles_than', 'half_have_fewer_miles_than', 'three_in_four_have_fewer_miles_than', 'cars_inspected'],
  ...rows,
].map((r) => r.map((x) => (/[",]/.test(String(x)) ? `"${String(x).replace(/"/g, '""')}"` : x)).join(',')).join('\n')}\n`);
console.error(`Table to download: ${rows.length} rows`);
console.error(`Wrote ${count} models (${requests} requests). Too few cars for: ${few.join(', ') || 'none'}`);
