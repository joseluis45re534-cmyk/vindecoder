// The data behind our own vehicle history report: what the web report
// (src/components/report/history/HistoryReport.tsx) and the PDF (src/lib/history-pdf.ts) are made from.
// src/lib/clearvin-report.ts fills it from the provider's answer, and src/lib/history-model.ts
// works out what the records mean.
//
// Dates are "YYYY-MM-DD" (or "YYYY-MM" when only the month is known) and '' when there is none.
// Print them with dateText() from src/lib/pdf/report-model.ts. Texts are ready to print and ''
// when the provider sent nothing. A number that is missing is undefined, never 0.

/** Parts the provider's answer can lack. A lacking part is "not available", never "none found". */
export type HistoryPart =
  | 'titles' //       NMVTIS title records and title brands
  | 'salvage' //      NMVTIS insurer, junk and salvage records
  | 'odometer'
  | 'auctions'
  | 'recalls'
  | 'theft' //        theft, impound and undisclosed-lien records come together
  | 'titleEntries'
  | 'owners'
  | 'inspections';

/** An NMVTIS title brand reported for this car. */
export interface BrandRecord {
  /** NMVTIS code, "09". */
  code: string;
  name: string;
  /** What the brand means. */
  about: string;
  /** bad = damage, total loss, theft or odometer trouble; warn = worth knowing (a former rental). */
  tone: 'bad' | 'warn';
  date: string;
  /** The state that reported it. */
  by: string;
  status: string;
}

/** A title on record with a state (NMVTIS). */
export interface TitleRecord {
  current: boolean;
  date: string;
  state: string;
  miles?: number;
  approx?: number;
  /** "38,008 mi", "Exempt" or ''. */
  mileage: string;
}

/** A car an insurer paid out, or one that went through a junk or salvage business (NMVTIS). */
export interface SalvageRecord {
  kind: 'total-loss' | 'junk-salvage';
  date: string;
  /** Who reported it. */
  by: string;
  city: string;
  state: string;
  /** "Sold", "To be determined", "Salvage". */
  disposition: string;
  /** "Yes" or "No"; '' when not said. */
  forExport: string;
  phone: string;
  email: string;
}

export interface OdometerRecord {
  date: string;
  miles?: number;
  /** A reading in kilometres, in miles: only to compare it with the others. */
  approx?: number;
  /** "38,006 mi" */
  mileage: string;
  /** "Title record (NMVTIS)", "Salvage auction", "Motor vehicle department". */
  source: string;
  place: string;
  /** Marked as possibly wrong by the provider: printed, never compared. */
  doubtful?: true;
  /** What the car was there for: "Passed emission inspection". */
  event: string;
}

export interface TheftRecord {
  /** Date of the last change to the record. */
  date: string;
  state: string;
  /** Reported stolen and not marked as closed. */
  active: boolean;
  /** The status as sent ("Inactive"). */
  status: string;
}
export interface ImpoundRecord {
  date: string;
  state: string;
}
/** A lien reported by a lender that may not be on the title. */
export interface LienRecord {
  date: string;
  holder: string;
}

/** A title or registration entry of a motor vehicle department, most of them with a lien. */
export interface TitleEntry {
  date: string;
  place: string;
  source: string;
  miles?: number;
  approx?: number;
  /** "38,008 mi", "61,000 km" or ''. */
  mileage: string;
  /** "Title issued or updated (lien reported)" */
  events: string[];
  lien: boolean;
}

export interface InspectionRecord {
  date: string;
  place: string;
  source: string;
  miles?: number;
  approx?: number;
  /** "38,008 mi", "61,000 km" or ''. */
  mileage: string;
  /** "Passed emission inspection" */
  results: string[];
  failed: boolean;
}

/** A listing at a salvage auction. */
export interface AuctionRecord {
  /** "IAAI" or "Copart" */
  house: string;
  lot: string;
  listed: string;
  /** Sale date. */
  date: string;
  place: string;
  /** The ownership document the car was sold with. */
  document: string;
  /** The state that issued it, when its name doesn't say so. */
  documentState?: string;
  /** Primary and secondary damage as listed. */
  damage: string[];
  condition: string;
  /** "Sold", "On minimum bid", "Pure sale" */
  status: string;
  price?: number;
  /** The bid that the listing recommended. */
  recommendedBid?: number;
  /** Actual cash value before the loss, as stated by the seller. */
  cashValue?: number;
  repairCost?: number;
  miles?: number;
  /** "Actual", "Not actual" */
  mileageStatus: string;
  seller: string;
  color: string;
  /** Engine, drive and fuel in the words of the listing. They can differ from what the VIN decodes to. */
  engine?: string;
  photos: string[];
}

/** The car offered for sale outside a salvage auction. */
export interface ListingRecord {
  date: string;
  /** "Listed for sale by a dealer" */
  what: string;
  price?: number;
  miles?: number;
  /** An eBay item number. */
  item: string;
}

export interface RecallRecord {
  campaign: string;
  /** "Air bags: frontal, driver side" */
  component: string;
  /** Date the recall was reported to NHTSA. */
  date: string;
  maker: string;
  summary: string;
  consequence: string;
  remedy: string;
  notes: string;
}

export interface OwnerRecord {
  number: number;
  current: boolean;
  /** Month the car was bought. */
  from: string;
  /** Month it changed hands; '' for the current owner. */
  to: string;
  /** "6 years 9 months"; '' for the current owner. */
  length: string;
  place: string;
  /** "Personal", "Rental", "Fleet, lease" */
  use: string;
  /** The last mileage on record in this owner's time. */
  miles?: number;
}

export interface VehicleGrade {
  /** "A" (best) to "F". */
  letter: string;
  /** 0–100, higher is better. */
  score?: number;
  /** `miles` and `source` belong to the mileage that the provider's model went by. */
  criteria: { name: string; value: string; letter: string; miles?: number; source?: string }[];
}

/** Black Book values in dollars, by the car's condition. */
export interface MarketValues {
  /** Black Book's name for the version: "XSE". */
  version: string;
  /** The day the values were published. */
  date: string;
  /** The version the values are for: "2012 Dodge Grand Caravan SXT". */
  of: string;
  /** `extraClean` is a condition above "clean". Black Book has none for trade-ins and old cars. */
  rows: { kind: 'Retail' | 'Trade-in' | 'Wholesale'; about: string; extraClean?: number; clean?: number; average?: number; rough?: number }[];
  /** Options found on this car whose price the values already count: "Duramax Diesel", 6000. */
  counted?: { name: string; amount: number }[];
  /** What Black Book asked for that version when it was new. */
  msrp?: number;
  /** Equipment that the values take for granted: "leather", "a sunroof". */
  assumes?: string[];
  /** What Black Book takes off for a car without something: "leather", 800. */
  without?: { name: string; amount: number }[];
}

/** The manufacturer's original warranty. */
export interface WarrantyRecord {
  /** "Basic", "Powertrain", "Rust" */
  name: string;
  /** "36,000 miles", "Unlimited miles" */
  distance: string;
  /** "36 months" */
  time: string;
  miles?: number;
  months?: number;
  /** Who lists it, when two sources name different limits: "Black Book". */
  by?: string;
}

export interface Field {
  label: string;
  value: string;
}
export interface SpecGroup {
  title: string;
  rows: Field[];
}

export interface VehicleHistory {
  vin: string;
  /** The provider's number for this report. */
  reportId: string;
  /** The day the report was made. */
  madeOn: string;
  missing: HistoryPart[];
  vehicle: {
    year: string;
    make: string;
    model: string;
    trim: string;
    body: string;
    engine: string;
    transmission: string;
    drive: string;
    fuel: string;
    country: string;
  };
  grade: VehicleGrade | null;
  brands: BrandRecord[];
  /** NMVTIS says that the VIN was reissued or changed. */
  vinChanged?: true;
  /** NMVTIS title brands looked up for this VIN and not reported. */
  brandsClear: string[];
  titles: TitleRecord[];
  salvage: SalvageRecord[];
  odometer: OdometerRecord[];
  thefts: TheftRecord[];
  impounds: ImpoundRecord[];
  liens: LienRecord[];
  titleEntries: TitleEntry[];
  auctions: AuctionRecord[];
  listings: ListingRecord[];
  recalls: RecallRecord[];
  owners: OwnerRecord[];
  inspections: InspectionRecord[];
  values: MarketValues | null;
  warranty: WarrantyRecord[];
  specs: SpecGroup[];
  equipment: { standard: string[]; optional: string[] };
  /** Records of a kind we have no section for yet: shown as they came, never dropped. */
  other: { title: string; records: Field[][] }[];
}
