// The figures on /most-totaled-cars, /most-flooded-cars, /worst-cars-to-buy and /odometer-check. Each was read on 2026-12-31 on the
// page named next to it (SRC in ./sources.ts). Nobody counts total losses or flooded cars by model, so there is no
// ranking of models here: never add one without a source that counts them.
//
// To refresh: CCC reports in spring and October, CARFAX every August to October (floods) and in December (odometers), and
// NHTSA when it confirms another air bag death. Change the figure here, read every sentence that uses it again (./problem-pages.ts and the three
// pages), and set the pages' dates in ./site.ts.

import { SRC } from '@/lib/sources';
import { percent } from '@/lib/wording';

type Source = { readonly label: string; readonly href: string };

/** Claims and valuations that went through CCC's network in the first half of 2026 (cccShare, cccValues). */
export const TOTAL_LOSS = {
  /** Claims, for every kind of damage, that ended in a total loss. */
  claims: '23.5%',
  /** Totaled cars that were seven years or older. */
  sevenPlus: '74.3%',
  /** Damaged cars that could still be driven, but were totaled. */
  drivable: '11.2%',
} as const;

/**
 * CARFAX's estimates of water-damaged cars on the road: October 2026 (floodStates) and September 2024
 * (floodStates2024). `before` is missing for states that weren't among the first ten in 2024.
 */
export const FLOOD_STATES: { state: string; cars: number; before?: number }[] = [
  { state: 'Florida', cars: 75000, before: 62700 },
  { state: 'Texas', cars: 67100, before: 64000 },
  { state: 'Kentucky', cars: 31600, before: 30200 },
  { state: 'California', cars: 25200, before: 20200 },
  { state: 'Pennsylvania', cars: 23600, before: 21800 },
  { state: 'North Carolina', cars: 19700, before: 14300 },
  { state: 'New Jersey', cars: 18300, before: 15600 },
  { state: 'South Carolina', cars: 16100 },
  { state: 'New York', cars: 14900, before: 15300 },
  { state: 'Tennessee', cars: 14100 },
];

/** Cars damaged by single hurricanes, most first. NICB counted insured cars, CARFAX estimates how many were flooded. */
export const FLOOD_STORMS: { storm: string; year: number; cars: number; prefix?: string; counted: string; source: Source }[] = [
  { storm: 'Harvey', year: 2017, cars: 422000, prefix: 'more than', counted: "Insured cars taken to insurers' salvage sites by October 2017 (NICB)", source: SRC.nicbStorms },
  { storm: 'Ian', year: 2022, cars: 358000, prefix: 'up to', counted: 'Estimate of flooded cars (CARFAX)', source: SRC.floodMilton },
  { storm: 'Katrina', year: 2005, cars: 300000, prefix: 'about', counted: 'Insurance claims (NICB)', source: SRC.nicbStorms },
  { storm: 'Sandy', year: 2012, cars: 250500, counted: 'Insurance claims (NICB)', source: SRC.nicbStorms },
  { storm: 'Irma', year: 2017, cars: 215000, prefix: 'more than', counted: 'Insurance claims in Florida by October 2017 (NICB)', source: SRC.nicbStorms },
  { storm: 'Helene', year: 2024, cars: 138000, prefix: 'about', counted: 'Estimate of flooded cars in six states (CARFAX)', source: SRC.floodHelene },
  { storm: 'Milton', year: 2024, cars: 120000, prefix: 'about', counted: 'Estimate of flooded cars in Florida (CARFAX)', source: SRC.floodMilton },
];

/**
 * Share of the recalled vehicles that were repaired, by the age of the oldest vehicle in the recall: recalls of light
 * vehicles from 2018 to 2022, after five quarterly reports (recallRates, table 2; NHTSA, January 2025, read 2026-12-31).
 */
const REPAIRED_BY_AGE = { upTo3: 84.1, from4To9: 62.6, from10: 34.2 } as const;
/** The three figures in one sentence, for /recalls, /most-recalled-cars, llms-full.txt and the blog writer. */
export const REPAIRED_BY_AGE_TEXT =
  `In the recalls from 2018 to 2022 that NHTSA studied, ${percent(REPAIRED_BY_AGE.upTo3)} of the vehicles were repaired when the oldest car ` +
  `in the recall was up to 3 years old, ${percent(REPAIRED_BY_AGE.from4To9)} when it was 4 to 9 years old, and ` +
  `${percent(REPAIRED_BY_AGE.from10)} when it was 10 years or older.`;

/** CARFAX's estimate of the cars on U.S. roads with a rolled-back odometer (rollbacks, read 2027-01-01). */
export const ROLLED_BACK = {
  month: 'December 2026',
  cars: '2.5 million',
  /** More than five years earlier. */
  more: '20%',
  /** Average per car: the missing miles, and how much less it was worth. */
  miles: '57,000',
  dollars: '$2,500',
  /** The states with the most of them. */
  states: 'California, Texas, and Florida',
} as const;

/** Deaths NHTSA links to the banned DTN60DB air bag inflator, as of its alert of September 3, 2026 (nhtsaAirBagAlert). */
export const AIR_BAG_DEATHS = 11;
