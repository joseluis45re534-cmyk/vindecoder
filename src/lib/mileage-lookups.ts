// Official lookups that show a buyer the mileage a state has on file, for the table on /odometer-check. Each page was read on
// MILEAGE_LOOKUPS_CHECKED and says itself that it gives the mileage; the ones that only promise past inspections are in
// INSPECTION_LOOKUPS. Never add one from another list, and read all of them again once a year: lookups move or close.

export const MILEAGE_LOOKUPS_CHECKED = '2027-01-01';

interface Lookup {
  state: string;
  href: string;
}

export const MILEAGE_LOOKUPS: readonly (Lookup & { cost: string; shows: string })[] = [
  { state: 'Delaware', cost: 'Free', href: 'https://dealers.dmv.de.gov/Dealer/VehicleInspection/citizeninspection', shows: 'The latest inspection, with its date and the odometer reading.' },
  { state: 'Florida', cost: 'Free', href: 'https://services.flhsmv.gov/MVCheckWeb/', shows: 'The last mileage on the title, and title brands. Only for cars titled in Florida.' },
  { state: 'Georgia', cost: 'Free', href: 'https://cleanairforce.com/motorists/support/vir-lookups', shows: 'Recent emissions reports from the 13 counties around Atlanta. The testers type the mileage in by hand.' },
  { state: 'Texas', cost: 'Free', href: 'https://www.mytxcar.org/', shows: 'Past inspection reports. New ones come only from the counties with emissions tests, since the safety inspection for private cars ended in 2025.' },
  { state: 'Virginia', cost: '$12', href: 'https://www.dmv.virginia.gov/records/ppi', shows: 'The mileage when the car got a title, and notes about water damage. Only Virginia’s own records.' },
];

/** For the words of the table that the lookup's own page doesn't say. */
export const MILEAGE_LOOKUP_SOURCES = [
  { label: 'Florida Highway Safety and Motor Vehicles — odometer fraud and the free title check (PDF)', href: 'https://www.flhsmv.gov/pdf/mv/mv_fraud.pdf' },
  { label: 'Texas DMV — odometer fraud and inspection reports (PDF)', href: 'https://www.txdmv.gov/sites/default/files/body-files/SmartBuyer_OdometerFraud_July2017.pdf' },
  { label: 'Texas DPS — the end of the safety inspection', href: 'https://www.dps.texas.gov/news/vehicle-safety-inspection-program-changes-now-effect' },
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
