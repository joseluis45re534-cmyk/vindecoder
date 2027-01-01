// Which model years of one model can be compared by owner complaints. No imports here: scripts/build-recall-ranking.mjs uses this file too,
// so that /years-to-avoid, /worst-cars-to-buy and the model pages (model-pages.ts) never name different years.

export interface YearCount {
  year: number;
  recalls: number | null;
  complaints: number | null;
  /** Complaints filed by the end of the second year after the model year: see EARLY_YEARS in scripts/fetch-model-nhtsa.mjs. */
  early?: number;
}

/** NHTSA changed its crash tests, the dummies and the scoring with model year 2011, and says never to compare the stars from before with
 *  those from after (SRC.starsSince2011). So the stars of older cars are neither read nor shown. */
export const FIRST_RATED_YEAR = 2011;

/** Model years with hardly any complaints between two years with many: NHTSA's data has 27 for the 2016 GMC Sierra 1500, but 731 for 2015
 *  and 363 for 2017. Few cars were sold then, or the data has a hole. Left as it is, such a year would look like the one to buy. */
const MANY = 30;
const HARDLY_ANY = 0.1; // of the smaller one of its neighbours
export const thinYears = (years: readonly YearCount[]): number[] =>
  years.filter((y, i) => {
    const around = Math.min(years[i - 1]?.complaints ?? 0, years[i + 1]?.complaints ?? 0);
    return y.complaints !== null && around >= MANY && y.complaints < HARDLY_ANY * around;
  }).map((y) => y.year);

/** Years a comparison needs, and complaints its leading year needs: below that, the order is chance. */
export const ENOUGH_YEARS = 4;
export const ENOUGH_COMPLAINTS = 20;

/** The model years that can be compared at the same age, oldest first; null when they are too few. */
export function comparableYears<Y extends YearCount>(all: readonly Y[]): (Y & { early: number })[] | null {
  const thin = thinYears(all);
  const years = all.filter((y): y is Y & { early: number } => y.early !== undefined && !thin.includes(y.year));
  return years.length >= ENOUGH_YEARS && Math.max(...years.map((y) => y.early)) >= ENOUGH_COMPLAINTS ? years : null;
}

/** The model year with the highest count, or the two that share it; null when no year stands out. */
export function leadingYears<Y>(years: readonly Y[], countOf: (y: Y) => number): { top: Y[]; most: number } | null {
  const most = Math.max(0, ...years.map(countOf));
  const top = years.filter((y) => countOf(y) === most);
  return most > 0 && top.length <= 2 && top.length < years.length ? { top, most } : null;
}
