// Reads the data of a ClearVin report (the JSON its API sends when no format is asked for) into
// our own report. Pure: no requests, no database. Figures, dates and names stay as they were
// sent; only the writing changes ("COPART, INC." → "Copart, Inc.", "M" → "On minimum bid").
//
// What the data means, checked on 21 reports against ClearVin's own pages (25 Dec 2026):
// - A date at midnight UTC is that calendar day. (ClearVin's page prints it one day early.)
// - `brandsInformation` lists every NMVTIS brand. One with a `record` was reported for this car;
//   `brandsRecordCount` can be too high.
// - There is no list of accidents, not even for a total loss, so our report never says "no accidents".
// - A key that is absent was not supplied (`missing`). null, [] or {} means: nothing reported.
// - Auctions with a mileage of 0 had none on record, so a 0 is left out.

import { NMVTIS_BRANDS } from '@/lib/nmvtis-brands';
import { parseDay } from '@/lib/pdf/report-model';
import { humanizeKey, outcomeOf, recordFields, thousands, together } from '@/lib/report-format';
import { US_STATES } from '@/lib/us-states';
import type {
  AuctionRecord, BrandRecord, Field, HistoryPart, InspectionRecord, ListingRecord, MarketValues, OdometerRecord, OwnerRecord,
  RecallRecord, SalvageRecord, SpecGroup, TitleEntry, TitleRecord, VehicleGrade, VehicleHistory, WarrantyRecord,
} from '@/lib/vehicle-history';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const obj = (v: unknown): Obj => (isObj(v) ? v : {});
/** The objects of a list; anything else is left out. */
const rows = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);
const str = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim() : '');
/** Text without the ways the decoder writes "no value". */
const val = (v: unknown): string => (/^(?:n\/a|null|none|-+)$/i.test(str(v)) ? '' : str(v));
/** A number above 0, sent as a number or as digits ("000023625"). */
function above0(v: unknown): number | undefined {
  const t = str(v).replace(/,/g, '');
  const n = /^\d+(?:\.\d+)?$/.test(t) ? Number(t) : NaN;
  return n > 0 && Number.isFinite(n) ? n : undefined;
}

// ---------- Dates and places ----------

const two = (n: number) => String(n).padStart(2, '0');
/** The calendar day as it was written: "2019-04-30T00:00:00.000Z", "May 9, 2019", "02/12/2019"
 *  and "06/2012" → "2019-04-30", "2019-05-09", "2019-02-12" and "2012-06". */
function day(v: unknown): string {
  const t = str(v);
  const month = t.match(/^(\d{1,2})\/(\d{4})$/);
  const d = parseDay(month ? `${month[2]}-${two(+month[1])}` : t);
  if (!d) return t;
  return [String(d.y), d.m && two(d.m), d.m && d.d && two(d.d)].filter(Boolean).join('-');
}
const byDate = <T extends { date: string }>(list: T[]): T[] => list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

const STATES = new Map(US_STATES.map((s) => [s.abbr, s.name]));
/** "NC" and "NORTH CAROLINA" → "North Carolina". */
const state = (v: unknown): string => STATES.get(str(v).toUpperCase()) ?? named(v);
/** "RALEIGH, NC" → "Raleigh, NC", "CA - SAN JOSE" → "San Jose, CA", "NC" → "North Carolina". */
function place(v: unknown): string {
  const t = str(v);
  if (STATES.has(t.toUpperCase())) return state(t);
  const [before, after] = [t.match(/^([A-Z]{2}) - (.+)$/), t.match(/^(.+), ?([A-Z]{2})$/)];
  if (before && STATES.has(before[1])) return `${named(before[2])}, ${before[1]}`;
  if (after && (STATES.has(after[2]) || PROVINCES.test(after[2]))) return `${named(after[1])}, ${after[2]}`;
  return named(t);
}

// ---------- Names and phrases sent in capitals ----------

const AS_IS = new Set(['aaa', 'csaa', 'iaa', 'iaai', 'lkq', 'llc', 'llp', 'lp', 'ncnu', 'ncs', 'usa', 'us', 'usaa', 'nmvtis']);
/** Canada's provinces and territories. */
const PROVINCES = /^(?:AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT)$/;
const SMALL = new Set(['an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to']);
/** "PROGRESSIVE GROUP OF INS COMPANIES" → "Progressive Group of Ins Companies". A name that has
 *  small letters already is left alone. */
export function named(v: unknown): string {
  const t = str(v);
  if (/[a-z]/.test(t)) return t;
  return t.toLowerCase().replace(/[a-z][a-z']*/g, (w, i: number) => {
    if (/^(?:st|ft|mt|dr|jr|sr|mr)$/.test(w)) return w[0].toUpperCase() + w[1]; // "St. Louis", "Ft Worth"
    if (AS_IS.has(w) || (w.length < 4 && !/[aeiouy]/.test(w))) return w.toUpperCase();
    return i && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1);
  });
}
/** "TITLE ISSUED OR UPDATED (LIEN REPORTED)" → "Title issued or updated (lien reported)". */
export function sentence(v: unknown): string {
  const t = str(v).toLowerCase().replace(/\b(?:vin|usa|us|dmv|nmvtis|abs)\b/g, (w) => w.toUpperCase());
  return t && t[0].toUpperCase() + t.slice(1);
}
const phone = (v: unknown): string => str(v).replace(/^1?(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3');

const miles = (v: unknown): string => (v === undefined || v === null || !/^\d+(?:\.\d+)?$/.test(str(v)) ? '' : `${thousands(Number(v))} mi`);
const isKm = (unit: unknown): boolean => /^k/i.test(str(unit));
/** A mileage with its unit: kilometres are printed as they were sent, and only compared in miles. */
function reading(v: unknown, unit: unknown): { miles?: number; approx?: number; mileage: string } {
  const t = str(v);
  if (!/^\d+(?:\.\d+)?$/.test(t)) return { mileage: sentence(t) }; // "Exempt"
  if (isKm(unit)) return { approx: Math.round(Number(t) * 0.621371), mileage: `${thousands(Number(t))} km` };
  return { miles: Number(t), mileage: miles(t) };
}

// ---------- NMVTIS ----------

function brandsOf(nmvtis: Obj): { brands: BrandRecord[]; clear: string[] } {
  const brands: BrandRecord[] = [];
  const clear: string[] = [];
  for (const b of rows(nmvtis.brandsInformation)) {
    // A brand that two states reported could come as a list of records.
    const records = isObj(b.record) ? [b.record] : rows(b.record);
    const code = (str(b.code) || str(records[0]?.VehicleBrandCode) || '?').padStart(2, '0');
    // A name we don't have is printed as sent, without its stray quotation marks.
    const known = NMVTIS_BRANDS[code] ?? {
      name: str(b.name).replace(/"/g, '') || `Brand code ${code}`,
      about: str(b.description).replace(/<[^>]*>/g, ' ').replace(/"+/g, '').replace(/\s+/g, ' ').trim(),
      tone: 'bad' as const,
    };
    // "Clear" and "Actual mileage" say that nothing is wrong: they are not brands on the car.
    if (known.tone === 'clear') continue;
    if (!records.length) clear.push(known.name);
    for (const record of records) {
      const status = sentence(record.VehicleDispositionText);
      brands.push({
        code, name: known.name, about: known.about, tone: known.tone,
        date: day(obj(record.VehicleBrandDate).Date ?? record.VehicleBrandDate),
        by: state(obj(record.ReportingEntityAbstract).EntityName || obj(record.ReportingEntityAbstract).IdentificationID),
        status: /^to be determined$/i.test(status) ? '' : status,
      });
    }
  }
  return { brands: byDate(brands), clear: [...new Set(clear)] };
}

function titlesOf(nmvtis: Obj): TitleRecord[] {
  const read = (t: Obj, current: boolean): TitleRecord => ({
    current, date: day(obj(t.TitleIssueDate).Date ?? t.TitleIssueDate), state: state(t.TitleIssuingAuthorityName),
    ...reading(t.VehicleOdometerReadingMeasure, t.VehicleOdometerReadingUnitCode),
  });
  const all = [...rows(nmvtis.currentTitleInformation).map((t) => read(t, true)), ...rows(nmvtis.historyInformation).map((t) => read(t, false))];
  // The same title sent twice is one title.
  const seen = new Set<string>();
  const once = all.filter((t) => {
    const key = `${t.date}|${t.state}|${t.mileage}`;
    return seen.has(key) ? false : seen.add(key);
  });
  // Newest first, and the current title before an older one of the same day.
  return once.sort((a, b) => (a.date === b.date ? Number(b.current) - Number(a.current) : a.date < b.date ? 1 : -1));
}

/** A state on its own is written out, one after a city has two letters, as in every other record. */
const where = (who: Obj) => {
  const [city, code] = [named(who.LocationCityName), str(who.LocationStateUSPostalServiceCode).toUpperCase()];
  return { city, state: city && STATES.has(code) ? code : state(code) };
};

function salvageOf(nmvtis: Obj): SalvageRecord[] {
  const read = (kind: SalvageRecord['kind']) => (r: Obj): SalvageRecord => {
    const who = obj(r.ReportingEntityAbstract);
    const out = str(r.VehicleIntendedForExportCode).toUpperCase();
    return {
      kind, date: day(r.VehicleObtainedDate), by: named(who.EntityName) || 'Business not named',
      ...where(who),
      disposition: sentence(r.VehicleDispositionText), forExport: out === 'Y' ? 'Yes' : out === 'N' ? 'No' : named(out),
      phone: phone(who.TelephoneNumberFullID), email: str(who.ContactEmailID).toLowerCase(),
    };
  };
  return byDate([...rows(nmvtis.insuranceInformation).map(read('total-loss')), ...rows(nmvtis.junkAndSalvageInformation).map(read('junk-salvage'))]);
}

// ---------- Motor vehicle departments, owners and mileage ----------

const SOURCES: Record<string, string> = {
  nmvtis: 'Title record (NMVTIS)', 'auto auction': 'Salvage auction', 'motor vehicle department': 'Motor vehicle department',
  'independent source': 'Independent source',
};
const source = (v: unknown): string => SOURCES[str(v).toLowerCase()] ?? sentence(v);
const events = (v: unknown): string[] => (Array.isArray(v) ? v.map(sentence).filter(Boolean) : []);
const entry = (r: Obj) => {
  const n = above0(r.odometer); // 0: nobody wrote it down
  const read: ReturnType<typeof reading> = n ? reading(n, r.odometerUnit) : { mileage: '' };
  return { date: day(r.date), place: place(r.location), source: source(r.source), ...read };
};

const titleEntriesOf = (v: unknown): TitleEntry[] =>
  byDate(rows(v).map((r) => {
    const all = events(r.details);
    return { ...entry(r), events: all, lien: all.some((e) => /lien/i.test(e) && !/releas|satisf|clear|no lien/i.test(e)) };
  }));
const inspectionsOf = (v: unknown): InspectionRecord[] =>
  byDate(rows(v).map((r) => {
    const results = events(r.details);
    return { ...entry(r), results, failed: results.some((e) => outcomeOf(e) === 'failed') };
  }));

/** A reading to compare with others, also when it was sent in kilometres. */
const inMiles = (r: { miles?: number; approx?: number }): number | undefined => r.miles ?? r.approx;

/** Every reading, oldest first. The provider's list names a mileage once, with one day. The other days on
 *  which an inspection, a motor vehicle department, an auction or an offer had it are added. */
function odometerOf(v: unknown, more: { date: string; place: string; source: string; miles?: number; approx?: number; mileage?: string; what: string }[]): OdometerRecord[] {
  const list = rows(v).map((r): OdometerRecord => ({
    date: day(r.date), ...reading(r.mileage ?? r.odometer, r.unitCode ?? r.odometerUnit),
    source: source(r.source || r.dataSource), place: place(r.location), event: together(events(r.details)), ...(r.isError === true && { doubtful: true as const }),
  })).filter((r) => r.mileage);
  const key = (r: { date: string; miles?: number; mileage?: string }) => `${r.date}|${r.miles ?? r.mileage}`;
  const known = new Set(list.map(key));
  const numbers = new Set(list.map(inMiles));
  const wrong = new Set(list.filter((r) => r.doubtful).map(inMiles)); // the source's doubt is about the mileage, on any day
  for (const m of more) {
    const n = inMiles(m);
    if (n === undefined || known.has(key(m)) || (!m.date && numbers.has(n))) continue;
    known.add(key(m));
    numbers.add(n);
    list.push({
      date: m.date, miles: m.miles, ...(m.approx && { approx: m.approx }), mileage: m.mileage || miles(m.miles), source: m.source, place: m.place, event: m.what,
      ...(wrong.has(n) && { doubtful: true as const }),
    });
  }
  return byDate(list);
}

/** The mileage list names each title mileage once, with its last date. The titles add the days it
 *  was reported before. */
function withTitles(list: OdometerRecord[], titles: TitleRecord[]): OdometerRecord[] {
  const known = new Set(list.map((r) => `${r.date}|${r.miles ?? r.mileage}`));
  const wrong = new Set(list.filter((r) => r.doubtful).map((r) => r.mileage)); // the mark counts for the same mileage on a title too
  const more = titles
    .filter((t) => t.date && inMiles(t) !== undefined && !known.has(`${t.date}|${t.miles ?? t.mileage}`))
    .map((t): OdometerRecord => ({ date: t.date, miles: t.miles, ...(t.approx && { approx: t.approx }), mileage: t.mileage, source: SOURCES.nmvtis, place: t.state, event: '', ...(wrong.has(t.mileage) && { doubtful: true as const }) }));
  // Records of one day have no order: the lower mileage first, so that they never look like a drop.
  return byDate([...list, ...more].sort((a, b) => (inMiles(a) ?? 0) - (inMiles(b) ?? 0)));
}

type Reading = Pick<OdometerRecord, 'date' | 'miles' | 'doubtful'>;
const monthOf = (date: string): number => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
function ownersOf(v: unknown, readings: Reading[], deeds: Reading[]): OwnerRecord[] {
  const list = rows(v).sort((a, b) => (above0(a.owner) ?? 0) - (above0(b.owner) ?? 0)); // the time of one ends where the next one's begins
  const from = list.map((o) => day(o.ownedFrom || obj(o.period).from).slice(0, 7));
  const count = (n: unknown, unit: string) => (above0(n) ? `${str(n)} ${unit}${Number(n) === 1 ? '' : 's'}` : '');
  const good = (r: Reading) => r.miles !== undefined && !r.doubtful && !!r.date;
  const soon = (date: string, month: string) => monthOf(date) - monthOf(month) <= 2;
  // The title that comes with each sale. It has the seller's last mileage, and can be issued up to two months later.
  const sales = from.map((month) => (month ? byDate(deeds.filter((r) => good(r) && r.date.slice(0, 7) >= month))[0] : undefined)).map((r, i) => (r && soon(r.date, from[i]) ? r : undefined));
  return list.map((o, i) => {
    const period = obj(o.period);
    const total = obj(period.total);
    // The highest reading from the month this owner bought the car until the month the next one did, with the title of
    // that sale. The figures he bought it with (title and auction) say nothing about his own time, so for a past owner
    // they don't count.
    const next = from[i + 1];
    const [bought, sold] = [sales[i], sales[i + 1]];
    const mine = from[i]
      ? [...readings.filter((r) => good(r) && r.date.slice(0, 7) >= from[i] && !(next && (r.date.slice(0, 7) > next || (bought && r.miles! <= bought.miles! && soon(r.date, from[i]))))), ...(sold ? [sold] : [])].map((r) => r.miles!)
      : [];
    return {
      number: above0(o.owner) ?? i + 1,
      current: /current/i.test(str(o.ownerStatus)) || (i === list.length - 1 && !period.to),
      from: from[i], to: day(period.to).slice(0, 7),
      length: [count(total.years, 'year'), count(total.months, 'month')].filter(Boolean).join(' '),
      place: place(o.location || o.state),
      use: sentence(o.usage), miles: mine.length ? Math.max(...mine) : undefined,
    };
  });
}

// ---------- Sales ----------

const HOUSES: Record<string, string> = { 'salvagebid.com': 'IAAI', 'autobidmaster.com': 'Copart' };
const SALE_STATUS: Record<string, string> = { m: 'On minimum bid', p: 'Pure sale', 'lot sold': 'Sold' };
/** The two houses' own wording for the same thing. "Default" and "Yes" say nothing. */
const CONDITION: Record<string, string> = {
  'run & drive verified': 'Run and drive', 'run & drive': 'Run and drive', 'vehicle starts': 'Engine starts', default: '', yes: '',
};

/** "6.6L  8", 8, "Rear Wheel Drive", "GAS" → "6.6L, 8 cylinders, rear wheel drive, gas" */
function listedEngine(a: Obj): string {
  const n = above0(a.cylinders);
  // "U U" and "Unknown" say nothing.
  const [engine, drive, fuel] = [a.engine, a.drive, a.fuel].map((v) => str(v).replace(/\s+/g, ' ').replace(/^(?:(?:[A-Z] )*[A-Z]|unknown|n\/?a|none)$|,$/i, ''));
  const all = [
    n ? engine.replace(new RegExp(` ${n}$`), '') : engine, n && !new RegExp(`[A-Z]-?${n}\\b`).test(engine) ? `${n} cylinders` : '',
    /^\w{2,3}$/.test(drive) ? drive : drive.toLowerCase().replace(/\bw\/ ?/, 'with ').replace(/\bdrv\b/, 'drive'), fuel.toLowerCase(),
  ].filter(Boolean).join(', ');
  return all && all[0].toUpperCase() + all.slice(1);
}
function auctionsOf(v: unknown): AuctionRecord[] {
  const list = rows(v).map((a): AuctionRecord => {
    const document = str(a.own_doc);
    const [stateCode, rest] = STATES.has(document.slice(0, 2).toUpperCase()) && document[2] === ' ' ? [document.slice(0, 2).toUpperCase(), document.slice(3)] : ['', document];
    const issued = document && !stateCode ? state(a.title_state) : '';
    const condition = str(a.condition).toLowerCase();
    const status = str(a.sale_status).toLowerCase();
    return {
      house: HOUSES[str(a.vendor).toLowerCase()] ?? (named(a.vendor) || 'Salvage auction'), lot: str(a.auctionId),
      listed: day(a.announced_at_auction), date: day(a.date || a.sale_date || a.announced_at_auction), place: place(a.location),
      document: document ? [stateCode, named(rest)].filter(Boolean).join(' ') : a.title_state ? `${state(a.title_state)} title` : '',
      ...(issued && { documentState: issued }), recommendedBid: above0(a.recommended_bid),
      damage: [a.primary_damage, a.secondary_damage].map((d) => sentence(val(d)).replace(/^(?:all over|overall)$/i, 'All over the vehicle')).filter((d) => d && d !== 'Unknown'),
      condition: CONDITION[condition] ?? sentence(condition), status: SALE_STATUS[status] ?? sentence(status),
      price: above0(a.sale_price), cashValue: above0(a.acv), repairCost: above0(a.repair_cost), miles: above0(a.odometer),
      mileageStatus: sentence(a.odometer_status), seller: named(a.seller), color: sentence(a.color), engine: listedEngine(a),
      photos: (Array.isArray(a.images) ? a.images : []).map(str).filter((u) => /^https:\/\/\S+$/i.test(u)),
    };
  });
  return byDate(list).reverse(); // newest first
}

const LISTED: Record<string, string> = {
  NEW_VEHICLE_DEALER: 'Listed as new by a dealer', PUT_UP_FOR_SALE_DEALER: 'Listed for sale by a dealer',
  PUT_UP_FOR_SALE_FSBO: 'Listed for sale by a private seller', PUT_UP_FOR_SALE_AUCTION: 'Offered at auction', SOLD_BY_AUCTION: 'Sold at auction',
};
/** Offers outside the salvage auctions, which carSales repeats. */
function listingsOf(carSales: unknown, ebay: unknown, lots: Set<string>): ListingRecord[] {
  const sales = rows(carSales)
    .filter((s) => !(/AUCTION/i.test(str(s.event)) && lots.has(str(s.sourceId))))
    .map((s): ListingRecord => ({
      date: day(s.date), what: LISTED[str(s.event)] ?? sentence(str(s.event).replace(/_/g, ' ')), price: above0(s.price), miles: above0(s.mileage), item: '',
    }));
  const auctions = rows(ebay).map((e): ListingRecord => ({ date: day(e.AuctionDate ?? e.date), what: 'Listed on eBay', item: str(e.ItemNumber) }));
  return byDate([...sales, ...auctions]);
}

// ---------- Recalls ----------

/** Recall texts are NHTSA's. Only what its files lost or added is repaired: apostrophes
 *  ("Administration?s"), the HTML of links, and the space after a sentence ("CAR.OWNERS MAY"). */
const recallText = (v: unknown): string =>
  str(v)
    .replace(/([A-Za-z])\?([sS])\b/g, "$1'$2")
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/ +(?=[.,;])/g, '')
    .replace(/([a-z\d]\.["”]?)(?=(?:customers?|owners?|in order|for more|the list|also|note|this recall) )/gi, '$1 ');
/** "AIR BAGS:FRONTAL:DRIVER SIDE" → "Air bags: frontal, driver side" */
function component(v: unknown): string {
  const [first, ...rest] = str(v).split(/\s*:\s*/).filter(Boolean);
  if (!first) return '';
  const text = sentence([first, rest.join(', ')].filter(Boolean).join(': '));
  return text.replace(/\((?:egr|tcm|prndl)[^)]*\)/g, (m) => m.toUpperCase().replace('VALVE', 'valve')).replace(/\b(?:adas|bcm|cd)\b/g, (m) => m.toUpperCase());
}
const recallsOf = (v: unknown): RecallRecord[] =>
  byDate(rows(v).map((r) => ({
    campaign: str(r.NHTSACampaignNumber), component: component(r.Component), date: day(r.ReportReceivedDate), maker: str(r.Manufacturer),
    summary: recallText(r.Summary), consequence: recallText(r.Consequence), remedy: recallText(r.Remedy), notes: recallText(r.Notes),
  }))).reverse();

// ---------- Values, warranty, grade ----------

function valuesOf(b: Obj): MarketValues | null {
  const row = (kind: MarketValues['rows'][number]['kind'], key: string, about: string) => ({
    kind, about, extraClean: above0(b[`adjusted_${key}_xclean`]),
    clean: above0(b[`adjusted_${key}_clean`]), average: above0(b[`adjusted_${key}_avg`]), rough: above0(b[`adjusted_${key}_rough`]),
  });
  const all = [
    row('Retail', 'retail', 'What a dealer would ask'), row('Trade-in', 'tradein', 'What a dealer would give on a trade-in'),
    row('Wholesale', 'whole', 'What dealers pay each other'),
  ].filter((r) => r.clean || r.average || r.rough);
  const of = [str(b.model_year), named(b.make), named(b.model), val(b.series)].filter(Boolean).join(' ');
  const counted = optionsOn(b).map((o) => ({ name: str(o.name), amount: Number(o.avg) })).filter((o) => Number.isFinite(o.amount) && o.amount !== 0);
  // "w/o Leather", -800: found on no car by its VIN, but the values take it for granted.
  const without = rows(b.add_deduct_list).filter((o) => /^w\/o /i.test(str(o.name)) && !/^y/i.test(str(o.auto)) && Number(o.avg) < 0)
    .map((o) => ({ name: partName(str(o.name).slice(4)), amount: -Number(o.avg) }));
  return all.length
    ? { date: day(b.publish_date), of, version: val(b.series), rows: all, counted, msrp: above0(b.msrp), assumes: val(b.price_includes).split(' ').filter(Boolean).map((c) => INCLUDES[c.toUpperCase()] ?? `“${c}”`), without }
    : null;
}
/** Black Book's codes for what its values include, as they agree with its own lists of extras ("w/o Leather")
 *  and with the decoder's equipment. */
const INCLUDES: Record<string, string> = {
  AC: 'air conditioning', AT: 'an automatic transmission', LTH: 'leather', SR: 'a sunroof', NAV: 'navigation', EW: 'power windows', ES: 'power seats',
  '4CY': 'a four-cylinder engine', '6CY': 'a six-cylinder engine', '8CY': 'an eight-cylinder engine',
};
/** "Auto Trans" → "an automatic transmission", "3rd Seat" → "a third row of seats" */
function partName(v: string): string {
  const known: Record<string, string> = { 'auto trans': 'an automatic transmission', '3rd seat': 'a third row of seats', 'rear ac': 'rear air conditioning', sunroof: 'a sunroof', 'panoramic sunroof': 'a panoramic sunroof' };
  const t = v.toLowerCase();
  return known[t] ?? t;
}

function warrantyOf(d: Obj, b: Obj): WarrantyRecord[] {
  const row = (name: string, distance: string, time: string): WarrantyRecord | null => {
    const months = Math.round(above0(time.match(/^([\d.]+) month/i)?.[1]) ?? (above0(time.match(/^(\d+)-year/i)?.[1]) ?? 0) * 12);
    const far = distance.match(/^(unlimited|[\d,]+)[ -]mile/i)?.[1] ?? '';
    if (!far && !months) return null;
    return {
      name, distance: far ? `${/^u/i.test(far) ? 'Unlimited' : thousands(above0(far) ?? 0)} miles` : '', time: months ? `${months} months` : '',
      miles: above0(far), months: months || undefined,
    };
  };
  /** Both, when Black Book names other limits than the decoder. "12-year/Limited-mile" has a distance nobody can read. */
  const two = (name: string, distance: unknown, time: unknown, other: unknown): (WarrantyRecord | null)[] => {
    const [own, theirs] = [row(name, val(distance), val(time)), book(name, other)];
    const differs = !!own && !!theirs && ((!!theirs.months && theirs.months !== own.months) || (!!theirs.distance && theirs.distance !== own.distance));
    return differs ? [own, { ...theirs, by: 'Black Book' }] : [own ?? theirs];
  };
  /** "5-year/60,000-mile, Limited", Black Book's way to write a warranty. */
  const book = (name: string, v: unknown) => {
    const [time, distance = ''] = val(v).split('/');
    return row(name, distance, time);
  };
  return [
    ...two('Basic', d.basicDistance, d.basicDuration, b.basic_warranty ?? b.bumper_to_bumper_warranty),
    ...two('Powertrain', d.powertrainDistance, d.powertrainDuration, b.powertrain_warranty),
    ...two('Rust', d.rustDistance, d.rustDuration, b.anti_corrosion_warranty),
    book(/battery/i.test(val(b.hybrid_warranty)) ? 'Hybrid or electric battery' : 'Hybrid or electric system', b.hybrid_warranty), book('Roadside assistance', b.road_assist_warranty),
  ].filter((w): w is WarrantyRecord => !!w);
}

function gradeOf(v: unknown): VehicleGrade | null {
  const rating = obj(v);
  const letter = str(obj(rating.grade).label).toUpperCase();
  if (!/^[A-F]$/.test(letter)) return null;
  const score = Number(obj(rating.grade).value);
  const criteria = rows(rating.criterias).filter((c) => str(c.name)).map((c) => {
    const condition = obj(c.condition);
    const v = condition.value;
    const name = str(c.name).replace(/ to MSRP Index/i, ' to MSRP index').replace(/ Index$/i, ' index');
    const value = typeof v === 'boolean' ? (v ? 'Yes' : 'No')
      : /odometer/i.test(name) ? reading(v, condition.unit).mileage
        : /age/i.test(name) && above0(v) ? `${str(v)} year${Number(v) === 1 ? '' : 's'}`
          : typeof v === 'number' ? String(v) : sentence(v);
    return { name: name && name[0] + name.slice(1).replace(/\b(?!MSRP)[A-Z]/g, (l) => l.toLowerCase()), value, letter: str(obj(c.grade).label).toUpperCase(),
      ...(/odometer/i.test(name) && { miles: reading(v, condition.unit).miles, source: sentence(condition.source) }) };
  }).filter((c) => c.name);
  return { letter, score: Number.isFinite(score) && obj(rating.grade).value !== null ? score : undefined, criteria };
}

// ---------- The vehicle ----------

const inches = (v: unknown) => val(v).replace(/\.0+(?= )/, '').replace(/(\.\d*?)0+(?= )/, '$1').replace(/ in\.$/, ' in').replace(/ lbs$/, ' lb').replace(/ gallons?$/i, ' gal').replace(/ miles\/gallon$/i, ' mpg').replace(/ cu\.ft\.$/, ' cu ft');
const pounds = (v: unknown) => inches(v).replace(/^\d{4,}/, (n) => thousands(Number(n)));
const either = (v: unknown) => val(v).split(/\s*\|\s*/).filter(Boolean).join(' or ');
const each = (v: unknown) => [...new Set(val(v).split(/\s*\|\s*/).filter(Boolean))].join('; ');
const CHASSIS: Record<string, string> = { 'R&P': 'Rack and pinion', Recirc: 'Recirculating ball', Ind: 'Independent', Semi: 'Semi-independent', Live: 'Live axle' };
const chassis = (v: unknown) => CHASSIS[val(v)] ?? val(v);
const both = (front: string, rear: string) => (front === rear ? front : [front && `Front: ${front.toLowerCase()}`, rear && `rear: ${rear.toLowerCase()}`].filter(Boolean).join(', '));
/** "295 @ 6400" → "295 hp at 6,400 rpm" */
const atRpm = (v: unknown, unit: string) => val(v).replace(/^([\d.]+) ?@ ?(\d+)$/, (_m, n: string, rpm: string) => `${n} ${unit} at ${thousands(Number(rpm))} rpm`);
/** "2.3L L4 DOHC 16V" stays, "ELECTRIC" → "Electric" */
const engineOf = (d: Obj, b: Obj) => (val(d.engine) || val(b.engine_description)).replace(/^[A-Z]{4,}$/, sentence);
/** "SEDAN 4-DR" → "Sedan 4-door" */
const bodyStyle = (v: unknown) => sentence(val(v)).replace(/\b(\d)-dr\b/g, '$1-door').replace(/\b(?:suv|mpv|cuv)\b/gi, (w) => w.toUpperCase());

/** Black Book gives torque without a unit. It is lb-ft, except where that would mean more power than the engine
 *  has ("400 @ 5000" beside "306 @ 5800"): then it can only be newton-metres. */
function torqueOf(b: Obj): string {
  const [hp, torque] = [b.base_hp, b.torque].map((v) => val(v).match(/^([\d.]+) ?@ ?(\d+)$/)?.slice(1).map(Number));
  return atRpm(b.torque, hp && torque && (torque[0] * torque[1]) / 5252 > hp[0] * 1.03 ? 'Nm' : 'lb-ft');
}
/** "8" and "A" → "8-Speed Automatic", the way the decoder writes it. */
const gearsOf = (b: Obj): string => (above0(b.num_gears) && /^[am]$/i.test(val(b.transmission)) ? `${val(b.num_gears)}-Speed ${/^a/i.test(val(b.transmission)) ? 'Automatic' : 'Manual'}` : '');
/** The transmission for the short list on page 1. When Black Book knows another one than the decoder, only what is sure. */
function transmissionOf(d: Obj, b: Obj): string {
  const all = val(d.transmissionLong).split(/\s*\|\s*/).filter(Boolean);
  const other = gearsOf(b);
  if (!other || !all.length || all.includes(other)) return all.join(' or ') || other;
  const kinds = [...new Set([...all, other].map((t) => t.replace(/^\d+-speed /i, '')))];
  return kinds.length > 1 ? all.join(' or ') : sentence(kinds[0]);
}
/** The litres of "3.2L V6 FSI DOHC". */
const litres = (v: unknown): string => val(v).match(/^(\d+\.\d) ?L\b/i)?.[1] ?? '';

/** The priced options that Black Book found on this car by its VIN. */
const optionsOn = (b: Obj): Obj[] => rows(b.add_deduct_list).filter((o) => /^y/i.test(str(o.auto)) && str(o.name));
/** One of them is another engine ("Duramax Diesel"): Black Book's power, payload and towing are then those of the standard one. */
const otherEngine = (b: Obj): boolean => optionsOn(b).some((o) => ENGINE.test(str(o.name)) && !NO_ENGINE.test(str(o.name)));
const ENGINE = /diesel|duramax|cummins|power ?stroke|hemi|eco ?boost|turbo|supercharg|hybrid|engine|\b\d{1,2}[- ]?cyl|\b[vihw]-?(?:[2-8]|1[0-6])\b|\b\d\.\d ?(?:l|t|liter)\b/i;
const NO_ENGINE = /wheel|badge|emblem|heater|cover|start|brake|sound/i;
/** "Side Curtain; Supplemental Restraint System" → "Side curtain; supplemental restraint system" */
const inWords = (v: unknown): string => sentence(val(v)).replace(/\b(?:gps|dvd|cd|hdd)\b/gi, (w) => w.toUpperCase());

/** The decoder and Black Book can name another size for a version: then both. "P" and "LT" are kinds of tire, not sizes. */
const tiresOf = (a: string, b: string) => (a && b && !a.includes(b.replace(/^(?:P|LT)/, '')) ? `${a} or ${b}` : a || b);

function specsOf(d: Obj, b: Obj): SpecGroup[] {
  const battery = /kwh/i.test(val(b.engine_displacement));
  // An electric car's figure is miles per gallon equivalent.
  const perGallon = /^electric$/i.test(val(b.fuel_type)) ? ' MPGe' : ' mpg';
  const mpg = (v: unknown, book: unknown) => inches(v).replace(/ mpg$/, perGallon) || standard(amount(book, perGallon));
  // What the decoder leaves out, Black Book can have. It writes figures without their unit.
  const amount = (v: unknown, unit: string) => (above0(v) ? `${val(v).replace(/\.0+$/, '').replace(/^\d{4,}$/, (n) => thousands(Number(n)))}${unit}` : '');
  const other = otherEngine(b);
  const standard = (figure: string) => (figure && other ? `${figure} with the standard engine` : figure);
  const groups: [string, [string, string][]][] = [
    ['Engine and drive', [
      ['Engine', engineOf(d, b)], ['Fuel', val(b.fuel_type)], ['Horsepower', standard(atRpm(b.base_hp, 'hp'))],
      ['Torque', standard(torqueOf(b))], ['Cylinders', above0(b.cylinders) ? val(b.cylinders) : ''],
      // The Audi 3.2 is "3.1L" to the decoder. Then only Black Book's own group says "3.2L".
      [battery ? 'Battery' : 'Displacement', litres(d.engine) && litres(d.engine) !== litres(b.engine_displacement) ? '' : val(b.engine_displacement).replace(/^([\d.]+)L$/, '$1 L')], ['Transmission', either(d.transmissionLong)],
      ['Drive', val(b.drivetrain) || val(d.driveline)], ['Fuel economy, city', mpg(d.cityMileage, b.city_mpg)], ['Fuel economy, highway', mpg(d.highwayMileage, b.hwy_mpg)],
      ['Fuel tank', inches(d.fuelTank) || standard(amount(b.fuel_cap, ' gal'))],
    ]],
    ['Chassis', [
      ['Brakes', both(val(d.frontBrakeType), val(d.rearBrakeType))], ['Anti-lock brakes', either(d.antiBrakeSystem)], ['Steering', chassis(d.steeringType)],
      ['Suspension', both(chassis(d.frontSuspension), chassis(d.rearSuspension))], ['Springs', both(val(d.frontSpringType), val(d.rearSpringType))],
      ['Tires', tiresOf(val(d.tires), val(b.tire_size))], ['Turning diameter', inches(d.turningDiameter).replace(/^(\d{1,2}(?:\.\d+)?) in$/, '$1 ft')], ['Ground clearance', inches(d.groundClearance)],
    ]],
    ['Size', [
      ['Length', inches(d.length)], ['Width', inches(d.width)], ['Height', inches(d.height)], ['Wheelbase', inches(d.wheelbase)],
      ['Track, front', inches(d.trackFront)], ['Track, rear', inches(d.trackRear)], ['Cargo volume', inches(d.cargoVolume)], ['Cargo length', inches(d.cargoLength)],
      ['Cargo depth', inches(d.depth)], ['Cargo width at wall', inches(d.widthAtWall)], ['Cargo width at wheel wells', inches(d.widthAtWheelwell)],
    ]],
    ['Seats and interior', [
      ['Seats', [val(d.standardSeating), val(d.optionalSeating) && `${val(d.optionalSeating)} optional`].filter(Boolean).join(', ')], ['Doors', val(b.ext_doors)],
      ['Passenger volume', inches(d.passengerVolume)], ['Headroom, front', inches(d.frontHeadroom)], ['Headroom, rear', inches(d.rearHeadroom)],
      ['Legroom, front', inches(d.frontLegroom)], ['Legroom, rear', inches(d.rearLegroom)], ['Shoulder room, front', inches(d.frontShoulderRoom)],
      ['Shoulder room, rear', inches(d.rearShoulderRoom)], ['Hip room, front', inches(d.frontHipRoom)], ['Hip room, rear', inches(d.rearHipRoom)],
    ]],
    ['Weight and towing', [
      ['Curb weight', [...new Set([pounds(d.curbWeightAutomatic) && `${pounds(d.curbWeightAutomatic)}${val(d.curbWeightManual) ? ' (automatic)' : ''}`, pounds(d.curbWeightManual) && `${pounds(d.curbWeightManual)}${val(d.curbWeightAutomatic) ? ' (manual)' : ''}`])].filter(Boolean).join(', ')],
      ['Gross weight rating', upTo(d.standardGvwr, d.maximumGvwr)], ['Payload', upTo(d.standardPayload, d.maximumPayload) || standard(amount(b.payload_cap, ' lb'))],
      ['Towing', upTo(d.standardTowing, d.maximumTowing) || standard(amount(b.tow_cap, ' lb'))],
    ]],
    // The decoder can say otherwise about one of these, so this group names its source.
    ['Listed by Black Book', [
      ['MSRP', above0(b.msrp) && money(d.msrp).replace(/\D/g, '') !== str(b.msrp) ? `$${thousands(above0(b.msrp)!)}` : ''], ['Vehicle class', val(b.class_name)], ['Model number', (Array.isArray(b.model_number_list) ? b.model_number_list : []).map(val).filter(Boolean).join(' or ')],
      ['Engine', battery ? '' : val(b.engine_description)], ['Transmission', gearsOf(b) === either(d.transmissionLong) ? '' : gearsOf(b)],
      ['Sunroof', inWords(b.moon_sunroof)], ['Navigation', inWords(b.navigation)], ['Entertainment', inWords(b.entertain)], ['Airbags', inWords(b.airbags)],
      ['Seat type', inWords(b.seats)], ['Fuel delivery', other ? '' : FUEL_DELIVERY[val(b.fuel_delivery).toUpperCase()] ?? inWords(b.fuel_delivery)],
      ['Turbocharger', /turbo/i.test(val(b.engine_turbocharged)) ? 'Yes' : ''], ['Supercharger', /super/i.test(val(b.engine_turbocharged)) ? 'Yes' : ''],
    ]],
    ['When new', [
      ['MSRP', money(d.msrp)], ['Dealer invoice', money(d.invoice)], ['Destination charge', money(d.destinationCharge)], ['Made in', named(d.madeIn)],
      ['Production number', val(d.productionSeqNumber)], ['Exterior colors offered', each(d.exteriorColor)], ['Interiors offered', each(d.interiorTrim)],
    ]],
  ];
  return groups
    .map(([title, all]) => ({ title, rows: all.filter(([, value]) => value).map(([label, value]) => ({ label, value })) }))
    .filter((g) => g.rows.length);
}
const FUEL_DELIVERY: Record<string, string> = {
  MPI: 'Multi-point injection', SMPI: 'Sequential multi-point injection', SFI: 'Sequential fuel injection', EFI: 'Electronic fuel injection',
};
const money = (v: unknown) => val(v).replace(/\s*USD$/i, '').replace(/^\$0$/, '');
/** Standard and maximum: one figure when they are the same. */
function upTo(standard: unknown, maximum: unknown): string {
  const [a, z] = [pounds(standard), pounds(maximum)];
  return a && z && a !== z ? `${a}, up to ${z}` : a || z;
}

/** Equipment names the key alone doesn't say well. */
const EQUIPMENT: Record<string, string> = {
  '4WdAwd': 'Four-wheel or all-wheel drive', absBrakes: 'Anti-lock brakes', amFmRadio: 'AM/FM radio', cdPlayer: 'CD player', cdChanger: 'CD changer',
  dvdPlayer: 'DVD player', cargoAreaTiedowns: 'Cargo tie-downs', childSafetyDoorLocks: 'Child safety door locks', daytimeRunningLights: 'Daytime running lights',
  driverMultiAdjustablePowerSeat: 'Power driver seat', passengerMultiAdjustablePowerSeat: 'Power passenger seat', secondRowMultiAdjustablePowerSeat: 'Power second-row seats',
  electrochromicExteriorRearviewMirror: 'Auto-dimming outside mirrors', electrochromicInteriorRearviewMirror: 'Auto-dimming inside mirror',
  electronicBrakeAssistance: 'Brake assist', electronicParkingAid: 'Parking aid', frontCooledSeat: 'Cooled front seats', frontHeatedSeat: 'Heated front seats',
  frontPowerLumbarSupport: 'Power lumbar support, front', frontPowerMemorySeat: 'Memory seat, front', frontSideAirbag: 'Side airbags, front',
  frontSideAirbagWithHeadProtection: 'Side airbags with head protection, front', secondRowSideAirbag: 'Side airbags, second row',
  secondRowSideAirbagWithHeadProtection: 'Side airbags with head protection, second row', sideHeadCurtainAirbag: 'Side curtain airbags',
  frontSplitBenchSeat: 'Split front bench seat', heatedExteriorMirror: 'Heated outside mirrors', highIntensityDischargeHeadlights: 'High-intensity (HID) headlights',
  leatherSeat: 'Leather seats', loadBearingExteriorRack: 'Roof rack', navigationAid: 'Navigation system', powerAdjustableExteriorMirror: 'Power outside mirrors',
  powerSlidingSideVanDoor: 'Power sliding side door', powerTrunkLid: 'Power trunk lid', remoteIgnition: 'Remote start', secondRowFoldingSeat: 'Folding second-row seat',
  secondRowHeatedSeat: 'Heated second-row seats', secondRowRemovableSeat: 'Removable second-row seat', secondRowSoundControls: 'Sound controls, second row',
  separateDriverFrontPassengerClimateControls: 'Separate driver and passenger climate control', steeringWheelMountedControls: 'Controls on the steering wheel',
  telematicsSystem: 'Telematics system', telescopicSteeringColumn: 'Telescopic steering column', thirdRowRemovableSeat: 'Removable third-row seat',
  trunkAntiTrapDevice: 'Trunk release inside', vehicleAntiTheft: 'Anti-theft system', vehicleStabilityControlSystem: 'Stability control',
  voiceActivatedTelephone: 'Voice-activated phone', glassRearWindowOnConvertible: 'Glass rear window', windDeflectorForConvertibles: 'Wind deflector',
  lockingPickupTruckTailgate: 'Locking tailgate', pickupTruckBedLiner: 'Bed liner', pickupTruckCargoBoxLight: 'Cargo box light',
  slidingRearPickupTruckWindow: 'Sliding rear window',
};
function equipmentOf(d: Obj): VehicleHistory['equipment'] {
  const named = (mark: string) => Object.keys(d).filter((k) => str(d[k]) === mark).map((k) => EQUIPMENT[k] ?? humanizeKey(k)).sort();
  return { standard: named('Std.'), optional: named('Opt.') };
}

// ---------- The whole report ----------

/** The parts of an answer that this file reads. */
const READ = ['version', 'nmvtis', 'auctions', 'blackbook', 'decoder', 'nvs', 'recalls', 'odometer', 'rating', 'carSales', 'titleLienHistory', 'emissionHistory', 'owners'];
/** The keys the report is made from, and the part each one fills. */
const PARTS: [string, HistoryPart][] = [
  ['odometer', 'odometer'], ['auctions', 'auctions'], ['recalls', 'recalls'], ['titleLienHistory', 'titleEntries'],
  ['owners', 'owners'], ['emissionHistory', 'inspections'],
];
/** The lists of the theft part, by the start of their names: the provider's guide writes them in other ways than its answers. */
const NVS = { stolen: /^(?:stolen|theft)/i, impound: /^impound/i, lien: /^lien/i, ebay: /^ebay/i };
/** The records of one kind. One that was sent twice is one record. */
const nvsRows = (nvs: Obj, name: RegExp): Obj[] => {
  const all = Object.entries(nvs).filter(([key]) => name.test(key)).flatMap(([, v]) => rows(v));
  return [...new Map(all.map((r) => [JSON.stringify(r), r])).values()];
};

/** What keeps this answer from being shown as our own report. '' when it is fit. A part that didn't come is
 *  no reason: our report says "Not available" there, and its first page says so too. */
export function cannotMap(report: unknown): string {
  if (!isObj(report)) return 'the answer has no report data';
  const missing = missingParts(report);
  if (!missing.includes('titles')) return '';
  if (!val(obj(report.decoder).make) && !val(obj(report.blackbook).make)) return 'the report has neither titles nor the name of the vehicle';
  return missing.length > 4 ? 'most parts of the report are missing' : '';
}

/** Two lists are null when there is nothing to report. The other parts are always lists, also when they are empty. */
const NULL_WHEN_EMPTY = ['titleLienHistory', 'emissionHistory'];
/** The parts this answer doesn't supply, or sends in a form we don't know: those must never read "none found". */
export function missingParts(report: unknown): HistoryPart[] {
  const r = obj(report);
  const [n, nvs] = [obj(r.nmvtis), r.nvs];
  const failed = n.isError === true || /^true$/i.test(str(n.isError));
  const branded = rows(n.brandsInformation).some((b) => isObj(b.record) || rows(b.record).length);
  const unread = rows(n.brandsInformation).some((b) => b.record !== undefined && b.record !== null && !isObj(b.record) && !rows(b.record).length);
  const lost = (key: string) => (NULL_WHEN_EMPTY.includes(key) ? r[key] !== null && !Array.isArray(r[key]) : !Array.isArray(r[key]));
  return [
    ...(failed || !(Array.isArray(n.currentTitleInformation) || Array.isArray(n.historyInformation)) || (above0(n.brandsRecordCount) && !branded) || unread ? (['titles'] as const) : []),
    ...(failed || !Array.isArray(n.junkAndSalvageInformation) || !Array.isArray(n.insuranceInformation) ? (['salvage'] as const) : []),
    ...((Array.isArray(nvs) ? nvs.length > 0 : !isObj(nvs)) || Object.values(obj(nvs)).some((v) => v !== null && !Array.isArray(v)) ? (['theft'] as const) : []),
    ...PARTS.filter(([key]) => lost(key)).map(([, part]) => part),
  ];
}

/** The report's data as our own report. Check cannotMap() first. `madeOn` is the day it was ordered. */
export function mapClearvinReport(vin: string, reportId: string, madeOn: string, data: unknown): VehicleHistory {
  const r = obj(data);
  const [d, b, nmvtis, nvs] = [obj(r.decoder), obj(r.blackbook), obj(r.nmvtis), obj(r.nvs)];
  for (const key of Object.keys(r)) if (!READ.includes(key) && rows(r[key]).length) console.error('[report] ⚠ ACTION NEEDED: the answer has a list that our report does not show:', key);
  const { brands, clear } = brandsOf(nmvtis);
  const titleEntries = titleEntriesOf(r.titleLienHistory);
  const inspections = inspectionsOf(r.emissionHistory);
  const auctions = auctionsOf(r.auctions);
  const lots = new Set(rows(r.auctions).map((a) => str(a.auctionId)).filter(Boolean));
  const listings = listingsOf(r.carSales, nvsRows(nvs, NVS.ebay), lots);
  const odometer = odometerOf(r.odometer, [
    ...inspections.map((i) => ({ ...i, what: together(i.results) })),
    ...titleEntries.map((t) => ({ ...t, what: together(t.events) })),
    ...auctions.map((a) => ({ ...a, source: SOURCES['auto auction'], what: a.mileageStatus && !/^actual$/i.test(a.mileageStatus) ? `Listed as “${a.mileageStatus.toLowerCase()}”` : '' })),
    ...listings.map((l) => ({ ...l, source: l.what, place: '', what: '' })),
  ]);
  const titles = titlesOf(nmvtis);
  const text = (v: unknown): Field[] => recordFields(v).filter((f) => !/^vin$/i.test(f.label)).map(({ label, value }) => ({ label, value }));
  return {
    vin, reportId, madeOn: day(madeOn), missing: missingParts(r),
    vehicle: {
      year: val(d.year) || val(b.model_year), make: val(d.make) || named(b.make), model: val(d.model) || named(b.model), trim: val(d.trim) || val(b.series),
      body: bodyStyle(d.style || b.style), engine: engineOf(d, b), transmission: transmissionOf(d, b),
      drive: val(b.drivetrain) || val(d.driveline), fuel: val(b.fuel_type), country: named(val(d.madeIn)),
    },
    grade: gradeOf(r.rating),
    brands, ...(nmvtis.vinChanged === true && { vinChanged: true as const }), brandsClear: clear, titles, salvage: salvageOf(nmvtis), odometer: withTitles(odometer, titles),
    thefts: byDate(nvsRows(nvs, NVS.stolen).map((t) => {
      const status = sentence(t.Status);
      return { date: day(t.LastEventDate ?? t.date), state: state(t.State), active: !/^(?:inactive|recovered|cancell?ed|cleared|closed|resolved)\b/i.test(status), status };
    })),
    impounds: byDate(nvsRows(nvs, NVS.impound).map((i) => ({ date: day(i.ImpoundDate ?? i.date), state: state(i.State) }))),
    liens: byDate(nvsRows(nvs, NVS.lien).map((l) => ({ date: day(l.LienDate ?? l.date), holder: named(l.Lienholder) }))),
    titleEntries, auctions, listings, recalls: recallsOf(r.recalls),
    owners: ownersOf(r.owners, [...withTitles(odometer, titles), ...titleEntries.flatMap((t) => (t.miles === undefined || odometer.some((r) => r.doubtful && r.miles === t.miles) ? [] : [{ date: t.date, miles: t.miles }]))], [...titles, ...titleEntries]), inspections, values: valuesOf(b), warranty: warrantyOf(d, b), specs: specsOf(d, b), equipment: equipmentOf(d),
    other: Object.entries(nvs)
      .filter(([key, v]) => !Object.values(NVS).some((name) => name.test(key)) && rows(v).length)
      .map(([key, v]) => ({ title: humanizeKey(key), records: rows(v).map(text).filter((f) => f.length) })),
  };
}
