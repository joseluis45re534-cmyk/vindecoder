// Official lookups where anybody can see whether the police have a theft report for a car, for the table on /stolen-vehicle-check.
// Each was read on the authority's own page on THEFT_LOOKUPS_CHECKED; Florida's didn't open from here, so its words come from the
// search index. NICB's VINCheck isn't in the list, because its reports come from insurers. Never add a private site, or one that an
// authority's page doesn't describe as a search for stolen vehicles: Virginia's $12 vehicle record doesn't mention thefts, and Utah's
// and Wisconsin's searches are for impounded cars and for plates. Puerto Rico ordered a public lookup by law in 2024, but nothing
// confirmed that it runs. Read all of them again once a year, and look for new ones.

import { listText } from '@/lib/wording';

export const THEFT_LOOKUPS_CHECKED = '2027-01-01';

export interface TheftLookup {
  /** Where the thefts were reported. */
  place: string;
  /** Who runs the lookup. */
  by: string;
  href: string;
  /** What the visitor types in. */
  enter: string;
  /** Takes a license plate as well. */
  plate?: true;
  /** Only when it isn't free. */
  cost?: string;
  abroad?: true;
  shows: string;
}

export const THEFT_LOOKUPS: readonly TheftLookup[] = [
  {
    place: 'Alaska', by: 'State Troopers', enter: 'VIN or plate', plate: true,
    href: 'https://hotsheets.dps.alaska.gov/AST/Stolen-Vehicle-Hot-Sheet',
    shows: 'The list of all vehicles and license plates reported stolen, to search or download. New every night.',
  },
  {
    place: 'Arizona', by: 'Attorney General', enter: 'VIN or plate', plate: true,
    href: 'https://theftaz.azag.gov/',
    shows: 'Vehicles stolen in Arizona, as reported by the police agencies that take part. Also motorcycles, ATVs, and trailers. Updated twice a day.',
  },
  {
    place: 'Arkansas', by: 'Crime Information Center', enter: 'VIN or plate', plate: true, cost: '$12',
    href: 'https://acic-hvc.ark.org/',
    shows: 'Whether the vehicle is on record as stolen. It costs $12, and the answer comes by e-mail within two business days.',
  },
  {
    place: 'Chicago', by: 'Chicago Police', enter: 'VIN or plate', plate: true,
    href: 'https://publicsearch2.chicagopolice.org/FindMyCar',
    shows: 'Vehicles reported stolen to the Chicago police, and those that the city towed or impounded. Updated every hour.',
  },
  {
    place: 'Colorado', by: 'Department of Public Safety', enter: 'VIN and model year',
    href: 'https://secure.colorado.gov/apps/dps/mvvs/public/entry.jsf',
    shows: 'Vehicles currently reported stolen in the files of the Colorado Crime Information Center.',
  },
  {
    place: 'Florida', by: 'Department of Law Enforcement', enter: 'VIN or plate', plate: true,
    href: 'https://pas.fdle.state.fl.us/pas/restricted/PAS/StolenVehicles.jsf',
    shows: 'Vehicles that police agencies in Florida entered as stolen. The state says that the list may not be current or complete.',
  },
  {
    place: 'Canada', by: 'RCMP, the federal police', enter: 'VIN', abroad: true,
    href: 'https://cpic-cipc.ca/sve-rve-eng.htm',
    shows: 'Vehicles reported stolen to the police anywhere in Canada. Updated every day.',
  },
  {
    place: 'Mexico', by: 'REPUVE, the vehicle register', enter: 'VIN, plate, or register number', plate: true, abroad: true,
    href: 'https://www.gob.mx/sesnsp/acciones-y-programas/consulta-ciudadana-del-registro-publico-vehicular-repuve',
    shows: 'Whether the vehicle has a theft report in Mexico. In Spanish: the VIN is called NIV there.',
  },
];

const places = (wanted: (l: TheftLookup) => boolean) => listText(THEFT_LOOKUPS.filter((l) => !l.abroad && wanted(l)).map((l) => l.place));

/** "Alaska, Arizona, Chicago, Colorado, and Florida" */
export const FREE_THEFT_PLACES = places((l) => !l.cost);
/** "Alaska, Arizona, Arkansas, Chicago, and Florida" */
export const PLATE_THEFT_PLACES = places((l) => Boolean(l.plate));
/** "Alaska, Arizona, Chicago, and Florida" */
export const FREE_PLATE_THEFT_PLACES = places((l) => Boolean(l.plate) && !l.cost);
