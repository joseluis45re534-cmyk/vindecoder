// Official lookups that take a license plate without proof that the car is yours, for the tables on /license-plate-lookup. Thefts and
// recalls by plate are in ./theft-lookups.ts and ./recall-lookups.ts. Each page was read on PLATE_LOOKUPS_CHECKED. For registrations and
// emissions tests, the websites of all 50 states were searched; the cities are examples, because many others have such a page. Never add
// a private site, or a lookup that wants the owner's data (New York), a part of the VIN (California, Idaho, Ohio, Rhode Island, Texas,
// Vermont), or an account (Indiana, New Mexico, Tennessee). No lookup may ever be described as showing the owner: federal law forbids it.
// Read all of them again once a year.

import { SRC } from '@/lib/sources';
import { statesText } from '@/lib/state-rules';
import { listText } from '@/lib/wording';

export const PLATE_LOOKUPS_CHECKED = '2027-01-02';

export type PlateTopic = 'registration' | 'emissions' | 'tickets' | 'towed';

export interface PlateLookup {
  topic: PlateTopic;
  place: string;
  /** Who runs the lookup. */
  by: string;
  href: string;
  /** What the visitor types in. */
  enter: string;
  shows: string;
}

export const PLATE_LOOKUPS: readonly PlateLookup[] = [
  {
    topic: 'registration', place: 'Connecticut', by: 'Department of Motor Vehicles', enter: 'Plate and plate class',
    href: 'https://dmvcivls-wselfservice.ct.gov/Registration/VerifyRegistration',
    shows: 'Whether the DMV has a problem on file for the registration. The class, such as “Passenger”, is on the registration card.',
  },
  {
    topic: 'registration', place: 'Georgia', by: 'Department of Revenue', enter: 'Plate and county, or VIN',
    href: 'https://eservices.drives.ga.gov/?link=VhcStatus',
    shows: 'The vehicle, and the status of its registration, its insurance, and its emissions test.',
  },
  {
    topic: 'registration', place: 'Massachusetts', by: 'Registry of Motor Vehicles', enter: 'Plate and plate type',
    href: 'https://www.mass.gov/how-to/check-the-status-of-your-vehicle-registration',
    shows: 'The status and the expiration date, the year, make, and model, the last inspection, and the insurance.',
  },
  {
    topic: 'registration', place: 'Wisconsin', by: 'Department of Transportation', enter: 'Plate',
    href: 'https://wisconsindot.gov/Pages/online-srvcs/other-servs/plate-search.aspx',
    shows: 'The expiration date, the year, and the make. No name or address. Type the number 0 instead of the letter O.',
  },
  {
    topic: 'emissions', place: 'California', by: 'Bureau of Automotive Repair', enter: 'Plate or VIN',
    href: SRC.caSmog.href,
    shows: 'The results of past smog checks. New ones are added every night.',
  },
  {
    topic: 'emissions', place: 'Missouri', by: 'Gateway Vehicle Inspection Program', enter: 'Plate or VIN',
    href: 'https://gatewayvip.mo.gov/locate-a-gvip-station-near-you/',
    shows: 'The report of the last emissions test, for cars from the St. Louis area. The search is on the “information portal” that this page links.',
  },
  {
    topic: 'emissions', place: 'Wisconsin', by: 'Vehicle Inspection Program', enter: 'Plate or VIN',
    href: 'https://www.wisconsinvip.org/Wivippublic/Pages/VehicleLookup.aspx',
    shows: 'The result of the last emissions test.',
  },
  {
    topic: 'tickets', place: 'Baltimore', by: 'City of Baltimore', enter: 'Plate or ticket number',
    href: SRC.baltimoreTickets.href,
    shows: 'Parking, red light, and speeding tickets. A new one can take two business days to show up.',
  },
  {
    topic: 'tickets', place: 'New York City', by: 'Department of Finance', enter: 'Plate and its state',
    href: 'https://a836-citypay.nyc.gov/citypay/Parking',
    shows: 'Parking tickets, and violations caught by red light, speed, and bus lane cameras. Takes plates from every state.',
  },
  {
    topic: 'tickets', place: 'Seattle', by: 'Municipal Court', enter: 'Plate',
    href: 'https://www.seattle.gov/courts/tickets-and-payments/my-car-got-booted/check-for-unpaid-tickets',
    shows: 'Parking and other vehicle tickets. The page explains where to type the plate in the court’s portal.',
  },
  {
    topic: 'towed', place: 'Boston', by: 'City of Boston', enter: 'Plate, or three characters of it',
    href: 'https://www.cityofboston.gov/towing/search/',
    shows: 'Most cars towed in the last month. For the newest ones, call the tow line.',
  },
  {
    topic: 'towed', place: 'Chicago', by: 'City of Chicago', enter: 'Plate or VIN',
    href: 'https://webapps1.chicago.gov/vehiclesearch/',
    shows: 'Cars that the city towed or moved to another spot. Not the ones that a private company towed.',
  },
  {
    topic: 'towed', place: 'New York City', by: 'City of New York', enter: 'Plate, its state, and plate type',
    href: SRC.nycTowed.href,
    shows: 'Where the car is, who towed it, and what it costs to get it back. A new tow can take two hours to show up.',
  },
];

export const plateLookups = (topic: PlateTopic) => PLATE_LOOKUPS.filter((l) => l.topic === topic);
/** "Connecticut, Georgia, Massachusetts, and Wisconsin" */
export const platePlaces = (topic: PlateTopic) => listText(plateLookups(topic).map((l) => l.place));
/** "four states" */
export const plateStates = (topic: PlateTopic) => statesText(plateLookups(topic).map((l) => ({ state: l.place })));
