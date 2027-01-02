// Generates src/lib/truck-stats.ts, the figures on /semi-truck-vin-check: how many trucks have a crash on file, and what inspectors
// find on them at the roadside.
//
//   node scripts/fetch-truck-stats.mjs                 writes the file (under a minute)
//   DRY=1 node scripts/fetch-truck-stats.mjs           prints the figures, writes nothing
//   NAMES=1 node scripts/fetch-truck-stats.mjs         also prints the defects by part, and those that belong to no part
//   MONTH=2026-10 node scripts/fetch-truck-stats.mjs   the month whose inspections say which trucks are on the road (default: two
//                                                      months before this one, because the states send their inspections in late)
//   DAY=2027-01-02                                     goes on with that day's answers
//
// Source: the open data of the Federal Motor Carrier Safety Administration on data.transportation.gov ("Rights: public"). The lookup
// by VIN on the same page (src/lib/truck-records.ts) asks the same four files:
//   aayw-vxb3  Crash File: one row for each truck or bus in a crash that a state reported
//   fx4q-ay7w  Vehicle Inspection File: the roadside inspections since January 1, 2024
//   wt8s-2hbx  Inspections Per Unit: the truck and each trailer of an inspection, with the VIN
//   876r-jsdb  Vehicle Inspections and Violations: what the inspector found
//
// "With a crash on file": the server takes the vehicles that were inspected in one month (not those inspected because of a crash),
// looks for each VIN in the Crash File, and sends back only counts by model year. No VIN leaves the server.
//
// The Crash File also describes each crash in words (crash_event_seq_id_desc). Don't use them: since January 1, 2020 the words don't
// fit the codes any more. Until December 2019 two thirds of the crashes were "motor vehicle in transport"; from the next day on these
// are "other movable object", and "explosion or fire" comes before "ran off road".

import fs from 'node:fs';
import path from 'node:path';

const API = 'https://data.transportation.gov/resource/';
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; truck-data-refresh/1.0)' }; // generic: no site or personal details
const OUT = path.join(process.cwd(), 'src', 'lib', 'truck-stats.ts');
const DAY = process.env.DAY || new Date().toISOString().slice(0, 10);
const MONTH = process.env.MONTH || monthBefore(DAY, 2);
const CACHE = path.join(process.cwd(), 'node_modules', '.cache', 'fetch-truck-stats', `${DAY}-${MONTH}`);

/** Position 10 of the VIN. The codes come back after 30 years, and nothing in a heavy truck's VIN tells the two rounds apart. Nearly every
 *  truck on the road is from the second one; the few from the 1990s count with the newest years, so the page starts with the year before last. */
const YEAR_CODES = 'ABCDEFGHJKLMNPRSTV';
const FIRST_YEAR = 2010;
/** FMCSA's codes for the kinds of vehicles, with the names its own inspection files give them. */
const KINDS = [
  ['semi', ['11']], // truck tractor
  ['straight', ['10']], // straight truck
  ['schoolBus', ['8']],
  ['coach', ['1', '5']], // bus, motor coach
  ['trailer', ['9', '3']], // semi-trailer, full trailer
];

function monthBefore(day, n) {
  const d = new Date(`${day.slice(0, 7)}-15T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d.toISOString().slice(0, 7);
}

const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** One question at a time, kept for the day. Anything that fails twice ends the run, so a partial file is never written. */
async function ask(name, dataset, query) {
  const file = path.join(CACHE, `${name}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    const started = Date.now();
    try {
      const res = await fetch(`${API}${dataset}.json?$query=${encodeURIComponent(query)}`, { headers: UA, signal: AbortSignal.timeout(90_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const rows = await res.json();
      console.log(`${name}: ${rows.length} rows, ${((Date.now() - started) / 1000).toFixed(1)} s`);
      fs.mkdirSync(CACHE, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(rows));
      await pause(400);
      return rows;
    } catch (e) {
      if (attempt === 2) throw new Error(`${name}: ${e.message}`);
      console.log(`${name}: ${e.message}. Once more in 15 s.`);
      await pause(15_000);
    }
  }
}

/** The part a defect belongs to, by the number of the federal rule (49 CFR 393 and 396) and, for the general rule 396.3, by its text. */
function partOf({ part_no: part, part_no_section: section = '', viol_desc: text = '' }) {
  const n = Number(section.match(/^\d+/)?.[0]);
  if (part === '396') {
    if (n === 3) {
      if (/driveline|driveshaft/i.test(text)) return 'driveline';
      if (/brake|\babs\b/i.test(text)) return 'brakes';
      if (/hub|wheel|bearing|\brim/i.test(text)) return 'wheels';
      if (/tire/i.test(text)) return 'tires';
      if (/fuel/i.test(text)) return 'fuel';
      return undefined;
    }
    if (n === 5) return 'leaks';
    return [17, 19, 21, 23, 25].includes(n) ? 'yearly' : undefined;
  }
  if ([9, 11, 13, 17, 19, 20, 22, 23, 24, 25, 26].includes(n)) return 'lights';
  if (n >= 40 && n <= 55) return 'brakes';
  if (n === 75) return 'tires';
  if (n === 205) return 'wheels';
  if ([60, 61, 78, 79].includes(n)) return 'windshield';
  if (n === 209) return 'steering';
  if (n === 207) return 'suspension';
  if (n === 201 || n === 203) return 'frame';
  if (n === 83) return 'exhaust';
  if ([65, 67, 68, 69].includes(n)) return 'fuel';
  if (n === 70 || n === 71) return 'coupling';
  if (n === 95) return 'emergency';
  if (n >= 100 && n <= 136) return 'load';
  return undefined;
}

const int = (s) => Number(s ?? 0);
const sum = (rows, key) => rows.reduce((n, r) => n + int(r[key]), 0);

const [file] = await ask('crash-file', 'aayw-vxb3', 'SELECT count(*) AS n, count(CASE(length(vehicle_identification_number) = 17, 1)) AS vin, max(report_date) AS last');
const byYear = await ask('crash-years', 'aayw-vxb3',
  `SELECT substring(report_date, 1, 4) AS y, count(*) AS n, count(CASE(length(vehicle_identification_number) = 17, 1)) AS vin,
   count(CASE(fatalities > '0', 1)) AS deadly GROUP BY y ORDER BY y LIMIT 100`.replace(/\s+/g, ' '));
const [period] = await ask('inspections', 'fx4q-ay7w', 'SELECT min(insp_date) AS first, max(insp_date) AS last, count(*) AS n');
const checked = await ask('inspected-vehicles', 'fx4q-ay7w',
  "SELECT substring(insp_date, 1, 4) AS y, count(*) AS n, count(CASE(vehicle_oos_total > '0', 1)) AS out WHERE insp_level_id IN ('1', '2') GROUP BY y ORDER BY y LIMIT 20");
const defects = await ask('defects', '876r-jsdb',
  `SELECT part_no, part_no_section, viol_desc, out_of_service_indicator AS oos, count(*) AS n WHERE part_no IN ('393', '396') AND insp_viol_unit = '1'
   GROUP BY part_no, part_no_section, viol_desc, out_of_service_indicator ORDER BY n DESC LIMIT 50000`.replace(/\s+/g, ' '));

// Ford, RAM, Chevrolet and GMC pickups and vans that worked for a business. Since 2024, and as often as they were inspected.
const [light] = await ask('light-trucks', 'wt8s-2hbx',
  "SELECT count(*) AS n WHERE substring(insp_unit_vehicle_id_number, 1, 3) IN ('1FT', '3C6', '1C6', '1D7', '3D7', '1GC', '2GC', '3GC', '1GT', '2GT', '3GT') AND length(insp_unit_vehicle_id_number) = 17");

const lastDay = new Date(Date.UTC(Number(MONTH.slice(0, 4)), Number(MONTH.slice(5)), 0)).getUTCDate();
const from = `${MONTH.replace('-', '')}01`;
const to = `${MONTH.replace('-', '')}${lastDay}`;
const withCrash = {};
for (const [kind, types] of KINDS) {
  withCrash[kind] = await ask(`crashed-${kind}`, 'wt8s-2hbx',
    `SELECT insp_unit_vehicle_id_number AS v, count(distinct @c.report_number) AS n
     JOIN @fx4q-ay7w AS @i ON @i.inspection_id::text = inspection_id
     LEFT OUTER JOIN @aayw-vxb3 AS @c ON @c.vehicle_identification_number = insp_unit_vehicle_id_number
     WHERE @i.insp_date BETWEEN '${from}' AND '${to}' AND @i.post_acc_ind = 'N' AND insp_unit_type_id IN (${types.map((t) => `'${t}'`).join(', ')})
     AND length(insp_unit_vehicle_id_number) = 17
     GROUP BY v
     |> SELECT substring(v, 10, 1) AS y, count(*) AS all, count(CASE(n > 0, 1)) AS crashed, count(CASE(n > 1, 1)) AS more GROUP BY y ORDER BY y LIMIT 60`.replace(/\s+/g, ' '));
}

const parts = new Map();
const leftOver = new Map();
for (const d of defects) {
  const part = partOf(d);
  const into = part ? parts : leftOver;
  const key = part ?? `${d.part_no}.${d.part_no_section} ${d.viol_desc}`;
  const [found, out] = into.get(key) ?? [0, 0];
  into.set(key, [found + int(d.n), out + (d.oos === 'Y' ? int(d.n) : 0)]);
}
const defectRows = [...parts].map(([part, [found, out]]) => [part, found, out]).sort((a, b) => b[2] - a[2]);
const years = withCrash.semi
  .filter((r) => r.y && YEAR_CODES.includes(r.y))
  .map((r) => [FIRST_YEAR + YEAR_CODES.indexOf(r.y), int(r.all), int(r.crashed), int(r.more)])
  .sort((a, b) => b[0] - a[0]);
const kinds = Object.fromEntries(Object.entries(withCrash).map(([kind, rows]) => [kind, [sum(rows, 'all'), sum(rows, 'crashed')]]));
const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
/** The file holds a few older crashes, but not whole years of them. */
const firstYear = byYear.find((r) => int(r.n) > 10_000).y;
/** The last year that is complete: the states send crashes in for months. */
const lastYear = byYear.filter((r) => r.y < monthBefore(DAY, 6).slice(0, 4)).at(-1);

// A figure far off its usual size means that a file or a code has changed: look before you write.
const share = (n, of) => (100 * n) / of;
const problems = [
  int(file.n) < 5_000_000 && 'the Crash File is smaller than in January 2027',
  (share(...[...kinds.semi].reverse()) < 15 || share(...[...kinds.semi].reverse()) > 35) && `semi trucks with a crash: ${share(kinds.semi[1], kinds.semi[0]).toFixed(1)}%`,
  kinds.semi[0] < 100_000 && `only ${kinds.semi[0]} semi trucks were inspected in ${MONTH}: is the month complete?`,
  checked.some((r) => share(int(r.out), int(r.n)) < 15 || share(int(r.out), int(r.n)) > 30) && 'the share of vehicles taken off the road',
  defectRows[0][0] !== 'brakes' && `the part that leads is now ${defectRows[0][0]}`,
].filter(Boolean);

const text = `// GENERATED by scripts/fetch-truck-stats.mjs — do not edit by hand.
// Source: open data of the Federal Motor Carrier Safety Administration (data.transportation.gov), counted on ${DAY}.

export const TRUCKS_RETRIEVED = '${DAY}';

/** The Crash File: one record for each truck or bus in a crash. \`withVin\`: those with all 17 characters. \`last\`: the last complete year as
 *  [year, records, with a VIN, in a crash that killed somebody]. */
export const CRASH_FILE = { records: ${file.n}, withVin: ${file.vin}, firstYear: ${firstYear}, to: '${iso(file.last)}', last: [${lastYear.y}, ${lastYear.n}, ${lastYear.vin}, ${lastYear.deadly}] } as const;

/** Roadside inspections. \`checked\`: [year, inspections of the vehicle itself (Level I and II), those that took a vehicle off the road].
 *  \`lightTrucks\`: how often the vehicle was a pickup or van of Ford, RAM, Chevrolet or GMC. */
export const ROADSIDE = {
  inspections: ${period.n},
  from: '${iso(period.first)}',
  to: '${iso(period.last)}',
  checked: [${checked.map((r) => `[${r.y}, ${r.n}, ${r.out}]`).join(', ')}],
  lightTrucks: ${light.n},
} as const;

/** What inspectors found on the truck itself, without its trailers: [part, defects, those that put the truck out of service]. */
export const TRUCK_DEFECTS = [
${defectRows.map(([part, found, out]) => `  ['${part}', ${found}, ${out}],`).join('\n')}
] as const;

/** Vehicles that were inspected in this month (not because of a crash), and how many of them have a crash on file: [vehicles, with a crash]. */
export const CRASHED_MONTH = '${MONTH}';
export const CRASHED_KINDS = {
${Object.entries(kinds).map(([kind, [all, crashed]]) => `  ${kind}: [${all}, ${crashed}],`).join('\n')}
} as const;

/** The semi trucks among them: [model year, trucks, with a crash on file, with two or more]. */
export const CRASHED_YEARS: readonly (readonly [year: number, trucks: number, crashed: number, more: number])[] = [
${years.map((y) => `  [${y.join(', ')}],`).join('\n')}
];
`;

if (process.env.NAMES === '1') {
  console.log('\nDefects by part:');
  for (const [part, found, out] of defectRows) console.log(`  ${part}: ${found}, out of service ${out} (${share(out, found).toFixed(0)}%)`);
  console.log('\nIn no part (the 15 largest):');
  for (const [name, [found, out]] of [...leftOver].sort((a, b) => b[1][0] - a[1][0]).slice(0, 15)) console.log(`  ${found} (${out}) ${name.slice(0, 120)}`);
}
console.log(`\nWith a crash on file, inspected in ${MONTH}:`);
for (const [kind, [all, crashed]] of Object.entries(kinds)) console.log(`  ${kind}: ${crashed} of ${all} (${share(crashed, all).toFixed(1)}%)`);
console.log(years.map(([y, all, crashed]) => `${y}: ${share(crashed, all).toFixed(0)}%`).join(' · '));
if (problems.length) {
  console.log(`\nNothing written. Look at this first: ${problems.join('; ')}.`);
  process.exitCode = 1;
} else if (process.env.DRY === '1') {
  console.log(`\n${text}`);
} else {
  fs.writeFileSync(OUT, text);
  console.log(`\nWritten: ${path.relative(process.cwd(), OUT)}`);
}
