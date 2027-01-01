// The car makers' own free recall lookups: the table on /recalls, and the line
// about recalls of one car on every brand and model page.
//
// `shows` and `also` say only what the maker's page says about its search. We
// read each page or, where it turns scripts away, its text through a search
// limited to the maker's own site. 49 CFR 573.15 makes the larger makers run
// these pages and link them from their US home page, so that link is the place
// to look when an address stops working. Makers move them: check every few
// months, and then change RECALL_LOOKUPS_CHECKED.

export const RECALL_LOOKUPS_CHECKED = '2027-01-01';

/** NHTSA's search is sure to go back this many years. Older recalls it shows only for makers that supply them. */
export const NHTSA_RECALL_YEARS = 15;

export interface RecallLookup {
  /** Id of its row on /recalls. */
  id: string;
  /** The brands it covers, the one people look for first. The slug is there when we have a page about the brand. */
  brands: readonly (readonly [name: string, slug?: string])[];
  href: string;
  /** The address, short enough to type. */
  site: string;
  /** Completes "It shows …". */
  shows: string;
  /** One more thing worth knowing, as a full sentence. */
  also?: string;
  /** The first year it covers, where the page names one. */
  from?: number;
  /** For a lookup that several brands share: its name, and what to say after it. */
  shared?: readonly [name: string, note: string];
}

const HONDA = "safety recalls of the last 15 years that haven't been repaired on the car";
const RECENT = 'recalls of the last 15 years, for cars from model year 1995 on';
const FORD = {
  shows: 'recalls since January 1, 2004, and customer satisfaction programs',
  also: 'Those programs often end after some time or mileage; recalls do not.',
  from: 2004,
} as const;

export const RECALL_LOOKUPS: readonly RecallLookup[] = [
  { id: 'lookup-acura', brands: [['Acura', 'acura']], href: 'https://owners.acura.com/service-maintenance/recalls/', site: 'owners.acura.com', shows: HONDA },
  { id: 'lookup-audi', brands: [['Audi', 'audi']], href: 'https://www.audiusa.com/en/recalls/', site: 'audiusa.com', shows: 'recalls and service campaigns of the last 15 years' },
  {
    id: 'lookup-bmw',
    brands: [['BMW', 'bmw']],
    href: 'https://www.bmwusa.com/safety-and-emission-recalls.html',
    site: 'bmwusa.com/recall',
    shows: 'recalls since 1999',
    also: 'A repair can take up to 30 days to show.',
    from: 1999,
  },
  {
    id: 'lookup-gm',
    brands: [
      ['Chevrolet', 'chevrolet'], ['GMC', 'gmc'], ['Cadillac', 'cadillac'], ['Buick', 'buick'],
      ['Pontiac'], ['Hummer'], ['Saturn'], ['Oldsmobile'], ['Saab'],
    ],
    href: 'https://experience.gm.com/ownercenter/recalls',
    site: 'experience.gm.com',
    shows: "recalls that haven't been repaired on the car",
    shared: ["GM's lookup", ' for all its brands'],
  },
  {
    id: 'lookup-mopar',
    brands: [['Chrysler', 'chrysler'], ['Dodge', 'dodge'], ['Jeep', 'jeep'], ['Ram', 'ram'], ['Fiat', 'fiat'], ['Alfa Romeo']],
    href: 'https://www.mopar.com/en-us/my-vehicle/recalls/search.html',
    site: 'mopar.com',
    shows: 'current recalls and service campaigns',
    also: 'You can also ask there for your money back if you paid for a recall repair.',
    shared: ["Mopar's lookup", ' (the service brand of Chrysler, Dodge, Jeep, Ram, and Fiat)'],
  },
  { id: 'lookup-ford', brands: [['Ford', 'ford'], ['Mercury']], href: 'https://www.ford.com/support/recalls/', site: 'ford.com/support/recalls', ...FORD },
  {
    id: 'lookup-genesis',
    brands: [['Genesis', 'genesis']],
    href: 'https://autoservice.genesismotorsusa.com/campaignhome',
    site: 'autoservice.genesismotorsusa.com',
    shows: 'safety recalls and service campaigns since May 30, 2018',
    from: 2018,
  },
  { id: 'lookup-honda', brands: [['Honda', 'honda']], href: 'https://recalls.honda.com/', site: 'recalls.honda.com', shows: HONDA },
  {
    id: 'lookup-hyundai',
    brands: [['Hyundai', 'hyundai']],
    href: 'https://autoservice.hyundaiusa.com/campaignhome',
    site: 'autoservice.hyundaiusa.com',
    shows: 'safety recalls and service campaigns since August 20, 1986',
    from: 1986,
  },
  {
    id: 'lookup-infiniti',
    brands: [['Infiniti', 'infiniti']],
    href: 'https://www.infinitiusa.com/owners/recalls-vin.html',
    site: 'infinitiusa.com',
    shows: 'all safety recalls that started after March 15, 1994',
    from: 1994,
  },
  { id: 'lookup-jaguar', brands: [['Jaguar', 'jaguar']], href: 'https://www.jaguar.com/en-us/jdx/ownership/vin-recall.html', site: 'jaguar.com', shows: RECENT },
  { id: 'lookup-kia', brands: [['Kia', 'kia']], href: 'https://owners.kia.com/us/en/recalls.html', site: 'owners.kia.com', shows: 'all safety recalls that started after July 1, 1994', from: 1994 },
  { id: 'lookup-land-rover', brands: [['Land Rover', 'land-rover']], href: 'https://www.landroverusa.com/ownership/vin-recall.html', site: 'landroverusa.com', shows: RECENT },
  { id: 'lookup-lincoln', brands: [['Lincoln', 'lincoln']], href: 'https://www.lincoln.com/support/recalls/', site: 'lincoln.com/support/recalls', ...FORD },
  { id: 'lookup-lucid', brands: [['Lucid']], href: 'https://lucidmotors.com/recalls', site: 'lucidmotors.com/recalls', shows: 'safety recalls since February 16, 2022', from: 2022 },
  {
    id: 'lookup-mazda',
    brands: [['Mazda', 'mazda']],
    href: 'https://www.mazdausa.com/owners/recalls',
    site: 'mazdausa.com/owners/recalls',
    shows: 'recalls and special service programs since 1999',
    from: 1999,
  },
  {
    id: 'lookup-mercedes-benz',
    brands: [['Mercedes-Benz', 'mercedes-benz']],
    href: 'https://www.mbusa.com/en/recall',
    site: 'mbusa.com/recall',
    shows: 'recalls since January 1, 1990',
    also: 'It covers only cars from the US.',
    from: 1990,
  },
  { id: 'lookup-mini', brands: [['MINI', 'mini']], href: 'https://www.miniusa.com/owners/tools-support/recall.html', site: 'miniusa.com/recall', shows: 'open safety and emission recalls' },
  {
    id: 'lookup-mitsubishi',
    brands: [['Mitsubishi', 'mitsubishi']],
    href: 'https://owners.mitsubishicars.com/s/services/open-recalls',
    site: 'owners.mitsubishicars.com',
    shows: 'recalls since November 1, 1982',
    also: 'It covers cars from the US and Canada.',
    from: 1982,
  },
  {
    id: 'lookup-nissan',
    brands: [['Nissan', 'nissan']],
    href: 'https://www.nissanusa.com/owners/recalls-vin.html',
    site: 'nissanusa.com',
    shows: 'all safety recalls that started after March 15, 1994',
    from: 1994,
  },
  { id: 'lookup-polestar', brands: [['Polestar']], href: 'https://www.polestar.com/us/support/recall-information/', site: 'polestar.com', shows: 'recalls and safety alerts', also: 'It covers only cars from the US.' },
  {
    id: 'lookup-porsche',
    brands: [['Porsche', 'porsche']],
    href: 'https://www.porsche.com/usa/accessoriesandservice/porscheservice/vehicleinformation/',
    site: 'porsche.com',
    shows: 'recalls since 1999',
    from: 1999,
  },
  { id: 'lookup-rivian', brands: [['Rivian']], href: 'https://rivian.com/support/article/recall-information', site: 'rivian.com', shows: 'recalls since May 10, 2022', from: 2022 },
  { id: 'lookup-subaru', brands: [['Subaru', 'subaru']], href: 'https://www.subaru.com/recalls.html', site: 'subaru.com', shows: 'recalls since February 1998', from: 1998 },
  {
    id: 'lookup-tesla',
    brands: [['Tesla', 'tesla']],
    href: 'https://service.tesla.com/vin-recall-search',
    site: 'service.tesla.com',
    shows: 'open safety recalls',
    also: 'It says how recent its data is.',
  },
  {
    id: 'lookup-toyota',
    brands: [['Toyota', 'toyota'], ['Lexus', 'lexus'], ['Scion']],
    href: 'https://www.toyota.com/recall/',
    site: 'toyota.com/recall',
    shows: 'open safety recalls and service campaigns since 1999',
    also: 'It takes a license plate and state, too.',
    from: 1999,
    shared: ["Toyota's lookup", ' for Toyota, Lexus, and Scion'],
  },
  {
    id: 'lookup-volkswagen',
    brands: [['Volkswagen', 'volkswagen']],
    href: 'https://www.vw.com/en/owners-and-services/about-my-vehicle/recalls.html',
    site: 'vw.com',
    shows: 'recalls and service campaigns of the last 15 years',
  },
  { id: 'lookup-volvo', brands: [['Volvo', 'volvo']], href: 'https://www.volvocars.com/us/l/recall/', site: 'volvocars.com', shows: 'recalls since August 1999', from: 1999 },
];

/** The truck makers' lookups by VIN, for /how-to/semi-truck-vin. The federal rule doesn't cover heavy trucks, so not every maker
 *  has one. Hino, Mitsubishi Fuso, and Autocar: none found for the United States. Isuzu: its page (isuzucv.com/app/recalls)
 *  refused us, so it isn't listed. */
export const TRUCK_RECALL_LOOKUPS: readonly Omit<RecallLookup, 'id'>[] = [
  {
    brands: [['Freightliner'], ['Western Star']],
    href: 'https://dtna-dlrinfo.prd.freightliner.com:48518/VinLookup/vin-module/getVinLookupPage',
    site: 'Daimler Truck',
    shows: 'recalls in the United States and Canada since January 1, 2005',
    from: 2005,
  },
  {
    brands: [['International']],
    href: 'https://www.international.com/products/recalls',
    site: 'international.com',
    shows: 'safety recalls in the United States and Canada, also for IC Bus',
    also: 'By phone: 1-800-448-7825.',
  },
  { brands: [['Mack']], href: 'https://www.macktrucks.com/recalls/', site: 'macktrucks.com', shows: 'safety and emission recalls' },
  {
    brands: [['Volvo Trucks']],
    href: 'https://www.volvotrucks.us/recalls/',
    site: 'volvotrucks.us',
    shows: 'safety and emission recalls, also for Prevost and Nova Bus',
  },
];

/** These two publish only the notices, without a search by VIN. */
export const TRUCK_RECALL_NOTICES: readonly { brand: string; href: string; site: string }[] = [
  { brand: 'Kenworth', href: 'https://www.kenworth.com/recalls', site: 'kenworth.com' },
  { brand: 'Peterbilt', href: 'https://www.peterbilt.com/recalls', site: 'peterbilt.com' },
];

/** How many car brands the lookups cover. */
export const RECALL_LOOKUP_BRANDS = RECALL_LOOKUPS.reduce((n, l) => n + l.brands.length, 0);

/** The lookup for a brand we have a page about. */
export const recallLookup = (slug: string): RecallLookup | undefined => RECALL_LOOKUPS.find((l) => l.brands.some(([, s]) => s === slug));

/** "Ford's own lookup" and nothing, or of a shared one: "GM's lookup" and " for all its brands". */
export const lookupName = (l: RecallLookup, slug: string): readonly [name: string, note: string] =>
  l.shared ?? [`${l.brands.find(([, s]) => s === slug)?.[0] ?? l.brands[0][0]}'s own lookup`, ''];

/** What it shows, as full sentences. */
export const lookupText = (l: RecallLookup): string => `It shows ${l.shows}.${l.also ? ` ${l.also}` : ''}`;

/** True when it goes back more than those 15 years. */
export const goesBackFurther = (l: RecallLookup): boolean =>
  l.from !== undefined && l.from < Number(RECALL_LOOKUPS_CHECKED.slice(0, 4)) - NHTSA_RECALL_YEARS;
