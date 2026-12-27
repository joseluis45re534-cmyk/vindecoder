// What the records of a vehicle history report mean: the twelve checks, the findings for the
// first page, the dated history, the mileage, the warranty and what to do before buying. The
// web report (src/components/report/history/HistoryReport.tsx) and the PDF (src/lib/history-pdf.ts)
// both print from here, so they always say the same. Pure: no requests, no drawing.
//
// It says only what the records contain:
// - A part that was not supplied is "not available", never "none found".
// - The data has no list of accidents, so nothing here says that a vehicle had none.
// - A value is printed as it was reported, also when two records disagree. The report then says
//   that they disagree.

import { dateText, dayNumber, dayText, parseDay, zonesOf, type Day, type Tone, type Zone } from '@/lib/pdf/report-model';
import { countText, outcomeOf, thousands, together } from '@/lib/report-format';
import { SUPPORT_EMAIL } from '@/lib/site';
import { US_STATES } from '@/lib/us-states';
import type {
  AuctionRecord, BrandRecord, Field, HistoryPart, InspectionRecord, ListingRecord, MarketValues, OdometerRecord, OwnerRecord, SalvageRecord, TitleEntry, TitleRecord, VehicleHistory,
  WarrantyRecord,
} from '@/lib/vehicle-history';

export type { Day, Tone, Zone } from '@/lib/pdf/report-model';
export { dateText, dayText } from '@/lib/pdf/report-model';

// ---------- Sections ----------

export type CheckId =
  | 'title' | 'salvage' | 'damage' | 'theft' | 'odometer' | 'liens' | 'recalls' | 'inspections' | 'owners' | 'sales' | 'warranty' | 'value';
export type SectionId = CheckId | 'timeline' | 'photos' | 'checked' | 'specs' | 'grade' | 'steps' | 'terms' | 'about' | `other-${number}`;

export interface Section {
  id: SectionId;
  title: string;
  about: string;
  /** What stands beside the heading: "3 brands". */
  status: string;
  tone: Tone;
}

const SECTION: Record<Exclude<SectionId, `other-${number}`>, [title: string, about: string]> = {
  timeline: ['History in date order', 'Records with a date, oldest first.'],
  title: ['Title and brand history', 'Titles and title brands that states reported to NMVTIS.'],
  salvage: ['Total loss, junk and salvage', 'Reported to NMVTIS by insurers and by junk and salvage businesses.'],
  damage: ['Damage on record', 'Damage named in auction listings and title brands.'],
  sales: ['Auctions and sales', 'Salvage-auction listings and other offers for sale.'],
  photos: ['Photos', 'Taken for the auction listings.'],
  owners: ['Owners', 'From title and registration records. Owners are not named.'],
  odometer: ['Mileage', 'Mileage on record from titles, inspections and auctions.'],
  theft: ['Theft records', 'From the National Vehicle Service (NVS).'],
  liens: ['Liens and impounds', 'Loans, impounds and title entries with a lien, past and present.'],
  inspections: ['Emission and safety inspections', 'Not every state reports its inspections.'],
  recalls: ['Safety recalls', 'NHTSA recall campaigns for this make, model and year.'],
  checked: ['Also checked', 'Parts of this report without a record, and why.'],
  value: ['Market value', 'Black Book values by condition.'],
  warranty: ['Factory warranty', 'The manufacturer’s original limits.'],
  specs: ['Vehicle details', 'Decoded from the VIN.'],
  grade: ['Vehicle grade', 'How our data provider’s model rates the records in this report.'],
  steps: ['Before you buy', 'What to do next, based on this report.'],
  terms: ['Terms in this report', 'What the words on these pages mean.'],
  about: ['About this report', ''],
};
const ORDER = [
  'timeline', 'title', 'salvage', 'damage', 'sales', 'photos', 'owners', 'odometer', 'theft', 'liens', 'inspections', 'recalls', 'checked',
  'value', 'warranty', 'specs', 'grade',
] as const;

export interface Check {
  id: CheckId;
  label: string;
  tone: Tone;
  /** "3 brands", "None found", "50,695 mi" */
  status: string;
  /** Why there is nothing to show, or what to keep in mind. */
  note: string;
  /** The section with its records, or the list of checks without any. */
  to: SectionId;
}
const LABEL: Record<CheckId, string> = {
  title: 'Title brands', salvage: 'Total loss & salvage', damage: 'Damage on record', theft: 'Theft', odometer: 'Mileage', liens: 'Liens & impounds',
  recalls: 'Safety recalls', inspections: 'Inspections', owners: 'Owners', sales: 'Auctions & sales', warranty: 'Factory warranty',
  value: 'Retail value',
};

export interface Finding {
  tone: 'bad' | 'warn';
  title: string;
  detail: string;
  to: CheckId;
  /** The title brand it is about, as its place in the list of brands. */
  brand?: number;
  /** Good to know, but nothing to clear up with the seller. */
  minor?: true;
}

export interface TimelineEvent {
  day: Day;
  title: string;
  detail: string;
  miles: string;
  place: string;
  tone: Tone;
  to: SectionId;
}

export interface MileagePoint extends OdometerRecord {
  day: Day | null;
  /** The reading in miles, also when it was sent in kilometres. */
  n: number | undefined;
  /** drop = lower than an earlier reading; repeat = an old mileage sent again with a later title. */
  flag: '' | 'drop' | 'repeat';
  note: string;
}

export interface DamageItem {
  text: string;
  zones: Zone[];
  /** "Copart listing, Jun 13, 2022" */
  from: string;
}

export interface WarrantyRow extends WarrantyRecord {
  /** Past its time or mileage limit, going by the records in this report. */
  ended: boolean;
  /** "Time limit passed in May 2025" */
  state: string;
}

/** Something to do before buying: bold words, then the rest. */
export interface Step {
  lead: string;
  text: string;
}

export interface HistoryModel {
  h: VehicleHistory;
  /** "2022 Ford Mustang Ecoboost Coupe" */
  name: string;
  /** The vehicle in short, most useful first. */
  facts: Field[];
  verdict: { tone: 'bad' | 'warn' | 'ok'; title: string; text: string };
  checks: Check[];
  findings: Finding[];
  /** The sections with something to show, in order, without the three at the end. */
  sections: Section[];
  /** "Before you buy", "Terms in this report" and "About this report". */
  closing: Section[];
  events: TimelineEvent[];
  /** Records without a date: they are only in their own sections. */
  undated: number;
  /** Plain mileage readings left out of a very long history. */
  readingsLeftOut: number;
  /** The newest title, also when only a motor vehicle department's own entry has it. */
  newest: { state: string; date: string } | undefined;
  mileage: MileagePoint[];
  /** The reading to show as the vehicle's mileage. */
  latest: MileagePoint | undefined;
  /** "About 13,500 mi" a year between the first and the last reading; '' when it can't be said. */
  perYear: string;
  /** The time it was worked out for: "Feb 2019 to Jul 2023". */
  perYearSpan: string;
  damage: DamageItem[];
  photos: number;
  warranty: WarrantyRow[];
  grade: { letter: string; word: string; score: number | undefined; tone: Tone } | null;
  /** What a reader has to know about a section's records, printed under them. */
  notes: Partial<Record<SectionId, string[]>>;
  steps: Step[];
}

// ---------- Small helpers ----------

const plural = (n: number, w: string) => countText(n, w, `${w}s`);
export const usd = (n: number | undefined): string => (n === undefined ? '' : `$${thousands(n)}`);
export const milesOf = (n: number | undefined): string => (n === undefined ? '' : `${thousands(n)} mi`);
const line = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' · ');
const comma = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(', ');
const lower = (t: string) => (/^[A-Z]{2}/.test(t) ? t : t && t[0].toLowerCase() + t.slice(1)); // "VIN verified" stays
/** "a, b and c" */
const listed = (all: string[]) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`);
const field = (label: string, value: string | false | undefined): Field[] => (value ? [{ label, value }] : []);
const monthsLater = (d: Day, months: number): Day => {
  const m = d.m - 1 + months;
  return { y: d.y + Math.floor(m / 12), m: (m % 12) + 1, d: d.d };
};
const monthText = (d: Day) => dayText({ ...d, d: 0 });
/** The day of the records, or the first and the last when they are from more than one. */
const spanText = (dates: string[]): string => {
  const days = dates.map((t) => parseDay(t)).filter((d): d is Day => !!d).sort((a, b) => dayNumber(a) - dayNumber(b));
  if (!days.length) return dateText(dates.find(Boolean));
  const [from, to] = [dayText(days[0]), dayText(days[days.length - 1])];
  return from === to ? from : `${from} to ${to}`;
};
/** Every name once: "a", "a and b" or "a, b and 3 more" */
const namesOf = (all: string[]): string => {
  const names = [...new Set(all.filter(Boolean))];
  return names.length > 2 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : listed(names);
};

/** Brands that keep a vehicle off the road for good, by NMVTIS's own definitions. */
const OFF_ROAD = new Set(['07', '08', '35', '53', '56', '91']);
/** Brands for a total loss or for salvage, also when the vehicle has been rebuilt since. */
const SALVAGE = new Set(['07', '08', '09', '11', '15', '16', '31', '32', '35', '36', '38', '49', '50', '52', '53', '56', '91']);
/** Brands that name what happened to the vehicle. Water, fire and hail reach all of it. */
const DAMAGE: Record<string, Zone[]> = { '01': ['all'], '02': ['all'], '03': ['all'], '04': ['all'], '05': [], '14': [], '51': [] };
const MILEAGE_BAD = new Set(['69', '70', '72', '73', '76']);
const THEFT = new Set(['36', '49']);
/** What an auction lists as damage without meaning any. */
const NOT_DAMAGE = /^(?:repossession|repo|none|no damage|normal wear.*|unknown|default|n\/?a)$/i;
/** Words in a department's entry that a buyer has to know about, brand or not. */
const ENTRY_TELLS = /salvage|junk|total loss|rebuilt|reconstruct|dismantl|destruct|flood|stolen|theft|lemon|buy ?back|reposses|abandon|taxi|police/i;
/** What an entry and a title brand can both say. */
const SAME = [/salvage|total loss/i, /junk|dismantl|destruct/i, /rebuilt|reconstruct/i, /flood/i, /lemon|buy ?back/i, /taxi/i, /police/i];
const branded = (words: string, brands: BrandRecord[]): boolean => brands.some((b) => SAME.some((w) => w.test(words) && w.test(`${b.name} ${b.about}`)));
/** Whether an entry has to stand out: it says something about the past, or that an insurer took the vehicle over. */
const tells = (events: string[]): boolean => events.some((e) => /insurance company/i.test(e) || ENTRY_TELLS.test(e));
const WORKED = /rental|fleet|taxi|police|government|commercial|livery|delivery|ride/i;

/** What the vehicle was used as, by the word the records use. */
const USED_AS: [word: RegExp, as: string][] = [
  [/rental/i, 'a rental vehicle'], [/taxi/i, 'a taxi'], [/ride/i, 'a rideshare vehicle'], [/police/i, 'a police vehicle'], [/fleet/i, 'a fleet vehicle'],
  [/government/i, 'a government vehicle'], [/commercial/i, 'a commercial vehicle'], [/\blivery/i, 'a livery vehicle'], [/delivery/i, 'a delivery vehicle'],
];
/** Brands with the gravest first: off the road for good, then salvage, then the rest. */
const byWeight = (brands: BrandRecord[]): BrandRecord[] => {
  const weight = (b: BrandRecord) => (OFF_ROAD.has(b.code) ? 0 : b.tone === 'warn' ? 3 : SALVAGE.has(b.code) || b.code in DAMAGE ? 1 : 2);
  return [...brands].sort((a, b) => weight(a) - weight(b));
};

const STATE_OF: Record<string, string> = Object.fromEntries(US_STATES.map((s) => [s.abbr, s.name]));
/** "Raleigh, NC" → "North Carolina" */
const stateName = (place: string) => STATE_OF[place.slice(-2)] ?? place;

/** Inspections of a kind (safety, emission) whose last result on record is "failed". One that
 *  failed and passed later, even in the same visit, is passed. */
function stillFailed(list: InspectionRecord[]): { text: string; at: InspectionRecord }[] {
  const last = new Map<string, { text: string; at: InspectionRecord }>();
  const kind = (text: string) =>
    /safety/i.test(text) ? 'safety' : /emission|smog/i.test(text) ? 'emission' : text.toLowerCase().replace(/\b(?:no|not|did|pass(?:ed)?|fail(?:ed)?|reject(?:ed)?)\b/g, '').replace(/\s+/g, ' ').trim();
  for (const at of list) {
    for (const text of at.results) {
      if (outcomeOf(text)) last.set(kind(text), { text, at });
    }
  }
  return [...last.values()].filter((x) => outcomeOf(x.text) === 'failed');
}

/** The areas a damage description names. Two in one ("Front & rear") are both marked. */
function areasOf(text: string): Zone[] {
  return [...new Set(text.split(/\s*(?:&|\/|,|\band\b)\s*/i).flatMap((t) => zonesOf(t)))];
}

// ---------- The fields of a record, for both the web report and the PDF ----------

/** What a sale status means. Copart's own definitions (help.copart.com, read 26 Dec 2026). */
export const SALE_STATUS: Record<string, string> = {
  'On minimum bid': 'The seller had set a minimum price.',
  'Pure sale': 'There was no minimum price, so the highest bidder gets the vehicle.',
};
export const auctionTitle = (a: AuctionRecord): string => comma(a.house, a.lot && `lot ${a.lot}`);
export const auctionFields = (a: AuctionRecord): Field[] => [
  ...field('Listed for sale', a.listed !== a.date && dateText(a.listed)),
  ...field(a.listed !== a.date || a.price ? 'Sale date' : 'Listed for sale', dateText(a.date)),
  ...field('Location', a.place),
  ...field('Seller', a.seller),
  ...field('Damage listed', a.damage.join(', ')),
  ...field('Condition', a.condition),
  ...field('Mileage', a.miles === undefined ? a.mileageStatus && `Not given, listed as “${lower(a.mileageStatus)}”` : comma(milesOf(a.miles), lower(a.mileageStatus))),
  ...field('Sale status', a.status),
  ...field('Sale price', usd(a.price)),
  ...field('Recommended bid', usd(a.recommendedBid)),
  ...field('Actual cash value', usd(a.cashValue)),
  ...field('Repair cost estimate', usd(a.repairCost)),
  ...field('Title document', comma(a.document, a.documentState)),
  ...field('Color', a.color),
  ...field('Engine and drive', a.engine ?? ''),
];
export const SALVAGE_KIND: Record<SalvageRecord['kind'], string> = { 'total-loss': 'Insurer total loss', 'junk-salvage': 'Junk or salvage record' };
export const salvageFields = (r: SalvageRecord): Field[] => [
  ...field('Type of record', SALVAGE_KIND[r.kind]),
  ...field('Date', dateText(r.date)),
  ...field('Office of the business', comma(r.city, r.state)),
  ...field('Disposition', r.disposition),
  ...field('For export', r.forExport),
  ...field('Phone', r.phone),
  ...field('Email', r.email),
];
export const brandFields = (b: BrandRecord): Field[] => [
  ...field('Date', dateText(b.date)), ...field('Reported by', b.by), ...field('NMVTIS code', b.code), ...field('Status', b.status),
];
/** What stands beside NMVTIS's current title. A department's own entry can be newer. */
export const titleNote = (m: Pick<HistoryModel, 'newest'>, t: TitleRecord): string =>
  !t.current ? '' : m.newest?.date === t.date ? 'Newest title on record' : 'Newest title reported to NMVTIS';
/** A state's brand about the mileage: the mileage section names it too. */
export const isMileageBrand = (b: BrandRecord): boolean => b.code === '77' || /^odometer/i.test(b.name);
/** Whether a record is from the time when the vehicle was new. */
const isNew = (day: Day, h: VehicleHistory): boolean => day.y <= Number(h.vehicle.year) + 1;
/** The readings a mileage chart can show, oldest first. A 0 or 1 usually means that nobody wrote the mileage down: only the first
 *  one of a new vehicle counts. */
export const chartPoints = ({ mileage, h }: Pick<HistoryModel, 'mileage' | 'h'>): (MileagePoint & { day: Day; miles: number })[] =>
  mileage
    .filter((p): p is MileagePoint & { day: Day; miles: number } => !!p.day && p.miles !== undefined && !p.doubtful)
    .filter((p, i) => p.miles > 1 || (!i && isNew(p.day, h)));
/** The line under a mileage chart that can't show every record. */
export const offChart = (n: number): string =>
  `${countText(n, 'record is', 'records are')} only in the table: without a date or a mileage in miles, marked as possibly wrong, or with a 0 or 1, which usually means that nobody wrote the mileage down.`;
/** A brand's name inside a sentence: "Odometer: not actual mileage" → "odometer not actual mileage". */
export const brandText = (b: BrandRecord): string => b.name.replace(/^Odometer: /, 'odometer ');
/** What a department's entry adds to "Title issued": "Title issued or updated (lien reported)" → "Lien reported". */
const entryText = (events: string[]): string =>
  events
    .map((e) => e.replace(/^title issued or updated\s*/i, '').replace(/^\((.+)\)$/, '$1'))
    .filter(Boolean)
    .map((e, i) => (i ? lower(e) : e[0].toUpperCase() + e.slice(1)))
    .join(', ');
export const listingText = (l: ListingRecord): string => comma(l.what, l.item && `item ${l.item}`);
/** "May 2013 to Feb 2020", "Since May 2022" */
export const ownerPeriod = (o: OwnerRecord): string =>
  o.from ? (o.to ? `${dateText(o.from)} to ${dateText(o.to)}` : `${o.current ? 'Since ' : ''}${dateText(o.from)}`) : o.to ? `Until ${dateText(o.to)}` : 'Not reported';
/** The owner whom the records name last may have sold the vehicle since: an insurer or an auction can have had it. */
export const OWNER_CURRENT = 'Listed as current';
export const ownerTime = (o: OwnerRecord): string => o.length || (o.current ? 'No end on record' : '');
/** A recall for parts sold separately, not for the vehicle as it was built. NHTSA gives equipment recalls an E in their number. */
export const isAftermarketRecall = (r: { campaign: string; notes: string; summary: string }): boolean =>
  /^\d\dE/i.test(r.campaign) || /only pertains to[^.]*(?:aftermarket|replacement equipment)/i.test(r.notes) || /only pertains to[^.]*aftermarket/i.test(r.summary);

// ---------- Mileage ----------

function mileageOf(h: VehicleHistory): MileagePoint[] {
  let top = 0;
  const seen = new Set<number>();
  let before: number | undefined;
  return h.odometer.map((r): MileagePoint => {
    const n = r.miles ?? r.approx;
    const point: MileagePoint = { ...r, day: parseDay(r.date), n, flag: '', note: '' };
    // A reading of 0 or 1 usually means that no mileage was recorded.
    if (!point.day || n === undefined || n < 2 || r.doubtful) {
      before = undefined;
      return r.doubtful ? { ...point, note: 'Marked as possibly wrong by the source.' } : point;
    }
    if (n < top) {
      // Only a title carries the mileage of the title before it. The same from an auction or an inspection was read off the vehicle.
      if (seen.has(n) && /^(?:title record|motor vehicle)/i.test(r.source) && !/inspect/i.test(r.event)) Object.assign(point, { flag: 'repeat', note: 'Repeats the mileage of an earlier record.' });
      // A few miles less are two records in the wrong order, not a problem.
      else if (top - n >= 100) Object.assign(point, { flag: 'drop', note: 'Lower than an earlier reading.' });
    } else if (seen.has(n)) point.note = `Same mileage as on ${n === before ? 'the record before' : 'an earlier record'}.`;
    before = n;
    top = Math.max(top, n);
    seen.add(n);
    return point;
  });
}

/** Miles a year of the average gasoline vehicle on US roads, by the EPA (epa.gov/greenvehicles/
 *  greenhouse-gas-emissions-typical-passenger-vehicle, read 27 Dec 2026). */
const TYPICAL_YEAR = 11_500;

function perYearOf(points: MileagePoint[], h: VehicleHistory): { miles: number; span: string } | null {
  // A mileage counts from the day it was first reported.
  const dated = points
    .filter((p, i) => p.day && p.n !== undefined && !p.doubtful && !p.flag && points.findIndex((x) => x.n === p.n) === i)
    .filter((p, i) => p.n! > 1 || (!i && isNew(p.day!, h))); // the same readings as in the chart
  const [first, last] = [dated[0], dated[dated.length - 1]];
  if (!first?.day || !last?.day || points.some((p) => p.flag === 'drop')) return null;
  const at = (d: Day) => d.y + (Math.max(d.m, 1) - 1) / 12 + Math.max(d.d - 1, 0) / 365;
  const years = at(last.day) - at(first.day);
  const per = (last.n! - first.n!) / years;
  return years >= 1 && per >= 100 ? { miles: Math.round(per / 100) * 100, span: `${monthText(first.day)} to ${monthText(last.day)}` } : null;
}

// ---------- Warranty and grade ----------

function warrantyOf(h: VehicleHistory, start: Day | null): WarrantyRow[] {
  const today = parseDay(h.madeOn);
  const year = Number(h.vehicle.year);
  const most = Math.max(0, ...h.odometer.filter((r) => !r.doubtful).map((r) => r.miles ?? r.approx ?? 0));
  return h.warranty.map((w): WarrantyRow => {
    const end = start && w.months ? monthsLater(start, w.months) : null;
    // Without the day of the first sale: a vehicle is sold as new until two years after its model year at the latest.
    const sure = end ?? (year && w.months ? monthsLater({ y: year + 2, m: 12, d: 31 }, w.months) : null);
    const late = !!sure && !!today && dayNumber(sure) < dayNumber(today);
    const far = !!w.miles && most > w.miles;
    const state = late
      ? end ? `Time limit passed in ${monthText(end)}` : 'Time limit passed'
      : far
        ? 'Mileage limit passed'
        : end
          ? `May run until ${monthText(end)}${w.miles ? ` or ${milesOf(w.miles)}, whichever comes first` : ''}`
          : w.months ? 'Start date not on record' : 'Time limit not reported';
    return { ...w, ended: late || far, state };
  });
}

/** Our words for the provider's letters, never softer than its own. */
const GRADE: Record<string, [word: string, tone: Tone]> = {
  A: ['Excellent', 'ok'], B: ['Good', 'ok'], C: ['Average', 'warn'], D: ['Poor', 'bad'], E: ['Very poor', 'bad'], F: ['Beyond repair', 'bad'],
};

// ---------- The report ----------

/** Above this many dated events, plain mileage readings stay in their own section. */
const MAX_EVENTS = 40;

export function historyModel(h: VehicleHistory): HistoryModel {
  const v = h.vehicle;
  const name = [v.year, v.make, v.model, v.trim].filter(Boolean).join(' ') || 'Vehicle';
  const missing = (part: HistoryPart) => h.missing.includes(part);
  const photos = h.auctions.reduce((n, a) => n + a.photos.length, 0);

  const mileage = mileageOf(h);
  const dated = mileage.filter((p) => p.day && p.n !== undefined && !p.doubtful);
  const last = (points: MileagePoint[]): MileagePoint | undefined => points[points.length - 1];
  // A 0 or 1 means that nobody wrote the mileage down.
  const latest = last(dated.filter((p) => p.flag !== 'repeat' && p.n! > 1)) ?? last(mileage.filter((p) => p.mileage && !p.doubtful && !(p.n !== undefined && p.n <= 1)));
  const drop = mileage.filter((p) => p.flag === 'drop');
  // The provider's model can know a higher mileage, given by a seller, that is in no record.
  const said = h.grade?.criteria.find((c) => c.miles);
  const most = Math.max(0, ...h.odometer.map((r) => r.miles ?? r.approx ?? 0), ...[...h.auctions, ...h.listings].map((r) => r.miles ?? 0));
  const higher = said?.miles && most > 1 && said.miles >= most + 1000 ? said : null;
  const repeat = mileage.some((p) => p.flag === 'repeat');
  const doubted = h.auctions.some((a) => /not actual|inoperable/i.test(a.mileageStatus));
  const mileageBrand = h.brands.find((b) => MILEAGE_BAD.has(b.code));
  const replaced = h.brands.some((b) => b.code === '74' || b.code === '77');
  const perYear = mileageBrand || doubted || replaced ? null : perYearOf(mileage, h);
  const wellUsed = !!perYear && perYear.miles >= TYPICAL_YEAR * 1.5;

  const offRoad = byWeight(h.brands.filter((b) => OFF_ROAD.has(b.code)));
  const salvageBrands = h.brands.filter((b) => SALVAGE.has(b.code));
  const losses = h.salvage.filter((r) => r.kind === 'total-loss');
  const yards = h.salvage.filter((r) => r.kind === 'junk-salvage');

  // ── Damage: the same words from two listings are one entry with both sources ──
  const damage: DamageItem[] = [];
  const addDamage = (text: string, zones: Zone[], from: string) => {
    const same = damage.find((d) => d.text === text);
    if (!same) damage.push({ text, zones, from });
    else if (!same.from.includes(from)) same.from += `; ${from}`;
  };
  for (const b of h.brands) if (b.code in DAMAGE) addDamage(b.name, DAMAGE[b.code], comma(`Title brand reported by ${b.by || 'a state'}`, dateText(b.date)));
  for (const a of h.auctions) for (const d of a.damage) if (!NOT_DAMAGE.test(d)) addDamage(d, areasOf(d), comma(`${a.house} listing`, dateText(a.date)));

  // ── How it was used ──
  const working = h.owners.filter((o) => WORKED.test(o.use));
  const rentalTitle = h.titleEntries.some((t) => t.events.some((e) => /rental/i.test(e)));
  const insurerTitles = h.titleEntries.filter((t) => t.events.some((e) => /insurance company/i.test(e)));
  // What else an entry can say about the past. When a state reported a brand too, that brand says it already.
  const told = h.titleEntries.flatMap((t) => t.events.filter((e) => ENTRY_TELLS.test(e)).map((e) => ({ e, t })));
  const toldTheft = told.find(({ e }) => /stolen|theft/i.test(e));
  const toldTitle = told.find(({ e }) => !/stolen|theft/i.test(e));
  // An auction can sell a vehicle with a salvage document before, or without, a brand of the state.
  const papers = salvageBrands.length ? [] : h.auctions.filter((a) => /salvage|junk|rebuil[dt]|reconstruct|destruction|non[- ]?repairable|dismantl|parts only/i.test(a.document));
  const activeTheft = h.thefts.filter((t) => t.active);
  const pastTheft = h.thefts.filter((t) => !t.active);
  const theftBrand = h.brands.find((b) => THEFT.has(b.code));
  const titleLiens = h.titleEntries.filter((t) => t.lien);
  const failedLast = stillFailed(h.inspections);
  const failed = h.inspections.filter((i) => i.failed);
  const auctionsText = h.auctions.length ? plural(h.auctions.length, 'salvage auction') : '';

  const start = firstDay(h);
  const newest = newestTitle(h);
  const warranty = warrantyOf(h, start);
  const retail = h.values?.rows.find((r) => r.kind === 'Retail');

  // ── Which sections there are ──
  const has: Record<CheckId, boolean> = {
    title: h.brands.length + h.titles.length > 0,
    salvage: h.salvage.length > 0,
    damage: damage.length > 0,
    theft: h.thefts.length > 0,
    odometer: h.odometer.length > 0,
    liens: h.liens.length + h.impounds.length + h.titleEntries.length > 0,
    recalls: h.recalls.length > 0,
    inspections: h.inspections.length > 0,
    owners: h.owners.length > 0,
    sales: h.auctions.length + h.listings.length > 0,
    warranty: warranty.length > 0,
    value: !!h.values,
  };

  // ── The twelve checks ──
  const NOT_SENT = `This part did not arrive with the report. Email ${SUPPORT_EMAIL} and we will look into it.`;
  const check = (id: CheckId, tone: Tone, status: string, note = ''): Check => ({ id, label: LABEL[id], tone, status, note, to: has[id] ? id : 'checked' });
  const notSent = (id: CheckId) => check(id, 'none', 'Not available', NOT_SENT);

  const moved = h.vinChanged ? 'NMVTIS says that the VIN of this vehicle was reissued or changed, so records can be filed under another VIN.' : '';
  const checks: Check[] = [
    missing('titles') && !h.brands.length
      ? notSent('title')
      : h.brands.length
        ? check('title', h.brands.some((b) => b.tone === 'bad') ? 'bad' : 'warn', plural(h.brands.length, 'brand'), moved)
        : moved
          ? check('title', 'bad', 'VIN changed', moved)
          : papers.length
            ? check('title', 'warn', 'See the auction', `No state reported a title brand to NMVTIS, but an auction listed the vehicle with the document “${papers[0].document}”.`)
            : toldTitle
              ? check('title', 'warn', 'See the entries', `No state reported a title brand to NMVTIS, but a motor vehicle department wrote “${toldTitle.e}”.`)
              : h.titles.length
                ? check('title', 'ok', 'No brands', 'No state reported a title brand such as salvage, junk, rebuilt or flood to NMVTIS.')
                : check('title', 'none', 'No records', 'NMVTIS holds no title record for this VIN.'),
    missing('salvage') && !has.salvage
      ? notSent('salvage')
      : h.salvage.length
        ? check('salvage', 'bad', losses.length ? 'Total loss' : plural(h.salvage.length, 'record'))
        : check(
          'salvage', insurerTitles.length || papers.length ? 'warn' : salvageBrands.length ? 'info' : 'ok',
          insurerTitles.length ? 'Titled to an insurer' : papers.length ? 'See the auction' : 'None reported',
          `No insurer, junk yard or salvage business reported this vehicle to NMVTIS.${salvageBrands.length ? ' The title brand still counts.' : ''}${insurerTitles.length ? ' But it was titled to an insurance company, which usually happens after a paid claim.' : papers.length ? ` But an auction listed it with the document “${papers[0].document}”.` : ''}`,
        ),
    damage.length
      ? check('damage', damage.some((d) => /^Title brand/.test(d.from)) || h.salvage.length || salvageBrands.length ? 'bad' : 'warn', `${damage[0].text}${damage.length > 1 ? ` +${damage.length - 1}` : ''}`)
      : h.salvage.length || salvageBrands.length
        ? check('damage', 'warn', 'None described', 'The records show a total loss or salvage, but none of them says which parts were damaged. Ask the seller for photos from before the repair.')
        : missing('auctions') || missing('titles')
          ? notSent('damage')
          : check('damage', 'none', 'None described', 'No auction listing or title brand describes damage. Police and body-shop accident reports are not part of this data, so this does not mean that the vehicle never had an accident.'),
    missing('theft') && !h.thefts.length
      ? notSent('theft')
      : activeTheft.length
        ? check('theft', 'bad', 'Open theft record')
        : h.thefts.length || theftBrand
          ? check('theft', 'warn', h.thefts.length ? 'Past theft record' : 'Theft on title', h.thefts.length ? '' : `The title brand “${theftBrand?.name}” says that the vehicle was stolen before.`)
          : toldTheft
            ? check('theft', 'warn', 'See the entries', `The National Vehicle Service (NVS) sent no theft record for this VIN, but a motor vehicle department wrote “${toldTheft.e}”.`)
            : check('theft', 'ok', 'None found', 'The National Vehicle Service (NVS) sent no theft record for this VIN. For a second opinion, use the free NICB VINCheck at nicb.org/vincheck.'),
    missing('odometer') && !h.odometer.length
      ? notSent('odometer')
      : h.odometer.length
        ? check('odometer', drop.length || mileageBrand ? 'bad' : repeat || doubted || replaced || higher || wellUsed || mileage.some((p) => p.doubtful) ? 'warn' : dated.filter((p) => p.n! > 1).length > 1 ? 'ok' : 'info', latest?.mileage || plural(h.odometer.length, 'reading'))
        : check('odometer', 'none', 'No readings', 'No mileage is on record for this VIN. Older vehicles can be titled without a mileage statement.'),
    missing('theft') && !has.liens
      ? notSent('liens')
      : h.liens.length
        ? check('liens', 'bad', h.impounds.length ? 'Lien and impound' : plural(h.liens.length, 'lien'))
        : h.impounds.length
          ? check('liens', 'warn', h.impounds.length > 1 ? plural(h.impounds.length, 'impound') : 'Impounded')
          : titleLiens.length
            ? check('liens', 'info', 'Noted on titles')
            : missing('theft') || missing('titleEntries')
              ? notSent('liens')
              : h.brands.some((b) => b.code === '37')
                ? check('liens', 'warn', 'Check the title', 'The brand “Undisclosed lien” means that the state does not print lenders on the title. Ask the seller for proof that no loan is open.')
                : counted(h, 'Liens') === 'Yes' && !h.thefts.length
                  ? check('liens', 'warn', 'Check the title', 'No lien record came with this report, but the vehicle’s grade counts a lien. Read the title itself, and ask the seller for a lien release if it names a lender.')
                  : check('liens', 'ok', 'None found', 'No lien or impound was reported for this VIN. A lien can still be printed on the title itself, so read it before you pay.'),
    missing('recalls') && !has.recalls
      ? notSent('recalls')
      : h.recalls.length
        ? check('recalls', 'warn', plural(h.recalls.length, 'recall'))
        : check('recalls', 'none', 'Not available', 'No recall came with this report. Our data can miss recalls when NHTSA files a vehicle under another model name, so this does not mean that there are none. Enter the VIN at nhtsa.gov/recalls before you buy: it is free and shows the recalls that still need a repair.'),
    missing('inspections')
      ? notSent('inspections')
      : h.inspections.length
        ? check('inspections', failedLast.length ? 'bad' : failed.length ? 'warn' : h.inspections.some((i) => i.results.some((r) => outcomeOf(r) === 'passed')) ? 'ok' : 'info', failedLast.length ? 'Last one failed' : failed.length ? 'Failed before' : plural(h.inspections.length, 'visit'))
        : check('inspections', 'none', 'None on file', 'Not every state has emission or safety inspections, and not every state reports them.'),
    missing('owners')
      ? notSent('owners')
      : h.owners.length
        ? check('owners', working.length || rentalTitle ? 'warn' : 'info', plural(h.owners.length, 'owner'))
        : check('owners', 'none', 'Not reported', `The number of owners was not reported for this VIN.${h.titles.length ? ' The title records show where the vehicle was titled.' : ''}`),
    missing('auctions') && !has.sales
      ? notSent('sales')
      : h.auctions.length
        ? check('sales', 'warn', auctionsText)
        : h.listings.length
          ? check('sales', 'info', plural(h.listings.length, 'listing'))
          : check('sales', 'none', 'No sales on record', 'No salvage-auction listing or other offer for sale is on record.'),
    warranty.length
      ? check('warranty', warranty.every((w) => w.ended) ? 'none' : 'info', warranty.every((w) => w.ended) ? 'Limits passed' : salvageBrands.length + h.salvage.length ? 'Ask a dealer' : 'May still apply')
      : check('warranty', 'none', 'Not available', 'No warranty terms came with this report.'),
    retail
      ? check('value', 'info', usd(retail.average ?? retail.clean ?? retail.rough))
      : h.values
        ? check('value', 'info', 'See the values')
        : check('value', 'none', 'Not available', 'No market value came with this report.'),
  ];

  // ── Findings, worst first ──
  const findings: Finding[] = [];
  const add = (tone: Finding['tone'], to: CheckId, title: string, ...detail: (string | false | undefined)[]) => findings.push({ tone, to, title, detail: line(...detail) });
  for (const t of activeTheft) add('bad', 'theft', 'Open theft record', t.state, dateText(t.date), t.status && `Status: ${lower(t.status)}`);
  const graver = byWeight(h.brands.filter((b) => b.tone === 'bad'));
  const addBrand = (b: BrandRecord) => {
    add(b.tone === 'warn' ? 'warn' : 'bad', 'title', `Title brand: ${brandText(b)}`, b.by, dateText(b.date));
    findings[findings.length - 1].brand = h.brands.indexOf(b);
  };
  graver.slice(0, 3).forEach(addBrand);
  if (graver.length > 3) add('bad', 'title', plural(graver.length - 3, 'more title brand'), graver.slice(3).map(brandText).join(', '));
  if (h.vinChanged) add('bad', 'title', 'NMVTIS says that the VIN of this vehicle was reissued or changed', 'Records can be filed under another VIN. Ask the motor vehicle department before you buy');
  if (losses.length) {
    add('bad', 'salvage', 'Declared a total loss by an insurer', namesOf(losses.map((x) => x.by)), spanText(losses.map((x) => x.date)), losses.length > 1 && `${losses.length} records`);
  }
  if (yards.length) {
    add('bad', 'salvage', plural(yards.length, 'junk or salvage record'), namesOf(yards.map((r) => r.by)), spanText(yards.map((r) => r.date)));
  }
  if (papers.length) add('bad', 'sales', `Auctioned with the title document “${papers[0].document}”`, papers[0].house, dateText(papers[0].date));
  if (insurerTitles.length) add(h.salvage.length || salvageBrands.length ? 'bad' : 'warn', 'liens', 'Titled to an insurance company', insurerTitles[0].place, dateText(insurerTitles[0].date), 'An insurer usually takes over a vehicle when it pays out a claim for it');
  for (const l of h.liens) add('bad', 'liens', l.holder ? `Lien reported by ${l.holder}` : 'Lien reported, lender not named', dateText(l.date) || 'No date on record', 'It may not be on the title');
  if (drop.length) {
    const i = mileage.indexOf(drop[0]);
    const before = dated.filter((p) => mileage.indexOf(p) < i).reduce((a, b) => (b.n! > a.n! ? b : a));
    const both = (p: MileagePoint) => (p.approx ? `${p.mileage} (about ${milesOf(p.approx)})` : p.mileage);
    add('bad', 'odometer', 'The mileage goes down', `${both(before)} in ${dayText({ ...before.day!, d: 0 })}, then ${both(drop[0])} in ${dayText({ ...drop[0].day!, d: 0 })}`);
  }
  for (const f of failedLast) add('bad', 'inspections', `${f.text}, with no later pass on record`, f.at.place, dateText(f.at.date));
  const atAuction = h.auctions.filter((a) => a.damage.some((d) => !NOT_DAMAGE.test(d)));
  if (atAuction.length) {
    const words = [...new Set(atAuction.flatMap((a) => a.damage).filter((d) => !NOT_DAMAGE.test(d)).map(lower))];
    add(checks.find((c) => c.id === 'damage')!.tone === 'bad' ? 'bad' : 'warn', 'damage', `Damage listed at auction: ${words.join(', ')}`, listed([...new Set(atAuction.map((a) => a.house))]), spanText(atAuction.map((a) => a.date)));
  }
  if (h.auctions.length > atAuction.length) {
    add('warn', 'sales', h.auctions.length > 1 ? `Listed at salvage auctions ${h.auctions.length} times` : 'Listed at a salvage auction', listed([...new Set(h.auctions.map((a) => a.house))]), spanText(h.auctions.map((a) => a.date)));
  }
  for (const i of h.impounds) add('warn', 'liens', `Impounded${i.state ? ` in ${i.state}` : ''}`, dateText(i.date) || 'No date on record');
  for (const t of pastTheft) add('warn', 'theft', `Past theft record${t.state ? ` in ${t.state}` : ''}`, t.status && `Marked ${lower(t.status)}`, t.date && `Last change ${dateText(t.date)}`);
  const again = mileage.find((p) => p.flag === 'repeat');
  if (!drop.length && again) {
    const i = mileage.indexOf(again);
    const top = mileage.slice(0, i).filter((p) => p.n !== undefined && !p.doubtful).reduce((a, b) => (b.n! > a.n! ? b : a));
    add('warn', 'odometer', 'A later title shows an old mileage again', `${again.mileage} in ${dayText({ ...again.day!, d: 0 })}, after ${top.mileage}`, 'Often just copied from the old title, but it can be a rollback: check the odometer');
  }
  const unsure = mileage.filter((p) => p.doubtful);
  if (unsure.length) add('warn', 'odometer', unsure.length > 1 ? `${unsure.length} mileages are marked as possibly wrong` : 'A mileage is marked as possibly wrong', unsure.map((p) => `${p.mileage}${p.day ? ` in ${dayText({ ...p.day, d: 0 })}` : ''}`).join(', '), 'The source itself doubts it');
  if (higher) add('warn', 'odometer', `A higher mileage of ${higher.value} was given${higher.source ? ` (${lower(higher.source)})` : ''}`, latest?.day ? `The newest reading on record is ${latest.mileage} from ${monthText(latest.day)}` : '');
  if (doubted && !mileageBrand) add('warn', 'odometer', 'An auction could not confirm the mileage', [...new Set(h.auctions.map((a) => a.mileageStatus).filter((s) => /not actual|inoperable/i.test(s)))].map((s) => `Listed as “${lower(s)}”`).join(' · '));
  if (wellUsed && !drop.length) {
    add('warn', 'odometer', 'Driven far more than average', `About ${thousands(perYear!.miles)} miles a year, while the average gasoline vehicle in the US is driven around ${thousands(TYPICAL_YEAR)} (EPA)`);
    findings[findings.length - 1].minor = true;
  }
  h.brands.filter((b) => b.tone === 'warn').forEach(addBrand);
  if (working.length) add('warn', 'owners', `Used as ${listed(USED_AS.filter(([word]) => working.some((o) => word.test(o.use))).map(([, as]) => as))}`, working.map((o) => `Owner ${o.number}${o.place ? `, ${o.place}` : ''}`).join(' · '));
  if (rentalTitle && !working.some((o) => /rental/i.test(o.use))) add('warn', 'liens', 'Titled or registered as a rental vehicle');
  for (const words of new Set(told.map(({ e }) => e))) {
    const all = told.filter(({ e }) => e === words).map(({ t }) => t);
    if (!branded(words, h.brands) || /stolen|theft/i.test(words)) add('warn', 'liens', words, all[0].place, spanText(all.map((t) => t.date)));
  }
  if (failed.length && !failedLast.length) {
    add('warn', 'inspections', `Failed ${failed.length === 1 ? 'an inspection' : `${failed.length} inspections`}, passed since`, failed.map((i) => dateText(i.date)).filter(Boolean).join(', '));
  }
  if (h.recalls.length) add('warn', 'recalls', plural(h.recalls.length, 'safety recall'), 'For this make, model and year', 'Enter the VIN at nhtsa.gov/recalls to see which ones still need a repair');

  // ── Everything with a date, oldest first ──
  const events: TimelineEvent[] = [];
  let undated = 0;
  const at = (date: string, e: Omit<TimelineEvent, 'day'>) => {
    const day = parseDay(date);
    if (day) events.push({ ...e, day });
    else undated += 1;
  };
  const shown = new Set<string>();
  const flagOf = (date: string, miles: number | undefined) => mileage.find((p) => p.date === date && p.miles === miles && p.flag);
  let entries = [...h.titleEntries];
  for (const o of h.owners) if (o.from) at(o.from, { title: `Bought by owner ${o.number}`, detail: o.use && `Use: ${lower(o.use)}`, miles: '', place: o.place, tone: WORKED.test(o.use) ? 'warn' : 'info', to: 'owners' });
  for (const t of [...h.titles].reverse()) {
    // The state's own entry of the same day belongs to this title.
    const i = entries.findIndex((e) => e.date === t.date && (e.place === t.state || !e.place || stateName(e.place) === t.state));
    const entry = i < 0 ? null : entries.splice(i, 1)[0];
    if (entry) entries = entries.filter((e) => !sameEntry(e, entry)); // sent twice, it is still this title
    shown.add(`${t.date}|${t.miles}`);
    at(t.date, {
      title: 'Title issued', detail: line(t.current && newest?.date === t.date && 'Newest title on record', entry && entryText(entry.events), flagOf(t.date, t.miles)?.note),
      miles: t.mileage, place: entry?.place && entry.place !== t.state ? entry.place : t.state, tone: entry && tells(entry.events) ? 'warn' : 'info', to: 'title',
    });
  }
  for (const e of entries) {
    shown.add(`${e.date}|${e.miles}`);
    const titled = /^(?:title issued|corrected title|duplicate title)/i.test(e.events[0] ?? '');
    at(e.date, {
      title: titled ? 'Title issued or updated' : e.events[0] || 'Title or registration entry', detail: line(titled && newest?.date === e.date && 'Newest title on record', entryText(titled ? e.events : e.events.slice(1))),
      miles: e.mileage, place: e.place, tone: tells(e.events) ? 'warn' : 'info', to: 'liens',
    });
  }
  for (const b of h.brands) at(b.date, { title: `Title brand: ${brandText(b)}`, detail: b.status && `Status: ${lower(b.status)}`, miles: '', place: b.by, tone: b.tone, to: 'title' });
  const yardDays = new Map<string, SalvageRecord[]>();
  for (const r of h.salvage) {
    const key = `${r.kind}|${r.date}|${r.by}|${r.city}`;
    yardDays.set(key, [...(yardDays.get(key) ?? []), r]);
  }
  for (const same of yardDays.values()) {
    const [r] = same;
    const fate = [...new Set(same.map((x) => x.disposition).filter(Boolean))].map(lower);
    if (!r.date) undated += same.length - 1;
    at(r.date, {
      title: r.kind === 'total-loss' ? 'Total loss reported by an insurer' : same.length > 1 ? `${same.length} junk or salvage records` : 'Junk or salvage record',
      detail: line(r.by, fate.length > 0 && `Disposition: ${fate.join(', ')}`), miles: '', place: '', tone: 'bad', to: 'salvage',
    });
  }
  for (const a of h.auctions) {
    const real = a.damage.filter((d) => !NOT_DAMAGE.test(d)).map(lower);
    shown.add(`${a.date}|${a.miles}`);
    at(a.date, {
      title: `Salvage auction: ${a.house}`, detail: line(real.length > 0 && `Damage listed: ${real.join(', ')}`, a.price ? `Sale price ${usd(a.price)}` : a.status, a.lot && `Lot ${a.lot}`),
      miles: milesOf(a.miles), place: a.place, tone: real.length ? 'warn' : 'info', to: 'sales',
    });
  }
  for (const l of h.listings) {
    if (l.miles) shown.add(`${l.date}|${l.miles}`);
    at(l.date, { title: l.what, detail: line(usd(l.price), l.item && `Item ${l.item}`), miles: milesOf(l.miles), place: '', tone: 'info', to: 'sales' });
  }
  for (const i of h.inspections) {
    shown.add(`${i.date}|${i.miles}`);
    const main = i.results.find((r) => outcomeOf(r) === 'failed') ?? i.results[0];
    at(i.date, { title: main || 'Inspection', detail: together(i.results.filter((r) => r !== main)), miles: i.mileage, place: i.place, tone: failedLast.some((f) => f.at === i) ? 'bad' : i.failed ? 'warn' : 'info', to: 'inspections' });
  }
  for (const t of h.thefts) at(t.date, { title: t.active ? 'Theft record' : 'Theft record closed or changed', detail: t.status && `Status: ${lower(t.status)}`, miles: '', place: t.state, tone: t.active ? 'bad' : 'warn', to: 'theft' });
  for (const i of h.impounds) at(i.date, { title: 'Impounded', detail: '', miles: '', place: i.state, tone: 'warn', to: 'liens' });
  for (const l of h.liens) at(l.date, { title: 'Lien reported', detail: l.holder || 'Lender not named', miles: '', place: '', tone: 'bad', to: 'liens' });
  for (const p of mileage) {
    if (p.day && !shown.has(`${p.date}|${p.miles}`)) {
      at(p.date, { title: 'Mileage reading', detail: line(p.event, p.source, p.note), miles: p.mileage, place: p.place, tone: p.flag === 'drop' ? 'bad' : p.flag ? 'warn' : 'info', to: 'odometer' });
    } else if (p.flag === 'drop') {
      const e = events.find((x) => dayNumber(x.day) === dayNumber(p.day!) && x.miles === p.mileage);
      if (e) Object.assign(e, { tone: 'bad', detail: e.detail.includes(p.note) ? e.detail : line(e.detail, p.note) });
    }
  }
  events.sort((a, b) => dayNumber(a.day) - dayNumber(b.day));
  // An entry sent twice is one event; its own section lists both.
  const once: TimelineEvent[] = [];
  const times = new Map<string, number>();
  for (const e of events) {
    const key = [dayNumber(e.day), e.title, e.detail, e.miles, e.place].join('|');
    if (!times.has(key)) once.push(e);
    times.set(key, (times.get(key) ?? 0) + 1);
  }
  for (const e of once) {
    const n = times.get([dayNumber(e.day), e.title, e.detail, e.miles, e.place].join('|')) ?? 1;
    if (n > 1) e.detail = line(e.detail, `${n} entries`);
  }
  const kept = once.length > MAX_EVENTS ? once.filter((e) => e.to !== 'odometer' || e.tone !== 'info') : once;

  // ── The sections, in order ──
  const toneOf = (id: CheckId) => checks.find((c) => c.id === id)!.tone;
  const section = (id: Exclude<SectionId, `other-${number}`>, status: string, tone: Tone): Section => ({ id, title: SECTION[id][0], about: SECTION[id][1], status, tone });
  const empty = checks.filter((c) => c.to === 'checked');
  const status: Record<(typeof ORDER)[number], [when: boolean, status: string, tone: Tone]> = {
    timeline: [kept.length > 1, plural(kept.length, 'event'), 'info'],
    title: [has.title, checks.find((c) => c.id === 'title')!.status, toneOf('title')],
    salvage: [has.salvage, plural(h.salvage.length, 'record'), 'bad'],
    damage: [has.damage, plural(damage.length, 'entry').replace('entrys', 'entries'), toneOf('damage')],
    sales: [has.sales, line(auctionsText, h.listings.length > 0 && plural(h.listings.length, 'listing')), toneOf('sales')],
    photos: [photos > 0, plural(photos, 'photo'), 'info'],
    owners: [has.owners, plural(h.owners.length, 'owner'), toneOf('owners')],
    odometer: [has.odometer, plural(h.odometer.length, 'reading'), toneOf('odometer')],
    theft: [has.theft, plural(h.thefts.length, 'record'), toneOf('theft')],
    // The findings about title entries lead here too, so the mark is never better than theirs.
    liens: [has.liens, plural(h.liens.length + h.impounds.length + h.titleEntries.length, 'record'), worst([toneOf('liens'), ...findings.filter((f) => f.to === 'liens').map((f) => f.tone)])],
    inspections: [has.inspections, plural(h.inspections.length, 'visit'), toneOf('inspections')],
    recalls: [has.recalls, plural(h.recalls.length, 'recall'), toneOf('recalls')],
    checked: [empty.length > 0, '', empty.some((c) => c.tone === 'warn') ? 'warn' : 'none'],
    value: [has.value, '', 'info'],
    warranty: [has.warranty, '', toneOf('warranty')],
    specs: [h.specs.length + h.equipment.standard.length + h.equipment.optional.length > 0, '', 'info'],
    grade: [!!h.grade && h.grade.criteria.length > 0, '', 'info'],
  };
  const sections: Section[] = ORDER.filter((id) => status[id][0]).map((id) => section(id, status[id][1], status[id][2]));
  const extra = h.other.map((o, i): Section => ({ id: `other-${i}`, title: o.title, about: 'Other records for this VIN.', status: plural(o.records.length, 'record'), tone: 'info' }));
  const after = sections.findIndex((s) => s.id === 'checked');
  sections.splice(after < 0 ? sections.length : after, 0, ...extra);

  const grade = h.grade && GRADE[h.grade.letter] ? { letter: h.grade.letter, word: GRADE[h.grade.letter][0], score: h.grade.score, tone: GRADE[h.grade.letter][1] } : null;
  const facts: Field[] = [
    ...field('Last mileage', latest?.mileage && `${latest.mileage}${latest.day ? ` (${monthText(latest.day)})` : ''}`), ...field('Owners', h.owners.length > 0 && String(h.owners.length)),
    ...field('Last title', newest && comma(newest.state, parseDay(newest.date) && monthText(parseDay(newest.date)!))), ...field('Body', v.body),
    ...field('Engine', v.engine), ...field('Drive', v.drive), ...field('Transmission', v.transmission), ...field('Fuel', v.fuel), ...field('Made in', v.country),
  ];

  const m: HistoryModel = {
    h, name, facts, verdict: { tone: 'ok', title: '', text: '' }, checks, findings, sections,
    closing: [section('steps', '', 'info'), section('terms', '', 'info'), section('about', '', 'info')],
    events: kept, undated, readingsLeftOut: once.length - kept.length, newest, mileage, latest, perYear: perYear ? `About ${milesOf(perYear.miles)}` : '', perYearSpan: perYear?.span ?? '', damage, photos, warranty, grade,
    notes: notesOf(h, { warranty, start, grave: offRoad.length + salvageBrands.length + h.salvage.length > 0, drop: drop.length > 0, repeat, compare: !!perYear && !wellUsed }), steps: [],
  };
  m.verdict = verdictOf(m, { offRoad: offRoad[0], loss: losses[0], salvage: salvageBrands.length + h.salvage.length > 0, theft: activeTheft.length > 0, mileage: drop.length > 0 || !!mileageBrand });
  m.steps = stepsOf(m, { offRoad: offRoad[0], doubt: drop.length > 0 || repeat || doubted || replaced || !!mileageBrand });
  return m;
}

const sameEntry = (a: TitleEntry, b: TitleEntry): boolean => a.date === b.date && a.place === b.place && a.mileage === b.mileage && a.events.join() === b.events.join();
/** The gravest of several marks, when there is a grave one among them. */
const worst = (tones: Tone[]): Tone => (['bad', 'warn'] as const).find((t) => tones.includes(t)) ?? tones[0];

/** The day the first owner got the vehicle, from which a warranty counts: the first title, owner or mileage on record.
 *  Null when that record is too late, or shows a vehicle that had been driven already. */
function firstDay(h: VehicleHistory): Day | null {
  const days = [...h.titles.map((t) => t.date), ...h.titleEntries.map((t) => t.date), ...h.owners.map((o) => o.from), ...h.odometer.map((o) => o.date)]
    .map(parseDay)
    .filter((d): d is Day => !!d && d.m > 0);
  if (!days.length) return null;
  const first = days.reduce((a, b) => (dayNumber(b) < dayNumber(a) ? b : a));
  const bought = parseDay(h.owners.find((o) => o.number === 1)?.from ?? '');
  const miles = h.odometer.find((o) => o.miles !== undefined && parseDay(o.date))?.miles;
  const barelyDriven = miles !== undefined && miles <= 500;
  return (!!bought || barelyDriven) && first.y <= Number(h.vehicle.year) + (barelyDriven ? 2 : 1) ? first : null;
}

/** The newest title: a department's own entry can be later than NMVTIS's last title. */
function newestTitle(h: VehicleHistory): { state: string; date: string } | undefined {
  const entry = h.titleEntries.filter((t) => t.events.some((e) => /^(?:title issued|corrected title|duplicate title)/i.test(e))).pop();
  return entry && parseDay(entry.date) && entry.date > (h.titles[0]?.date ?? '') ? { state: stateName(entry.place), date: entry.date } : h.titles[0];
}

/** What the provider's model counted for the grade: "Yes", "127,000 mi". */
const counted = (h: VehicleHistory, name: string): string => h.grade?.criteria.find((c) => c.name === name)?.value ?? '';

/** Words in a trim that name the drive, the body or the gearbox, not the version. */
const NOT_VERSION = /^(?:[2a4fr]wd|4x[24]|4matic|quattro|qtro|xdrive|sdrive|awd|crew|double|extended|ext|king|quad|regular|reg|access|cab|long|short|standard|std|box|bed|[ls]wb|sedan|coupe|wagon|hatchback|convertible|roadster|suv|van|truck|\d[a-z]?t|[a-z]?at|[a-z]?mt|cvt|dct|auto|automatic|manual|with|tiptronic|[vilh]-?\d{1,2}|\d-?cyl|\d-?(?:dr|door|passenger)|\d\.\dl?)$/i;
/** Whether the values are for another version than the decoded one: "XSE" and "TRD", "Standard Range Plus" and
 *  "Standard Range", but not "Laredo 2WD" and "Laredo". The same price when new means the same version. */
const otherVersion = ({ vehicle, values, specs }: VehicleHistory): boolean => {
  if (!values?.version || !vehicle.trim) return false;
  const price = Number(specs.find((g) => g.title === 'When new')?.rows.find((r) => r.label === 'MSRP')?.value.replace(/[^\d.]/g, ''));
  if (price && price === values.msrp) return false;
  const words = (t: string) => t.toLowerCase().split(/[^a-z0-9.-]+/).filter(Boolean);
  const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
  const version = words(values.version);
  return !plain(vehicle.trim).includes(plain(values.version)) || words(vehicle.trim).some((w) => !version.includes(w) && !plain(values.version).includes(plain(w)) && !NOT_VERSION.test(w));
};

/** What the table of values leaves out: the best condition, and what the values count already. */
function valueNotes({ rows, counted: options = [], assumes = [], without = [] }: MarketValues): string[] {
  const best = rows.filter((r) => r.extraClean).map((r) => `${usd(r.extraClean)} ${r.kind.toLowerCase()}`);
  const priced = options.map((o) => `${o.name}, ${o.amount < 0 ? '–' : '+'}${usd(Math.abs(o.amount))}`);
  return [
    ...(best.length ? [`In “extra clean” condition, one step above “clean”: ${listed(best)}.`] : []),
    ...(priced.length ? [`The values already count ${priced.length > 1 ? 'options' : 'an option'} found on this vehicle by its VIN: ${priced.join('; ')}.`] : []),
    ...(assumes.length ? [`The values assume ${listed(assumes)}.`] : []),
    ...(without.length ? [`Black Book takes off about ${listed(without.map((o, i) => `${usd(o.amount)} ${i ? '' : 'for a vehicle '}without ${o.name}`))}.`] : []),
  ];
}

/** The provider's model answers "Liens" with yes for any lien, impound or theft record of the National Vehicle
 *  Service, and doesn't look at the titles (checked on 22 reports). Without a word the table contradicts our records. */
function liensNote(h: VehicleHistory): string[] {
  const said = counted(h, 'Liens');
  const others = [h.impounds.length > 0 && 'an impound', h.thefts.length > 0 && 'a theft'].filter((x): x is string => !!x);
  const titles = h.titleEntries.some((t) => t.lien);
  if (said === 'Yes' && !h.liens.length && others.length) return [`“Liens: Yes” stands for ${listed(others)} record here. The model counts liens, impounds and thefts as one${titles ? '. Titles in this report also report a lien, so ask for a lien release.' : ', and no lien record came with this report.'}`];
  if (said === 'No' && titles) return ['“Liens: No” only means that the National Vehicle Service has no lien record. Titles in this report do report a lien, so ask for a lien release.'];
  return [];
}

/** What a reader has to know about the records of a section. */
function notesOf(h: VehicleHistory, is: { warranty: WarrantyRow[]; start: Day | null; grave: boolean; drop: boolean; repeat: boolean; compare: boolean }): HistoryModel['notes'] {
  const statuses = [...new Set(h.auctions.map((a) => a.status))].filter((s) => SALE_STATUS[s]);
  const aftermarket = h.recalls.filter(isAftermarketRecall).length;
  // The provider's model can count something that it doesn't send as a record.
  const miles = new Set([...h.odometer.flatMap((r) => [r.mileage, milesOf(r.approx)]), ...[...h.inspections, ...h.titleEntries].map((r) => r.mileage), ...[...h.auctions, ...h.listings].map((r) => milesOf(r.miles))]);
  const gradeMiles = counted(h, 'Odometer reading');
  const unseen = [
    gradeMiles && !miles.has(gradeMiles) && `a mileage of ${gradeMiles}`,
    counted(h, 'Liens') === 'Yes' && !h.liens.length && !h.titleEntries.some((t) => t.lien) && !h.thefts.length && !h.impounds.length && 'a lien',
  ].filter((x): x is string => !!x);
  // An insurer or an auction had the vehicle after the last owner on the list got it.
  const month = (date: string) => { const d = parseDay(date); return d?.m ? d.y * 12 + d.m : 0; };
  const got = Math.max(0, ...h.owners.map((o) => month(o.from)));
  const later = [...h.salvage, ...h.auctions].map((r) => r.date).filter((date) => got && month(date) > got).sort().pop();
  const notes: HistoryModel['notes'] = {
    salvage: ['Insurers, junk yards and salvage businesses report a vehicle to NMVTIS when they take it over. “Disposition” is what the business says became of the vehicle.'],
    damage: ['Police reports, body-shop records and ordinary insurance claims are not part of this data. Damage is shown here only when an auction listing or a title brand names it, so a repaired accident can be missing.'],
    sales: [
      ...statuses.map((s) => `“${s}”: ${lower(SALE_STATUS[s])}`),
      ...(h.auctions.some((a) => a.cashValue) ? ['“Actual cash value” is what the seller, often an insurer, said the vehicle was worth before the damage.'] : []),
      ...(h.auctions.some((a) => a.recommendedBid) ? ['“Recommended bid” is what the listing suggested to bidders. It is not an appraisal.'] : []),
    ],
    photos: [`The photos were taken for the auction ${h.auctions.length > 1 ? 'listings' : 'listing'} and show the vehicle as it was at that time.`],
    odometer: [
      ...(is.drop ? ['A lower reading can be a typing mistake, a replaced odometer or a rollback. Ask the seller to explain it, and compare service records.'] : []),
      ...(is.repeat ? ['A new title is sometimes issued with the mileage of the title before it, so a repeated reading does not prove a rollback. It does not rule one out either: compare service records and the wear on the vehicle.'] : []),
      ...(is.compare ? [`For comparison: the average gasoline vehicle in the US is driven around ${thousands(TYPICAL_YEAR)} miles a year (EPA).`] : []),
    ],
    owners: later ? [`After the last owner on this list got it, the vehicle was with an insurer, a salvage business or an auction (${dateText(later)}), so it may have changed hands since.`] : [],
    theft: ['The date is the last change to the record, not always the day of the theft. NICB VINCheck (nicb.org/vincheck) is a free second check.'],
    liens: ['Lien and impound records can be old, and some lenders and states do not report them, so the list may be incomplete. Check the title itself, and ask for a lien release if it names a lender.'],
    recalls: [
      'The list goes by make, model and year. Some campaigns cover only certain versions, and the newest can be missing. It does not say whether a recall was repaired on this vehicle: enter the VIN at nhtsa.gov/recalls to see the ones that are still open.',
      ...(aftermarket ? [`${countText(aftermarket, 'recall concerns', 'recalls concern')} parts or accessories that were sold separately, such as replacement headlights, and only ${aftermarket === 1 ? 'matters' : 'matter'} if they were fitted to this vehicle.`] : []),
    ],
    value: h.values
      ? [...valueNotes(h.values), `Values for a ${h.values.of}${h.values.msrp ? ` (MSRP ${usd(h.values.msrp)} when new)` : ''}${h.values.date ? `, published ${dateText(h.values.date)}` : ''}.${otherVersion(h) ? ` This vehicle was decoded as ${h.vehicle.trim}, so these values can be too high or too low.` : ''} They are not adjusted for this vehicle’s mileage, condition or region.${is.grave ? ' A vehicle with a branded title or a salvage history is usually worth less.' : ''}`]
      : [],
    warranty: [
      `${is.start ? `Counted from ${monthText(is.start)}, the first title, owner or mileage on record. ` : 'The records do not show when the first owner got the vehicle. '}Whether a warranty still applies is up to the manufacturer${is.grave ? ', and a salvage, junk or total-loss history can end it' : ''}. Ask a dealer of the brand with the VIN.`,
      ...(is.warranty.some((w) => w.by) ? ['Our two sources name different limits for this vehicle, so both are shown.'] : []),
    ],
    specs: otherVersion(h)
      ? [`Details from Black Book are for a ${h.values!.of}. They also fill in what the VIN decoder leaves out. This vehicle was decoded as ${h.vehicle.trim}, so they can differ from it.`]
      : [],
    grade: [
      `The grade rates the records, from A (best) to F. It is a model’s opinion and says nothing about the vehicle’s condition today.${is.grave ? ' It does not outweigh the problems listed in this report.' : ''}`,
      ...(unseen.length ? [`It counts ${listed(unseen)}, which no record in this report shows. Ask the seller about it.`] : []),
      ...liensNote(h),
    ],
  };
  return notes;
}

/** One sentence on how the vehicle looks, and what to do about it. */
function verdictOf(
  m: HistoryModel,
  is: { offRoad?: BrandRecord; loss?: SalvageRecord; salvage: boolean; theft: boolean; mileage: boolean },
): HistoryModel['verdict'] {
  const inspect = 'Read the findings below, ask for repair records and photos, and have the vehicle inspected before you agree on a price.';
  // What was never looked at. The verdict must not sound as if it had been.
  const { missing, odometer, titles, brands, salvage, thefts } = m.h;
  const gaps = [
    missing.includes('titles') && !brands.length && 'title brands', missing.includes('salvage') && !salvage.length && 'total losses',
    missing.includes('theft') && !thefts.length && 'theft', missing.includes('odometer') && !odometer.length && 'mileage',
  ].filter((x): x is string => !!x);
  if (gaps.length && m.findings.some((f) => f.tone === 'bad')) {
    const known = verdictOf({ ...m, h: { ...m.h, missing: [] } }, is);
    return { ...known, text: `${known.text} The records on ${listed(gaps)} did not arrive with this report.` };
  }
  if (is.theft) return { tone: 'bad', title: 'This vehicle has an open theft record', text: 'Do not pay for it until the police confirm that it is clear. Read the theft record below.' };
  if (is.offRoad) {
    const rebuilt = m.h.brands.find((b) => (b.code === '09' || b.code === '52') && parseDay(is.offRoad!.date) && b.date > is.offRoad!.date);
    return {
      tone: 'bad', title: `The title is branded “${is.offRoad.name}”`,
      text: `By NMVTIS’s definition, a vehicle with this brand is not meant to go back on the road in the United States. ${rebuilt ? `But ${rebuilt.by || 'a state'} reported the brand “${rebuilt.name}” later, on ${dateText(rebuilt.date)}. ` : ''}Before you pay anything, ask the state’s motor vehicle department whether it can be titled and registered at all.`,
    };
  }
  if (is.loss) return { tone: 'bad', title: 'An insurer declared this vehicle a total loss', text: inspect };
  if (is.salvage) return { tone: 'bad', title: 'This vehicle has a salvage history', text: inspect };
  if (is.mileage) return { tone: 'bad', title: 'The mileage on record does not add up', text: 'Compare service records and the wear on the vehicle with the readings below, and ask the seller to explain the difference.' };
  if (m.findings.some((f) => f.tone === 'bad')) return { tone: 'bad', title: 'Problems are on record for this vehicle', text: inspect };
  const open = m.findings.filter((f) => f.to !== 'recalls' && !f.minor);
  if (gaps.length) {
    return {
      tone: 'warn', title: 'Part of this report is not available',
      text: `The records on ${listed(gaps)} did not arrive, so this report can’t say whether there is a problem. Email ${SUPPORT_EMAIL} and we will look into it. Don’t decide before that.${open.length ? ' Clear up the points below with the seller as well.' : ''}`,
    };
  }
  if (open.length) return { tone: 'warn', title: 'Some records need a closer look', text: 'Clear up the points below with the seller, and have the vehicle inspected before you buy.' };
  if (!titles.length && !brands.length) {
    return {
      tone: 'warn', title: m.newest ? 'NMVTIS has no title record for this VIN' : 'There is no title record for this VIN',
      text: `${m.newest ? 'Only a motor vehicle department reported a title, so title brands can be missing here.' : 'NMVTIS holds no title for it, so this report can say little about its past.'} Compare the VIN with the vehicle and its title, and have the vehicle inspected before you buy.`,
    };
  }
  return {
    tone: 'ok', title: 'No major problems reported',
    text: `${m.findings.some((f) => f.to === 'recalls') ? 'Check the safety recalls below. ' : ''}The records we checked show no title brand, total loss, theft or mileage problem. That is not proof that nothing happened, so have the vehicle inspected before you buy.`,
  };
}

/** What to do before buying, from what the report found. General advice only: no prices and no
 *  state rules, nothing the report doesn't support. */
function stepsOf(m: HistoryModel, is: { offRoad?: BrandRecord; doubt: boolean }): Step[] {
  const { h } = m;
  const steps: Step[] = [];
  const add = (lead: string, text: string) => steps.push({ lead, text });
  const newest = newestTitle(h);
  const since = byWeight(h.brands.filter((b) => newest?.date && b.date > newest.date && parseDay(b.date)));
  const last = since.find((b) => b.date === since.map((x) => x.date).sort().pop());
  if (h.thefts.some((t) => t.active)) add('Clear up the theft record first.', 'Give the VIN to your local police, and don’t pay before they confirm that the vehicle is clear.');
  if (is.offRoad) add('Ask the state first.', `Ask the motor vehicle department where you would register the vehicle whether one branded “${is.offRoad.name}” can be titled there at all.`);
  add('Compare the VIN.', 'The VIN on the vehicle and on its title should both match this report. A car has it on the dashboard and the driver’s door jamb, a motorcycle on the steering neck.');
  add('See the title itself.', `The name on it should match the seller’s photo ID.${newest?.state && parseDay(newest.date) ? ` The newest title on record was issued in ${newest.state} on ${dateText(newest.date)}.` : ''}${last ? ` ${last.by || 'A state'} reported the brand “${last.name}” after that, on ${dateText(last.date)}, so ask for the title or certificate that carries it.` : ''}`);
  if (h.brands.some((b) => SALVAGE.has(b.code)) || h.salvage.length) {
    add('Ask what happened.', 'Ask for photos from before the repair, the repair invoices and the paperwork behind the title brand or salvage record.');
    add('Call your insurer before you buy.', 'Ask whether it will cover this vehicle, and for how much.');
  }
  const water = m.damage.filter((d) => /flood|water/i.test(d.text));
  const other = m.damage.filter((d) => !water.includes(d));
  if (water.length) add('Have it checked for water damage.', `Ask a mechanic to look for rust, mud and damp under the carpet and in the lights, and for faults in the wiring, the airbags and the brakes (on record: ${water.map((d) => lower(d.text)).join(', ')}).`);
  if (other.length) add('Have the body checked.', `Ask a body shop to look for old repairs and hidden damage (on record: ${other.map((d) => lower(d.text)).join(', ')}).`);
  if (h.liens.length) add('Get the lien released.', `Ask ${listed([...new Set(h.liens.map((l) => l.holder).filter(Boolean))].slice(0, 2)) || 'the lender'} for written proof that the loan is paid off before you hand over money.`);
  else if (h.titleEntries.some((t) => t.lien)) add('Ask about the loan.', 'A lender was noted on at least one title. Ask the seller for the lien release if the current title still names a lender.');
  if (h.impounds.length) add('Ask about the impound.', 'Ask the seller for papers that show the vehicle was released and nothing is owed.');
  if (is.doubt) add('Check the mileage.', 'Compare service records and the wear on the vehicle with the readings in this report.');
  if (h.recalls.length) add('Look up the recalls.', 'Enter the VIN at nhtsa.gov/recalls. It is free and shows which recalls still need a repair on this vehicle. A dealer of the brand normally makes these repairs free of charge.');
  add('Get an independent inspection.', 'Have a mechanic you choose, not the seller, check the vehicle on a lift before you pay.');
  if (!h.recalls.length) add('Look up open recalls.', 'Enter the VIN at nhtsa.gov/recalls. It is free and shows recalls that still need a repair.');
  add('Run a free theft screen.', 'NICB VINCheck (nicb.org/vincheck) shows unrecovered thefts and salvage reported by participating insurers.');
  return steps;
}
