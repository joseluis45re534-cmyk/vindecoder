// Reads a VIN by the federal rule alone (49 CFR 565.15, SRC.vinContent), for the reader on /vin-decoder. It runs in the
// visitor's browser and asks nobody. Positions 4 to 8 are each maker's own code: the free preview decodes those.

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

/** The makes that NHTSA lists under the first three characters; first those whose own company registered the code. */
export function vinMakers(vin: string): string[] {
  const wmi = vin.slice(0, 3);
  const listed = Object.keys(VIN_MAKERS).filter((name) => VIN_MAKERS[name].includes(wmi));
  const foreign = (name: string) => Number(VIN_MAKERS[name].includes(`${wmi}*`));
  return wmi.length < 3 ? [] : listed.sort((a, b) => foreign(a) - foreign(b));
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
