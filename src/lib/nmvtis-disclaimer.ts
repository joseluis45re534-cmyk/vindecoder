// The NMVTIS Consumer Access Product Disclaimer, word for word as our NMVTIS data
// provider publishes it: https://www.clearvin.com/en/terms-and-conditions/#nmvtis-disclaimer
// (copied by script on 2026-12-17). The provider requires this exact text in our terms
// (/terms#nmvtis-disclaimer) and at checkout, and our own report prints it too, so never
// edit, shorten or rephrase it. Only the paragraph breaks (they follow the U.S. Department of
// Justice's PDF) and two link targets differ: the old vehiclehistory.gov addresses now open
// just the home page.
//
// Shown by src/components/legal/NmvtisDisclaimer.tsx (web) and src/lib/history-pdf.ts (PDF).

/** A piece of the text; with `href` it is a link. */
export type DisclaimerRun = string | { text: string; href: string };

/** p = a paragraph, li = a point of the list. */
export interface DisclaimerBlock {
  kind: 'p' | 'li';
  runs: DisclaimerRun[];
}

export const NMVTIS_DISCLAIMER: DisclaimerBlock[] = [
  {
    kind: 'p',
    runs: [
      'The National Motor Vehicle Title Information System (NMVTIS) is an electronic system that contains information on certain automobiles titled in the United States. NMVTIS is intended to serve as a reliable source of title and ',
      { text: 'brand', href: 'https://vehiclehistory.bja.ojp.gov/nmvtis_glossary' },
      ' history for automobiles, but it does not contain detailed information regarding a vehicle’s repair history.',
    ],
  },
  {
    kind: 'p',
    runs: [
      'All states, insurance companies, and junk and salvage yards are required by federal law to regularly report information to NMVTIS. However, NMVTIS does not contain information on all motor vehicles in the United States because ',
      { text: 'some states', href: 'https://vehiclehistory.bja.ojp.gov/nmvtis_states' },
      ' are not yet providing their vehicle data to the system. Currently, the data provided to NMVTIS by states is provided in a variety of time frames; while some states report and update NMVTIS data in “real-time” (as title transactions occur), other states send updates less frequently, such as once every 24 hours or within a period of days.',
    ],
  },
  {
    kind: 'p',
    runs: [
      'Information on previous, significant vehicle damage may not be included in the system if the vehicle was never determined by an insurance company (or other appropriate entity) to be a “total loss” or branded by a state titling agency. Conversely, an insurance carrier may be required to report a “total loss” even if the vehicle’s titling-state has not determined the vehicle to be “salvage” or “junk.”',
    ],
  },
  {
    kind: 'p',
    runs: [
      'A vehicle history report is NOT a substitute for an independent vehicle inspection. Before making a decision to purchase a vehicle, consumers are strongly encouraged to also obtain an independent vehicle inspection to ensure the vehicle does not have hidden damage. ',
      { text: 'The Approved NMVTIS Data Providers', href: 'https://vehiclehistory.bja.ojp.gov/nmvtis_vehiclehistory' },
      ' (look for the NMVTIS logo) can include vehicle condition data from sources other than NMVTIS.',
    ],
  },
  {
    kind: 'p',
    runs: [
      'NMVTIS data INCLUDES (as available by those entities required to report to the System):',
    ],
  },
  {
    kind: 'li',
    runs: [
      'Information from ',
      { text: 'participating', href: 'https://vehiclehistory.bja.ojp.gov/nmvtis_vehiclehistory' },
      ' state motor vehicle titling agencies.',
    ],
  },
  {
    kind: 'li',
    runs: [
      'Information on automobiles, buses, trucks, motorcycles, recreational vehicles, motor homes, and tractors. NMVTIS may not currently include commercial vehicles if those vehicles are not included in a state’s primary database for title records (in some states, those vehicles are managed by a separate state agency), although these records may be added at a later time.',
    ],
  },
  {
    kind: 'li',
    runs: [
      'Information on “brands” applied to vehicles provided by participating state motor vehicle titling agencies. Brand types and definitions vary by state but may provide useful information about the condition or prior use of the vehicle.',
    ],
  },
  {
    kind: 'li',
    runs: [
      'Most recent odometer reading in the state’s title record.',
    ],
  },
  {
    kind: 'li',
    runs: [
      'Information from insurance companies, and auto recyclers, including junk and salvage yards, that is required by law to be reported to the system, beginning March 31, 2009. This information will include if the vehicle was determined to be a “total loss” by an insurance carrier.',
    ],
  },
  {
    kind: 'li',
    runs: [
      'Information from junk and salvage yards receiving a “cash for clunker” vehicle traded-in under the Consumer Assistance to Recycle and Save Act of 2009 (CARS) Program.',
    ],
  },
  {
    kind: 'p',
    runs: [
      'Consumers are advised to visit ',
      { text: 'www.vehiclehistory.gov', href: 'https://www.vehiclehistory.gov/' },
      ' for details on how to interpret the information in the system and understand the meaning of various labels applied to vehicles by the participating state motor vehicle titling agencies.',
    ],
  },
];
