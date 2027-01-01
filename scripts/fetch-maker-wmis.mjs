// Generates src/lib/maker-wmis.ts from NHTSA's public vPIC API: the first three characters of the VINs that motorcycle
// makers and heavy-truck makers use. Cars, SUVs and pickups have their own list (fetch-brand-wmis.mjs).
//
//   node scripts/fetch-maker-wmis.mjs          (about a minute)
//   ONLY=harley,mack node scripts/fetch-maker-wmis.mjs   prints, writes nothing
//
// Same method as for the car brands: vPIC files the codes under the company that registered them, so we search for the
// companies, keep the three-character codes of the right type, and ask DecodeWMI which makes use each one. A code counts
// for a make only when vPIC names that make. The country comes from the code's own first characters (wmi-regions.json),
// never from vPIC's record of the company, and it is the country of registration, not proof of where a vehicle was built.
// The list is not every code a maker has ever used. Nothing here is typed by hand or guessed.

import fs from 'node:fs';
import path from 'node:path';

const API = 'https://vpic.nhtsa.dot.gov/api/vehicles';
const lib = (name) => path.join(process.cwd(), 'src', 'lib', name);
const REGIONS = JSON.parse(fs.readFileSync(lib('wmi-regions.json'), 'utf8'));
const ORDER = 'ABCDEFGHJKLMNPRSTUVWXYZ1234567890';

/** name: as we write it; makes: as vPIC spells them; companies: what to search for; own: in the name of the company that
 *  registered the code when it is the maker itself or its group (others share the code and are listed last). */
const MOTORCYCLES = [
  { name: 'Aprilia', makes: ['APRILIA'], companies: ['aprilia'], own: ['APRILIA', 'PIAGGIO'] },
  { name: 'BMW', makes: ['BMW'], companies: ['bmw'], own: ['BMW'] },
  { name: 'Buell', makes: ['BUELL', 'BUELL (EBR)'], companies: ['buell'], own: ['BUELL'] },
  { name: 'Can-Am', makes: ['CAN-AM', 'SPYDER'], companies: ['bombardier recreational'], own: ['BOMBARDIER'] },
  { name: 'CFMOTO', makes: ['CFMOTO'], companies: ['cfmoto'], own: ['CFMOTO'] },
  { name: 'Ducati', makes: ['DUCATI'], companies: ['ducati'], own: ['DUCATI'] },
  { name: 'Harley-Davidson', makes: ['HARLEY-DAVIDSON'], companies: ['harley'], own: ['HARLEY'] },
  { name: 'Honda', makes: ['HONDA'], companies: ['honda'], own: ['HONDA'] },
  { name: 'Husqvarna', makes: ['HUSQVARNA'], companies: ['husqvarna', 'ktm'], own: ['HUSQVARNA', 'KTM'] },
  { name: 'Indian', makes: ['INDIAN MOTORCYCLE', 'INDIAN'], companies: ['indian motorcycle', 'polaris'], own: ['INDIAN', 'POLARIS'] },
  { name: 'Kawasaki', makes: ['KAWASAKI'], companies: ['kawasaki', 'suzuki'], own: ['KAWASAKI'] },
  { name: 'KTM', makes: ['KTM'], companies: ['ktm'], own: ['KTM'] },
  { name: 'Kymco', makes: ['KYMCO'], companies: ['kwang yang'], own: ['KWANG YANG'] },
  { name: 'Moto Guzzi', makes: ['MOTO GUZZI'], companies: ['moto guzzi', 'piaggio'], own: ['MOTO GUZZI', 'PIAGGIO'] },
  { name: 'MV Agusta', makes: ['MV AGUSTA', 'MV AGUSTA MOTOR'], companies: ['mv agusta'], own: ['MV AGUSTA'] },
  { name: 'Polaris', makes: ['POLARIS', 'SLINGSHOT'], companies: ['polaris'], own: ['POLARIS'] },
  { name: 'Royal Enfield', makes: ['ROYAL ENFIELD'], companies: ['royal enfield', 'eicher'], own: ['ROYAL ENFIELD', 'EICHER'] },
  { name: 'Suzuki', makes: ['SUZUKI'], companies: ['suzuki'], own: ['SUZUKI'] },
  { name: 'SYM', makes: ['SYM'], companies: ['sanyang'], own: ['SANYANG'] },
  { name: 'Triumph', makes: ['TRIUMPH'], companies: ['triumph motorcycles'], own: ['TRIUMPH'] },
  { name: 'Vespa', makes: ['VESPA', 'PIAGGIO AND VESPA'], companies: ['piaggio'], own: ['PIAGGIO'] },
  { name: 'Victory', makes: ['VICTORY'], companies: ['polaris'], own: ['POLARIS'] },
  { name: 'Yamaha', makes: ['YAMAHA'], companies: ['yamaha'], own: ['YAMAHA'] },
  { name: 'Zero', makes: ['ZERO MOTORCYCLES'], companies: ['zero motorcycles'], own: ['ZERO'] },
];
const TRUCKS = [
  { name: 'Autocar', makes: ['AUTOCAR', 'AUTOCAR INDUSTRIES'], companies: ['autocar', 'volvo white'], own: ['AUTOCAR'] },
  { name: 'Freightliner', makes: ['FREIGHTLINER'], companies: ['freightliner', 'daimler'], own: ['FREIGHTLINER', 'DAIMLER'] },
  { name: 'Hino', makes: ['HINO'], companies: ['hino'], own: ['HINO'] },
  { name: 'International', makes: ['INTERNATIONAL', 'NAVISTAR'], companies: ['international motors', 'international truck', 'navistar'], own: ['INTERNATIONAL', 'NAVISTAR'] },
  // Isuzu's codes for complete trucks belong to its pickups, so only the chassis of its commercial trucks count.
  { name: 'Isuzu', makes: ['ISUZU'], companies: ['isuzu'], own: ['ISUZU'], keep: ['Incomplete Vehicle'] },
  { name: 'Kenworth', makes: ['KENWORTH'], companies: ['kenworth', 'paccar'], own: ['KENWORTH', 'PACCAR'] },
  { name: 'Mack', makes: ['MACK'], companies: ['mack', 'volvo group'], own: ['MACK', 'VOLVO'] },
  { name: 'Mitsubishi Fuso', makes: ['MITSUBISHI FUSO'], companies: ['fuso', 'freightliner'], own: ['FUSO'] },
  { name: 'Peterbilt', makes: ['PETERBILT'], companies: ['peterbilt', 'paccar'], own: ['PETERBILT', 'PACCAR'] },
  { name: 'Sterling', makes: ['STERLING TRUCK'], companies: ['sterling truck', 'daimler'], own: ['STERLING', 'DAIMLER'] },
  { name: 'UD', makes: ['UD'], companies: ['ud trucks'], own: ['UD '] },
  { name: 'Volvo Trucks', makes: ['VOLVO TRUCK'], companies: ['volvo group', 'volvo truck'], own: ['VOLVO'] },
  { name: 'Western Star', makes: ['WESTERN STAR'], companies: ['western star', 'daimler'], own: ['WESTERN STAR', 'DAIMLER'] },
];
// DaimlerChrysler sold the Sprinter van as a Freightliner too. Those codes belong to a van, not to a heavy truck.
const NOT_HEAVY = /DAIMLER CHRYSLER AG/;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function results(what, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(`${API}/${what}?format=json`, { signal: AbortSignal.timeout(45000) });
      if (res.ok) return (await res.json()).Results ?? [];
    } catch { /* again */ }
    await sleep(1500 * (i + 1));
  }
  throw new Error(`vPIC request failed after retries: ${what} (no file written)`); // never a list with holes
}
/** At most three questions at a time, with a pause after each. */
async function each(items, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all([0, 1, 2].map(async () => {
    while (next < items.length) {
      const k = next++;
      out[k] = await fn(items[k]);
      await sleep(150);
    }
  }));
  return out;
}

const tidy = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
const country = (wmi) => REGIONS.find(([first, from, to]) => first === wmi[0] && ORDER.indexOf(wmi[1]) >= ORDER.indexOf(from) && ORDER.indexOf(wmi[1]) <= ORDER.indexOf(to))?.[3];

const only = process.env.ONLY?.toLowerCase().split(',');
const wanted = (list) => list.filter((m) => !only || only.some((o) => m.name.toLowerCase().includes(o)));
const groups = { MOTORCYCLE_MAKERS: [wanted(MOTORCYCLES), ['Motorcycle']], TRUCK_MAKERS: [wanted(TRUCKS), ['Truck', 'Incomplete Vehicle']] };

const companies = [...new Set(Object.values(groups).flatMap(([makers]) => makers.flatMap((m) => m.companies)))];
const found = new Map(companies.map((c, i) => [c, i]));
const lists = await each(companies, (c) => results(`GetWMIsForManufacturer/${encodeURIComponent(c)}`));
const types = new Map(lists.flat().map((r) => [tidy(r.WMI), r.VehicleType]));
const codes = [...types.keys()].filter((w) => w.length === 3 && Object.values(groups).some(([, t]) => t.includes(types.get(w)))).sort();
const decoded = new Map((await each(codes, (w) => results(`DecodeWMI/${w}`))).map((r, i) => [codes[i], r]));

const data = {};
const noCountry = new Set();
for (const [list, [makers, keep]] of Object.entries(groups)) {
  data[list] = makers.map((m) => {
    const searched = new Set(m.companies.flatMap((c) => lists[found.get(c)].map((r) => tidy(r.WMI))));
    const rows = codes.filter((w) => searched.has(w) && (m.keep ?? keep).includes(types.get(w))).flatMap((wmi) => {
      const rows = decoded.get(wmi);
      const makes = [...new Set(rows.flatMap((r) => String(r.Make ?? '').split(',')).map(tidy).filter(Boolean))];
      const registrant = tidy(rows.find((r) => r.ManufacturerName)?.ManufacturerName);
      if (!makes.some((x) => m.makes.includes(x)) || (list === 'TRUCK_MAKERS' && NOT_HEAVY.test(registrant))) return [];
      const region = country(wmi);
      if (!region) { noCountry.add(wmi); return []; } // not a standard VIN: HDR is Harley-Davidson's code for off-road bikes
      return [{ wmi, region, registrant, own: m.own.some((o) => registrant.includes(o)), ...(types.get(wmi) === 'Incomplete Vehicle' ? { chassis: true } : {}) }];
    });
    if (!rows.length) throw new Error(`${m.name}: no code left, so the search or the spelling of the make is wrong (no file written)`);
    return { name: m.name, codes: rows.sort((a, b) => Number(b.own) - Number(a.own) || a.wmi.localeCompare(b.wmi)) };
  });
}

const written = (c) => c.wmi + (c.own ? '' : '*') + (c.chassis ? '+' : '');
for (const [list, makers] of Object.entries(data)) {
  console.error(list);
  for (const m of makers) console.error(`  ${m.name.padEnd(16)} ${m.codes.map(written).join(' ')}`);
  const borrowed = makers.flatMap((m) => m.codes.filter((c) => !c.own).map((c) => `${m.name} ${c.wmi}: ${c.registrant}`));
  if (borrowed.length) console.error(`  * registered by: ${borrowed.join('; ')}`);
}
if (noCountry.size) console.error(`left out, no country in wmi-regions.json has these first two characters: ${[...noCountry].join(' ')}`);
if (only) process.exit(0);

const today = new Date().toISOString().slice(0, 10);
const line = (m) => `  '${m.name}': '${m.codes.map(written).join(' ')}',`;
fs.writeFileSync(lib('maker-wmis.ts'), `// GENERATED by scripts/fetch-maker-wmis.mjs from NHTSA vPIC on ${today}: do not edit by hand.
// The first three characters of the VINs that motorcycle makers and heavy-truck makers use, each under the makes vPIC gives
// for it. * = another company registered the code. + = for a chassis that another company finishes ("incomplete vehicle").
// Not every code ever used. Read by bigMakers() in ./vin-read.ts and by the tables of two how-to guides; the codes of the car
// brands are in ./brand-wmis.ts and ./vin-makers.ts.

export const MAKER_WMIS_RETRIEVED = '${today}';

${Object.entries(data).map(([list, makers]) => `export const ${list}: Record<string, string> = {\n${makers.map(line).join('\n')}\n};`).join('\n\n')}
`);
console.error(`wrote ${lib('maker-wmis.ts')}`);
