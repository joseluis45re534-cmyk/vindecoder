// The texts around the articles on /most-totaled-cars, /total-loss-threshold-by-state, /most-flooded-cars,
// /worst-cars-to-buy, /years-to-avoid, /vin-inspection-by-state, /average-car-mileage and /semi-truck-vin-check: title, quick answer, FAQ and
// sources. The articles themselves are in the eight page.tsx files, their figures in ./problem-figures.ts. Nobody publishes total losses, flooded cars or defects by model,
// so the pages about them say so and give what is on record instead (age, state, storm, warnings): never add a made-up
// list of models. /total-loss-threshold-by-state shows every state's rule (./total-loss-rules.ts), and /years-to-avoid
// compares the years of one model, never two models (./years-to-avoid.ts, generated figures). /vin-inspection-by-state
// (./vin-inspections.ts), /average-car-mileage (./mileage.ts, generated figures) and /semi-truck-vin-check (./truck-check.ts, generated figures) are
// no problems but use the same frame: their `hub`s are /how-to, /odometer-check and /vin-check. The other two lists have pages of their own: /most-stolen-cars (NICB) and /most-recalled-cars (NHTSA, generated figures).

import { AIR_BAG_DEATHS, FLOOD_STATES, TOTAL_LOSS } from '@/lib/problem-figures';
import { SRC } from '@/lib/sources';
import { statesText } from '@/lib/state-rules';
import {
  COMMONEST_LINE, COMMONEST_LINE_ANSWER, HAIL_ANSWER, NO_LINE_ANSWER, RULES_ANSWER, RULES_CHECKED, STATE_RULES, STATES_WITH_LINE, TOTAL_LOSS_RULES_PATH,
  ruleOf,
} from '@/lib/total-loss-rules';
import { count, monthText } from '@/lib/wording';
import { YEARS_COMPARED, YEARS_COMPARED_BUILT, YEARS_STAND_OUT } from '@/lib/model-years-stats';
import {
  INSPECTIONS_CHECKED, INSPECTION_ANSWER, INSPECTION_FEE_ANSWER, INSPECTION_FEE_SOURCES, INSPECTION_NO_ANSWER, INSPECTION_YES, NEW_CAR_ANSWER, NEW_CAR_SOURCES,
  VIN_INSPECTION_PATH, VIN_RULE_SOURCES, vinRuleOf,
} from '@/lib/vin-inspections';
import {
  FIVE_YEAR_ANSWER, GOOD_MILEAGE_ANSWER, LOT_ANSWER, LOT_FIGURE, MILEAGE_ANSWER, MILEAGE_DESCRIPTION, MILEAGE_IN, MILEAGE_PATH, OTHER_CHARTS_ANSWER, TWELVE_THOUSAND_ANSWER,
} from '@/lib/mileage';
import { MILEAGE_RETRIEVED } from '@/lib/mileage-stats';
import { CRASHED_IN, TAKEN_OFF, TRAILERS_CRASHED, TRUCK_CHECK_PATH } from '@/lib/truck-check';
import { TRUCKS_RETRIEVED } from '@/lib/truck-stats';
import { MISSING_YEARS_ANSWER, ONE_YEAR_ANSWER, YEARS_ANSWER, YEARS_PATH, YEAR_PARTS_ANSWER, timesSecond, yearAndName } from '@/lib/years-to-avoid';

/** YYYY-MM-DD /most-stolen-cars was last re-reviewed (page "Last reviewed", dateModified, sitemap). */
export const MOST_STOLEN_REVIEWED = '2027-01-01';

/** All lists of used-car problems, in the order of the cards on /problems; each list links to the others. */
export const PROBLEM_LISTS: { href: string; title: string; desc: string }[] = [
  { href: '/most-stolen-cars', title: 'Most stolen cars', desc: 'The models that top the NICB most-stolen rankings — and how to check for theft.' },
  { href: '/most-recalled-cars', title: 'Most recalled cars', desc: 'The models with the most NHTSA recalls, and the cars it says not to drive until they are repaired.' },
  { href: '/most-totaled-cars', title: 'Most totaled cars', desc: 'How often insurers write cars off, where states draw the line, and how to find a total loss.' },
  { href: TOTAL_LOSS_RULES_PATH, title: 'Total loss threshold by state', desc: 'How much the repairs must cost before a damaged car is a salvage vehicle, for every state.' },
  { href: '/most-flooded-cars', title: 'Most flooded cars', desc: 'The states and storms with the most flooded cars, and how to spot one.' },
  { href: '/worst-cars-to-buy', title: 'Worst cars to buy', desc: 'Nine red flags that make any used car a bad buy, and how to check each one.' },
  { href: YEARS_PATH, title: 'Car years to avoid', desc: 'The model year owners complained about most, model by model, and what to check on it.' },
];

type Source = { readonly label: string; readonly href: string };

export interface ProblemPage {
  slug: string;
  name: string;
  /** The page above this one, for a page that isn't one of the lists on /problems. */
  hub?: { name: string; path: string };
  h1: string;
  metaTitle: string;
  metaDescription: string;
  intro: string;
  /** 40–70 words, shown first: the passage search engines and AI answers quote. */
  answer: string;
  /** Where the answer's figures come from, for the small line under it. */
  from: string;
  /** `sources`: public pages the answer names, linked under it (not part of the FAQ JSON-LD text). */
  faq: { q: string; a: string; sources?: readonly Source[] }[];
  /** Every page the article cites, for the list at its end. */
  sources: readonly Source[];
  /** Sources of a long table in the article, folded up under that list. */
  tableSources?: { title: string; list: readonly Source[] };
  cta: { href: string; label: string };
  /** YYYY-MM-DD the page last changed, when that is the day its figures were generated; else the date comes from pageRevised(). */
  revised?: string;
}

const [flood1, flood2, flood3] = FLOOD_STATES;
const [stands1, stands2] = YEARS_STAND_OUT;

export const PROBLEM_PAGES: ProblemPage[] = [
  {
    slug: 'most-totaled-cars',
    name: 'Most totaled cars',
    h1: 'Which cars get totaled the most?',
    metaTitle: 'Most Totaled Cars: What 2026 Insurance Data Shows',
    metaDescription:
      `In early 2026, ${TOTAL_LOSS.claims} of auto claims ended in a total loss, and ${TOTAL_LOSS.sevenPlus} of totaled cars were 7 years or older. See when a car is totaled and how to check.`,
    intro: 'How often insurers write cars off, which cars it happens to, and how to find out if a used car was totaled before.',
    answer:
      `Most totaled cars are older cars. In the first half of 2026, ${TOTAL_LOSS.sevenPlus} of totaled cars were seven years or older, and ` +
      `${TOTAL_LOSS.claims} of auto claims ended in a total loss, according to claims-data company CCC. A car is totaled when the repairs cost too much ` +
      'for what it is worth, so a cheap car gets there sooner. No public source counts total losses by model.',
    from: 'insurance claims data and state rules',
    faq: [
      {
        q: 'What car gets totaled the most?',
        a: `No public source counts total losses by model. By age the answer is clear: ${TOTAL_LOSS.sevenPlus} of the cars insurers valued as total losses in the first half of 2026 were seven years or older, according to CCC.`,
        sources: [SRC.cccShare],
      },
      {
        q: 'How much damage does it take to total a car?',
        a: "It depends on what the car was worth and on the state. In Nevada a repair bill above 65% of the car's value is enough, in Iowa above 70%. In Texas the repairs must cost more than the car was worth.",
        sources: [SRC.nvSalvage, SRC.iaSalvage, SRC.txSalvageManual],
      },
      {
        q: 'Can a car be totaled if it still drives?',
        a: `Yes. In the first half of 2026 insurers totaled ${TOTAL_LOSS.drivable} of the damaged cars that could still be driven, according to CCC. What counts is the repair bill compared with the car's value, not whether the car runs.`,
        sources: [SRC.cccShare],
      },
      {
        q: 'Are electric cars totaled more often?',
        a: 'Not by the latest figures. In the first quarter of 2026 about 12% of collision claims for battery-electric cars ended in a total loss, against 13% for gas and diesel cars less than six years old, according to Mitchell.',
        sources: [SRC.mitchellEv],
      },
      {
        q: 'Does a totaled car always have a salvage title?',
        a: "No. Each state has its own rules, and some cover only newer cars or only damage above a line. Damage that the owner paid for without a claim often leaves no record at all. So check the car's history as well as the title.",
      },
      {
        q: 'Can you buy a totaled car?',
        a: 'Yes. Once it is repaired and has passed the checks its state asks for, it can get a rebuilt title and be sold. Before you pay, find out what was damaged and who repaired it, and ask your insurer whether it will cover the car.',
      },
    ],
    sources: [
      SRC.cccShare, SRC.cccValues, SRC.mitchellEv, SRC.iihsLosses, SRC.nvSalvage, SRC.iaSalvage, SRC.wiBrands, SRC.moSalvage, SRC.txSalvageManual,
      SRC.salvageDef, SRC.nmvtisInsurers, SRC.nmvtisYards, SRC.nicbTerms,
    ],
    cta: { href: '/accident-check', label: 'Check a VIN for a total loss' },
  },
  {
    slug: TOTAL_LOSS_RULES_PATH.slice(1),
    name: 'Total loss threshold by state',
    h1: 'Total loss threshold by state',
    metaTitle: `Total Loss Threshold by State (${RULES_CHECKED.slice(0, 4)} Table)`,
    metaDescription:
      `In ${statesText(STATES_WITH_LINE)}, a damaged car is salvage once repairs reach a set share of its value, most often ${COMMONEST_LINE}%. See each state's rule and its source.`,
    intro: 'How much the repairs must cost before a damaged car becomes a salvage vehicle, for all 50 states and DC, each with a link to the law or agency behind it.',
    answer: RULES_ANSWER,
    from: "each state's law or motor vehicle agency",
    revised: RULES_CHECKED,
    faq: [
      { q: 'What percentage of damage totals a car?', a: COMMONEST_LINE_ANSWER },
      { q: 'Which states have no total loss percentage?', a: NO_LINE_ANSWER },
      {
        q: 'Is there a federal total loss threshold?',
        a: 'No. Each state sets its own rule. NMVTIS, the national title database, has a definition for the reports that insurers and junk yards must send in: a car is salvage when what the wreck still brings and the repairs together cost more than the car was worth before the damage.',
        sources: [SRC.salvageDef],
      },
      {
        q: "Can an insurer total a car below the state's line?",
        a: "Usually yes. The line says when a car needs a salvage title, not when an insurer may pay out its value. Insurers add what the wreck still brings to the repair bill, so a payout can be cheaper than a repair well below the line. Texas's insurance department says that some companies do this.",
        sources: [SRC.txTotaled],
      },
      {
        q: 'What is the total loss threshold in Oklahoma?',
        a: "70% of the car's value, for losses since November 1, 2026. Before that day it was 60%, and older lists may still show that. From 80%, the car gets a junk title. The rule covers cars up to ten model years old.",
        sources: [ruleOf('Oklahoma').source],
      },
      { q: 'Does hail damage give a car a salvage title?', a: HAIL_ANSWER },
    ],
    sources: [SRC.salvageDef, SRC.txTotaled, SRC.usaDmv],
    tableSources: { title: 'The laws and agency pages of all 50 states and DC', list: STATE_RULES.map((r) => r.source) },
    cta: { href: '/salvage-check', label: 'Run a title & salvage check' },
  },
  {
    slug: 'most-flooded-cars',
    name: 'Most flooded cars',
    h1: 'Where are the most flood-damaged cars?',
    metaTitle: 'Flood-Damaged Cars by State and Storm: 2026 Figures',
    metaDescription:
      `${flood1.state} has about ${count(flood1.cars)} flood-damaged cars on the road, ${flood2.state} ${count(flood2.cars)}. See the top 10 states, the storms that damaged the most cars, and how to spot one.`,
    intro: 'The states and storms with the most flooded cars, where those cars go, and how to tell if you are looking at one.',
    answer:
      `${flood1.state} has the most flood-damaged cars on the road, about ${count(flood1.cars)}, followed by ${flood2.state} (${count(flood2.cars)}) and ` +
      `${flood3.state} (${count(flood3.cars)}). Nationwide there are more than half a million. These are CARFAX estimates from October 2026. No public ` +
      'source counts them by model, because a flood hits every car in its way. They can be sold far from the storm, so check a used car in any state.',
    from: 'published estimates and insurance counts',
    faq: [
      {
        q: 'Which state has the most flood-damaged cars?',
        a: `${flood1.state}, with about ${count(flood1.cars)}, according to CARFAX's estimate of October 2026. ${flood2.state} follows with ${count(flood2.cars)}, then ${flood3.state} with ${count(flood3.cars)}. The figures show where the cars are on the road now, not where they were flooded.`,
        sources: [SRC.floodStates],
      },
      {
        q: 'How many flood-damaged cars are on the road?',
        a: 'More than half a million in the United States, according to CARFAX in October 2026. Its estimate for 2025 was 482,000.',
        sources: [SRC.floodStates, SRC.floodCities],
      },
      {
        q: 'Which car models are flooded the most?',
        a: "Nobody publishes a count by model. A flood damages every car that stands in the water, so the model says little. What matters is where the car was when a big storm hit. The states and dates in its title history give you a hint.",
      },
      {
        q: 'Do flood-damaged cars always have a flood title?',
        a: "No. Some states have no flood brand, and a car whose damage was never reported keeps a clean title. NMVTIS, the national title database, keeps the brands of earlier states, so look at the car's whole title history and not only at the paper title.",
        sources: [SRC.nmvtis],
      },
      {
        q: 'Why is flood damage so dangerous?',
        a: "Water causes electrical faults, mold and rust that can show up long after the car was cleaned. The FTC warns that it can slowly destroy a car's mechanical and electrical systems.",
        sources: [SRC.ftcFlood],
      },
      {
        q: 'Will a report always show flood damage?',
        a: 'Not always. It shows flood and water-damage title brands recorded in NMVTIS, and flood named as the damage in a salvage-auction listing. A flooded car that was repaired privately may have neither, so pair the report with a hands-on inspection.',
        sources: [SRC.nmvtis],
      },
    ],
    sources: [
      SRC.floodStates, SRC.floodStates2024, SRC.floodCities, SRC.floodHelene, SRC.floodMilton, SRC.nicbStorms, SRC.nmvtis, SRC.nicb, SRC.ftcFlood,
      SRC.nhtsaEv, SRC.nhtsaEvDamaged,
    ],
    cta: { href: '/flood-damage-check', label: 'Run a flood damage check' },
  },
  {
    slug: 'worst-cars-to-buy',
    name: 'Worst cars to buy',
    h1: 'What are the worst used cars to buy?',
    metaTitle: 'Worst Used Cars to Buy: 9 Red Flags to Check First',
    metaDescription:
      'Nine red flags make any used car a bad buy, from a salvage title to a banned replacement air bag. What each one can cost you, and how to check before you pay.',
    intro: 'Nine things that turn any used car into a bad buy, the models with a do-not-drive recall, the model years owners complain about most, and six checks before you pay.',
    answer:
      'The worst used cars to buy are the ones with a hidden past, whatever the model: a salvage or flood title, a rolled-back odometer, an open ' +
      'do-not-drive recall, or a banned replacement air bag. You can find most of them before you pay, with the VIN, the title and an inspection. ' +
      "We don't rank models by reliability, because public records count complaints and recalls, not breakdowns.",
    from: 'NHTSA, NICB and FTC advice',
    faq: [
      {
        q: 'What used cars should you avoid?',
        a: "Avoid any car with a title brand, a total loss, flood damage, an unpaid loan or a mileage gap that the seller can't explain, and any car you aren't allowed to have inspected. The model matters less than the past of the one car you are looking at.",
      },
      {
        q: 'What is the biggest red flag when buying a used car?',
        a: "A serious problem the seller knew about and didn't mention, above all a salvage, flood or junk brand. It affects safety, insurance, financing and resale at once, and it makes everything else the seller says doubtful.",
      },
      {
        q: 'Can a car with a clean title still be a bad buy?',
        a: 'Yes. A crash or a flood that nobody reported leaves no brand, and some of the rules that put a total loss on record cover only newer cars. An inspection matters as much as the title.',
      },
      {
        q: 'Should you buy a used car with an open recall?',
        a: "Only once it is repaired, and don't drive it before that if NHTSA has a do-not-drive warning for it. A dealer of the brand repairs a recall free of charge for most cars, whoever owns them, so ask the seller to have it done before you pay.",
        sources: [SRC.nhtsaRecalls, SRC.recallFree],
      },
      {
        q: 'How can you tell if an air bag was replaced?',
        a: "You can't see it from the driver's seat, and a VIN search doesn't show it. Ask for the repair bills, and look for a crash, a total loss or a salvage title in the car's records. Then have a dealer or a mechanic check the part. NHTSA advises owners against doing that themselves.",
        sources: [SRC.nhtsaAirBags],
      },
    ],
    sources: [
      SRC.nhtsaAirBagAlert, SRC.nhtsaAirBags, SRC.nhtsaAirBagBan, SRC.nhtsaRecalls, SRC.nhtsaOdometer, SRC.rollbacks, SRC.nicbBuying, SRC.nicb, SRC.ftcDealer,
      SRC.ftcFlood, SRC.uccLien,
    ],
    cta: { href: '/salvage-check', label: 'Run a title & salvage check' },
  },
  {
    slug: YEARS_PATH.slice(1),
    name: 'Car years to avoid',
    h1: 'Which car model years should you avoid?',
    metaTitle: `Car Years to Avoid: ${YEARS_COMPARED.models} Models by Owner Complaints`,
    metaDescription:
      `The ${yearAndName(stands1)} and ${yearAndName(stands2)} drew far more owner complaints than other years of the same model. See the year to check for ${YEARS_COMPARED.models} models (NHTSA data).`,
    intro: `The model year owners complained about most, for ${YEARS_COMPARED.models} cars, SUVs, trucks and vans, and what to check before you buy one.`,
    answer: YEARS_ANSWER,
    from: "owners' complaints to NHTSA",
    revised: YEARS_COMPARED_BUILT,
    faq: [
      {
        q: 'Does NHTSA say which car years to avoid?',
        a: "No. It publishes owners' complaints, recalls and crash-test ratings by model year, and for some recalls it warns owners not to drive the car until it is repaired. We count its complaints for each model year and compare the years at the same age.",
        sources: [SRC.nhtsaApis, SRC.nhtsaRecalls],
      },
      {
        q: 'Is a car from one of these years a bad buy?',
        a: "Not for that reason alone. The counts don't say how many cars were sold, and many faults are repaired under a recall or the warranty. Find out which part owners name most for that year, have a mechanic check it, and look up the car's open recalls and its history by VIN before you pay.",
      },
      { q: 'Is there one model year to avoid for all cars?', a: ONE_YEAR_ANSWER },
      { q: 'What do owners complain about in these years?', a: YEAR_PARTS_ANSWER },
      { q: 'Why is a model or a year missing from the list?', a: MISSING_YEARS_ANSWER },
    ],
    sources: [SRC.nhtsaApis, SRC.nhtsaRecalls, SRC.vpic],
    cta: { href: '/vin-check', label: 'Run a VIN check for your make and model' },
  },
  {
    slug: VIN_INSPECTION_PATH.slice(1),
    name: 'VIN inspection by state',
    hub: { name: 'How-to guides', path: '/how-to' },
    h1: 'Which states require a VIN inspection?',
    metaTitle: `VIN Inspection by State: Who Requires One (${INSPECTIONS_CHECKED.slice(0, 4)})`,
    metaDescription:
      `${statesText(INSPECTION_YES)} check the VIN on a used car from another state before they title it. See who does it, what it costs, and each state's own page.`,
    intro: 'Who has to look at the VIN on a used car from another state before it gets a title, and what that costs, for all 50 states and DC. Some states call it a VIN verification.',
    answer: INSPECTION_ANSWER,
    from: "each state's law or motor vehicle agency",
    revised: INSPECTIONS_CHECKED,
    faq: [
      { q: "Which states don't require a VIN inspection?", a: INSPECTION_NO_ANSWER },
      { q: 'How much does a VIN inspection cost?', a: INSPECTION_FEE_ANSWER, sources: INSPECTION_FEE_SOURCES },
      { q: 'Does a new car need a VIN inspection?', a: NEW_CAR_ANSWER, sources: NEW_CAR_SOURCES },
      {
        q: 'Is a VIN inspection the same as a VIN check?',
        a: "No. In a VIN inspection, somebody reads the number off the car and compares it with the title. A VIN check looks up what is on record for that number, such as title brands, total losses that insurers reported, and odometer readings. Run the check before you pay. The state asks for the inspection when you apply for the title.",
      },
      {
        q: 'Is a VIN inspection the same as a safety inspection?',
        a: "No. A safety inspection looks at parts such as the brakes, the lights, and the tires. Some states do both in one visit: in Missouri, a Missouri safety inspection counts as the VIN check too. In Connecticut, a car that is old enough for an emissions test gets that test instead.",
        sources: [vinRuleOf('Missouri').source, vinRuleOf('Connecticut').source],
      },
    ],
    sources: [SRC.aamvaVin, SRC.usaDmv],
    tableSources: { title: 'The laws and agency pages of all 50 states and DC', list: VIN_RULE_SOURCES },
    cta: { href: '/vin-check', label: 'Check the VIN before you pay' },
  },
  {
    slug: MILEAGE_PATH.slice(1),
    name: 'Average car mileage',
    hub: { name: 'Odometer check', path: '/odometer-check' },
    h1: 'Average car mileage by year, make, and model',
    metaTitle: `Average Car Mileage by Year, Make and Model (${MILEAGE_IN} Data)`,
    metaDescription: MILEAGE_DESCRIPTION,
    intro: 'How many miles cars have at each age, and how many they are driven in a year. Look up a model to see if the number on its odometer is normal.',
    answer: MILEAGE_ANSWER,
    from: "New York State's yearly inspections",
    revised: MILEAGE_RETRIEVED,
    faq: [
      { q: 'What is the average mileage of a 5-year-old car?', a: FIVE_YEAR_ANSWER, sources: [SRC.nyInspections] },
      { q: 'What is good mileage for a used car?', a: GOOD_MILEAGE_ANSWER },
      { q: `Is ${LOT_FIGURE} miles a lot for a used car?`, a: LOT_ANSWER },
      { q: 'Is 12,000 miles a year still average?', a: TWELVE_THOUSAND_ANSWER, sources: [SRC.milesPerYear, SRC.milesPerResident] },
      {
        q: 'Is low mileage always good?',
        a: "No. The car may have been driven little, but somebody may also have turned the odometer back. NHTSA's advice is to compare the reading with the title, the service records, and the wear on the pedals and tires. Check the older readings on record for the VIN as well.",
        sources: [SRC.nhtsaOdometer],
      },
      { q: 'Why do other charts show a higher average mileage?', a: OTHER_CHARTS_ANSWER, sources: [SRC.milesPerResident] },
    ],
    sources: [SRC.nyInspections, SRC.nyInspectionRule, SRC.milesPerYear, SRC.milesPerResident, SRC.nhtsaOdometer],
    cta: { href: '/odometer-check', label: "Check a car's mileage by VIN" },
  },
  {
    slug: TRUCK_CHECK_PATH.slice(1),
    name: 'Semi truck VIN check',
    hub: { name: 'VIN check', path: '/vin-check' },
    h1: 'Semi truck VIN check: free crash and inspection records',
    metaTitle: 'Semi Truck VIN Check: Free Crash & Inspection Records',
    metaDescription:
      "Enter a truck's VIN to see its reported crashes and its roadside inspections since 2024, from U.S. Department of Transportation files. Free, no account.",
    intro: 'Find out if a used truck, bus, or trailer was in a reported crash, and what inspectors found wrong with it. Free, from the federal files.',
    answer:
      'You can check a semi truck by its VIN for free. The U.S. Department of Transportation publishes the truck and bus crashes that the states report, and every roadside inspection since January 2024. Enter the 17 characters below to see both. Smaller crashes and repairs are not in these files, so ask the seller for the maintenance records too.',
    from: 'the federal crash and inspection files',
    revised: TRUCKS_RETRIEVED,
    faq: [
      {
        q: 'How do I find the accident history of a semi truck?',
        a: 'Look up its VIN in the Crash File of the U.S. Department of Transportation. The lookup on this page does that for free. The file lists the truck and bus crashes that the states reported because somebody was killed, somebody was treated for an injury away from the scene, or a vehicle had to be towed. For smaller crashes, ask the seller for the repair invoices.',
        sources: [SRC.fmcsaReportable, SRC.fmcsaCrashes],
      },
      {
        q: 'Does a crash on file mean that the truck caused it?',
        a: "No. The file lists every truck and bus in the crash, and it doesn't say who was at fault. The truck may have been standing at a red light. The police report describes what happened, so ask the seller for it.",
        sources: [SRC.safer],
      },
      {
        q: 'Why does the lookup find nothing for my truck?',
        a: "There may be nothing to find: no reported crash, and no roadside inspection since January 2024. But somebody can also have mistyped the VIN in the report, and a new crash can take weeks to reach the file. A vehicle that was only used privately usually isn't in it at all. So an empty result is a good sign, not proof.",
      },
      {
        q: 'Can I look up a trailer by its VIN?',
        a: `Yes, but you will find less. Inspectors record each trailer under its own VIN, so you can see its inspections since January 2024. Crashes are usually filed under the VIN of the truck: of the trailers that were inspected in ${CRASHED_IN}, only ${TRAILERS_CRASHED} has a crash on file.`,
        sources: [SRC.fmcsaInspections],
      },
      {
        q: 'What does "out of service" mean for a truck?',
        a: `The inspector found a defect that is too dangerous to drive with. The vehicle has to stay off the road until it is repaired. Since January 2024, that happened in ${TAKEN_OFF} of the roadside inspections in which the vehicle itself was examined.`,
        sources: [SRC.fmcsaGlossary],
      },
      {
        q: 'Is there a vehicle history report for semi trucks?',
        a: "Yes, but with gaps. States, insurers, and salvage yards must report only vehicles under 10,000 lb to NMVTIS, the federal title database. A heavy truck can have been a total loss without a record there. Our preview shows for free how many records we find for a VIN. If it finds none, don't pay for a report: the free files on this page tell you more.",
        sources: [SRC.nmvtisInsurers, SRC.automobileDef],
      },
    ],
    sources: [
      SRC.fmcsaCrashes, SRC.fmcsaInspections, SRC.fmcsaViolations, SRC.fmcsaReportable, SRC.fmcsaGlossary, SRC.safer, SRC.truckRecords, SRC.truckInspection,
      SRC.truckYearlyList, SRC.truckLeaks, SRC.nmvtisInsurers, SRC.automobileDef,
    ],
    cta: { href: '/how-to/semi-truck-vin', label: "Read a semi truck's VIN" },
  },
];

/** One figure for each card on /problems, with its source. The recall figure comes from the generated ranking (see the page). */
export const PROBLEM_FACTS: Record<string, string> = {
  '/most-stolen-cars': 'Stolen most in 2025: the Hyundai Elantra (NICB)',
  '/most-totaled-cars': `${TOTAL_LOSS.sevenPlus} of totaled cars are seven years or older (CCC, first half of 2026)`,
  [TOTAL_LOSS_RULES_PATH]: `Most common line: ${COMMONEST_LINE}% of the car's value (state laws, checked ${monthText(RULES_CHECKED)})`,
  '/most-flooded-cars': `${flood1.state}: about ${count(flood1.cars)} flooded cars on the road (CARFAX, October 2026)`,
  '/worst-cars-to-buy': `${AIR_BAG_DEATHS} deaths linked to one banned replacement air bag part (NHTSA, September 2026)`,
  [YEARS_PATH]: `${yearAndName(stands1)}: ${timesSecond(stands1)} times as many complaints as the year with the second most (NHTSA)`,
};

export function getProblemPage(slug: string): ProblemPage | undefined {
  return PROBLEM_PAGES.find((p) => p.slug === slug);
}
