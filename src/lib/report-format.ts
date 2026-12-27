// Display formatting for the provider's report records, shared by the web report
// (UnlockedReport) and the PDF (report-pdf.ts) so both show the same fields under
// the same labels. Pure functions: safe in the browser and on the edge.
//
// Records are heterogeneous (title timeline {date,type,state,mileage}, junk/salvage
// {"Date Obtained","Name of Reporting Source",…}, auction lots, recalls…), so this
// turns any record into label/value rows instead of hand-picking keys per section.
// Nothing is dropped: nested objects and lists are flattened into readable text.

export type Rec = Record<string, unknown>;

export interface FieldRow {
  label: string;
  value: string;
  /** Set when the value is a web link: a link on the web, plain text in the PDF. */
  href?: string;
  /** Long free text (e.g. a title-brand definition): shown full width. */
  long?: boolean;
}

const isObj = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);

/** Longest value shown; anything longer is cut with an ellipsis. */
const MAX_VALUE = 1200;

const ACRONYMS = ['vin', 'nhtsa', 'nmvtis', 'id', 'url', 'usa', 'iaai', 'msrp', 'mpg', 'abs', 'ev', 'aamva'];

/** What an inspection's words say: failed, passed or nothing. */
export const outcomeOf = (text: string): 'failed' | 'passed' | '' =>
  /\bno (?:fail|reject)/i.test(text) ? 'passed' : /fail|reject|\bnot pass|n['’]t pass/i.test(text) ? 'failed' : /pass/i.test(text) ? 'passed' : '';

/** Events of one day in one line: "Passed emission inspection, failed safety inspection". */
export const together = (events: string[]): string => events.map((e, i) => (i && !/^[A-Z]{2}/.test(e) ? e[0].toLowerCase() + e.slice(1) : e)).join(', ');

export function isHttpUrl(v: string): boolean {
  return /^https?:\/\/\S+$/i.test(v.trim());
}

/** "dateObtained" / "date_obtained" → "Date obtained". Keys that already contain
 *  spaces ("Name of Reporting Source") are kept as the provider wrote them. */
export function humanizeKey(key: string): string {
  const k = key.trim();
  if (!k) return 'Value';
  if (/\s/.test(k)) return k;
  let t = k
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase()
    .trim();
  for (const a of ACRONYMS) t = t.replace(new RegExp(`\\b${a}\\b`, 'g'), a.toUpperCase());
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function scalarText(v: unknown): string | undefined {
  if (v === null || v === undefined) return undefined;
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : undefined;
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t || undefined;
}

function row(label: string, value: string): FieldRow {
  const v = value.length > MAX_VALUE ? `${value.slice(0, MAX_VALUE - 1)}…` : value;
  if (isHttpUrl(v)) return { label, value: v, href: v };
  return { label, value: v, long: v.length > 70 };
}

/** One nested object as "Label: value; Label: value". */
function inlineText(o: Rec): string {
  return recordFields(o, 1)
    .map((f) => `${f.label}: ${f.value}`)
    .join('; ');
}

function listText(list: unknown[]): string {
  const parts = list
    .map((x) => (isObj(x) ? inlineText(x) : Array.isArray(x) ? listText(x) : scalarText(x)))
    .filter((x): x is string => !!x);
  return parts.join(list.some(isObj) ? ' | ' : ', ');
}

/** Any record → label/value rows. Nested objects become "Parent · Child" rows (one
 *  level deep, then inline text); lists become comma-separated text. Empty values
 *  are skipped. A bare scalar becomes a single "Value" row. */
export function recordFields(rec: unknown, depth = 2): FieldRow[] {
  if (!isObj(rec)) {
    const t = Array.isArray(rec) ? listText(rec) : scalarText(rec);
    return t ? [row('Value', t)] : [];
  }
  const out: FieldRow[] = [];
  for (const [k, v] of Object.entries(rec)) {
    const label = humanizeKey(k);
    if (isObj(v)) {
      if (depth > 1) {
        for (const sub of recordFields(v, depth - 1)) out.push({ ...sub, label: `${label} · ${sub.label}` });
      } else {
        const t = inlineText(v);
        if (t) out.push(row(label, t));
      }
    } else if (Array.isArray(v)) {
      const t = listText(v);
      if (t) out.push(row(label, t));
    } else {
      const t = scalarText(v);
      if (t) out.push(row(label, t));
    }
  }
  return out;
}

const RISK_ESTIMATE_LABELS: Record<string, string> = {
  priorTotalLoss: 'Prior total loss',
  hiddenStructuralDamage: 'Hidden structural damage',
  titleWashing: 'Title washing',
  odometerRollback: 'Odometer rollback',
};

/** A likelihood sent as 0–1 (or 0–100) → whole percent; anything else → undefined. */
function percentOf(v: unknown): number | undefined {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < 0) return undefined;
  const pct = n <= 1 ? n * 100 : n;
  return pct <= 100 ? Math.round(pct) : undefined;
}

export interface RiskEstimates {
  /** Highest likelihood first, e.g. { label: 'Prior total loss', value: '70%' }. */
  rows: { label: string; value: string }[];
  /** Always shown with the rows: they are the model's estimates, not records. */
  note: string;
}

/** The provider's risk-model likelihoods (riskProfile.probabilities) and its
 *  confidence, for the web report and the PDF. null when none were sent. */
export function riskEstimates(riskProfile: unknown): RiskEstimates | null {
  const rp = isObj(riskProfile) ? riskProfile : {};
  const probs = isObj(rp.probabilities) ? rp.probabilities : {};
  const rows = Object.entries(probs)
    .map(([k, v]) => ({ label: RISK_ESTIMATE_LABELS[k] || humanizeKey(k), pct: percentOf(v) }))
    .filter((r): r is { label: string; pct: number } => r.pct !== undefined)
    .sort((x, y) => y.pct - x.pct)
    .map((r) => ({ label: r.label, value: `${r.pct}%` }));
  if (!rows.length) return null;
  const confidence = percentOf(rp.confidence);
  return {
    rows,
    note: `Estimated likelihoods from the data provider's risk model${confidence !== undefined ? ` (model confidence ${confidence}%)` : ''}, based on the records in its report. They are estimates, not records.`,
  };
}

/** The decoded specs worth listing, in a fixed order (blank fields skipped). */
export function specRows(specs: unknown): { label: string; value: string }[] {
  const sp = isObj(specs) ? specs : {};
  const raw = isObj(sp.raw) ? sp.raw : {};
  const displacement = scalarText(raw.displacement);
  const pairs: [string, unknown][] = [
    ['Year', sp.year],
    ['Make', sp.make],
    ['Model', sp.model],
    ['Trim', sp.trim],
    ['Body style', sp.bodyStyle],
    ['Engine', sp.engine],
    ['Cylinders', raw.cylinders],
    ['Displacement', displacement && /^\d+(\.\d+)?$/.test(displacement) ? `${displacement} L` : displacement],
    ['Horsepower', raw.horsepower],
    ['Drivetrain', sp.drivetrain],
    ['Transmission', sp.transmission],
    ['Fuel', sp.fuelType],
    ['Country', sp.country],
  ];
  return pairs
    .map(([label, v]) => ({ label, value: scalarText(v) }))
    .filter((r): r is { label: string; value: string } => !!r.value);
}

export interface RecordCounts {
  titleRecords: number;
  accidentOrDamage: number;
  odometerReadings: number;
  auctionRecords: number;
  recalls: number;
  photos: number;
}

/** 145162 → "145,162". Not toLocaleString(): its first call loads the whole language database,
 *  about 100 ms of computing time, which is a lot for the PDF route. */
export const thousands = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');

/** "1 auction record" / "9 odometer readings". */
export function countText(n: number, one: string, many: string): string {
  return `${thousands(n)} ${n === 1 ? one : many}`;
}

/** The provider's counts as short phrases, skipping empty categories. */
export function countSummary(rf: RecordCounts | null | undefined): string[] {
  if (!rf) return [];
  const items: [number, string, string][] = [
    [rf.titleRecords, 'title record', 'title records'],
    [rf.accidentOrDamage, 'accident/damage record', 'accident/damage records'],
    [rf.odometerReadings, 'odometer reading', 'odometer readings'],
    [rf.auctionRecords, 'auction record', 'auction records'],
    [rf.recalls, 'recall', 'recalls'],
    [rf.photos, 'photo', 'photos'],
  ];
  return items.filter(([n]) => Number(n) > 0).map(([n, one, many]) => countText(Number(n), one, many));
}

// A title brand that means damage or a total loss ("Odometer not actual" or
// "Manufacturer buyback" do not), and auction damage values that mean none listed.
const DAMAGE_WORDS = /salvage|junk|total(?:led| loss)|flood|water|hail|fire|burn|damage|wreck|rebuil|reconstruct|dismantl|scrap|crush|parts only|non-?repairable|destroyed/i;
const NO_DAMAGE = /^(?:none|no damage|normal wear(?: (?:and|&) tear)?|unknown|n\/?a|not specified|-+)$/i;

const valuesText = (rec: unknown) => recordFields(rec).map((f) => f.value).join(' ');
const listsDamage = (rec: unknown) =>
  recordFields(rec).some(
    (f) => (/damage/i.test(f.label) && !NO_DAMAGE.test(f.value.trim())) || (/title|document/i.test(f.label) && DAMAGE_WORDS.test(f.value)),
  );

/** For a report with no accident records: the sections that do show damage or a
 *  total loss (a salvage brand, junk/salvage/insurer records, a damaged auction lot),
 *  so the empty accident section never reads as a clean history beside them. Null
 *  when nothing in the report points to damage. Section names match both the web
 *  cards and the PDF headings. */
export function damageElsewhereNote(parts: { brands?: unknown[]; salvage?: unknown[]; auctions?: unknown[] }): string | null {
  const where: string[] = [];
  if ((parts.brands ?? []).some((b) => DAMAGE_WORDS.test(valuesText(b)))) where.push('Title & brand history');
  if ((parts.salvage ?? []).length) where.push('Salvage / total loss');
  if ((parts.auctions ?? []).some(listsDamage)) where.push('Auction & sale history');
  if (!where.length) return null;
  const list = where.length === 1 ? where[0] : `${where.slice(0, -1).join(', ')} and ${where[where.length - 1]}`;
  return `No accident records in this report, but damage or a total loss is recorded under ${list}.`;
}

/** Under the provider's risk score when Auction & sale history also lists records
 *  from the separate auction lookup, which the provider's report (and so its score)
 *  did not include. Null when there are none. */
export function riskScoreNote(addedAuctionRecords: number | undefined): string | null {
  const n = addedAuctionRecords ?? 0;
  if (n <= 0) return null;
  const what = n === 1 ? 'The auction record' : `The ${n} auction records`;
  return `This score is the data provider's, worked out from the records in its report. ${what} under Auction & sale history ${n === 1 ? 'comes' : 'come'} from a separate auction lookup, so the score may not reflect ${n === 1 ? 'it' : 'them'}.`;
}

/** Shown in place of "no records" when the provider counted records for a section
 *  but sent none: never present a counted category as clean. */
export function missingDetailsNote(count: number, one: string, many: string, testMode: boolean | undefined, supportEmail: string): string {
  const counted = `${countText(count, one, many)} counted`;
  return testMode
    ? `${counted}. This is a test report: the data provider's test mode sends counts only, not the records.`
    : `${counted}, but the details were not included in this report. Email ${supportEmail} and we will look into it.`;
}
