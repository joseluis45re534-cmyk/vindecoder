// Reads a VIN by the federal rule alone (49 CFR 565.15, SRC.vinContent), for the reader on /vin-decoder. It runs in the
// visitor's browser and asks nobody. Positions 4 to 8 are each maker's own code: the free preview decodes those.

import { MOTORCYCLE_MAKERS, TRUCK_MAKERS } from '@/lib/maker-wmis';
import { VIN_MAKERS } from '@/lib/vin-makers';
import REGIONS from '@/lib/wmi-regions.json';

/** The rule's own example (Table VI): its products add up to 411, and 411 divided by 11 leaves 4. */
export const EXAMPLE_VIN = '1G4AH59H45G118341';

/** What each letter counts as (Table III). Digits keep their value; I, O and Q are never used. */
export const LETTER_VALUES: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9, S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
/** What the value in each position is multiplied by (Table IV). */
export const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
/** Position 10: these 30 codes stand for 1980 to 2009 and again for 2010 to 2039 (Table VII). */
export const YEAR_CODES = 'ABCDEFGHJKLMNPRSTVWXY123456789';
export const FIRST_YEAR = 1980;
export const CYCLE = YEAR_CODES.length;

export const vinSum = (vin: string) => [...vin].reduce((sum, c, i) => sum + (LETTER_VALUES[c] ?? Number(c)) * WEIGHTS[i], 0);

export function checkDigit(vin: string): string {
  const rest = vinSum(vin) % 11;
  return rest === 10 ? 'X' : String(rest);
}

/** The two years position 10 can stand for. `car` follows position 7, which decides only for cars and for SUVs and trucks up to
 *  10,000 lb: a digit there means 1980 to 2009, a letter 2010 to 2039. Undefined: the character isn't a year code. */
export function modelYears(vin: string): { car: number; other: number } | undefined {
  const i = YEAR_CODES.indexOf(vin[9]);
  if (i < 0) return undefined;
  const early = FIRST_YEAR + i;
  return /\d/.test(vin[6]) ? { car: early, other: early + CYCLE } : { car: early + CYCLE, other: early };
}

const ORDER = 'ABCDEFGHJKLMNPRSTUVWXYZ1234567890';

/** The country where the maker's code is registered, by the first two characters (ISO 3780): not always where the car was built. */
export function vinCountry(vin: string): string | undefined {
  const at = ORDER.indexOf(vin.charAt(1) || '-');
  return REGIONS.find(([first, from, to]) => first === vin[0] && at >= ORDER.indexOf(from) && at <= ORDER.indexOf(to))?.[3];
}

/** The makers of one list whose VINs start like this one; first those whose own company registered the code. */
function listed(makers: Record<string, string>, vin: string): string[] {
  const wmi = vin.slice(0, 3);
  const borrowed = (name: string) => Number(makers[name].includes(`${wmi}*`));
  return wmi.length < 3 ? [] : Object.keys(makers).filter((name) => makers[name].includes(wmi)).sort((a, b) => borrowed(a) - borrowed(b));
}

/** The car brands that NHTSA lists under the first three characters. */
export const vinMakers = (vin: string): string[] => listed(VIN_MAKERS, vin);

/** "1HD 5HD 932" → [["United States", ["1HD", "5HD"]], ["Brazil", ["932"]]], the United States first. */
export function codesByCountry(codes: string): [country: string, codes: string[]][] {
  const groups = new Map<string, string[]>();
  for (const c of codes.split(' ')) {
    const country = vinCountry(c) ?? 'country unknown';
    groups.set(country, [...(groups.get(country) ?? []), c]);
  }
  const abroad = (country: string) => Number(country !== 'United States');
  return [...groups].sort(([a], [b]) => abroad(a) - abroad(b));
}

/** The same as text: "1HD, 5HD (United States); 932 (Brazil)". */
export const codesText = (codes: string) => codesByCountry(codes).map(([country, list]) => `${list.join(', ')} (${country})`).join('; ');

export interface BigMakers {
  kind: 'motorcycle' | 'truck';
  names: string[];
  /** A truck's code for a chassis that another company finishes. */
  chassis: boolean;
}

/** The same for motorcycles and heavy trucks. No car brand uses their codes, and position 7 doesn't decide their year. */
export function bigMakers(vin: string): BigMakers | undefined {
  const bikes = listed(MOTORCYCLE_MAKERS, vin);
  const names = bikes.length ? bikes : listed(TRUCK_MAKERS, vin);
  if (!names.length) return undefined;
  return bikes.length
    ? { kind: 'motorcycle', names, chassis: false }
    : { kind: 'truck', names, chassis: new RegExp(`${vin.slice(0, 3)}\\*?\\+`).test(TRUCK_MAKERS[names[0]]) };
}

/** Characters that are easily read or typed for one another. */
const LOOKALIKES = ['5S', '8B', '2Z', '6G', '0D', 'UV', '1L', '17', '4A'];

export interface Slip {
  position: number;
  read: string;
  instead: string;
}

/** When the check digit doesn't fit: each single look-alike that would make it fit. */
export function likelySlips(vin: string): Slip[] {
  return [...vin].flatMap((read, i) =>
    LOOKALIKES.filter((pair) => i !== 8 && pair.includes(read))
      .map((pair) => pair.replace(read, ''))
      .filter((instead) => i < 13 || /\d/.test(instead)) // the last four characters are digits on every vehicle
      .filter((instead) => i !== 9 || YEAR_CODES.includes(instead))
      .filter((instead) => checkDigit(vin.slice(0, i) + instead + vin.slice(i + 1)) === vin[8])
      .map((instead) => ({ position: i + 1, read, instead })),
  );
}
