// Does somebody have to look at the VIN on the car before a state gives it a title? One rule for every state and DC, for
// /vin-inspection-by-state. The question is always the same: a used passenger car with a valid, clean title from another
// state. Each rule was read on INSPECTIONS_CHECKED in the state's own law or on its motor vehicle agency's page, which
// stands next to it: never add or change one from memory or from somebody else's list (many still show Kentucky's old fee).
//
// "no" means that the state's own list of papers for such a car has no inspection, and the note says when it does want
// one. Once a year: read all 51 pages again, change what changed, then set INSPECTIONS_CHECKED. Every sentence with a
// number in it is counted from this list.

import { stateNames, statesText } from '@/lib/state-rules';

export const VIN_INSPECTION_PATH = '/vin-inspection-by-state';
export const INSPECTIONS_CHECKED = '2027-01-01';

type Source = { readonly label: string; readonly href: string };
/** The motor vehicle office or the office that takes the title application, police or a sheriff, a licensed dealer, an inspection or emissions station. */
type Inspector = 'office' | 'police' | 'dealer' | 'station';

export interface VinRule {
  state: string;
  /** `safety`: the state wants its own inspection of the whole car. `owner`: the owner confirms the VIN. `ask`: its law and its agency's page differ. */
  need: 'yes' | 'safety' | 'owner' | 'ask' | 'no';
  by?: readonly Inspector[];
  /** As the state names it: "$10", "Free". */
  fee?: string;
  /** Where the fee stands, when it isn't on the page in `source`. */
  feeSource?: Source;
  /** Who does it, or when a state with "no" wants one after all. */
  note: string;
  source: Source;
}

const NOT_LISTED = 'Not on the list for a car with a title.';

/** From A to Z. */
export const VIN_RULES: readonly VinRule[] = [
  {
    state: 'Alabama', need: 'yes', by: ['office'],
    note: 'The office that takes your title application looks at the car.',
    source: { label: 'Alabama Administrative Code, rule 810-5-1-.247 — VIN inspections', href: 'https://admincode.alaleg.gov/administrative-code/810-5-1-.247' },
  },
  {
    state: 'Alaska', need: 'no',
    note: 'Only for some imported cars, for bonded titles, and to correct a VIN.',
    source: { label: 'Alaska DMV — transfer a vehicle from another state', href: 'https://dmv.alaska.gov/vehicle-services/transfer-my-vehicle-from-another-state/' },
  },
  {
    state: 'Arizona', need: 'no',
    note: 'Only without proof of title or registration, for a bonded title, for a salvage brand, or when the VIN is damaged.',
    source: { label: 'Arizona MVD — vehicle inspections', href: 'https://azdot.gov/mvd/services/enforcement/vehicle-inspections' },
  },
  {
    state: 'Arkansas', need: 'no',
    note: 'Only when the title has a salvage brand or one like it. A police officer in Arkansas does it.',
    source: { label: 'Arkansas DFA — title and register a vehicle', href: 'https://www.dfa.arkansas.gov/office/motor-vehicle/vehicle-tag-renewal/' },
  },
  {
    state: 'California', need: 'yes', by: ['office', 'police'],
    note: 'A DMV employee, a police officer, an auto club, or a licensed vehicle verifier fills in form REG 31.',
    source: { label: 'California DMV — vehicle verifications', href: 'https://www.dmv.ca.gov/portal/handbook/vehicle-industry-registration-procedures-manual-2/general-registration-information/vehicle-verifications/' },
  },
  {
    state: 'Colorado', need: 'yes', by: ['police', 'dealer', 'station'],
    note: 'Police, a licensed dealer, or an emissions station in Colorado fills in form DR 2698. Some county clerks do it too.',
    source: { label: 'Colorado DMV — VIN inspections', href: 'https://dmv.colorado.gov/vin-inspections' },
  },
  {
    state: 'Connecticut', need: 'yes', by: ['station'],
    note: 'An emissions test center does it. Cars old enough for an emissions test get that instead.',
    source: { label: 'Connecticut DMV — register a vehicle from another state', href: 'https://portal.ct.gov/dmv/vehicle-services/get-temporary-registration/register-out-of-state-vehicle' },
  },
  {
    state: 'Delaware', need: 'yes', by: ['office'], fee: 'Free',
    feeSource: { label: 'Delaware DMV — inspections', href: 'https://dmv.de.gov/VehicleServices/inspections/index.shtml' },
    note: 'The DMV does it in its inspection lanes. Cars older than the seven newest model years get a full inspection there.',
    source: { label: 'Delaware DMV — vehicles bought in another state', href: 'https://dmv.de.gov/VehicleServices/titles/index.shtml?dc=ve_title_outstate' },
  },
  {
    state: 'District of Columbia', need: 'safety',
    note: 'A used car must pass the DC inspection before you can register it.',
    source: { label: 'DC DMV — register a new or used vehicle', href: 'https://dmv.dc.gov/service/registration-new-or-used-vehicle' },
  },
  {
    state: 'Florida', need: 'yes', by: ['office', 'police', 'dealer'],
    note: "Police, a Florida dealer or notary, or a tax collector's employee fills in form 82042.",
    source: { label: 'Florida HSMV — form 82042, VIN verification (PDF)', href: 'https://www.flhsmv.gov/pdf/forms/82042.pdf' },
  },
  {
    state: 'Georgia', need: 'no',
    note: 'Only when the car comes from a state or country that gives it no title. A police officer in Georgia does it.',
    source: { label: 'Georgia Department of Revenue — transfer a title from another state', href: 'https://dor.georgia.gov/transfer-title-and-license-plate-another-state-or-country' },
  },
  {
    state: 'Hawaii', need: 'safety',
    note: 'You need a Hawaii safety inspection and the shipping papers of the car.',
    source: { label: 'Hawaii County — transfer a registration from another state', href: 'https://www.vrl.hawaiicounty.gov/motor-vehicle-registration/transfering-an-out-of-state-vehicle-registration' },
  },
  {
    state: 'Idaho', need: 'yes', by: ['office', 'police', 'dealer'], fee: '$5',
    feeSource: { label: 'Idaho Code § 49-202 — fees (PDF)', href: 'https://legislature.idaho.gov/wp-content/uploads/statutesrules/idstat/Title49/T49CH2.pdf' },
    note: 'A DMV employee, police, military police, or a licensed Idaho dealer does it.',
    source: { label: 'Idaho Transportation Department — vehicle titles', href: 'https://itd.idaho.gov/dmv/registrations-plates-titles/vehicle-titles/' },
  },
  {
    state: 'Illinois', need: 'no',
    note: 'Not on the checklist for new residents. Rebuilt and custom cars are inspected.',
    source: { label: 'Illinois Secretary of State — checklist for new residents', href: 'https://www.ilsos.gov/departments/vehicles/title-and-registration/title-reg-checklist/new-il.html' },
  },
  {
    state: 'Indiana', need: 'yes', by: ['office', 'police'], fee: 'Free at the BMV',
    note: "The BMV does it at its branches. If you can't bring the car there, police may charge up to $5.",
    source: { label: 'Indiana BMV — titles', href: 'https://www.in.gov/bmv/titles/buying-and-selling/' },
  },
  {
    state: 'Iowa', need: 'no',
    note: 'Only when a registration is your only proof of ownership, when the VIN has an error, or for imported cars.',
    source: { label: 'Iowa DOT — vehicle inspections for titling', href: 'https://iowadot.gov/registration-plates/other-vehicle-services/vehicle-inspections' },
  },
  {
    state: 'Kansas', need: 'yes', by: ['police'], fee: '$20',
    feeSource: { label: 'Kansas Highway Patrol — cost of a VIN inspection', href: 'https://kansashighwaypatrol.gov/faq-items/how-much-does-it-cost/' },
    note: "The Highway Patrol does it at its stations, or a sheriff's office on its behalf.",
    source: { label: 'Kansas Highway Patrol — VIN inspections', href: 'https://kansashighwaypatrol.gov/get-a-vin-inspection/' },
  },
  {
    state: 'Kentucky', need: 'yes', by: ['police'], fee: '$15',
    note: "The sheriff's office does it. If the inspector comes to you, that costs $20 more.",
    source: { label: 'Kentucky Revised Statutes 186A.115 — inspections before a title', href: 'https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=56308' },
  },
  {
    state: 'Louisiana', need: 'no',
    note: 'Only for salvage, rebuilt, and assembled cars.',
    source: { label: 'Louisiana Office of Motor Vehicles, policy 48.00 — transfers from other states', href: 'https://public.powerdms.com/ladpsc/documents/370218' },
  },
  {
    state: 'Maine', need: 'no',
    note: 'Only for cars from another country, or when the VIN looks wrong.',
    source: { label: 'Maine BMV — types of titles', href: 'https://www.maine.gov/sos/bmv/vehicles/titles/types-of-title-certificates' },
  },
  {
    state: 'Maryland', need: 'safety',
    note: 'A used car needs a Maryland safety inspection before it gets a title.',
    source: { label: 'Maryland MVA — title and register your vehicle', href: 'https://mva.maryland.gov/your-mva-guide/new-maryland-residents/title-register-your-vehicle' },
  },
  {
    state: 'Massachusetts', need: 'no',
    note: "Not on the RMV's list. Once the car is registered, you have seven days to get its inspection sticker.",
    source: { label: 'Massachusetts RMV — transfer a title from another state', href: 'https://www.mass.gov/how-to/transfer-your-registration-and-title-from-out-of-state' },
  },
  {
    state: 'Michigan', need: 'no',
    note: 'Only for some imported cars.',
    source: { label: 'Michigan Secretary of State — questions about titles', href: 'https://www.michigan.gov/sos/faqs/vehicles/titles' },
  },
  {
    state: 'Minnesota', need: 'no',
    note: 'The law lets the state ask for an inspection or for other proof that it is the right car.',
    source: { label: 'Minnesota Statutes § 168A.04 — title applications', href: 'https://www.revisor.mn.gov/statutes/cite/168A.04' },
  },
  {
    state: 'Mississippi', need: 'no',
    note: 'Not on the list for a car with a title, but the state may ask for one.',
    source: { label: 'Mississippi Department of Revenue — motor vehicle questions', href: 'https://www.dor.ms.gov/motor-vehicle/motor-vehicle-frequently-asked-questions' },
  },
  {
    state: 'Missouri', need: 'yes', by: ['station'],
    note: 'A Missouri inspection station checks the VIN and the odometer. A Missouri safety inspection counts too.',
    source: { label: 'Missouri Department of Revenue — title and register a vehicle', href: 'https://dor.mo.gov/motor-vehicle/titling-registration/' },
  },
  {
    state: 'Montana', need: 'no',
    note: "Usually not. Only when the VIN doesn't fit the papers, for a car without a title, or for a bonded title.",
    source: { label: 'Montana MVD — VIN inspections', href: 'https://mvdmt.gov/vin-inspections/' },
  },
  {
    state: 'Nebraska', need: 'yes', by: ['police'], fee: '$10',
    note: 'The county sheriff does it. Apply for the title within 90 days, or the inspection runs out.',
    source: { label: 'Nebraska DMV — vehicle inspections', href: 'https://dmv.nebraska.gov/dvr/title/vehicle-inspection' },
  },
  {
    state: 'Nevada', need: 'yes', by: ['office', 'police'],
    note: 'The DMV does it at its offices. A police officer or an authorized business can do it too.',
    source: { label: 'Nevada DMV — new residents', href: 'https://dmv.nv.gov/newresident.htm' },
  },
  {
    state: 'New Hampshire', need: 'no',
    note: 'Only for antique and imported cars, and for cars from states that give older cars no title.',
    source: { label: 'New Hampshire DMV — VIN verification', href: 'https://www.dmv.nh.gov/vehicles-boats-and-titles/vehicle-identification-number-vin-verification' },
  },
  {
    state: 'New Jersey', need: 'no',
    note: NOT_LISTED,
    source: { label: 'New Jersey MVC — moving to New Jersey', href: 'https://www.nj.gov/mvc/drivertopics/movetonj.htm' },
  },
  {
    state: 'New Mexico', need: 'yes', by: ['office'],
    note: 'A Motor Vehicle Division office or a certified VIN inspector does it. Not every office offers it.',
    source: { label: 'New Mexico MVD — vehicle titles', href: 'https://www.mvd.newmexico.gov/vehicles/vehicle-registration/vehicle-titles/' },
  },
  {
    state: 'New York', need: 'no',
    note: "Not on the DMV's list. You have ten days for the New York inspection once the car is in the state.",
    source: { label: 'New York DMV — register a vehicle from another state', href: 'https://dmv.ny.gov/registration/register-an-out-of-state-vehicle' },
  },
  {
    state: 'North Carolina', need: 'no',
    note: 'Only for cars of model year 1980 or older, and for assembled cars.',
    source: { label: 'North Carolina General Statutes § 20-53 — vehicles from other states', href: 'https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_20/GS_20-53.html' },
  },
  {
    state: 'North Dakota', need: 'no',
    note: 'Only for salvage, rebuilt, and homemade cars, or for a car without a title.',
    source: { label: 'North Dakota DOT — what to bring', href: 'https://www.dot.nd.gov/motor-vehicle/what-to-bring' },
  },
  {
    state: 'Ohio', need: 'yes', by: ['office', 'dealer'], fee: '$8',
    feeSource: { label: 'Ohio BMV — documents and fees', href: 'https://www.bmv.ohio.gov/doc-fees.aspx' },
    note: 'A deputy registrar or a licensed Ohio dealer does it.',
    source: { label: 'Ohio BMV — titles from other states', href: 'https://www.bmv.ohio.gov/titles-out-state.aspx' },
  },
  {
    state: 'Oklahoma', need: 'yes', by: ['office'], fee: '$4',
    note: 'A licensed operator of Service Oklahoma does it, for most used cars.',
    source: { label: 'Service Oklahoma — vehicle titles', href: 'https://oklahoma.gov/service/all-services/auto-vehicle/vehicle-titles.html' },
  },
  {
    state: 'Oregon', need: 'yes', by: ['office', 'dealer'], fee: '$9',
    note: 'The DMV does it, or the Oregon dealer who sells you the car.',
    source: { label: 'Oregon DMV — VIN inspections', href: 'https://www.oregon.gov/odot/dmv/pages/vehicle/vininspection.aspx' },
  },
  {
    state: 'Pennsylvania', need: 'yes', by: ['dealer', 'station'],
    note: "A pencil tracing of the VIN plate is enough. If you can't get one, an inspection mechanic or a dealership's notary checks the VIN.",
    source: { label: 'Pennsylvania DMV — transfer a registration from another state', href: 'https://www.pa.gov/services/dmv/transfer-vehicle-registration-from-another-state' },
  },
  {
    state: 'Rhode Island', need: 'yes', by: ['police'],
    note: 'Your local police do it, for used cars of any age. Each town sets its own fee.',
    source: { label: 'Rhode Island DMV — titles', href: 'https://dmv.ri.gov/registrations-plates-titles/titles' },
  },
  {
    state: 'South Carolina', need: 'no',
    note: 'Only for a car without an earlier title.',
    source: { label: 'South Carolina DMV — moving to South Carolina', href: 'https://dmv.sc.gov/vehicle-owners/moving-to-sc' },
  },
  {
    state: 'South Dakota', need: 'no',
    note: NOT_LISTED,
    source: { label: 'South Dakota Department of Revenue — motor vehicle', href: 'https://dor.sd.gov/individuals/motor-vehicle/' },
  },
  {
    state: 'Tennessee', need: 'no',
    note: NOT_LISTED,
    source: { label: 'Tennessee Department of Revenue — title a vehicle as a new resident', href: 'https://www.tn.gov/revenue/title-and-registration/vehicle-titling/titling-a-vehicle-new.html' },
  },
  {
    state: 'Texas', need: 'owner',
    note: 'You confirm the VIN on the title application, form 130-U, unless the car needs an emissions test.',
    source: { label: 'Texas DMV — vehicles from other states', href: 'https://www.txdmv.gov/motorists/buying-or-selling-a-vehicle/out-of-state-and-foreign-vehicles' },
  },
  {
    state: 'Utah', need: 'yes', by: ['office', 'police', 'dealer', 'station'], fee: 'Free at the DMV',
    note: 'A DMV employee, police, a licensed dealer, or a safety inspector does it.',
    source: { label: 'Utah DMV — inspections', href: 'https://dmv.utah.gov/register/inspections/' },
  },
  {
    state: 'Vermont', need: 'no',
    note: 'Only for salvage papers, bonded titles, and cars registered in another country.',
    source: { label: 'Vermont DMV — VIN verification', href: 'https://dmv.vermont.gov/tax-title/vehicle-identification-number-vin' },
  },
  {
    state: 'Virginia', need: 'no',
    note: NOT_LISTED,
    source: { label: 'Virginia DMV — title your vehicle', href: 'https://www.dmv.virginia.gov/vehicles/title' },
  },
  {
    state: 'Washington', need: 'no',
    note: 'Only for rebuilt and homemade cars, and when the VIN is missing or in doubt. The State Patrol does it.',
    source: { label: 'Washington State Patrol — VIN inspections', href: 'https://wsp.wa.gov/driver/schedule-a-vin/' },
  },
  {
    state: 'West Virginia', need: 'no',
    note: NOT_LISTED,
    source: { label: 'West Virginia DMV — moving to West Virginia', href: 'https://dmv.wv.gov/moving-wv' },
  },
  {
    state: 'Wisconsin', need: 'ask',
    note: "A state rule asks for one, but the DMV's page for new residents doesn't mention it.",
    source: { label: 'Wisconsin Administrative Code, Trans 155.04 — VIN inspections', href: 'https://docs.legis.wisconsin.gov/code/admin_code/trans/155/04' },
  },
  {
    state: 'Wyoming', need: 'yes', by: ['police', 'dealer'], fee: '$10',
    note: 'A police officer does it, or a licensed Wyoming dealer for the cars it sells.',
    source: { label: 'Wyoming DOT — title application with VIN inspection (PDF)', href: 'https://www.dot.state.wy.us/files/live/sites/wydot/files/shared/Motor%20Vehicle%20Services/2020%20TITLE%20APP-VIN%20INSPECTION%20FORM%20-%20FEB%202020.pdf' },
  },
];

export const vinRuleOf = (state: string): VinRule => VIN_RULES.find((r) => r.state === state)!;

/** What stands in the table's second column. */
export const NEED_TEXT: Record<VinRule['need'], string> = {
  yes: 'Yes',
  safety: 'Inspection of the whole car',
  owner: 'You confirm it yourself',
  ask: 'Ask first',
  no: 'No',
};

const needs = (...need: VinRule['need'][]) => VIN_RULES.filter((r) => need.includes(r.need));
export const INSPECTION_YES = needs('yes');
export const INSPECTION_NO = needs('no');
export const INSPECTION_SAFETY = needs('safety');
export const INSPECTION_OTHER = needs('safety', 'owner', 'ask');
export const inspectedBy = (by: Inspector) => INSPECTION_YES.filter((r) => r.by?.includes(by));

/** States that say a check done where the car is now will do. */
export const INSPECTION_AWAY: readonly VinRule[] = ['Kansas', 'New Mexico', 'Oregon', 'Pennsylvania', 'Rhode Island', 'Utah', 'Wyoming'].map(vinRuleOf);
/** States that say a new car doesn't need it. */
const NEW_CAR_EXEMPT: readonly VinRule[] = ['Colorado', 'Kansas', 'Nebraska', 'Oklahoma'].map(vinRuleOf);

const priced = INSPECTION_YES.filter((r) => r.fee?.startsWith('$')).sort((a, b) => Number(a.fee!.slice(1)) - Number(b.fee!.slice(1)));
const cheapest = priced[0];
const dearest = priced[priced.length - 1];
const free = INSPECTION_YES.filter((r) => r.fee?.startsWith('Free'));
const feePage = (r: VinRule) => r.feeSource ?? r.source;

export const INSPECTION_ANSWER =
  `In ${statesText(INSPECTION_YES)}, somebody has to check the VIN on the car itself before a used car from another state gets a title. ` +
  'California, Florida, and Ohio are among them. A motor vehicle employee, a police officer, a dealer, or an inspection station compares it ' +
  `with the title. Another ${statesText(INSPECTION_NO)} don't ask for that when the car has a valid title. The rest have rules of their own.`;

export const INSPECTION_NO_ANSWER =
  `These states don't ask for one when a used car has a valid title from another state: ${stateNames(INSPECTION_NO)}. Many of them still inspect ` +
  'rebuilt cars, imported cars, or cars without a title.';

export const INSPECTION_FEE_ANSWER =
  `Where a state names its fee, it goes from ${cheapest.fee} in ${cheapest.state} to ${dearest.fee} in ${dearest.state}. At the motor vehicle office it is free in ` +
  `${stateNames(free)}. Some states leave the price to whoever does the check. In Rhode Island, each town sets its own.`;
export const INSPECTION_FEE_SOURCES: readonly Source[] = [cheapest, dearest, ...free, vinRuleOf('Rhode Island')].map(feePage);

export const NEW_CAR_ANSWER =
  `Usually not. ${stateNames(NEW_CAR_EXEMPT)} all leave out new cars, which come with a certificate of origin from their maker instead of a title. ` +
  'The usual case for a VIN inspection is a used car with a title from another state.';
export const NEW_CAR_SOURCES: readonly Source[] = NEW_CAR_EXEMPT.map((r) => r.source);

/** Every page the table links to. */
export const VIN_RULE_SOURCES: readonly Source[] = VIN_RULES.flatMap((r) => (r.feeSource ? [r.source, r.feeSource] : [r.source]));

/** One line for each state, for llms-full.txt. */
export const vinRuleText = (r: VinRule) => `${NEED_TEXT[r.need]}${r.fee ? ` (${r.fee})` : ''}. ${r.note}`;
