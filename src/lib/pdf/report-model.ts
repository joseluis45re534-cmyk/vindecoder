// What the report PDF says, worked out from the mapped report: the status of each check,
// the findings for the first page, the dated history and the mileage readings. No drawing
// here (src/lib/report-pdf.ts does that). Like the web report, it states only what the
// records contain, and a category the provider counted is never called clean.

import type { FullReport } from '@/lib/goodcar';
import {
  recordFields, missingDetailsNote, damageElsewhereNote, countText, thousands, type FieldRow, type RecordCounts,
} from '@/lib/report-format';
import { SUPPORT_EMAIL } from '@/lib/site';

export type Rec = Record<string, unknown>;
/** bad = a problem is on record, warn = check this, ok = nothing reported, info = for your information. */
export type Tone = 'bad' | 'warn' | 'ok' | 'info' | 'none';

export const str = (v: unknown): string => (v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim());
export const rec = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {});
export const list = (v: unknown): unknown[] => (Array.isArray(v) ? v.filter((x) => x !== null && x !== undefined && x !== '') : []);

// ---------- Dates and mileages, however a source writes them ----------

export interface Day {
  y: number;
  /** 0 = only the year is known. */
  m: number;
  /** 0 = only the month is known. */
  d: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthOf = (name: string) => MONTHS.indexOf(name.slice(0, 1).toUpperCase() + name.slice(1, 3).toLowerCase()) + 1;

export function parseDay(v: unknown): Day | null {
  const t = str(v);
  let day: Day | null = null;
  let p: RegExpMatchArray | null;
  if ((p = t.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?(?!\d)/))) day = { y: +p[1], m: +p[2], d: +(p[3] ?? 0) };
  else if ((p = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?!\d)/))) day = { y: +p[3], m: +p[1], d: +p[2] };
  else if ((p = t.match(/^([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})(?!\d)/i))) day = { y: +p[3], m: monthOf(p[1]), d: +p[2] };
  else if ((p = t.match(/^(\d{1,2})\s+([a-z]{3,9})\.?,?\s+(\d{4})(?!\d)/i))) day = { y: +p[3], m: monthOf(p[2]), d: +p[1] };
  else if ((p = t.match(/^([a-z]{3,9})\.?,?\s+(\d{4})$/i)) && monthOf(p[1])) return inRange({ y: +p[2], m: monthOf(p[1]), d: 0 });
  else if ((p = t.match(/^(\d{4})$/))) return inRange({ y: +p[1], m: 0, d: 0 });
  return day && day.m >= 1 ? inRange(day) : null;
}
const inRange = (d: Day) => (d.y >= 1900 && d.y <= 2100 && d.m <= 12 && d.d <= 31 ? d : null);

export const dayNumber = (d: Day) => d.y * 10000 + d.m * 100 + d.d;
/** Position of a day on a time axis, in years. */
export const yearsOf = (d: Day) => d.y + (Math.max(d.m, 1) - 1) / 12 + Math.max(d.d - 1, 0) / 365;
/** "Jun 1, 2026" */
export function dayText(d: Day): string {
  if (!d.m) return String(d.y);
  return d.d ? `${MONTHS[d.m - 1]} ${d.d}, ${d.y}` : `${MONTHS[d.m - 1]} ${d.y}`;
}
/** The date as we write dates, or the source's own words when it isn't one. */
export const dateText = (v: unknown): string => {
  const d = parseDay(v);
  return d ? dayText(d) : str(v);
};

/** "145,162 mi" → 145162. Undefined for kilometres and for text without a number. */
export function parseMiles(v: unknown): number | undefined {
  const t = str(v);
  // Kilometres, a minus sign or "1e+21" are not a mileage we can use.
  if (/\d\s*k(?:m|ilomet)|^-\s*\d|\de[+-]?\d/i.test(t)) return undefined;
  const p = t.match(/\d{1,3}(?:[.,]\d{3})+(?!\d)|\d+/);
  const miles = p ? Number(p[0].replace(/[.,]/g, '')) : NaN;
  return Number.isFinite(miles) && miles < 2_000_000 ? miles : undefined;
}
export const milesText = (n: number) => `${thousands(n)} mi`;
/** "145162" → "145,162 mi"; text with its own unit stays as it is. */
export const mileageText = (v: unknown): string => {
  const t = str(v);
  if (!/^[\d,]+$/.test(t)) return t;
  const miles = parseMiles(t);
  return miles === undefined ? `${t} mi` : milesText(miles);
};

// ---------- Names ----------

const MAKES: Record<string, string> = { KIA: 'Kia', MCLAREN: 'McLaren', VINFAST: 'VinFast', DELOREAN: 'DeLorean', MINI: 'MINI', SMART: 'smart', INEOS: 'INEOS' };
/** Names sent in capitals, as people write them: "LAND ROVER" → "Land Rover", "CR-V" stays. */
export function properName(v: unknown): string {
  const t = str(v);
  if (MAKES[t]) return MAKES[t];
  if (/[a-z]/.test(t)) return t;
  return t.replace(/\p{Lu}{4,}/gu, (w) => w[0] + w.slice(1).toLowerCase());
}

export function vehicleName(report: FullReport): string {
  const sp = report.specs ?? {};
  const name = [str(sp.year), properName(sp.make), properName(sp.model), str(sp.trim)].filter(Boolean).join(' ');
  return name || 'Vehicle report';
}

// ---------- Reading records of any shape ----------

/** The first field whose label matches, e.g. find(fields, /state/i). */
export function find(fields: FieldRow[], label: RegExp, value?: (v: string) => boolean): FieldRow | undefined {
  return fields.find((f) => label.test(f.label) && (!value || value(f.value)));
}

/** "DALLAS" + "TX" → "Dallas, TX"; else whatever location the record names. */
function placeOf(fields: FieldRow[]): string {
  const city = find(fields, /\bcity\b/i)?.value;
  const state = find(fields, /\bstate\b/i)?.value;
  if (city || state) return [city && properName(city), state && (state.length > 2 ? properName(state) : state)].filter(Boolean).join(', ');
  return find(fields, /location|place|county/i, (v) => v.length <= 60)?.value ?? '';
}

export const dateField = (fields: FieldRow[]) =>
  find(fields, /^(?:sale |auction |loss |accident |report(?:ed)? |event )?date\b/i, (v) => !!parseDay(v)) ??
  find(fields, /date|obtained|applied/i, (v) => !!parseDay(v));

/** The record's other short values, as one line. */
function describe(fields: FieldRow[], skip: (FieldRow | undefined)[], max = 3): string {
  return fields
    .filter((f) => !skip.includes(f) && !f.href && f.value.length <= 60 && !/phone|e-?mail|\bcity\b|\bstate\b|location|^vin$|\bid\b/i.test(f.label))
    .slice(0, max)
    .map((f) => (/^(?:yes|no|\d[\d,.]*)$/i.test(f.value) ? `${f.label}: ${f.value}` : f.value))
    .join(' · ');
}

const DAMAGE_LABEL = /damage|impact|point of/i;
const NO_DAMAGE = /^(?:none|no damage|normal wear(?: (?:and|&) tear)?|unknown|n\/?a|not specified|-+|\$.*|[\d,.]+)$/i;
/** What a record says about where the car is damaged: ["Rear end", "Left side"]. */
export function damageOf(record: unknown): string[] {
  return recordFields(record)
    .filter((f) => DAMAGE_LABEL.test(f.label) && !/cost|estimate|amount|value|severity|reported|count/i.test(f.label) && f.value.length <= 60 && !NO_DAMAGE.test(f.value))
    .map((f) => f.value);
}

/** "2 total-loss record(s)" → "2 total-loss records" */
export const tidy = (v: unknown): string =>
  str(v).replace(/\b(\d[\d,]*) ([^()\d]*?)\(s\)/g, (_m, n: string, what: string) => `${n} ${what}${n === '1' ? '' : 's'}`);

export type Zone = 'front' | 'rear' | 'left' | 'right' | 'front-left' | 'front-right' | 'rear-left' | 'rear-right' | 'roof' | 'all';
/** The part of the car a damage description names. Empty when it names none ("Mechanical"). */
export function zonesOf(damage: string): Zone[] {
  const t = damage.toLowerCase();
  if (/all over|roll ?over|hail|flood|water|total burn|^burn$|^fire$/.test(t)) return ['all'];
  const side = /\bleft\b|driver/.test(t) ? 'left' : /\bright\b|passenger/.test(t) ? 'right' : '';
  const end = /\bfront\b/.test(t) ? 'front' : /\brear\b|\bback\b/.test(t) ? 'rear' : '';
  if (end && side) return [`${end}-${side}` as Zone];
  if (end) return [end];
  if (side) return [side];
  if (/\bsides?\b/.test(t)) return ['left', 'right'];
  if (/\broof\b|\btop\b/.test(t)) return ['roof'];
  return [];
}

// ---------- The report ----------

export type CheckId = 'title' | 'salvage' | 'accidents' | 'odometer' | 'theft' | 'liens' | 'auctions' | 'recalls';
export interface Check {
  id: CheckId;
  label: string;
  tone: Tone;
  /** Same words as the web report's status pills. */
  status: string;
  /** Why a section is empty, or what to do about it. */
  notes: string[];
}

export interface Finding {
  /** Counted by the provider, but not sent in full. */
  gap?: boolean;
  tone: 'bad' | 'warn';
  title: string;
  detail: string;
  to: CheckId;
}

export interface Event {
  day: Day;
  title: string;
  detail: string;
  miles: string;
  place: string;
  tone: Tone;
  to?: CheckId;
}

export interface Reading {
  date: string;
  day: Day | null;
  miles: number | undefined;
  text: string;
  source: string;
  estimate: boolean;
  /** Lower than an earlier reading. */
  drop: boolean;
  /** The record has nothing beyond date, mileage and source. */
  plain: boolean;
}

/** A damaged area named in an accident or auction record. */
export interface Damage {
  text: string;
  zones: Zone[];
  from: string;
}

/** Something to do before buying: bold words, then the rest. */
export interface Step {
  lead: string;
  text: string;
}

export interface ReportModel {
  name: string;
  testMode: boolean;
  counts: RecordCounts | null;
  brands: Rec[];
  titles: unknown[];
  issues: Rec[];
  salvage: unknown[];
  accidents: unknown[];
  odometer: unknown[];
  liens: unknown[];
  auctions: unknown[];
  recalls: unknown[];
  readings: Reading[];
  /** The reading to show as the car's mileage. */
  latest: Reading | undefined;
  checks: Check[];
  findings: Finding[];
  damage: Damage[];
  events: Event[];
  /** Records that carry no date, so they are not in the dated history. */
  undated: number;
  /** Plain odometer readings left out of a very long history (they are in their own section). */
  readingsLeftOut: number;
  /** The readings contradict each other, or the provider flagged them. */
  mileageDoubt: boolean;
  overall: 'bad' | 'warn' | 'ok';
}

/** Above this many dated events, plain odometer readings stay in their own section. */
const MAX_EVENTS = 40;

const TONE_RANK: Record<Tone, number> = { none: 0, info: 0, ok: 1, warn: 2, bad: 3 };
export const worse = (a: Tone, b: Tone): boolean => TONE_RANK[a] > TONE_RANK[b];

/** The provider's risk tier as a color. */
export function tierTone(tier: unknown): 'bad' | 'warn' | 'ok' | 'none' {
  const t = str(tier).toLowerCase();
  if (/high|severe|critical/.test(t)) return 'bad';
  if (/medium|moderate|elevated/.test(t)) return 'warn';
  return /low|minimal/.test(t) ? 'ok' : 'none';
}

const plural = (n: number, w: string) => countText(n, w, `${w}s`);
/** For a section the test key never sends and doesn't count: no "none found" claim. */
const NOT_IN_TEST = 'Not in test data';
const NOT_IN_TEST_NOTE = "The data provider's test mode doesn't send this section.";

function readingsOf(odometer: unknown[]): Reading[] {
  const out = odometer.map((r): Reading => {
    const fields = recordFields(r);
    const used = [find(fields, /date|when/i), find(fields, /mileage|odometer|miles|reading/i), find(fields, /source|type|by|from/i)];
    const [when, value, source] = used.map((f) => f?.value ?? '');
    return {
      date: dateText(when), day: parseDay(when), miles: parseMiles(value), text: mileageText(value), source,
      estimate: /estimat/i.test(`${when} ${source}`), drop: false, plain: fields.every((f) => used.includes(f)),
    };
  });
  // A reading of 0 or 1 usually means "not recorded", so it never counts as a drop.
  let top = 0;
  for (const r of out.filter((x) => x.day && !x.estimate && (x.miles ?? 0) > 1).sort((a, b) => dayNumber(a.day!) - dayNumber(b.day!))) {
    r.drop = r.miles! < top;
    top = Math.max(top, r.miles!);
  }
  return out;
}

export function reportModel(report: FullReport): ReportModel {
  const th = rec(report.titleHistory);
  const brands = (list(report.titleBrands).length ? list(report.titleBrands) : list(th.brands)).map((b) => (typeof b === 'string' ? { brand: b } : rec(b)));
  const titles = list(th.history);
  const issues = list(th.issues).map(rec);
  const salvage = list(report.salvageTotalLoss);
  const accidents = list(report.accidents);
  const odometer = list(report.odometer);
  const liens = list(report.liensLoans);
  const auctions = list(report.auctionSales);
  const recalls = list(report.recalls);
  // The provider's counts as whole numbers; anything else counts as none.
  const whole = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0);
  const rf: Partial<Record<keyof RecordCounts, unknown>> | null = report.recordsFound && typeof report.recordsFound === 'object' ? report.recordsFound : null;
  const counts: RecordCounts | null = rf && {
    titleRecords: whole(rf.titleRecords), accidentOrDamage: whole(rf.accidentOrDamage), odometerReadings: whole(rf.odometerReadings),
    auctionRecords: whole(rf.auctionRecords), recalls: whole(rf.recalls), photos: whole(rf.photos),
  };
  const testMode = report.testMode === true;
  const risk = rec(report.riskProfile);
  const factor = (key: string) => list(risk.factors).map(rec).find((f) => f.key === key);

  const readings = readingsOf(odometer);
  const dated = readings.filter((r) => r.day && !r.estimate && r.miles !== undefined).sort((a, b) => dayNumber(b.day!) - dayNumber(a.day!));
  const latest = readings.find((r) => /latest/i.test(r.date) && r.text) ?? dated[0] ?? readings.find((r) => r.text);
  const drop = readings.some((r) => r.drop);
  const odometerFlag = factor('odometer')?.bad === true;

  // ── The eight checks: same rules and words as the web report ──
  const gap = (n: number | undefined, one: string, many: string) =>
    n && n > 0 ? { status: `${thousands(n)} counted`, note: missingDetailsNote(n, one, many, testMode, SUPPORT_EMAIL) } : null;
  const check = (id: CheckId, label: string, tone: Tone, status: string, ...notes: (string | null | undefined)[]): Check => ({
    id, label, tone, status, notes: notes.filter((x): x is string => !!x),
  });

  const titleGap = !brands.length && !titles.length ? gap(counts?.titleRecords, 'title record', 'title records') : null;
  const accidentGap = !accidents.length ? gap(counts?.accidentOrDamage, 'accident/damage record', 'accident/damage records') : null;
  const odometerGap = !odometer.length ? gap(counts?.odometerReadings, 'odometer reading', 'odometer readings') : null;
  const auctionGap = !auctions.length ? gap(counts?.auctionRecords, 'auction record', 'auction records') : null;
  const recallGap = !recalls.length ? gap(counts?.recalls, 'recall', 'recalls') : null;
  const damageNote = accidents.length ? null : damageElsewhereNote({ brands, salvage, auctions });
  const theft = rec(report.theft);
  const hasTheft = !!str(theft.status);
  const damaged = auctions.map((a) => ({ a, damage: damageOf(a) })).filter((x) => x.damage.length);
  const damage = [...accidents, ...auctions].flatMap((r, i) => {
    const f = recordFields(r);
    const when = dateField(f);
    const house = find(f, /^auction$/i);
    const from = [i < accidents.length ? 'Accident record' : house ? `${house.value} listing` : 'Auction record', when && dateText(when.value)];
    return damageOf(r).map((text): Damage => ({ text, zones: zonesOf(text), from: from.filter(Boolean).join(', ') }));
  });

  const checks: Check[] = [
    brands.length
      ? check('title', 'Title & brand history', 'bad', plural(brands.length, 'brand'))
      : titles.length
        ? check('title', 'Title & brand history', 'ok', 'No brands', 'No title brands (salvage, junk, flood, rebuilt…) on record.')
        : titleGap
          ? check('title', 'Title & brand history', 'warn', titleGap.status, titleGap.note)
          : check('title', 'Title & brand history', 'none', 'No records', 'No title brands or title records found.'),
    salvage.length
      ? check('salvage', 'Salvage / total loss', 'bad', plural(salvage.length, 'record'))
      : testMode
        ? check('salvage', 'Salvage / total loss', 'none', NOT_IN_TEST, NOT_IN_TEST_NOTE)
        : check('salvage', 'Salvage / total loss', 'ok', 'None reported', 'No junk, salvage or insurer total-loss records found.'),
    accidents.length
      ? check('accidents', 'Accident history', 'bad', plural(accidents.length, 'record'))
      : accidentGap
        ? check('accidents', 'Accident history', 'warn', accidentGap.status, accidentGap.note, damageNote)
        : damageNote
          ? check('accidents', 'Accident history', 'warn', 'None listed', damageNote)
          : check('accidents', 'Accident history', 'ok', 'No accidents reported', 'No accident or damage records found.'),
    odometer.length
      ? check('odometer', 'Odometer readings', drop || odometerFlag ? 'warn' : 'info', latest?.text || plural(odometer.length, 'reading'))
      : odometerGap
        ? check('odometer', 'Odometer readings', 'warn', odometerGap.status, odometerGap.note)
        : check('odometer', 'Odometer readings', 'none', 'No readings', 'No odometer records found.'),
    hasTheft
      ? check('theft', 'Theft records', theft.flagged === true ? 'bad' : 'ok', theft.flagged === true ? 'Record found' : 'None found', str(theft.status))
      : check('theft', 'Theft records', 'none', 'Not available', 'Theft check not available for this VIN. Use the free NICB VINCheck as an extra screen.'),
    liens.length
      ? check('liens', 'Liens & loans', 'bad', plural(liens.length, 'record'))
      : testMode
        ? check('liens', 'Liens & loans', 'none', NOT_IN_TEST, NOT_IN_TEST_NOTE)
        : check('liens', 'Liens & loans', 'ok', 'None found', 'No open lien records found in the checked databases.'),
    auctions.length
      ? check('auctions', 'Auction & sale history', damaged.length ? 'warn' : 'info', plural(auctions.length, 'record'))
      : auctionGap
        ? check('auctions', 'Auction & sale history', 'warn', auctionGap.status, auctionGap.note)
        : check('auctions', 'Auction & sale history', 'none', 'No sales on record', 'No auction or sale records found.'),
    recalls.length
      ? check('recalls', 'Safety recalls', 'warn', plural(recalls.length, 'recall'))
      : recallGap
        ? check('recalls', 'Safety recalls', 'warn', recallGap.status, recallGap.note)
        : check('recalls', 'Safety recalls', 'ok', 'No recalls reported', 'No recall records found. Confirm open recalls for this VIN free at nhtsa.gov/recalls.'),
  ];

  // ── Findings for the first page, worst first ──
  const findings: Finding[] = [];
  const add = (tone: 'bad' | 'warn', to: CheckId, title: string, ...detail: (string | undefined)[]) =>
    findings.push({ tone, to, title, detail: detail.filter(Boolean).join(' · ') });
  brands.slice(0, 2).forEach((b) => add('bad', 'title', `Title brand: ${brandName(b)}`, properName(b.appliedBy), dateText(b.applied ?? b.date), str(b.status) && `Status: ${str(b.status).toLowerCase()}`));
  if (brands.length > 2) add('bad', 'title', `${brands.length - 2} more title ${brands.length === 3 ? 'brand' : 'brands'}`, brands.slice(2).map(brandName).join(', '));
  const firstOf = (records: unknown[]) => {
    const f = recordFields(records[0]);
    const when = dateField(f);
    const who = find(f, /\bname\b|lender|lien ?holder|insurer|company/i, (v) => v.length <= 60);
    return [who?.value, placeOf(f), when && dateText(when.value)];
  };
  if (salvage.length) add('bad', 'salvage', `${salvage.length} junk, salvage or total-loss ${salvage.length === 1 ? 'record' : 'records'}`, ...firstOf(salvage));
  if (accidents.length) {
    const f = recordFields(accidents[0]);
    const when = dateField(f);
    add('bad', 'accidents', plural(accidents.length, 'accident or damage record'), when && dateText(when.value), describe(f, [when], 2));
  }
  if (theft.flagged === true) add('bad', 'theft', 'Theft check flagged this VIN', str(theft.status));
  if (liens.length) add('bad', 'liens', `${plural(liens.length, 'lien record')} on file`, ...firstOf(liens));
  if (damaged.length) {
    const f = recordFields(damaged[0].a);
    const when = dateField(f);
    add('warn', 'auctions', `Damage listed at auction: ${damaged[0].damage.join(', ').toLowerCase()}`, find(f, /^auction$/i)?.value, when && dateText(when.value), damaged.length > 1 ? `${damaged.length} listings with damage` : undefined);
  }
  if (drop) add('warn', 'odometer', 'A later odometer reading is lower than an earlier one', 'Ask the seller to explain it and show service records');
  else if (odometerFlag) add('warn', 'odometer', 'Odometer readings need a closer look', tidy(factor('odometer')?.detail));
  if (recalls.length) add('warn', 'recalls', plural(recalls.length, 'safety recall'), 'Check free at nhtsa.gov/recalls whether each one is still open for this VIN');
  for (const [g, to] of [[titleGap, 'title'], [accidentGap, 'accidents'], [odometerGap, 'odometer'], [auctionGap, 'auctions'], [recallGap, 'recalls']] as const) {
    if (!g || testMode) continue;
    add('warn', to, `${checks.find((c) => c.id === to)!.label}: ${g.status}`, 'Details were not included in this report');
    findings[findings.length - 1].gap = true;
  }
  const overall = findings.some((f) => f.tone === 'bad') ? 'bad' : findings.length ? 'warn' : 'ok';

  // ── Everything with a date, oldest first ──
  const events: Event[] = [];
  let undated = 0;
  const event = (e: Omit<Event, 'day'>, when: unknown) => {
    const day = parseDay(when);
    if (day) events.push({ ...e, day });
    else undated += 1;
  };
  const titleKeys = new Set<string>();
  for (const t of titles) {
    const f = recordFields(t);
    const when = dateField(f);
    const miles = find(f, /mileage|odometer|miles/i);
    const kind = find(f, /type|status|document/i);
    const day = parseDay(when?.value);
    if (day && miles) titleKeys.add(`${dayNumber(day)}|${parseMiles(miles.value)}`);
    event({ title: kind ? sentence(kind.value) : 'Title record', detail: describe(f, [when, miles, kind]), miles: mileageText(miles?.value), place: placeOf(f), tone: 'info', to: 'title' }, when?.value);
  }
  for (const b of brands) {
    event({ title: `Title brand: ${brandName(b)}`, detail: str(b.status) && `Status: ${str(b.status).toLowerCase()}`, miles: '', place: properName(b.appliedBy), tone: 'bad', to: 'title' }, b.applied ?? b.date);
  }
  for (const s of salvage) {
    const f = recordFields(s);
    const when = dateField(f);
    const who = find(f, /name|insurer|company/i);
    const fate = find(f, /disposition/i);
    event({
      title: 'Junk, salvage or total-loss record',
      detail: [who?.value, fate && `Disposition: ${fate.value.toLowerCase()}`].filter(Boolean).join(' · ') || describe(f, [when]),
      miles: mileageText(find(f, /mileage|odometer/i)?.value), place: placeOf(f), tone: 'bad', to: 'salvage',
    }, when?.value);
  }
  for (const a of accidents) {
    const f = recordFields(a);
    const when = dateField(f);
    const miles = find(f, /mileage|odometer/i);
    event({ title: 'Accident or damage record', detail: describe(f, [when, miles]), miles: mileageText(miles?.value), place: placeOf(f), tone: 'bad', to: 'accidents' }, when?.value);
  }
  for (const a of auctions) {
    const f = recordFields(a);
    const when = dateField(f);
    const miles = find(f, /mileage|odometer/i);
    const house = find(f, /^auction$/i);
    const damage = damageOf(a);
    const lot = find(f, /^lot/i);
    event({
      title: house ? `Auction: ${house.value}` : 'Auction or sale record',
      detail: house
        ? [damage.length ? `Damage listed: ${damage.join(', ').toLowerCase()}` : '', lot && `Lot ${lot.value}`].filter(Boolean).join(' · ')
        : describe(f, [when, miles]),
      miles: mileageText(miles?.value), place: placeOf(f), tone: damage.length ? 'warn' : 'info', to: 'auctions',
    }, when?.value);
  }
  for (const l of liens) {
    const f = recordFields(l);
    const when = dateField(f);
    event({ title: 'Lien record', detail: describe(f, [when]), miles: '', place: placeOf(f), tone: 'bad', to: 'liens' }, when?.value);
  }
  for (const r of readings) {
    // A title record and its odometer reading are one event; "Latest" and estimates have no date.
    if (r.day && !r.estimate && !titleKeys.has(`${dayNumber(r.day)}|${r.miles}`)) {
      events.push({ day: r.day, title: 'Odometer reading', detail: r.source, miles: r.text, place: '', tone: r.drop ? 'warn' : 'info', to: 'odometer' });
    }
  }
  events.sort((a, b) => dayNumber(a.day) - dayNumber(b.day));
  const key = events.length > MAX_EVENTS ? events.filter((e) => e.to !== 'odometer' || e.tone !== 'info') : events;

  return {
    name: vehicleName(report), testMode, counts, brands, titles, issues, salvage, accidents, odometer, liens, auctions, recalls,
    readings, latest, checks, findings, damage, events: key, undated, readingsLeftOut: events.length - key.length,
    mileageDoubt: drop || odometerFlag, overall,
  };
}

/** What to do before buying, from what the report found. General advice only: no prices,
 *  no state rules, nothing the report doesn't support. */
export function buyerSteps(m: ReportModel): Step[] {
  const steps: Step[] = [];
  const add = (lead: string, text: string) => steps.push({ lead, text });
  if (m.checks.some((c) => c.id === 'theft' && c.tone === 'bad')) {
    add('Clear up the theft record first.', "Give the VIN to your local police, and don't pay before they confirm the vehicle is clear.");
  }
  add('Compare the VIN.', "The VIN on the dashboard, on the driver's door jamb and on the title should all match this report.");
  add('See the title itself.', "The name on it should match the seller's photo ID.");
  if (m.brands.length || m.salvage.length) {
    add('Ask what happened.', 'Ask for photos from before the repair, repair invoices and the paperwork behind the title brand or salvage record.');
    add('Call your insurer before you buy.', 'Ask whether it will cover this vehicle, and for how much.');
  }
  if (m.accidents.length || m.damage.length) {
    const spots = [...new Set(m.damage.map((d) => d.text.toLowerCase()))].slice(0, 3).join(', ');
    add('Have the body checked.', `Ask a body shop to look for old repairs and hidden damage${spots ? ` (on record: ${spots})` : ''}.`);
  }
  if (m.liens.length) add('Get the lien released.', 'Ask for written proof from the lender that the loan is paid off before you hand over money.');
  if (m.mileageDoubt) {
    add('Check the mileage.', 'Compare service records and the wear on the seat, pedals and steering wheel with the readings in this report.');
  }
  add('Get an independent inspection.', 'Have a mechanic you choose, not the seller, check the vehicle on a lift before you pay.');
  add('Look up open recalls.', 'Enter the VIN at nhtsa.gov/recalls. It is free and shows recalls that still need a repair.');
  add('Run a free theft screen.', 'NICB VINCheck (nicb.org/vincheck) shows unrecovered thefts and salvage reported by participating insurers.');
  return steps;
}

export const brandName = (b: Rec): string => str(b.brand) || find(recordFields(b), /brand|title|name/i)?.value || 'Branded title record';

/** "Historical Title" → "Historical title" (codes and names in capitals stay). */
const sentence = (t: string) => t.replace(/ ([A-Z])(?=[a-z])/g, (_m, c: string) => ` ${c.toLowerCase()}`);
