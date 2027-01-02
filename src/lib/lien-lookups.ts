// Official lookups that show a buyer whether a state has a lien on file for a car, for the table on /lien-check. Each was read on
// the state's own page on LIEN_LOOKUPS_CHECKED; Florida's didn't open from here, and Ohio's search page doesn't describe its result, so
// those words come from the search index of the states' pages. Never add a lookup whose own page doesn't mention liens (Georgia's title
// lookup doesn't), or one that is open only to owners, dealers, lenders, or paying subscribers (most of the other states). Read all of
// them again once a year, and look for new ones.

import { SRC } from '@/lib/sources';
import { listText } from '@/lib/wording';

export const LIEN_LOOKUPS_CHECKED = '2027-01-02';

export interface LienLookup {
  state: string;
  /** Who runs the lookup. */
  by: string;
  href: string;
  /** What the visitor types in. */
  enter: string;
  /** Names the lienholder. */
  names?: true;
  /** Free, but only after opening an account. */
  account?: true;
  shows: string;
}

export const LIEN_LOOKUPS: readonly LienLookup[] = [
  {
    state: 'Arizona', by: 'Motor Vehicle Division', enter: 'VIN', account: true,
    href: SRC.azLiens.href,
    shows: 'Liens, and debts that block the transfer of the title, such as unpaid court fines. You need a free account at AZ MVD Now.',
  },
  {
    state: 'Florida', by: 'Highway Safety and Motor Vehicles', enter: 'VIN or title number',
    href: 'https://services.flhsmv.gov/mvcheckweb/',
    shows: 'Liens, title brands, and whether the title is on paper or electronic.',
  },
  {
    state: 'Idaho', by: 'Transportation Department', enter: 'VIN',
    href: 'https://dmvonline.itd.idaho.gov/OpenServices/OpenVehicleServices/CheckTitleStatus',
    shows: 'Whether a lienholder is recorded, and when the title was issued. No personal information.',
  },
  {
    state: 'Massachusetts', by: 'Registry of Motor Vehicles', enter: 'VIN', names: true,
    href: 'https://www.mass.gov/how-to/check-the-status-of-your-vehicles-title',
    shows: 'The lienholder’s name, when the title was issued, and whether it is on paper or electronic.',
  },
  {
    state: 'Nebraska', by: 'Department of Motor Vehicles', enter: 'VIN',
    href: SRC.neServices.href,
    shows: 'The status of the lien and of the title. Choose “Title Inquiry” on the page.',
  },
  {
    state: 'New York', by: 'Department of Motor Vehicles', enter: 'VIN, model year, and make', names: true,
    href: SRC.nyLienStatus.href,
    shows: 'The number of liens, the name and address of each lienholder, and when the title was issued.',
  },
  {
    state: 'Ohio', by: 'Bureau of Motor Vehicles', enter: 'VIN or title number', names: true,
    href: 'https://bmvonline.dps.ohio.gov/bmvonline/titles/titlesearch',
    shows: 'Liens and the lienholder’s name. A cancel date means that the lien was released. Only titles issued in Ohio.',
  },
  {
    state: 'South Dakota', by: 'Department of Revenue', enter: 'VIN',
    href: 'https://my605drive.sd.gov/TAP/eServices/',
    shows: 'Whether there is a lienholder on the vehicle. Choose “Vehicle/Boat Public Lookup” on the page.',
  },
  {
    state: 'Vermont', by: 'Department of Motor Vehicles', enter: 'VIN',
    href: SRC.vtLiens.href,
    shows: 'Liens on a vehicle that is registered in Vermont. Nothing about its owner.',
  },
  {
    state: 'Wisconsin', by: 'Department of Transportation', enter: 'VIN', names: true,
    href: 'https://wisconsindot.gov/Pages/online-srvcs/other-servs/lien-search.aspx',
    shows: 'Whether the title went to the owner or to a lender, with the lender’s name and address. Private lenders aren’t named.',
  },
];

const states = (wanted: (l: LienLookup) => boolean = () => true) => listText(LIEN_LOOKUPS.filter(wanted).map((l) => l.state));

/** "Arizona, Florida, …, and Wisconsin" */
export const LIEN_STATES = states();
/** The ones that name the lienholder: "Massachusetts, New York, Ohio, and Wisconsin". */
export const LIENHOLDER_STATES = states((l) => Boolean(l.names));
