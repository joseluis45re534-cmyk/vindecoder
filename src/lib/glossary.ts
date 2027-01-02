// One source of truth for the glossary — rendered on /glossary AND emitted as
// DefinedTermSet JSON-LD, so the structured data always mirrors the on-page
// text. The blog writer reads it too (src/lib/article-facts.ts). `related` is an
// optional internal link to the page that goes deeper, `source` the public page of
// the agency or database the term names.
import { SRC } from '@/lib/sources';

export interface GlossaryTerm {
  term: string;
  definition: string;
  related?: { label: string; href: string };
  source?: { label: string; href: string };
}

/** The term's place on /glossary: "NMVTIS (National Motor …)" → "nmvtis", for links such as /glossary#nmvtis. */
export const termId = (term: string) =>
  term.replace(/\s*\([^)]*\)/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const GLOSSARY: GlossaryTerm[] = [
  {
    term: 'VIN (Vehicle Identification Number)',
    definition:
      'A unique 17-character code assigned to every vehicle built for the U.S. market since 1981. It encodes the manufacturer, vehicle attributes, and a serial number, and is the key used to look up a vehicle’s title, registration, and history records.',
    related: { label: 'Free VIN decoder', href: '/vin-decoder' },
  },
  {
    term: 'Check digit',
    definition:
      'The 9th character of a VIN — a digit or "X" calculated from the other 16 characters using a formula set out in federal regulation (49 CFR 565). It lets systems verify a VIN was transcribed correctly and helps catch certain kinds of tampering.',
    related: { label: 'How the check digit is calculated', href: '/vin-decoder#check-digit' },
  },
  {
    term: 'Model year',
    definition:
      'The year that the maker gives to a model, shown by the 10th character of the VIN. It doesn’t have to be the calendar year in which the car was built: a 2026 model can leave the factory in 2025.',
    related: { label: 'VIN year chart', href: '/vin-decoder#year-chart' },
    source: SRC.vinDefs,
  },
  {
    term: 'VIN inspection (VIN verification)',
    definition:
      'A look at the VIN on the car itself, to see that it matches the title. Many states want one before they title a used car from another state. Depending on the state, a motor vehicle employee, a police officer, a dealer, or an inspection station does it. It doesn’t check the car’s condition or its history.',
    related: { label: 'VIN inspection by state', href: '/vin-inspection-by-state' },
    source: SRC.aamvaVin,
  },
  {
    term: 'WMI (World Manufacturer Identifier)',
    definition:
      'The first three characters of a VIN, identifying the manufacturer, the vehicle type, and the country the code is registered in — VINs starting with "1", "4", or "5" (or some newer "7"s) carry U.S.-registered codes. That is not necessarily where the car was built; the 11th character names the actual assembly plant.',
    related: { label: 'How to read the first three characters', href: '/how-to/decode-wmi' },
  },
  {
    term: 'Certification label',
    definition:
      'The permanent label that shows who built a vehicle, in which month and year, its weight ratings, and its VIN. On cars and trucks it is by the driver’s door, on motorcycles near the handlebars, and on trailers on the front half of the left side.',
    related: { label: 'Where to find the VIN and how to check it', href: '/how-to/check-vin-number' },
    source: SRC.certLabel,
  },
  {
    term: 'GVWR (gross vehicle weight rating)',
    definition:
      'The weight of the fully loaded vehicle, as its maker specifies it. It is on the certification label. Some VIN rules end at 10,000 lb: a heavier truck doesn’t need a VIN behind the windshield, and the 7th character of its VIN doesn’t tell you the decade.',
    related: { label: 'How to read a semi truck’s VIN', href: '/how-to/semi-truck-vin' },
    source: SRC.gvwrDef,
  },
  {
    term: 'Incomplete vehicle',
    definition:
      'A chassis that leaves its maker unfinished, so that another company can build the rest, such as the box of a delivery truck or the body of an ambulance. The finished vehicle keeps the VIN from the maker of the chassis and has a label from each company.',
    related: { label: 'What each truck maker’s VIN starts with', href: '/how-to/semi-truck-vin#truck-codes' },
    source: SRC.stageLabel,
  },
  {
    term: 'USDOT number',
    definition:
      'The number that the U.S. Department of Transportation gives to a trucking or bus company. All vehicles of the company show the same one on the side, so it doesn’t identify a single truck. That is what the VIN is for.',
    related: { label: 'Look up which company ran a truck', href: '/semi-truck-vin-check' },
    source: SRC.usdotMarking,
  },
  {
    term: 'Out of service',
    definition:
      'What an inspector declares a truck, bus, or trailer with a dangerous defect, such as bad brakes. It has to stay off the road until somebody repairs it. A driver can be put out of service too.',
    related: { label: 'What takes trucks off the road', href: '/semi-truck-vin-check#defects' },
    source: SRC.fmcsaGlossary,
  },
  {
    term: 'NMVTIS (National Motor Vehicle Title Information System)',
    definition:
      'A national database, overseen by the U.S. Department of Justice, that lets states, law enforcement, and consumers verify a vehicle’s title status, most recent odometer reading, and brand history — designed to prevent title fraud and stop stolen vehicles from being resold.',
    related: { label: 'Our data sources', href: '/data-sources' },
    source: SRC.nmvtis,
  },
  {
    term: 'NICB (National Insurance Crime Bureau)',
    definition:
      'A nonprofit funded by insurance companies that tracks vehicle theft and insurance fraud. Its VINCheck tool lets consumers check whether a VIN has an unresolved theft record or has been reported as a salvage vehicle by a participating member insurer.',
    related: { label: 'Our data sources', href: '/data-sources' },
    source: SRC.nicb,
  },
  {
    term: 'NCIC (National Crime Information Center)',
    definition:
      'The FBI’s database of crime records, with stolen vehicles among them. Police agencies nationwide fill it and search it, but the public can’t. To have a VIN checked there, ask a police officer.',
    related: { label: 'What the police can check for you', href: '/stolen-vehicle-check#police' },
    source: SRC.ncic,
  },
  {
    term: 'NHTSA (National Highway Traffic Safety Administration)',
    definition:
      'The U.S. Department of Transportation agency that sets vehicle safety standards and maintains the federal database of manufacturer safety recalls, searchable by VIN.',
    related: { label: 'Our data sources', href: '/data-sources' },
    source: SRC.nhtsaRecalls,
  },
  {
    term: 'Salvage title',
    definition:
      'A title brand a state applies when a vehicle is declared a total loss — usually because repair costs would exceed a set percentage of its value. A salvage-titled vehicle generally cannot be legally driven or registered until it’s repaired and passes a state inspection.',
    related: { label: 'Salvage title check', href: '/salvage-check' },
  },
  {
    term: 'Rebuilt / reconstructed title',
    definition:
      'The title a state issues when a salvage vehicle has been repaired and has met that state’s requirements, usually an inspection. What the inspection covers differs by state, and it isn’t a guarantee of the repairs. The brand discloses that the vehicle was once salvage, and it typically lowers resale value.',
    related: { label: 'What each state writes on the title', href: '/salvage-check#title-words' },
  },
  {
    term: 'Junk title',
    definition:
      'A title brand indicating a vehicle has been declared unfit for road use and is intended for parts or scrap. Junk-titled vehicles generally cannot be re-registered for road use.',
    related: { label: 'Salvage title check', href: '/salvage-check' },
  },
  {
    term: 'Flood / water damage title',
    definition:
      'A title brand for a vehicle that was damaged by water. In some states standing in the water is enough, in others the car has to be a total loss or a salvage car first, and not every state has a flood brand. Flood damage can cause electrical and corrosion problems that only surface months or years after a cursory repair.',
    related: { label: 'How to check for flood damage', href: '/flood-damage-check' },
  },
  {
    term: 'Lemon-law buyback',
    definition:
      'A vehicle a manufacturer repurchased from an owner because it had a substantial, unfixable defect under a state’s lemon law. State law decides whether the title must carry a buyback brand when the car is sold again, so ask for the disclosure papers as well as the title.',
  },
  {
    term: 'Title washing',
    definition:
      'The illegal practice of re-registering a branded vehicle (salvage, flood, etc.) in a state with weaker title-brand rules to obtain a "clean" title that hides its history. Cross-state systems like NMVTIS exist specifically to make title washing harder to pull off.',
    related: { label: 'How a wreck gets a clean title', href: '/salvage-check#clean-title' },
  },
  {
    term: 'Odometer rollback',
    definition:
      'Illegally setting a vehicle’s odometer back to show fewer miles than it has actually traveled, inflating its perceived value. For most vehicles, federal law requires the seller to disclose the mileage in writing when ownership changes. Vehicles of model year 2010 and older are exempt, newer ones once they are 20 years old.',
    related: { label: 'How to check the mileage', href: '/odometer-check' },
  },
  {
    term: 'Not actual mileage (TMU)',
    definition:
      'A note on a title that says the odometer reading can’t be relied on, for example because the odometer was broken, replaced, or turned back. In ads it is often called TMU, “true mileage unknown”.',
    related: { label: 'What the mileage words on a title mean', href: '/odometer-check#title-words' },
    source: SRC.odoDisclosure,
  },
  {
    term: 'Lien',
    definition:
      'A lender’s legal claim against a vehicle, usually because the owner still owes money on an auto loan. A vehicle with an open lien cannot be legally sold with a clear title until the lien is released.',
    related: { label: 'Lien check, with the free lookups of the states', href: '/lien-check#lookups' },
  },
  {
    term: 'Total loss / ACV (actual cash value)',
    definition:
      'An insurer’s decision that a damaged vehicle isn’t worth repairing, because the repairs cost too much compared with its actual cash value (ACV): what it was worth just before the damage. Many states also set a line of their own, often 75% of that value, above which a damaged vehicle needs a salvage title.',
    related: { label: 'Total loss threshold by state', href: '/total-loss-threshold-by-state' },
  },
  {
    term: 'Recall',
    definition:
      'A manufacturer- or NHTSA-ordered correction for a safety defect or non-compliance issue, offered to owners at no cost. NHTSA gives each recall a campaign number, such as 24V128000, so a “recall campaign” is simply one recall. Open recalls are searchable by VIN or license plate at NHTSA.gov/Recalls, and by VIN in the car maker’s own lookup.',
    related: { label: 'Free recall lookups by car brand', href: '/recalls#makers' },
  },
  {
    term: 'Service campaign (customer satisfaction program)',
    definition:
      'A free upgrade of a part, or a longer warranty for it, that a car maker offers for a problem that isn’t a safety defect. It isn’t a recall: NHTSA’s search leaves it out, and it often ends after some time or mileage. Some car makers show it in their own recall lookup.',
    related: { label: 'What the result of a recall lookup means', href: '/recalls#results' },
  },
  {
    term: '5-Star Safety Ratings (NCAP)',
    definition:
      'NHTSA’s ratings, from one to five stars, for how a new vehicle did in a frontal crash test, in a side crash test, and in resisting a rollover, plus an overall rating that combines them. NHTSA changed the tests with model year 2011, so the stars of older cars can’t be compared with those of newer ones.',
    related: { label: 'Star ratings on our model pages', href: '/vin-check' },
    source: SRC.nhtsaRatings,
  },
  {
    term: 'Salvage auction',
    definition:
      'An auction that sells damaged, totaled, flooded, or recovered-theft vehicles, often for insurers. The listing usually names the main damage and often has photos, so it can show what a car looked like before it was repaired and resold.',
    related: { label: 'Salvage auction guide', href: '/auctions' },
  },
  {
    term: 'Impound record',
    definition:
      'A record that a vehicle was towed and held, usually by police or a city, for example after an arrest, a crash, or unpaid tickets. It doesn’t mean that the car was stolen. Ask the seller what happened and whether the car was properly released.',
    related: { label: 'Stolen vehicle check', href: '/stolen-vehicle-check' },
  },
  {
    term: 'VIN cloning',
    definition:
      'Copying a legitimate VIN from another vehicle — often the same make, model, and year — onto a stolen vehicle to disguise its true identity and give it a clean-looking paper trail.',
    related: { label: 'How to spot a stolen car yourself', href: '/stolen-vehicle-check#signs' },
  },
  {
    term: 'Curbstoning',
    definition:
      'Selling cars for profit while posing as a private seller, without a dealer license. It lets the seller skip dealer duties such as the FTC Buyers Guide, which dealers who sell or offer more than five used vehicles in 12 months must display on each car.',
    related: { label: 'How to avoid curbstoners', href: '/how-to/avoid-curbstoner' },
  },
  {
    term: 'Title jumping',
    definition:
      'Selling a vehicle without first titling it in your own name, passing on the previous owner’s signed title instead. State title laws generally prohibit it, and the buyer may be unable to register the car.',
    related: { label: 'How to avoid curbstoners', href: '/how-to/avoid-curbstoner' },
  },
  {
    term: 'Open title',
    definition:
      'A title the owner has signed with the buyer’s name left blank. If the person selling you the car is not the one who signed it, they never titled it in their own name — that is title jumping.',
    related: { label: 'How to avoid curbstoners', href: '/how-to/avoid-curbstoner' },
  },
  {
    term: 'Branded title',
    definition:
      'An umbrella term for any title marked with a note about the vehicle’s past, such as salvage, rebuilt, junk, flood, or lemon-law buyback. A state puts the brand on the title. The federal NMVTIS record keeps it permanently, even when a later title from another state leaves it out.',
    related: { label: 'Salvage title check', href: '/salvage-check' },
  },
  {
    term: 'DMV (Department of Motor Vehicles)',
    definition:
      'The state agency responsible for vehicle titling, registration, and driver licensing. Each state’s DMV reports title-brand and odometer data to NMVTIS.',
    related: { label: 'Our data sources', href: '/data-sources' },
  },
];
