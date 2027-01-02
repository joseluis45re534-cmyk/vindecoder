// What the blog writer is allowed to state as fact, cite and link to.
//
// Long articles need a lot of specifics, and a language model fills gaps with
// plausible-sounding rules and numbers. So the writer gets a verified fact pack
// (every entry was checked against the page named in "src:") plus closed lists
// of the external sources and on-site pages it may link. It cites a source as
// [text](src:key); content-pipeline.ts expands the key and drops any other link,
// so a made-up URL can never reach a post.
//
// When you edit a fact, re-check it at its source and bump FACTS_CHECKED.

import { CRASHED_IN, SEMI_CRASHED, TAKEN_OFF, TRUCK_CHECK_PATH } from '@/lib/truck-check';
import { SRC } from '@/lib/sources';
import { CHECK_PAGES } from '@/lib/checks';
import { HOW_TO_GUIDES } from '@/lib/how-to';
import { REPAIRED_BY_AGE_TEXT } from '@/lib/problem-figures';
import { PROBLEM_PAGES } from '@/lib/problem-pages';
import { GLOSSARY } from '@/lib/glossary';
import { BRANDS } from '@/lib/brands';
import { MAKER_WMIS_RETRIEVED, MOTORCYCLE_MAKERS, TRUCK_MAKERS } from '@/lib/maker-wmis';
import { pagesForPost } from '@/lib/post-links';
import { codesText } from '@/lib/vin-read';
import { MILEAGE_FACT } from '@/lib/mileage';
import { MILEAGE_MODELS } from '@/lib/mileage-stats';

export const FACTS_CHECKED = '2027-01-02';

export type SourceKey = keyof typeof SRC;

/** "Aprilia: ZD4 (Italy). BMW: WB1, WB3, WB4 (Germany)", with the signs of ./maker-wmis.ts. */
const listOf = (makers: Record<string, string>) => Object.entries(makers).map(([name, codes]) => `${name}: ${codesText(codes)}`).join('. ');

/**
 * Verified facts, grouped. "(src:key)" names the page each one was checked on.
 * A group reaches the writer only when `when` matches the topic: given all of
 * them, it pads every article with the same unrelated facts.
 */
export const FACTS: { title: string; when: RegExp; facts: string[] }[] = [
  {
    title: 'VINs',
    when: /\bvins?\b|import|engine number|trailer|motorcycle|bike|classic|matching|decod|trim|etch|clon|stolen|identity|\brv\b/i,
    facts: [
      'Cars built for the U.S. market since model year 1981 have a 17-character VIN. It never uses the letters I, O or Q. (src:vinPlacement)',
      'On cars, SUVs and trucks of 10,000 lb GVWR or less, the VIN must be inside the passenger compartment and readable from outside, next to the left windshield pillar. (src:vinPlacement)',
      'The VIN must be on a part not designed to be removed, or on a plate or label permanently fixed to such a part; glass does not count. (src:vinPlacement)',
      'Federal VIN rules cover passenger cars, SUVs, trucks, buses, trailers (kits included), motorcycles and low-speed vehicles. (src:vinApplies) A federal "motor vehicle" is one made mainly for use on public roads (src:motorVehicle), so machines built only for off-road use, such as motocross bikes, fall outside that rule: makers usually still stamp a serial number on the frame, but its format, and whether a VIN decoder knows it, can differ.',
      'The passenger-compartment rule does not apply to motorcycles and trailers. A motorcycle VIN is usually stamped on the steering head, a trailer VIN on the frame or tongue and on its certification label.',
      'On a motorcycle the certification label, which must list the VIN, goes on a permanent part as close as practicable to where the steering post meets the handlebars. Certification labels must be riveted or permanently affixed so they cannot be removed without being destroyed or defaced. (src:certLabel)',
      'A vehicle built in more than one stage (many motorhomes, ambulances and box trucks) carries the VIN assigned by the maker of the incomplete vehicle (the chassis). A company that alters a finished vehicle keeps its original VIN. (src:vinPlacement)',
      'Two vehicles may not share a VIN, for 60 years starting with model year 1980, so two cars showing one VIN means an error or a clone. (src:vinPlacement)',
      'Positions 1-3 identify the manufacturer, 4-8 describe the vehicle, 9 is the check digit, 10 the model year, 11 the plant, 12-17 the sequence number. (src:vinContent)',
      'For a motorcycle, positions 4-8 identify the make, type of motorcycle, line, engine type and net brake horsepower; for a trailer, the make, type of trailer, body type, length and axle configuration. (src:vinContent)',
      'A low-volume manufacturer is identified by positions 1-3 together with positions 12-14; a 9 in position 3 means the manufacturer identifier is six characters. (src:vinContent)',
      'Position 10 codes: 2010 A, 2011 B, 2012 C, 2013 D, 2014 E, 2015 F, 2016 G, 2017 H, 2018 J, 2019 K, 2020 L, 2021 M, 2022 N, 2023 P, 2024 R, 2025 S, 2026 T, 2027 V. The codes repeat every 30 years; on cars and light SUVs/trucks a number in position 7 means 1980-2009 and a letter means 2010-2039. (src:vinContent)',
      'That position-7 rule is written only for passenger cars and for MPVs/SUVs and trucks of 10,000 lb GVWR or less, so it does not settle the model year of a motorcycle, a trailer, or a heavier truck: use the title or a decoder. (src:vinContent)',
      'Knowingly removing, altering or tampering with a VIN is a federal crime: a fine, up to 5 years in prison, or both. The law exempts scrap processors and demolishers who follow state law, work reasonably necessary for a repair, and restoring or replacing a VIN under state law, unless the person knows the vehicle or part is stolen. (src:vinTamper)',
      'NHTSA decodes a VIN for free with vPIC. A decode says what the manufacturer built, not what happened to the car since. (src:vpic)',
      'Manufacturers must file the information needed to decipher their VINs with NHTSA at least 60 days before offering the first vehicle that uses it. (src:vinReporting)',
    ],
  },
  {
    title: 'What the VINs of motorcycles start with',
    when: /motorcycle|\bbikes?\b|harley|yamaha|kawasaki|suzuki|ducati|triumph|polaris|can.?am|\batv\b|\butv\b|scooter|vespa|\bktm\b|husqvarna|royal enfield|moto guzzi|aprilia/i,
    facts: [
      `Positions 1-3 by brand, with the country where each code is registered, from NHTSA's vPIC database (${MAKER_WMIS_RETRIEVED}; * = another company registered the code, but NHTSA lists the brand under it): ${listOf(MOTORCYCLE_MAKERS)}. (src:vpic)`,
      'The list is not complete, and the country of a code does not prove where the bike was built: position 11 names the plant. Brands of one company can share a code. (src:vinContent)',
    ],
  },
  {
    title: 'Heavy trucks and trailers',
    when: /semi.?truck|big.?rig|18.?wheeler|tractor.?trailer|heavy.?(duty|truck)|box truck|commercial (truck|vehicle)|glider|freightliner|peterbilt|kenworth|\bmack\b|western star|\bhino\b|\bfuso\b|autocar|international truck|volvo (truck|semi|vnl)|\btrailers?\b|\bvnl\b/i,
    facts: [
      `Positions 1-3 by truck maker, from NHTSA's vPIC database (${MAKER_WMIS_RETRIEVED}; + = a chassis that another company finishes, * = registered by another company; not a complete list): ${listOf(TRUCK_MAKERS)}. (src:vpic)`,
      'The VIN behind the windshield is required on trucks only up to 10,000 lb GVWR. (src:vinPlacement) On a heavier truck the VIN is on the certification label: on the post that the driver\'s door hangs on, the post it latches to, or the edge of the door; if none of these works, on the left side of the dashboard, and only then on the inside of the door. On a trailer the label is on the front half of the left side. (src:certLabel)',
      'Freightliner Cascadia: certification label on the post behind the driver\'s door; the component label on the passenger\'s door also shows the VIN, the engine, the transmission and the axles. (src:cascadiaManual) Kenworth T680 and T880: label on the edge or frame of the driver\'s door; last six characters on a plate on the left of the back wall of the cab or sleeper. (src:kenworthManual) Mack heavy trucks: label in the cab; the VIN is also stamped into the right-hand frame rail between the brackets of the front spring. (src:mackManual) Peterbilt conventional models: label on the edge or frame of the driver\'s door; last six characters on top of the right-hand frame rail about 3 feet from the front end, and low on the left of the back of the cab. (src:peterbiltManual)',
      'The chassis number is the last six characters of the VIN; a Peterbilt dealer asks for it when the truck comes in for service. (src:peterbiltManual) The last six alone can belong to more than one truck.',
      'Positions 4-8 of a truck identify its make, model or line, series, chassis, cab type, engine type, brake system and weight class, in the maker\'s own code. (src:vinContent) Freightliner puts the axles in position 4 and the engine and brakes in 7-8 (src:freightlinerKey); Mack puts the engine in 6, the axles in 7 and the class and brakes in 8 (src:mackManual). Never state the meaning of a code that is not in this list: send readers to vPIC or to the makers\' keys in NHTSA\'s Manufacturer Information Database. (src:vinKeys)',
      'The VIN names the engine the truck was built with; a later engine swap does not change it. A glider is a new cab and frame finished with a used or rebuilt engine. (src:gliderDef) Freightliner marks gliders with an X in position 4. (src:freightlinerKey)',
      'The USDOT number on the door identifies the trucking company, not the truck. (src:usdotMarking)',
      'Federal law requires insurers and salvage yards to report only automobiles to NMVTIS, and an automobile is rated under 10,000 lb. (src:automobileDef) Some states also report heavy equipment. (src:nmvtis) So for a heavy truck "no record" proves nothing. Never say that our report covers heavy trucks: the free preview shows how many records there are, and that can be none.',
      'No federal odometer statement is needed for a vehicle over 16,000 lb GVWR. (src:odoExempt)',
      'A trucking company must keep a maintenance file for each vehicle it controls (src:truckRecords), and every truck and every trailer must pass an inspection at least once every 12 months, with the proof on the vehicle (src:truckInspection). A buyer can ask for both.',
      'The federal rule that makes car makers run a free recall lookup by VIN does not cover heavy trucks. (src:recallLookupRule) Freightliner, Western Star, International, Mack and Volvo Trucks have one anyway; Kenworth and Peterbilt publish only the notices, so ask a dealer.',
      `Crashes and roadside inspections of trucks, buses and trailers are public, by VIN: the Federal Motor Carrier Safety Administration (FMCSA) publishes the crashes that states report (src:fmcsaCrashes) and every roadside inspection since January 2024, with the defects found (src:fmcsaInspections). A state reports a crash of a truck over 10,000 lb or a bus when somebody was killed, somebody was treated for an injury away from the scene, or a vehicle had to be towed. (src:fmcsaReportable) Our free lookup for both is on ${TRUCK_CHECK_PATH}. A record never says who was at fault, and no record proves nothing.`,
      `Our own count from these files (${CRASHED_IN}; name the page ${TRUCK_CHECK_PATH} as the source): ${SEMI_CRASHED} of the semi trucks inspected at the roadside have at least one crash on file. Inspectors took a vehicle off the road in ${TAKEN_OFF} of the roadside inspections in which they examined it, mostly because of brakes and tires.`,
      'The yearly federal inspection fails a truck with a front tire under 4/32 inch of tread, another tire under 2/32 inch, a leaking or cracked brake part, a cracked wheel or frame, a leaking fuel system, or a broken spring leaf. (src:truckYearlyList)',
    ],
  },
  {
    title: 'The check digit',
    when: /decod|check digit|typo/i,
    facts: [
      'Method: letters take the values A1 B2 C3 D4 E5 F6 G7 H8 J1 K2 L3 M4 N5 P7 R9 S2 T3 U4 V5 W6 X7 Y8 Z9 and digits keep theirs. Multiply positions 1 to 17 by the weights 8 7 6 5 4 3 2 10 0 9 8 7 6 5 4 3 2, add the products and divide by 11. The remainder is the check digit; a remainder of 10 is written X. (src:vinContent)',
      "The regulation's own example: 1G4AH59H?5G118341 gives the products 8, 49, 24, 5, 32, 15, 18, 80, 0, 45, 56, 7, 6, 40, 12, 12, 2, total 411 = 37 x 11 + 4, so position 9 is 4 and the full VIN is 1G4AH59H45G118341. (src:vinContent)",
      'A correct check digit shows the VIN was probably copied without a typo. It does not prove the car is the one that VIN belongs to.',
    ],
  },
  {
    title: 'NMVTIS (the federal title database)',
    when: /title|brand|salvage|rebuilt|junk|history|report|flood|hail|theft|total|washing|record|accident|\bvin\b|lemon|auction|repossess/i,
    facts: [
      'NMVTIS collects title data from state titling agencies, plus reports from insurers, auto recyclers, and junk and salvage yards. It is overseen by the U.S. Department of Justice. (src:nmvtis)',
      'A NMVTIS vehicle history report is intentionally concise: current title information and brand history, the latest reported odometer reading, insurer salvage or total-loss determinations, and transfers to junk or salvage yards; in some cases, historical theft data. It does not list repairs or routine maintenance, and liens are not on the Justice Department\'s list of what it contains. (src:nmvtis)',
      'States must report only common automobiles; some also report motorcycles and heavy equipment. (src:nmvtis)',
      'States see the NMVTIS data but need not act on it: the receiving state\'s own law decides what its new title shows. (src:nmvtisStates)',
      'For NMVTIS a salvage automobile is one damaged so badly that its salvage value plus the cost of repairing it for legal use on the road would be more than its fair market value before the damage; cars an insurer declares a total loss count too, even when the owner keeps them. (src:salvageDef)',
      'Once a state brands a title, the brand stays in the NMVTIS record permanently, so retitling in another state does not erase it there. (src:nmvtis)',
      'Each state has its own laws, thresholds and names for brands: one state may brand a damaged vehicle "salvage" while another does not, and some have no flood brand. (src:nmvtis)',
      'A report can still miss something ("false negative"): not every event is reported, and reports arrive with a delay. (src:nmvtis)',
      'Insurers report monthly on salvage, junk and total-loss automobiles of the current model year and the four before it. (src:nmvtisInsurers) Junk and salvage yards report monthly too. (src:nmvtisYards)',
      'Do not state how much of the U.S. fleet NMVTIS covers: the published figures disagree.',
    ],
  },
  {
    title: 'Totaled, flooded and repaired cars',
    when: /total|salvage|rebuilt|junk|flood|water damage|air ?bag|accident|branded title|write.?off/i,
    facts: [
      "In the first half of 2026, 23.5% of the auto claims in CCC's data ended in a total loss, 0.8 points more than a year earlier, and 74.3% of the totaled cars were seven years or older. (src:cccShare) No public source counts total losses by model: never rank models.",
      "When a repair bill makes a damaged car a salvage vehicle depends on the state: over 65% of its value in Nevada, paint not counted (src:nvSalvage); over 70% in Iowa (src:iaSalvage); over 70% in Wisconsin, only for cars less than seven years old and without hail damage (src:wiBrands); over 80% in Missouri, only for damage up to six years after the model year (src:moSalvage); more than the car was worth in Texas (src:txSalvage). Link the state's page in the same sentence. Never name another state's line: link our page /total-loss-threshold-by-state, which has the rule of every state.",
      "FTC flood signs: mud or sand under the seats or dashboard, rust around the doors, carpet that is loose, stained or mismatched, a smell of mold or of strong cleaning products. (src:ftcFlood)",
      'NHTSA banned the sale and import of driver air bag inflators marked DTN60DB in April 2026. (src:nhtsaAirBagBan) By September 3, 2026 it had linked 11 U.S. deaths to them, all in cars whose original inflator had been replaced. (src:nhtsaAirBagAlert) No VIN search shows the part. NHTSA wants used cars that were in a crash with an air bag deployment since 2020 inspected by a technician, above all those with a salvage or rebuilt title. (src:nhtsaAirBags)',
    ],
  },
  {
    title: 'Who can see whether a car is reported stolen',
    when: /stolen|theft|thie|clon|police|marketplace|privately|without a title/i,
    facts: [
      'NICB VINCheck is not the only free lookup: some states, one city, Canada and Mexico have official ones that show police theft reports, a few also by license plate. Each shows only thefts reported there. Our page /stolen-vehicle-check links all of them: point to it instead of naming or counting them.',
      "The FBI's National Crime Information Center (NCIC) holds records that criminal justice agencies nationwide enter and search, stolen vehicles among them. The public cannot search it, and a match still has to be confirmed by the agency. (src:ncic)",
      "The Washington State Patrol says that any commissioned police officer can check whether a car is recorded as stolen, and sends people to their local police department or county sheriff's office. (src:wspStolen)",
      "Signs of a tampered VIN, according to Canada's police: loose or mismatched rivets, screws in place of rivets, scratched numbers, and tape, glue or paint over the VIN. (src:rcmpUsed)",
      "Austin police: the VIN on the dash must match the registration, the title and the label on the driver's door. New plates on an old vehicle, a very loose ignition switch, only remade keys for a newer model and fresh paint on a newer vehicle are reasons for caution. (src:austinUsed)",
      'South Dakota warns of cloned vehicles whose VIN on an OBD2 scanner differs from the VIN on the vehicle. (src:sdCloned)',
      'If a search shows a stolen car: take no action of your own, and give law enforcement the information. (src:khpUsed)',
      'A buyer gets only the title that the seller had or had power to transfer, so a thief cannot pass on ownership. (src:uccGoodTitle)',
    ],
  },
  {
    title: 'NICB VINCheck (a separate free tool; NOT part of our report)',
    when: /stolen|theft|thie|clon|flood|nicb|for free|marketplace|privately|safest|etch|motorcycle|bike|trailer|fake|online|without a title/i,
    facts: [
      "VINCheck is free. It covers vehicles reported stolen in the past five years and not recovered, and vehicles reported as salvage, by participating insurers. It is not a search of police records. (src:nicbTerms)",
      'It is not complete: many stolen, salvage and total-loss vehicles are not in it, and NICB does not verify the data. A salvage decision and a total loss are not the same thing. (src:nicbTerms)',
      'You can run up to five checks per 24 hours per IP address. (src:nicbBuying)',
      "VIN cloning: criminals copy the VIN of a legally owned similar vehicle onto a stolen one, with counterfeit tags and papers. If it is discovered, the car is confiscated and returned to its owner or the insurer that paid the claim, so the buyer loses it. (src:nicbBuying)",
      'NICB flood signs: water stains, mildew, sand or silt under carpets, headliner, behind the dashboard and in seatbelt retractors; fading upholstery; rust on screws where water does not normally settle; mud in the spare-tire well, alternator crevices and relays. (src:nicbBuying)',
      'A flooded car can still have a clean title, for example when the owner had no insurance claim. (src:nicbBuying)',
      'NICB on selling online: have the bank verify a cashier\'s check, meet at the buyer\'s bank, and wait two business days after a wire before handing over the vehicle and title. (src:nicbBuying)',
      'Theft prevention: lock the doors, take the keys, never leave it running unattended, close the windows, park in well-lit places, consider a steering-wheel lock, alarm or GPS tracker. After a theft, file a police report at once (have make, model, color, plate and VIN ready), then tell the insurer. (src:nicbTheft)',
      'NICB: U.S. vehicle thefts fell 23.2% from 2024 to 2025, still about one every 48 seconds. (src:nicbTheft)',
    ],
  },
  {
    title: 'Odometers',
    when: /odometer|mileage|rolled|transfer|gift|paperwork|bill of sale|inspection checklist|service record/i,
    facts: [
      'Federal law requires the seller to disclose the mileage in writing when ownership transfers. (src:odoTransfer) The disclosure is signed on the title itself and lists the reading without tenths, the date, both parties\' printed names and addresses, and the vehicle including its VIN. (src:odoDisclosure)',
      'The seller certifies one of three things: the reading is the actual mileage; it is in excess of mechanical limits; or it is not the actual mileage and should not be relied on. The buyer signs too. (src:odoDisclosure)',
      'Exempt from disclosure: model year 2010 and older once 10 years old; model year 2011 and newer only once 20 years old (so a 2011 becomes exempt in 2031); vehicles over 16,000 lb GVWR; vehicles that are not self-propelled, such as trailers. (src:odoExempt)',
      'Rolling back, disconnecting or resetting an odometer to change the mileage is illegal. (src:odoBan) A person who does it, or lies on the disclosure, with intent to defraud owes the victim three times the actual damages or $10,000, whichever is greater; the suit must be filed within 2 years, and a winning buyer recovers attorney\'s fees. (src:odoDamages)',
      'When an odometer is repaired or replaced and cannot show the same mileage, it must be set to zero and the owner or their agent must attach a written notice to the left door frame with the mileage before the work and the date. (src:odoRepair)',
      'New York publishes every vehicle inspection of the last five years as open data, free and searchable by VIN, with the date and the odometer reading; some readings are wrong. (src:nyInspections) Missouri sells anybody a list of the mileage at each change of ownership in the state for $2.82, with the VIN, the year and the make. (src:moMileage) Georgia sells a printout for $1 with the odometer reading of the latest title application and the number of owners and lienholders. (src:gaPrintout)',
      'NHTSA advises comparing the odometer with the title, maintenance and inspection records, and with the wear on the pedals and tires. (src:nhtsaOdometer)',
      `Typical mileage: ${MILEAGE_FACT} (src:nyInspections) These are middle values from one state; say so. Our page /average-car-mileage has every model year and ${MILEAGE_MODELS} models.`,
      'In a national survey of 2017, vehicles one to five years old averaged more than 12,000 miles a year, and vehicles over nine years old 7,800. (src:milesPerYear)',
    ],
  },
  {
    title: 'Recalls',
    when: /recall|bulletin|\btsb\b|after buying|electric|\brv\b|for free/i,
    facts: [
      'Look up open recalls free at NHTSA, by VIN or by license plate and state. (src:nhtsaRecalls) The tool shows recalls that have not been repaired; a very new recall may not be listed by VIN yet, and it leaves out repaired ones, most over 15 years old, and some small manufacturers.',
      "The manufacturer must fix a safety recall free of charge; that duty does not apply if the first buyer bought the vehicle more than 15 calendar years before the recall notice. (src:recallFree)",
      "Car makers that sell 25,000 or more light vehicles a year must run a free recall lookup by VIN on their own US website: no registration, no advertising, updated at least every seven days, at least 15 calendar years back. (src:recallLookupRule) Many go back to the 1990s, and some also show service campaigns, which are not safety recalls. Our page /recalls links the lookups of all common brands.",
      'If a recalled car is not repaired properly within 60 days after it was brought in, that is taken as too long, and the maker must replace it or refund its price less depreciation; the days do not count before the date the recall letter names. (src:recallFree) The maker also needs a plan to refund owners who paid for the same repair before the recall. (src:recallRefund)',
      'The maker mails the recall letter to the owner registered with the state, within 60 days after it reports the recall to NHTSA. (src:recallLetters) After a sale it can reach the owner before, so a buyer should look up the VIN.',
      'Dealers may not deliver a NEW vehicle with an unrepaired recall, and large rental companies (fleets of 35 or more) may not rent or sell one until it is fixed. (src:recallFree) No federal law generally stops a dealer or private seller from selling a USED car with an open recall; state law may add duties.',
      `Many recalled cars are never repaired, above all older ones. ${REPAIRED_BY_AGE_TEXT} NHTSA says that as cars age, they change owners and go to franchised dealers less often. (src:recallRates) Never compare car makers by repair rates: NHTSA says the figures don't support that.`,
      'Recalls do not depend on who owns the car: a second or third owner gets the free repair at a dealer of that brand. A technical service bulletin (TSB) is repair guidance to dealers, not a recall, and is not automatically free.',
    ],
  },
  {
    title: 'Buying from a dealer',
    when: /dealer|as.is|warrant|return|buyers guide|certified|buy a used car online|lemon|not disclose|questions to ask|pre purchase/i,
    facts: [
      'The FTC Used Car Rule covers dealers who sell or offer more than five used vehicles in 12 months. They must display a Buyers Guide on each used vehicle, including ones offered online. Maine and Wisconsin are exempt because they have similar rules. (src:ftcUsedCarRule)',
      'The Buyers Guide says whether the car is sold "as is - no dealer warranty", with implied warranties only, or with a warranty, and what percentage of repairs the dealer pays. State law can limit or ban as-is sales. (src:buyersGuide)',
      'The Buyers Guide is part of the sales contract and overrides anything in the contract that says otherwise. (src:buyersGuideContract) So any change or promise the dealer makes, including a right to cancel, must be written on the Guide: spoken promises are hard to enforce. (src:ftcDealer)',
      'A seller who gives a written warranty, or sells a service contract on the car within 90 days, cannot disclaim implied warranties. (src:impliedWarranty)',
      'There is no general federal right to return a car. The FTC Cooling-Off Rule does not cover vehicles sold at the dealership, or at auctions, tent sales and other temporary sites when the seller has a permanent place of business. (src:coolingOffExempt) Return policies depend on the dealer\'s contract and state law.',
      'A service contract (often called an "extended warranty") is optional, costs extra, is not a warranty, and can duplicate coverage you already have. (src:ftcServiceContract)',
    ],
  },
  {
    title: 'Checking any used car before buying',
    when: /buy|used|inspect|damage|repaint|frame|accident|checklist|test drive/i,
    facts: [
      'For a car from a dealer, the FTC advises a vehicle history report and a paid inspection by an independent mechanic, even if the car is "certified" or has a warranty; a history report does not replace the inspection. The page does not advise a test drive or a recall search: never cite it for those. (src:ftcDealer)',
      'The Justice Department strongly encourages buyers to get an independent inspection and an NMVTIS report, and to consult other sources, before buying. Its checklist adds a test drive on hills, on highways and in stop-and-go traffic, an inspection checklist, and the maintenance records. (src:nmvtisTips)',
      'Open recalls are free to look up at NHTSA, by VIN or license plate. (src:nhtsaRecalls) NICB VINCheck is a free screen for some theft and salvage records. (src:nicb)',
      'NHTSA advises comparing the odometer with the title, maintenance and inspection records, and with the wear on the pedals and tires. (src:nhtsaOdometer)',
      'NICB flood signs: water stains, mildew, sand or silt under carpets, behind the dashboard and in seatbelt retractors; rust on screws where water does not normally settle. (src:nicbBuying)',
    ],
  },
  {
    title: 'Private sales, titles and liens',
    when: /title|lien|private|sell|owner|registration|transfer|loan|paperwork|bill of sale|pay for|without|gift|as.is|estate|out of state/i,
    facts: [
      'Quality and title are two different promises. The implied warranty that goods are fit for ordinary use comes only from a seller who is a merchant in those goods, so a private sale is usually as-is (src:uccMerchant). Good title free of liens the buyer does not know about is normally promised by every seller, private ones included, unless that is clearly excluded. (src:uccTitle)',
      'A lien is a lender\'s claim on the vehicle. It must be paid and released before the buyer gets clear title; a seller can owe more than the car is worth.',
      'Some states show online, for free and by VIN, whether they have a lien on file for a car. Each one knows only its own titles. Our page /lien-check links all of them: point to it instead of naming or counting them.',
      'A lien on record is not always an open loan: West Virginia\'s DMV says that a lien released on paper stays active in its records until someone applies for a clear title. (src:wvTitles)',
      'Titles are state documents. Forms, fees, deadlines, notary rules, emissions and VIN inspections, and who holds the title during a loan all differ by state. Never state a specific state\'s rule, fee, threshold or deadline: tell the reader to check their state motor vehicle agency. (src:usaDmv)',
      'Title jumping means selling a car without first titling it in your own name. State title laws generally prohibit it, and the buyer may be unable to register the car. An open title is one signed by the owner with the buyer left blank.',
    ],
  },
  {
    title: 'Financing',
    when: /loan|financ|payoff|negative equity|\bgap\b|lender|repossess|totaled|\bowe/i,
    facts: [
      'Negative equity means owing more than the car is worth. If a dealer promises to pay off your old loan, check the new contract: rolling that balance into the new loan while saying the dealer pays it is illegal. (src:ftcTradeIn)',
      'GAP is an optional product meant to cover the difference between what you owe on the loan and what the insurer pays when the car is stolen or totaled. Insurers and some lenders sell it too, so compare prices before taking the dealer\'s. (src:cfpbGap)',
      'You can shop for a loan at banks and credit unions before visiting the dealer, and compare the annual percentage rate (APR), the term and the total cost, not only the monthly payment. (src:ftcFinance)',
      'After a default the lender can usually repossess the vehicle, and the borrower may still owe the balance left after it is sold (a deficiency).',
    ],
  },
  {
    title: 'Scams',
    when: /scam|fraud|fake|online|marketplace|pay for|privately|stolen|out of state|repossess/i,
    facts: [
      'History-report scam: a fake BUYER contacts a private SELLER and asks the seller to buy a report (about $20 by card) on one specific, unfamiliar website, then disappears; the site collects card and personal details. The seller is the victim, not the buyer. (src:ftcReportScam)',
      'Signs of a fake online listing, per the FTC: bad reviews of the seller, a rushed sale, a story about why they cannot meet or let you inspect the car, payment by gift card or wire transfer, extra money for "shipping" after the sale, and a VIN that does not match the car. (src:ftcPhonySales)',
      'Overpayment fake checks: a buyer sends a check for too much and asks for the difference back. The money can show in the account, but the bank may need weeks to find out the check is fake; then it takes the money back and the seller is out whatever they sent. (src:ftcFakeCheck)',
      'Scammers clone real dealerships\' websites and take payment up front for a car they do not have. The FTC advises seeing both the car and the dealership in person, sending a mobile inspection service when the car is far away, and walking away from a dealer who insists on an upfront wire transfer. (src:ftcFakeDealer)',
      'Where to complain: dealers and deceptive ads, state consumer protection office and FTC; auto loans, CFPB; warranties, state attorney general; safety defects, NHTSA. (src:usaCarComplaints)',
    ],
  },
  {
    title: 'Electric and hybrid vehicles',
    when: /electric|hybrid|\bev\b|battery/i,
    facts: [
      'All-electric vehicles typically need less maintenance than gasoline ones (fewer fluids and moving parts), and regenerative braking greatly reduces brake wear. Hybrids have an engine, so their maintenance is similar to a conventional car. (src:afdcEv)',
      'EV batteries are designed for extended life but wear out eventually. Many manufacturers offer 8-year/100,000-mile battery warranties; an out-of-warranty replacement is expected to be a significant expense. (src:afdcEv)',
    ],
  },
  {
    title: 'Imported vehicles',
    when: /import|25.year|jdm|canad|abroad/i,
    facts: [
      'A vehicle at least 25 years old is exempt from the federal safety-standard import ban. (src:importExempt) Entry uses DOT form HS-7 and EPA form 3520-1. (src:cbpImport)',
      'EPA emission rules are separate from the 25-year safety rule. EPA has a provision for vehicles over 21 years old whose engine is the same model and configuration as the original, and asks importers to contact its Imports Hotline first. (src:epaImportLearn)',
      'It is unlikely that a vehicle bought abroad meets all U.S. standards; be skeptical of sellers who say it does or can easily be converted. (src:cbpImport) State registration and emissions rules apply on top. Do not state duty rates.',
    ],
  },
  {
    title: 'Government auctions',
    when: /auction|repossess|government|police/i,
    facts: [
      'Federal agencies sell vehicles through GSA Auctions, U.S. Treasury auctions and U.S. Marshals Service auctions; sales can be online, in person or by mail-in bid. (src:usaAuctions)',
    ],
  },
  {
    title: 'What a CarVinLookup report contains (say nothing beyond this about us)',
    when: /./,
    facts: [
      'Title brands and title records from NMVTIS through an approved NMVTIS data provider; insurer total-loss and salvage records; salvage-auction sale records with the listed damage where available; theft, impound and lien records from the National Vehicle Service (a lien record can be old and does not say whether the loan is still open); odometer readings; NHTSA recall campaigns for the make, model and year (the list can miss some, and it does not say which ones are still open on one car); owners (number, dates and states, never names), inspections and Black Book market values when on record. A free preview first confirms the year, make and model.',
      'It does NOT include: NICB data, police or body-shop accident reports, repair or service history, airbag data, license-plate search, window stickers. A clean report is not a guarantee.',
    ],
  },
];

/** On-site pages the writer may link to. Deliberately leaves out /pricing,
 *  /compare and window stickers (no product claims in articles) and the
 *  plate-lookup page (not live yet). */
export const INTERNAL_PAGES: { path: string; about: string }[] = [
  { path: '/#vin-search', about: 'run a VIN check (free preview first)' },
  ...CHECK_PAGES.filter((c) => c.slug !== 'license-plate-lookup').map((c) => ({ path: `/${c.slug}`, about: c.name })),
  ...HOW_TO_GUIDES.filter((g) => !/carfax|license-plate/.test(g.slug)).map((g) => ({ path: `/how-to/${g.slug}`, about: g.title })),
  ...PROBLEM_PAGES.map((p) => ({ path: `/${p.slug}`, about: p.name })),
  { path: '/most-stolen-cars', about: 'Most stolen cars (NICB data)' },
  { path: '/most-recalled-cars', about: 'Most recalled models of 2020–2024 and of 2010–2019, do-not-drive recalls, how many recalled cars were repaired, and recalls by car company (NHTSA data)' },
  { path: '/glossary', about: 'Glossary of VIN and title terms' },
  { path: '/data-sources', about: 'Where our report data comes from and its limits' },
  { path: '/auctions', about: 'Salvage auctions explained' },
  { path: '/vin-check', about: 'VIN checks by car brand' },
  { path: '/auto-loan-calculator', about: 'Auto loan calculator' },
  { path: '/depreciation-calculator', about: 'Depreciation calculator' },
  { path: '/lease-calculator', about: 'Lease calculator' },
];

const BRAND_PATHS = new Set(BRANDS.map((b) => `/vin-check/${b.slug}`));
const INTERNAL_PATHS = new Set(INTERNAL_PAGES.map((p) => p.path));

/** True for an on-site path an article may link to. */
export function isAllowedPath(path: string): boolean {
  return INTERNAL_PATHS.has(path) || BRAND_PATHS.has(path);
}

// Where to check or complain: useful whatever the topic.
const GENERAL_SOURCES: SourceKey[] = ['usaDmv', 'usaConsumer', 'usaAg', 'usaCarComplaints'];

/**
 * The reference block of the writer's system prompt: the facts that belong to the
 * topic, the sources behind them and the pages it may link. Keys are shown as
 * {key}: written as "(src:key)" the model copies that instead of making a link.
 */
export function factPack(topic: string): string {
  const groups = FACTS.filter((g) => g.when.test(topic));
  const text = groups.map((g) => `${g.title.toUpperCase()}\n${g.facts.map((f) => `- ${f}`).join('\n')}`).join('\n\n');
  const keys = new Set<SourceKey>(GENERAL_SOURCES);
  for (const m of text.matchAll(/\(src:(\w+)\)/g)) keys.add(m[1] as SourceKey);
  return `VERIFIED FACTS (checked ${FACTS_CHECKED}; the key in braces names the source to cite)

${text.replace(/\(src:(\w+)\)/g, '{$1}')}

SOURCES YOU MAY CITE, as [anchor text](src:key):
${[...keys].map((k) => `${k}: ${SRC[k].label}`).join('\n')}

PAGES ON OUR SITE YOU MAY LINK, as [anchor text](/path):
${INTERNAL_PAGES.map((p) => `${p.path}: ${p.about}`).join('\n')}
/vin-check/<brand>: only for a brand the article is about (${BRANDS.map((b) => b.slug).join(', ')})`;
}

const STOP = new Set('the and for with from that this what when where which how can you your its are was car cars vehicle vehicles used buy buying check checks number title titles find tell get does out not before after long has been safe way damage damaged'.split(' '));
const tokens = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
      .map((w) => w.replace(/(ing|ers|er|es|ed|s)$/, '')),
  );

function rank<T>(items: T[], text: (t: T) => string, topic: string, max: number): T[] {
  const want = tokens(topic);
  return items
    .map((item, n) => ({ item, n, score: [...tokens(text(item))].filter((w) => want.has(w)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.n - b.n)
    .slice(0, max)
    .map((x) => x.item);
}

const topChecks = (topic: string) => rank(CHECK_PAGES, (c) => `${c.slug} ${c.name}`, topic, 2).filter((c) => c.slug !== 'license-plate-lookup');

/** The guides that the finished post will stand under (post-links.ts). "Kenworth VIN" doesn't say "truck", but belongs to the truck guide. */
const guidesOf = (topic: string) => {
  const pages = pagesForPost(topic.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-'));
  return HOW_TO_GUIDES.filter((g) => pages.includes(`/how-to/${g.slug}`));
};
const topGuides = (topic: string) => {
  const ranked = rank(HOW_TO_GUIDES.filter((g) => !/carfax|license-plate/.test(g.slug)), (g) => `${g.slug} ${g.title} ${g.keyword}`, topic, 2);
  return [...new Set([...guidesOf(topic), ...ranked])].slice(0, 2);
};

/** Our pages closest to a topic: every article on it must link to them. */
export function relatedPages(topic: string): string[] {
  return [...topChecks(topic).map((c) => `/${c.slug}`), ...topGuides(topic).map((g) => `/how-to/${g.slug}`)];
}

/**
 * What our own (already reviewed) pages say about a topic: keeps an article
 * consistent with them, and tells the writer what is covered elsewhere so the
 * post adds something instead of repeating a page it competes with.
 */
export function relatedContext(topic: string): string {
  const checks = topChecks(topic);
  const guides = topGuides(topic);
  const terms = rank(GLOSSARY, (t) => t.term, topic, 5);
  const parts = [
    ...checks.map((c) => `Page /${c.slug} (${c.name}) already answers: ${c.answer}`),
    ...guides.map((g) => `Guide /how-to/${g.slug} (${g.title}) already covers: ${g.answer || g.intro} Steps: ${g.steps.map((s) => s.name).join('; ')}.`),
    ...terms.map((t) => `Glossary, ${t.term}: ${t.definition}`),
  ];
  return parts.length ? `What our existing pages say about this topic (stay consistent, link to them, and go further than they do):\n${parts.map((p) => `- ${p}`).join('\n')}` : '';
}
