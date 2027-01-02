// Where a buyer can see the mileage that a state has on file, for the two tables on /odometer-check. The pages were read on
// MILEAGE_LOOKUPS_CHECKED and say themselves that they give the mileage. Three don't open from here or don't describe their result:
// Florida's and Texas's words come from the sources below, Ohio's from the search index of its own result pages. Never add a row from
// another list, and read all of them again once a year: lookups move or close.

import { SRC } from '@/lib/sources';
import { listText } from '@/lib/wording';

export const MILEAGE_LOOKUPS_CHECKED = '2027-01-02';

interface Lookup {
  state: string;
  href: string;
}

interface MileageRow extends Lookup {
  cost: string;
  shows: string;
}

/** Online, by VIN, at once. */
export const MILEAGE_LOOKUPS: readonly MileageRow[] = [
  { state: 'Delaware', cost: 'Free', href: 'https://dealers.dmv.de.gov/Dealer/VehicleInspection/citizeninspection', shows: 'The latest inspection, with its date and the odometer reading.' },
  { state: 'Florida', cost: 'Free', href: 'https://services.flhsmv.gov/MVCheckWeb/', shows: 'The last mileage on the title, and title brands. Only for cars titled in Florida.' },
  { state: 'Georgia', cost: 'Free', href: 'https://cleanairforce.com/motorists/support/vir-lookups', shows: 'Recent emissions reports from the 13 counties around Atlanta. The testers type the mileage in by hand.' },
  { state: 'New York', cost: 'Free', href: 'https://data.ny.gov/Transportation/Department-of-Motor-Vehicles-Vehicle-Inspections/vezn-fmmk/explore', shows: 'Every inspection of the last five years, with its date and mileage. It is a big table: under “Filters,” choose “VIN” and type yours.' },
  { state: 'Ohio', cost: 'Free', href: 'https://bmvonline.dps.ohio.gov/bmvonline/titles/titlesearch', shows: 'The mileage on the title, the date of the title, and a note such as “Actual.” Choose “Vehicle” to search by VIN. Only titles issued in Ohio.' },
  { state: 'Texas', cost: 'Free', href: 'https://www.mytxcar.org/', shows: 'Past inspection reports. New ones come only from the counties with emissions tests, since the safety inspection for private cars ended in 2025.' },
  { state: 'Virginia', cost: '$12', href: 'https://www.dmv.virginia.gov/online-services/ppi', shows: 'The mileage when the car got a title, and notes about water damage. Only Virginia’s own records.' },
];

export const FREE_MILEAGE_STATES = listText(MILEAGE_LOOKUPS.filter((l) => l.cost === 'Free').map((l) => l.state));

/** Mileage histories that a state sends to somebody who doesn't own the car. Not in the list: states that want the owner's consent or a
 *  reason from the privacy law (about twenty read, North Carolina, Washington and Wisconsin among them), and those whose form doesn't
 *  mention the mileage (Michigan, Mississippi, South Dakota). */
export const MILEAGE_RECORDS: readonly MileageRow[] = [
  { state: 'Georgia', cost: '$1', href: SRC.gaPrintout.href, shows: 'The mileage at the last title application, title brands, and the number of owners and lienholders. By mail with a stamped return envelope, or in person in Atlanta.' },
  { state: 'Kentucky', cost: '$0.10 a page, plus postage', href: 'https://drive.ky.gov/Vehicles/Pages/Title-History-Requests.aspx', shows: 'Copies of the transfer papers of the last five years, only for people who live in Kentucky. A notary has to witness your signature.' },
  { state: 'Missouri', cost: '$2.82', href: SRC.moMileage.href, shows: 'Every change of owner in Missouri, with the mileage and the date. Tick “Mileage History” on the form. The list comes by mail or e-mail.' },
  { state: 'Oregon', cost: '$25', href: SRC.orOdometer.href, shows: 'A certified letter with every reading since 1986. Order it by mail with the VIN, the plate number, and the owner’s name. You pay even if nothing is found.' },
  { state: 'Pennsylvania', cost: '$15', href: 'https://www.pa.gov/content/dam/copapwp-pagov/en/penndot/documents/public/dvspubsforms/bmv/bmv-fact-sheets/fs-odometer.pdf', shows: 'The title history of the last ten years. For a car that isn’t yours, you need the owner’s signature on the form and a notary.' },
];

/** For the words of the tables that the linked page itself doesn't say. */
export const MILEAGE_LOOKUP_SOURCES = [
  { label: 'Florida Highway Safety and Motor Vehicles — odometer fraud and the free title check (PDF)', href: 'https://www.flhsmv.gov/pdf/mv/mv_fraud.pdf' },
  { label: 'Texas DMV — odometer fraud and inspection reports (PDF)', href: 'https://www.txdmv.gov/sites/default/files/body-files/SmartBuyer_OdometerFraud_July2017.pdf' },
  { label: 'Texas DPS — the end of the safety inspection', href: 'https://www.dps.texas.gov/news/vehicle-safety-inspection-program-changes-now-effect' },
  { label: 'Oregon DMV — how to request a DMV record (PDF)', href: 'https://www.oregon.gov/odot/Forms/DMV/7161.pdf' },
  { label: 'PennDOT — request for vehicle information, form DL-135 (PDF)', href: 'https://www.pa.gov/content/dam/copapwp-pagov/en/penndot/documents/public/dvspubsforms/bdl/bdl-form/dl-135.pdf' },
] as const;

/** Past safety or emissions inspections by VIN; the page doesn't say whether the mileage is shown. Illinois, Ohio, and Wisconsin: read 2027-01-02. */
export const INSPECTION_LOOKUPS: readonly Lookup[] = [
  { state: 'Arizona', href: 'https://www.myazcar.com/faqs' },
  { state: 'California', href: 'https://www.bar.ca.gov/inspection' },
  { state: 'Colorado', href: 'https://dmv.colorado.gov/gas-vehicles' },
  { state: 'Illinois', href: 'https://airteam.app/forms/virreprint.cfm' },
  { state: 'Maryland', href: 'https://mva.maryland.gov/title-registration/vehicle-emissions-safety-inspections/vehicle-emissions-inspection' },
  { state: 'Massachusetts', href: 'https://www.mavehiclecheck.com/motorists-faqs' },
  { state: 'Missouri', href: 'https://gatewayvip.mo.gov/locate-a-gvip-station-near-you/' },
  { state: 'Ohio', href: 'https://www.ohioecheck.info/' },
  { state: 'Vermont', href: 'https://dmv.vermont.gov/enforcement-and-safety/vehicle-inspections' },
  { state: 'Wisconsin', href: 'https://www.wisconsinvip.org/Wivippublic/Pages/VehicleLookup.aspx' },
];
