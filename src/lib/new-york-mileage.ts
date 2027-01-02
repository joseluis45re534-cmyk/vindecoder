// The mileage of one car at each of its inspections in New York State, from the state's open data: for the lookup on /odometer-check.
// Runs in the visitor's browser (see ./open-data.ts). The data goes back five years, and new inspections come in every week.

import { askOpenData, isoDay, type OpenRow } from '@/lib/open-data';

/** A reading that is this many miles lower than an earlier one gets a warning. Less is a misread digit or the same number typed twice. */
export const LOWER_BY = 100;

/** New York cuts the name of the maker to five letters. */
const MAKERS: Record<string, string> = {
  CADIL: 'CADILLAC', CHEVR: 'CHEVROLET', CHRYS: 'CHRYSLER', FREIG: 'FREIGHTLINER', GENES: 'GENESIS', HYUND: 'HYUNDAI', INFIN: 'INFINITI',
  INTER: 'INTERNATIONAL', JAGUA: 'JAGUAR', KENWO: 'KENWORTH', 'LA/RO': 'LAND ROVER', LINCO: 'LINCOLN', MASER: 'MASERATI', 'ME/BE': 'MERCEDES-BENZ',
  MERCU: 'MERCURY', MITSU: 'MITSUBISHI', NISSA: 'NISSAN', PETER: 'PETERBILT', PONTI: 'PONTIAC', PORSC: 'PORSCHE', RIVIA: 'RIVIAN', SATUR: 'SATURN',
  SUBAR: 'SUBARU', SUZUK: 'SUZUKI', TOYOT: 'TOYOTA', VOLKS: 'VOLKSWAGEN',
};

export interface Reading {
  day: string;
  /** Undefined: the station entered 0, which stands for a broken or missing odometer. */
  miles?: number;
  /** Miles since the last reading before this one. Negative: this one is lower. */
  since?: number;
  /** At least LOWER_BY miles below an earlier reading. */
  lower: boolean;
}

export interface NewYorkRecord {
  /** "2022 TOYOTA SIENNA". The model is what the state wrote: "TRANSITCONNECT". */
  car?: string;
  /** From the newest to the oldest. */
  readings: Reading[];
}

/** Rows from the newest to the oldest. A car that failed comes back for a second visit, often on the same day: one reading a day is enough. */
export function readingsOf(rows: readonly OpenRow[]): Reading[] {
  const days = new Map<string, number | undefined>();
  for (const r of [...rows].reverse()) {
    const day = isoDay(r.inspection_date);
    const miles = Number(r.odometer_reading) || undefined;
    if (day && (miles || !days.has(day))) days.set(day, miles);
  }
  let last: number | undefined;
  let highest = 0;
  const readings = [...days].map(([day, miles]): Reading => {
    const reading = { day, miles, since: miles && last !== undefined ? miles - last : undefined, lower: !!miles && miles <= highest - LOWER_BY };
    if (miles) {
      last = miles;
      highest = Math.max(highest, miles);
    }
    return reading;
  });
  return readings.reverse();
}

/** `vin`: one that passed vinProblem(). */
export async function newYorkMileage(vin: string, signal?: AbortSignal): Promise<NewYorkRecord> {
  const rows = await askOpenData('data.ny.gov', 'vezn-fmmk',
    `SELECT inspection_date, odometer_reading, model_year, make_code, model_name WHERE vin = '${vin}' ORDER BY inspection_date DESC LIMIT 200`, signal);
  const [newest] = rows;
  return {
    car: newest && [newest.model_year, MAKERS[newest.make_code ?? ''] ?? newest.make_code, newest.model_name].filter(Boolean).join(' '),
    readings: readingsOf(rows),
  };
}
