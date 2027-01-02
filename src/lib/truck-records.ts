// The crashes and roadside inspections of one truck, bus or trailer, from the open data of the Federal Motor Carrier Safety Administration
// (FMCSA). Runs in the visitor's browser (see ./open-data.ts). What the files hold, and what not: ./truck-check.ts.
//
// The Crash File also has a text for what happened (crash_event_seq_id_desc). It is wrong for every crash since January 1, 2020 (see
// scripts/fetch-truck-stats.mjs), so never show it. The company's name and address are in the files too. We show only its USDOT number,
// which leads to the company's own record.

import { askOpenData, isoDay, type OpenRow } from '@/lib/open-data';
import { US_STATES } from '@/lib/us-states';

const SERVER = 'data.transportation.gov';
/** The newest ones, in case a VIN has more. Some trucks are inspected twice a week. */
export const MOST_CRASHES = 100;
export const MOST_INSPECTIONS = 200;

export interface Crash {
  day: string;
  /** "Olney, IL" */
  place: string;
  vehicles: number;
  killed: number;
  injured: number;
  towed: boolean;
  usdot?: string;
}

export interface Defect {
  /** FMCSA's own words. */
  text: string;
  outOfService: boolean;
}

export interface Inspection {
  day: string;
  /** "Tennessee", or "Federal inspector". */
  by: string;
  level: string;
  /** False when only the driver and the papers were checked. */
  vehicleChecked: boolean;
  afterCrash: boolean;
  usdot?: string;
  defects: Defect[];
}

export interface TruckRecords {
  /** "Truck tractor", as the inspector entered it. */
  kind?: string;
  crashes: Crash[];
  inspections: Inspection[];
}

const KINDS: Record<string, string> = {
  1: 'Bus', 2: 'Dolly converter', 3: 'Full trailer', 4: 'Limousine', 5: 'Motor coach', 7: 'Pole trailer', 8: 'School bus', 9: 'Semi-trailer',
  10: 'Straight truck', 11: 'Truck tractor', 12: 'Van', 14: 'Intermodal chassis', 15: 'Log trailer',
};
/** FMCSA's inspection levels: SRC.fmcsaGlossary. */
const LEVELS: Record<string, string> = {
  1: 'Full inspection (Level I)', 2: 'Walk-around inspection (Level II)', 3: 'Driver and papers only (Level III)', 4: 'Special check of single parts (Level IV)',
  5: 'Inspection of the vehicle only (Level V)', 6: 'Inspection of a radioactive shipment (Level VI)',
};
const STATES = new Map(US_STATES.map((s) => [s.abbr, s.name]));

const number = (s?: string) => Number(s) || 0;
const usdotOf = (s?: string) => (number(s) > 0 ? String(number(s)) : undefined);
const capitals = (s: string) => s.toLowerCase().replace(/(^|[\s\-'(.])(\p{L})/gu, (_, before: string, c: string) => before + c.toUpperCase());

/** "ALLEN (TOWNSHIP OF)", "PA" → "Allen Township, PA". Many crashes have no town: the files then say "NOT LISTED", "UNINCORPORATED" or a
 *  code. For these, the state alone: "Pennsylvania". */
export function placeText(city = '', state = ''): string {
  const town = city
    .replace(/^rural\b[\s(]*/i, '')
    .replace(/\(?(township|town|city|borough|village) of\)?\s*$/i, '$1')
    .replace(/[()]/g, '')
    .trim();
  const none = /^(|\d.*|.{1,2}|un\w*corporated.*|unknown.*|other.*|none|n\/?a|no[nt][\s-].*|out(side)? .*)$/i.test(town);
  if (none) return STATES.get(state) ?? (state || 'place not recorded');
  return [capitals(town), state].filter(Boolean).join(', ');
}

function crashesOf(rows: readonly OpenRow[]): Crash[] {
  // A corrected report can stand in the file twice.
  const once = new Map(rows.map((r) => [`${r.report_date} ${r.report_state} ${r.report_number}`, r]));
  return [...once.values()].map((r) => ({
    day: isoDay(r.report_date),
    place: placeText(r.city, r.state ?? r.report_state),
    vehicles: number(r.vehicles_in_accident),
    killed: number(r.fatalities),
    injured: number(r.injuries),
    towed: r.tow_away === 'Y',
    usdot: usdotOf(r.dot_number),
  }));
}

function inspectionsOf(rows: readonly OpenRow[], found: readonly OpenRow[]): Inspection[] {
  const defects = new Map<string, Map<string, boolean>>();
  for (const { unit = '', what, oos } of found) {
    if (!what) continue;
    const ofUnit = defects.get(unit) ?? new Map<string, boolean>();
    ofUnit.set(what, ofUnit.get(what) || oos === 'Y');
    defects.set(unit, ofUnit);
  }
  return rows.map((r) => ({
    day: isoDay(r.day),
    by: STATES.get(r.state ?? '') ?? (r.state === 'US' ? 'Federal inspector' : (r.state ?? '')),
    level: LEVELS[r.level ?? ''] ?? 'Inspection',
    vehicleChecked: r.level !== '3',
    afterCrash: r.after_crash === 'Y',
    usdot: usdotOf(r.dot),
    defects: [...(defects.get(r.unit ?? '') ?? [])]
      .map(([text, outOfService]) => ({ text, outOfService }))
      .sort((a, b) => Number(b.outOfService) - Number(a.outOfService)),
  }));
}

/** `vin`: one that passed vinProblem(). Throws when one of the three answers is missing, so that a gap never looks like a clean record. */
export async function truckRecords(vin: string, signal?: AbortSignal): Promise<TruckRecords> {
  const [crashes, inspections, defects] = await Promise.all([
    askOpenData(SERVER, 'aayw-vxb3',
      `SELECT report_date, report_state, report_number, state, city, vehicles_in_accident, fatalities, injuries, tow_away, dot_number
       WHERE vehicle_identification_number = '${vin}' ORDER BY report_date DESC LIMIT ${MOST_CRASHES}`, signal),
    askOpenData(SERVER, 'wt8s-2hbx',
      `SELECT insp_unit_id AS unit, insp_unit_type_id AS kind, @i.insp_date AS day, @i.report_state AS state, @i.insp_level_id AS level,
       @i.post_acc_ind AS after_crash, @i.dot_number AS dot
       JOIN @fx4q-ay7w AS @i ON @i.inspection_id::text = inspection_id
       WHERE insp_unit_vehicle_id_number = '${vin}' ORDER BY @i.insp_date DESC LIMIT ${MOST_INSPECTIONS}`, signal),
    // Parts 393 and 396 of the rules are about the condition of the vehicle. The others are about the driver's hours, permits and the like.
    askOpenData(SERVER, 'wt8s-2hbx',
      `SELECT insp_unit_id AS unit, @d.viol_desc AS what, @d.out_of_service_indicator AS oos
       JOIN @876r-jsdb AS @d ON @d.insp_unit_id = insp_unit_id::text
       WHERE insp_unit_vehicle_id_number = '${vin}' AND @d.part_no IN ('393', '396') LIMIT 5000`, signal),
  ]);
  return {
    kind: KINDS[inspections.find((r) => r.kind && KINDS[r.kind])?.kind ?? ''],
    crashes: crashesOf(crashes),
    inspections: inspectionsOf(inspections, defects),
  };
}
