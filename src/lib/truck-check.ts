// The texts and figures of /semi-truck-vin-check that other places use too (llms files, the blog writer's facts, the truck guide). The
// figures are generated (./truck-stats.ts), the lookup itself is ./truck-records.ts.

import { CRASHED_KINDS, CRASHED_MONTH, CRASHED_YEARS, ROADSIDE, TRUCKS_RETRIEVED, TRUCK_DEFECTS } from '@/lib/truck-stats';
import { count, monthText } from '@/lib/wording';

export const TRUCK_CHECK_PATH = '/semi-truck-vin-check';

/** Heavy pickups and vans that companies use: their model pages point to the lookup. */
export const WORK_VEHICLES: ReadonlySet<string> = new Set([
  'ford/f-250', 'ford/f-350', 'ford/transit', 'chevrolet/silverado-2500', 'chevrolet/express', 'gmc/sierra-2500', 'ram/2500', 'ram/3500',
  'ram/promaster', 'mercedes-benz/sprinter',
]);

const share = (part: number, all: number) => `${Math.round((100 * part) / all)}%`;

/** The vehicles whose crashes were counted are those that were inspected at the roadside in this month. */
export const CRASHED_IN = monthText(`${CRASHED_MONTH}-15`);
const [semis, semisCrashed] = CRASHED_KINDS.semi;
export const SEMI_TRUCKS = count(semis);
/** Semi trucks with at least one crash on file. */
export const SEMI_CRASHED = share(semisCrashed, semis);
export const crashedShare = (kind: 'straight' | 'schoolBus' | 'coach') => share(CRASHED_KINDS[kind][1], CRASHED_KINDS[kind][0]);
/** "one in 335" */
export const TRAILERS_CRASHED = `one in ${Math.round(CRASHED_KINDS.trailer[0] / CRASHED_KINDS.trailer[1])}`;

/** Every second model year, from the year before last. The newest trucks have hardly been driven, and a few of the 1990s share their year code. */
export const CRASHED_BY_YEAR = CRASHED_YEARS
  .filter(([year]) => year < Number(TRUCKS_RETRIEVED.slice(0, 4)) - 1 && year % 2 === 1)
  .map(([year, trucks, crashed]) => ({ year, trucks, percent: Math.round((100 * crashed) / trucks) }));
const ofYear = (year: number) => `${CRASHED_BY_YEAR.find((y) => y.year === year)!.percent}%`;

const examined = ROADSIDE.checked.reduce((n, [, all]) => n + all, 0);
const takenOff = ROADSIDE.checked.reduce((n, [, , out]) => n + out, 0);
/** How often inspectors examined the vehicle itself, and how often it had to stay off the road after that. */
export const TIMES_EXAMINED = `${(examined / 1e6).toFixed(1)} million`;
export const TAKEN_OFF = share(takenOff, examined);
/** Rounded down: "220,000". */
export const LIGHT_TRUCKS = count(Math.floor(ROADSIDE.lightTrucks / 10_000) * 10_000);

/** Defects that took a truck off the road, by part. */
export const offRoad = (part: (typeof TRUCK_DEFECTS)[number][0]) => TRUCK_DEFECTS.find(([p]) => p === part)![2];

export const CRASHED_ANSWER =
  `Almost one in four. We looked up ${SEMI_TRUCKS} semi trucks that were inspected at the roadside in ${CRASHED_IN}, and ${SEMI_CRASHED} of them have ` +
  `at least one reported crash on file. Among the trucks of model year 2023 it is ${ofYear(2023)}, and among those of 2015 it is ${ofYear(2015)}.`;
export const DEFECTS_ANSWER =
  `Mostly bad brakes and tires. Since January 2024, inspectors have examined commercial vehicles at the roadside ${TIMES_EXAMINED} times. In ${TAKEN_OFF} of ` +
  'these inspections, the vehicle or its trailer had to stay off the road until it was repaired.';
export const TRUCK_LOOKUP_ANSWER =
  'The U.S. Department of Transportation publishes the truck and bus crashes that the states report, and all roadside inspections since January ' +
  '2024. Our lookup searches both by VIN, for free and without an account.';
