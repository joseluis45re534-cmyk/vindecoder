// Specialty-check landing pages — one data source drives every /[x]-check /
// /vin-decoder / /license-plate-lookup / /recalls landing page, the hub links,
// the sitemap, and llms.txt. Same source-of-truth pattern as BRANDS.
//
// Every claim here maps to what a CarVinLookup report ACTUALLY pulls: title
// brands, total-loss and salvage records (NMVTIS), damage named in salvage-auction
// listings, odometer readings, theft, impound and lien records (NVS; a lien record
// doesn't say whether the loan is still open), and NHTSA recall campaigns for the
// make, model and year (not which ones are still open on one car). It has NO accident
// reports, police or body shop, and NO NICB data: cite NICB only as the free, separate
// VINCheck tool.
// No feature is promised that the product does not deliver.

import { FLOOD_TITLES } from '@/lib/flood-titles';
import { MILEAGE_LOOKUP_SOURCES } from '@/lib/mileage-lookups';
import { AIR_BAG_DEATHS, REPAIRED_BY_AGE_TEXT } from '@/lib/problem-figures';
import { CAR_MARKS } from '@/lib/rebuilt-titles';
import { RECALL_LOOKUP_BRANDS } from '@/lib/recall-lookups';
import { SRC } from '@/lib/sources';
import { statesText } from '@/lib/state-rules';
import { FREE_PLATE_THEFT_PLACES, FREE_THEFT_PLACES, PLATE_THEFT_PLACES } from '@/lib/theft-lookups';

export type CheckIconKey =
  | 'salvage'
  | 'flood'
  | 'lien'
  | 'accident'
  | 'stolen'
  | 'odometer'
  | 'recall'
  | 'decoder'
  | 'plate';

export interface CheckPage {
  slug: string;
  name: string; // short label
  h1: string;
  metaTitle: string;
  metaDescription: string;
  icon: CheckIconKey;
  intro: string;
  whatItIs: string;
  reportShows: string[];
  steps: { name: string; text: string }[];
  faq: { q: string; a: string }[];
  related: string[];
  /** 40–70 word direct answer, rendered first — the passage answer engines quote. */
  answer: string;
  /** Extra explainer sections. Real, verifiable guidance only — no invented stats. */
  sections: { h2: string; body: string[] }[];
  /** Authority sources cited on the page. Verify each URL is live before adding. */
  sources: { label: string; href: string }[];
  /** How-to guide slugs (src/lib/how-to.ts) to cross-link. */
  guides: string[];
  /** Other internal resources (problem pages, glossary, hubs). */
  resources: { label: string; href: string }[];
  /** YYYY-MM-DD this page's content was last re-reviewed (defaults to CONTENT_REVISED).
   *  Set it per page so one edit doesn't re-date every page. */
  reviewed?: `${number}-${number}-${number}`;
}



export const CHECK_PAGES: CheckPage[] = [
  {
    slug: 'salvage-check',
    name: 'Salvage title check',
    h1: 'Salvage Title Check by VIN',
    metaTitle: 'Salvage and Rebuilt Title Check by VIN, State by State',
    metaDescription:
      'Check a car for a salvage or rebuilt title by VIN. See what each state writes on the title, which states mark the car itself, and which lookups are free.',
    icon: 'salvage',
    intro:
      'Find out whether a car was ever written off as a total loss, in any state, and what the words on its title mean.',
    whatItIs:
      'A salvage title check looks for the marks that states put on the title of a wrecked car. A salvage title usually means that the car was written off and isn’t repaired yet. A rebuilt title means that it was repaired and may be driven again. A junk title is for parts or scrap. Every state has its own rules and its own words, and a mark can get lost when the car moves, so the check has to cover all states.',
    reportShows: [
      'Salvage, rebuilt, reconstructed, and junk title brands',
      'The state and, where available, the date a brand was applied',
      'Total-loss events reported by insurers',
      'Flood and other damage brands recorded on the title',
    ],
    steps: [
      { name: 'Run the VIN', text: 'Type the 17 characters into the search box, and confirm the year, make, and model in the free preview.' },
      { name: 'Read the title brands', text: 'Unlock the report and look for salvage, rebuilt, reconstructed, or junk, in every state where the car had a title.' },
      { name: 'Compare the paper title', text: 'Look at the front and the back. The word is easy to miss: in Georgia it is printed no larger than normal text. The table above shows what each state writes.' },
      { name: 'Open the driver’s door', text: `In ${statesText(CAR_MARKS)}, the car itself is marked, mostly on the frame around that door.` },
      { name: 'Have the car inspected', text: 'Ask a mechanic or a body shop you choose to check the frame and the air bags before you pay.' },
    ],
    faq: [
      { q: 'Is a salvage title check free?', a: 'Partly. NICB’s VINCheck is free and shows cars that its member insurers reported as a total loss or salvage. Ohio and Florida show the brands on their own titles for free. Our preview of the car is free, too. The title brands from all states are part of the paid report.' },
      { q: 'Is a rebuilt title the same as a salvage title?', a: 'No. A salvage title usually belongs to a wreck that hasn’t been repaired. A rebuilt title means that it was repaired afterwards and may be driven again. The car stays a former salvage car either way, and that stays in its records.' },
      { q: 'Can a salvage title be removed?', a: 'Not by repairing the car. Nevada’s motor vehicle agency says that the brand cannot be removed, and Utah never takes one off. A brand can get lost when the car gets a title in another state, but NMVTIS, the national title database, keeps it.' },
      { q: 'Can you drive a car with a salvage title?', a: 'In most states not before it has been repaired and has its new title. The words can mislead you, though: in New Mexico you may drive a car with a salvage title, but not one with a salvage certificate. Ask the motor vehicle agency before you drive it home.' },
      { q: 'Does a clean title mean that the car was never totaled?', a: 'No. In some states the salvage rule stops at a certain age, so an older car can be totaled and keep its clean title. Damage that no insurer heard of leaves no brand either. So have the car inspected, whatever the title says.' },
      { q: 'How can you see on the car that it had a salvage title?', a: `Open the driver’s door and look at the frame around it. In ${statesText(CAR_MARKS)}, a repaired salvage car gets a decal, a stamp, or a marker, mostly in that place. Colorado stamps “Rebuilt from salvage” into the metal. A missing mark proves nothing, because the car may come from a state without such a rule.` },
    ],
    related: ['flood-damage-check', 'accident-check', 'lien-check'],
    answer:
      `To check a car for a salvage title, search its 17-character VIN in NMVTIS, the national title database. It keeps a brand even after the car got a new title in another state. Then read the title: after a repair it says “Rebuilt”, “Reconstructed”, or “Prior salvage”, depending on the state. In ${statesText(CAR_MARKS)}, the car itself is marked as well. A clean title is no proof.`,
    sections: [
      {
        h2: "Why the air bags of a repaired car need a check",
        body: [
          `A car with a salvage or rebuilt title may have had its air bags replaced after the crash. One replacement part has killed people: by September 2026, NHTSA had linked ${AIR_BAG_DEATHS} deaths to an air bag inflator marked DTN60DB, which can burst and throw metal into the cabin. Its sale and import have been banned since April 2026.`,
          "NHTSA calls an inspection especially urgent for cars with a salvage or rebuilt title. No VIN search shows this part, and neither does our report. Have a dealer or a mechanic look at it, and if it is marked DTN60DB, don't drive the car until it has a genuine part.",
        ],
      },
    ],
    sources: [SRC.nmvtis, SRC.nmvtisTips, SRC.nicb, SRC.ftcDealer, SRC.nhtsaAirBags, SRC.nhtsaAirBagAlert],
    guides: ['check-title-status', 'read-vin-report'],
    resources: [{ href: '/total-loss-threshold-by-state', label: 'Total loss threshold by state' }, { href: '/vin-inspection-by-state', label: 'VIN inspection by state' }, { href: '/most-totaled-cars', label: 'Which cars get totaled, and when' }, { href: '/worst-cars-to-buy#air-bags', label: 'Banned replacement air bags' }, { href: '/glossary', label: 'Salvage, rebuilt & junk titles defined' }, { href: '/auctions', label: 'Salvage auction guide' }],
    reviewed: '2027-01-01',
  },
  {
    slug: 'flood-damage-check',
    name: 'Flood damage check',
    h1: 'Flood Damage Check',
    metaTitle: 'Flood Damage Check: How to Tell If a Car Was Flooded',
    metaDescription:
      `Nine places to look for flood damage on a used car, what ${FLOOD_TITLES.length} states write on the title of a flooded car, and how to find flood records by VIN.`,
    icon: 'flood',
    intro:
      'After every major storm, flood cars are dried out and resold across state lines. Check the VIN before the damage becomes your problem.',
    whatItIs:
      'A flood damage check has two halves: the records and the car. The records are a flood or water-damage brand on the title, and a salvage-auction listing that names flood as the damage. The car itself tells you about the floods that nobody reported.',
    reportShows: [
      'Flood and water-damage title brands (NMVTIS)',
      'Flood named as the damage in salvage-auction listings, with photos when on file',
      'The state where a flood brand was recorded',
      'Other title brands that often accompany flood damage',
    ],
    steps: [
      { name: 'Run the VIN', text: 'Type the 17 characters into the search box, and confirm the year, make, and model in the free preview.' },
      { name: 'Look for flood in two places', text: 'Unlock the report. Check the title section for a flood or water-damage brand from any state, and the sale history for an auction listing that names flood as the damage.' },
      { name: 'Compare the places and dates', text: 'A car that left a flooded area soon after the storm deserves a closer look, even with a clean title.' },
      { name: 'Inspect the car', text: 'Go through the nine places in the table above, and have a mechanic check the electrical system before you pay.' },
    ],
    faq: [
      { q: 'Does the report show flood damage?', a: 'Yes, when it is on record: as a flood or water-damage title brand in NMVTIS, or as the damage named in a salvage-auction listing. A car can have one without the other. A flood that nobody reported shows up in neither, so have the car inspected too.' },
      { q: 'Can I check a car for flood damage for free?', a: 'Partly. NICB’s VINCheck is free, but it only knows cars that were insured when they were damaged. Florida shows the brands on a Florida title for free. Looking at the car costs nothing either, and it is the only way to find a flood that nobody reported.' },
      { q: 'What is a flood title?', a: 'A title with a brand such as “Flood” or “Water damage”. The FTC describes it as a car that stood in water deep enough to fill the engine compartment. Each state has its own rule and its own words, and some have no flood brand at all.' },
      { q: 'How deep does the water have to be to total a car?', a: 'There is no national limit. In South Carolina, water above the door sill is enough for the “Salvage Flood” brand once an insurer has paid a total loss. Kentucky draws the line at the dashboard. Most insurers compare the repair bill with the value of the car.' },
      { q: 'Is salt water worse than fresh water?', a: 'Yes. Salt makes metal and wires corrode faster, and in Tennessee a car that was totaled by salt water never gets a title again. The title doesn’t always tell you: Texas writes “Flood Damage” for both. So ask where the car stood.' },
    ],
    related: ['salvage-check', 'accident-check', 'odometer-check'],
    answer:
      'To tell if a car was in a flood, look for a musty smell, stained carpet, rust under the dashboard, mud in the spare-tire well, and fog in the headlights. Then run the VIN for a flood brand or a salvage auction that names water damage. A clean title is no proof, because some states write down a flood only after an insurer paid for a total loss.',
    sections: [],
    sources: [SRC.ftcFlood, SRC.ftcFloodTitle, SRC.nicbFloodSigns, SRC.txWater, SRC.nicb, SRC.nmvtis, SRC.flFlood, SRC.nhtsaEv],
    guides: ['check-title-status', 'read-vin-report'],
    resources: [{ href: '/most-flooded-cars', label: 'Flooded cars by state and storm' }, { href: '/total-loss-threshold-by-state', label: 'Total loss threshold by state' }, { href: '/glossary', label: 'Flood titles defined' }],
    reviewed: '2027-01-01',
  },
  {
    slug: 'lien-check',
    name: 'Lien check',
    h1: 'Car Lien Check',
    metaTitle: 'Car Lien Check by VIN: See If a Car Has a Lien',
    metaDescription:
      'Run a car lien check by VIN before you buy. See if a lien is on record for the car, what a lienholder is, and what proof to ask the seller for.',
    icon: 'lien',
    intro:
      "Make sure the car you are buying isn't still tied to someone else's loan. A lien check shows recorded claims, so you can ask for proof of payoff before you pay.",
    whatItIs:
      "A lien check looks for a lender or anyone else who still has a legal claim on a vehicle. The claim is attached to the car, not only to the person who borrowed the money, so it can follow the car to its next owner. Run the check by VIN before you pay, then ask to see the title and proof that any loan has been paid off.",
    reportShows: [
      'Lien records reported for the car, old and current',
      'Lienholder information where available',
      'Title records that note a lien, with the date and place',
      'Title history (the state and date of each title record)',
    ],
    steps: [
      { name: 'Enter the VIN', text: 'Type the 17-character VIN into the search box.' },
      { name: 'Preview the vehicle', text: 'Confirm you have the right car in the free preview.' },
      { name: 'Review the lien section', text: 'Unlock the report and look for lien records. If there is one, get proof that the loan is paid off before you pay.' },
    ],
    faq: [
      { q: 'Why does a lien matter to a buyer?', a: "The claim usually stays with the car when it is sold. If the old loan is never paid, the lender may still be able to take the car, and you may not be able to get a title in your name. Confirm that every lien is released before you complete the sale." },
      { q: 'How do I clear a lien?', a: "The loan has to be paid off, and then the lender releases its claim. Ask the seller for the lender's signed lien release, or pay the lender directly as part of the sale so the title can be transferred free and clear." },
      { q: 'Can you sell a car with a lien on it?', a: "Yes, but the lender has to be paid. Oregon's DMV says you cannot sell a car until its loan is paid off. Elsewhere the payoff can be part of the sale itself, for example at the lender's office. Either way, the buyer needs a lien release or a title that shows no lienholder." },
      { q: 'Does a clean title mean there is no lien?', a: 'No. A clean title has no brand such as salvage or flood. A clear title has no unpaid claims. A car can have a clean title and still have a loan on it, so check for both.' },
      { q: 'How long does it take to remove a lien after the loan is paid?', a: 'It depends on the lender and the state. In Texas, for example, the lender has 10 days after it receives the payment to release the lien. After that, the state may still need time to issue a title without the lien on it.' },
      { q: 'A lien shows up, but the seller says the loan is paid. Who is right?', a: "Both can be. West Virginia's DMV, for example, says a lien released on paper stays active in its records until someone applies for a clear title. Ask for the original lien release and call the lender to confirm it before you pay." },
    ],
    related: ['salvage-check', 'stolen-vehicle-check', 'accident-check'],
    answer:
      "A lien check shows whether a lender has a recorded claim on a car, usually for a loan the car secures. Run the VIN to see recorded liens before you buy. A record can outlast the loan, so ask for proof that it was paid. If a lien is open, the seller usually can't give you a clear title until the lender releases its claim.",
    sections: [
      {
        h2: "What is a lien on a car?",
        body: [
          "A lien on a car is a legal claim by someone other than the owner, most often the bank or finance company whose loan paid for it. The car is the security for the loan: if the borrower stops paying, the lender can take the car back. The Federal Trade Commission says the creditor has a lien on the car's title, and in some cases holds the actual title, until the contract is paid in full.",
          "Not every lien comes from a car loan. A repair shop that hasn't been paid can also have a claim on a car it is holding, and other debts can lead to one under rules that differ by state. That is why you ask whether anyone at all has a claim on the car, not only whether the loan is paid.",
        ],
      },
      {
        h2: "What is a lienholder on a car?",
        body: [
          "The lienholder is the person or company that holds the claim, usually the bank, credit union or finance company that lent the money. The title normally names the lienholder, and some states call it the legal owner, while the person who drives the car is the registered owner.",
          "While the loan is open, the lender may hold the paper title, or the state may keep the title as an electronic record. So a seller with a loan often has no title to show you. That is normal, but it means the next step is the lender: ask for its name, the account holder's permission to talk to it, and the payoff amount.",
        ],
      },
      {
        h2: "How to check if a car has a lien",
        body: [
          "Start with the title. Look for a lienholder's name on the front, and for a stamp, signature or separate letter that releases it. Compare the VIN on the title with the VIN on the car, and the seller's ID with the owner's name.",
          "Then run the VIN. Our report lists the lien records reported for the car, with the lender and the date where available. A record can be old, and it doesn't show whether the loan has been paid off since, so ask for the lien release. A federal title-brand report alone won't answer the question: the Justice Department does not list liens among the things an NMVTIS report contains.",
          "Next, ask the state that issued the title. Nebraska, New York and Vermont each have an online lien lookup, and Nebraska lists its lookup as free. You need the VIN; New York also asks for the model year and make, then shows the number of liens and each lienholder's name and address. In other states, ask the motor vehicle agency what it can tell a buyer.",
          "Last, call the lender the seller names, using the number on the lender's own website. Ask whether the loan is open, what the payoff amount is, and when the title or lien release would be sent.",
        ],
      },
      {
        h2: "Why an open lien matters",
        body: [
          "Selling the car doesn't normally end the lender's claim. The model law that states use for secured loans says the claim continues after a sale unless the lender agreed to give it up. New York's DMV puts it plainly to buyers: without proof that the lien was paid, the lienholder could repossess the car from you.",
          "The second problem is the title. If a lien is still recorded, the state may not give you a title in your name, or it may list the old lender on yours.",
        ],
      },
      {
        h2: "How to safely buy a car that still has a loan",
        body: [
          "It's common, and it's safe when the money goes to the right place. Ask the seller for the lender's name and a written payoff amount, then complete the sale at the lender's office or a bank so the payoff goes directly to the lender. Don't hand over the full price until you have a lien release or a title showing no lienholder.",
          "If the payoff is more than your price, the seller has to add the difference at the same time. If they can't, the lien stays on the car, so walk away.",
          "At a dealership, the dealer normally pays off the previous loan as part of the deal. Get that in writing on the purchase contract.",
        ],
      },
      {
        h2: "What a lien release should say",
        body: [
          "A lien release is the lender's signed statement that the debt is paid and its claim is over. Ask for the original, and check that the VIN on it matches the car.",
          "States set the details. New York wants the letter on the lender's official letterhead, signed by an authorized officer, with the vehicle identified and a statement that the lien is satisfied; a letter from a private person must be notarized. Indiana asks for the titled owner's name, the date of the release, and the car's year, make and VIN. Check your own state's list before the sale, because a missing detail can hold up your title.",
        ],
      },
    ],
    sources: [SRC.ftcFinance, SRC.nyTitle, SRC.nyLienStatus, SRC.nyLienRelease, SRC.nyBuyer, SRC.vtLiens, SRC.neServices, SRC.inLien, SRC.txLien, SRC.wvTitles, SRC.orBuySell, SRC.uccLien, SRC.uccRepairLien, SRC.nmvtis, SRC.usaDmv],
    guides: ['check-title-status', 'avoid-curbstoner'],
    resources: [{ href: "/glossary", label: "Lien and title terms, defined" }, { href: "/pricing", label: "Report pricing" }],
    reviewed: '2026-12-27',
  },
  {
    slug: 'accident-check',
    name: 'Accident check',
    h1: 'Accident Check by VIN',
    metaTitle: 'Accident Check by VIN: What the Records Show',
    metaDescription:
      'Check a car for past accident damage by VIN: total losses, salvage titles, and damage listed at auction. See what records can miss and what to inspect.',
    icon: 'accident',
    intro:
      'A clean title does not guarantee a clean past. See what a serious crash leaves in the records, such as a total loss, a salvage title, or damage listed at auction, and what to check on the car itself.',
    whatItIs:
      "An accident check looks for the marks a crash leaves in a car's records. A serious crash can leave a total loss (the insurer paid out the car's value instead of repairing it), a title brand (a warning the state puts on the title, such as salvage), or a listing at a salvage auction, where damaged cars are sold with the damage listed. Our report shows these in one place when they are on record, so a wreck that was rebuilt and resold is harder to hide.",
    reportShows: [
      'Total-loss and salvage records reported by insurers and salvage yards (NMVTIS)',
      'Title brands for damage, such as salvage, collision, flood, or fire',
      'Damage named in salvage-auction listings, with photos when on file',
      "Title records by state and date, to compare with the seller's story",
    ],
    steps: [
      { name: 'Enter the VIN', text: 'Type the 17-character VIN into the search box.' },
      { name: 'Preview the vehicle', text: "Confirm the car's identity in the free preview." },
      { name: 'Review the damage records', text: 'Unlock the report and read the title brands, the total-loss and salvage records, and the sale history, where auction listings name the damage. Look at the photos, too, when there are any.' },
      { name: 'Have the car inspected', text: 'Ask an independent mechanic or body shop to check the frame, the airbags, and the paint. They can find repairs that never reached any record.' },
    ],
    faq: [
      { q: 'Will the report show every accident?', a: 'No. Our report has no police accident reports, body-shop records, or ordinary insurance claims. An accident shows up only when it led to a total loss or salvage record, a title brand, or a salvage-auction listing that names the damage, so add a physical inspection.' },
      { q: 'Does “no damage on record” mean the car was never in an accident?', a: "No. It means no title brand, total-loss or salvage record, or auction listing shows damage for that VIN, and a crash can be repaired without leaving any of those. If a report says 0 accident records, don't rely on that, either: ours has no accident reports to count, so the line can read 0 even for a totaled car. Read the title brands, the total-loss records, and the sale history, and have the car inspected." },
      { q: 'Can a car with a clean title have accidents?', a: "Yes. A state brands a title only for specific events, usually an insurance total loss or damage above the state's threshold, so smaller repaired accidents can leave the title clean. That's why the inspection matters as much as the records." },
    ],
    related: ['salvage-check', 'flood-damage-check', 'odometer-check'],
    answer:
      "To check a car's accident history, run its VIN through a history report, then have the car inspected. Our report shows what a serious crash leaves behind: an insurance total loss, a salvage title, or damage listed at a salvage auction. It has no police or body-shop reports, so a crash repaired without a total loss can be missing. A clean report is a good sign, not a guarantee.",
    sections: [
      {
        h2: "What an accident check can and can't find",
        body: [
          "Serious crashes are what a VIN report is best at catching. If the car was sold at a salvage auction, the listing can include photos of the damage, which show you and your mechanic where to look.",
          "Smaller accidents can leave no trace in the report. Police reports, body-shop records, and ordinary insurance claims aren't part of our data, and a repair paid for in cash may not be on record anywhere. So have the car inspected as well: the FTC recommends an independent inspection by a mechanic you choose, in addition to a history report.",
          "Ask the seller directly, too: was the car ever in a crash, who repaired it, and is there an invoice? An invoice shows which parts were replaced, so the mechanic knows where to look.",
        ],
      },
      {
        h2: "Physical signs of past accident repairs",
        body: [
          "Look for paint that doesn't quite match between panels, overspray on rubber trim, uneven gaps around the hood, doors, and trunk, and fresh tool marks on fender or hood bolts. Check that the airbag warning light comes on at startup and then turns off. A body shop can measure paint thickness and inspect the frame.",
        ],
      },
      {
        h2: "What if the air bags went off in the crash?",
        body: [
          `Then find out who replaced them and with which parts. A banned replacement inflator, marked DTN60DB, had killed ${AIR_BAG_DEATHS} people in the United States by September 2026. NHTSA wants every used car inspected that was in a crash with an air bag deployment since 2020, by a technician and not by the owner.`,
          "Neither NHTSA's recall search nor our report can show the part. Your hints are a salvage or rebuilt title, a total loss, or an auction photo with open air bags.",
        ],
      },
    ],
    sources: [SRC.ftcDealer, SRC.nmvtis, SRC.nhtsaAirBags, SRC.nhtsaAirBagAlert],
    guides: ['read-vin-report', 'value-used-car'],
    resources: [{ href: "/most-totaled-cars", label: "Which cars get totaled, and when" }, { href: "/total-loss-threshold-by-state", label: "Total loss threshold by state" }, { href: "/worst-cars-to-buy#air-bags", label: "Banned replacement air bags" }, { href: "/auctions", label: "Salvage auction guide" }, { href: "/glossary", label: "Total loss and ACV defined" }],
    reviewed: '2026-12-31',
  },
  {
    slug: 'stolen-vehicle-check',
    name: 'Stolen vehicle check',
    h1: 'Stolen Vehicle Check',
    metaTitle: 'Stolen Vehicle Check: Free Lookups by VIN or Plate',
    metaDescription:
      'Check if a car is stolen: the free official lookups by VIN or license plate, what the police can check for you, and the signs on the car itself.',
    icon: 'stolen',
    intro:
      'Buying a stolen car can cost you both the car and the money you paid. Look it up before you pay.',
    whatItIs:
      "A stolen vehicle check compares a car's VIN, and in some lookups its license plate, with lists of reported thefts. It finds a car only when the theft was reported and went into that list under the same number. So a good check has two parts: looking up the number, and making sure that it really belongs to the car.",
    reportShows: [
      'Theft records, and impound records (the car was towed and held), from the National Vehicle Service (NVS), when on file',
      'Whether a theft record is still active, with its state and date',
      'Salvage and total-loss events that can accompany theft-recovery',
      "Title history (state and date of each title record) to compare with the seller's paperwork",
    ],
    steps: [
      { name: 'Look up the VIN', text: 'Use NICB VINCheck first, then the lookups of the places where the car was registered. They are free, apart from the one in Arkansas.' },
      { name: 'Compare the numbers', text: "The VIN on the dashboard, at the driver's door, on the title, and on the registration has to be the same, and it has to describe the car in front of you." },
      { name: 'Check the seller', text: "The seller's photo ID should match the name on the title. Be wary of a rushed, cash-only sale with no paperwork." },
      { name: 'Read the history', text: 'Enter the VIN at the top of this page for a free preview. The full report adds theft and impound records, earlier titles, and salvage records, when they are on file.' },
      { name: 'Ask the police when something is odd', text: "Don't confront the seller. Give the police the VIN, the plate, and the place where the car is." },
    ],
    faq: [
      { q: 'Is there a free stolen vehicle check?', a: `Yes. NICB VINCheck is free for the whole country. It shows thefts of the last five years that insurers reported, if the car wasn't found. ${FREE_THEFT_PLACES} have free lookups of police reports for cars stolen there, and so do Canada and Mexico. None of them shows every stolen car.` },
      { q: 'Can I check by license plate if a car is stolen?', a: `In some places. ${PLATE_THEFT_PLACES} have a lookup that takes a license plate, for cars stolen there. NICB VINCheck needs the VIN. Plates are easy to swap, so check the VIN in any case.` },
      { q: 'Is there a national database of stolen cars?', a: "Yes, but not for the public. The FBI's National Crime Information Center (NCIC) has the records of police agencies nationwide, and only criminal justice agencies can search it. Ask your local police department or sheriff's office to check the VIN for you. NICB VINCheck is the nationwide lookup that anybody can use, with reports from insurers." },
      { q: 'How soon does a stolen car show up in a lookup?', a: 'Only after the owner has reported the theft, and then at the pace of each list. Chicago updates its lookup every hour, Arizona twice a day, and Alaska every night. So a car that was stolen this morning can still come up clean.' },
      { q: 'Does a clean title mean that a car is not stolen?', a: 'No. NICB warns of stolen cars that carry the VIN of a similar car, along with fake plates and papers. So compare the VIN on the car with the one on the title, and look the number up.' },
      { q: 'What should I do if I think a car is stolen?', a: "Don't buy it, and don't confront the seller. Call the police and tell them the VIN, the plate, and where the car is. If your own car was stolen, file a police report right away, and then tell your insurer." },
    ],
    related: ['vin-decoder', 'license-plate-lookup', 'lien-check', 'salvage-check'],
    answer:
      `To check if a car is stolen, run its VIN through NICB VINCheck, which is free and covers theft reports from insurers. ${FREE_THEFT_PLACES} also have a free lookup of police reports. No public lookup shows every theft, so ask a police officer to check the VIN as well, and compare the number on the dashboard with the door label and the title.`,
    sections: [],
    sources: [SRC.nicb, SRC.nicbTerms, SRC.nicbBuying, SRC.ncic, SRC.wspStolen, SRC.khpUsed, SRC.austinUsed, SRC.rcmpUsed, SRC.cpicAbout, SRC.sdCloned, SRC.nmvtis, SRC.uccGoodTitle],
    guides: ['avoid-curbstoner', 'check-vin-number'],
    reviewed: '2027-01-01',
    resources: [{ href: "/vin-inspection-by-state", label: "VIN inspection rules by state" }, { href: "/most-stolen-cars", label: "Most stolen cars in the U.S." }, { href: "/glossary#vin-cloning", label: "VIN cloning defined" }],
  },
  {
    slug: 'odometer-check',
    name: 'Odometer check',
    h1: 'Odometer Check',
    metaTitle: 'Odometer Check by VIN: Past Mileage and Rollback Signs',
    metaDescription:
      'Check a car’s mileage by VIN. Five states show past readings online. Plus the signs of a rolled-back odometer, and what “not actual” means on a title.',
    icon: 'odometer',
    intro:
      'Odometer fraud is common and illegal. Check the reported mileage history before you trust the number on the dash.',
    whatItIs:
      'An odometer check lines up the mileage readings reported over time, such as at title transfers, inspections, and auction sales. Mileage should only go up. A later reading that is lower than an earlier one is a warning sign that somebody may have rolled the odometer back.',
    reportShows: [
      'Reported odometer readings with their dates',
      'A warning when a later reading is lower than an earlier one',
      'Mileage disclosures recorded at title transfer',
      'Title brands about the mileage, such as “Not Actual”',
    ],
    steps: [
      { name: 'Write down the mileage', text: 'Take it from the dashboard, not from the ad, and note the date.' },
      { name: 'Run the VIN', text: 'Type the 17 characters into the search box. The free preview shows the year, make, and model, and the full report the readings with their dates.' },
      { name: 'Add what the report doesn’t know', text: 'Use the free state lookups above, and ask the seller for service invoices.' },
      { name: 'Put all readings in order', text: 'Sort them by date. The mileage should rise from one to the next, and the wear on the car should fit the last one.' },
    ],
    faq: [
      { q: 'Can I check a car’s mileage by VIN for free?', a: 'In some states. Delaware, Florida, Georgia, and Texas show past readings for free, but only from their own titles or inspections. No free lookup covers the whole country, so for a car that has moved you need a paid report and the service papers.' },
      { q: 'How does an odometer check catch fraud?', a: 'It lines up the reported readings by date. A newer reading that is lower than an older one can mean a rollback. It can also be a typing mistake, a replaced odometer, or an old mileage repeated on a new title, so ask the seller to explain it and compare it with service records.' },
      { q: 'Can a digital odometer be rolled back?', a: 'Yes. Digital odometers can be reprogrammed to show fewer miles. NHTSA says that this is even harder to detect than on a mechanical one, because nothing moves that could look out of place. That makes the recorded readings all the more important.' },
      { q: 'Is odometer rollback illegal?', a: 'Yes. Federal law bans changing the mileage on an odometer, with up to three years in prison. A buyer who was cheated can also sue for three times the loss or $10,000, whichever is more, within two years.' },
      { q: 'What if the odometer was replaced?', a: 'That is legal. If the new one can’t show the old mileage, it has to be set to zero, and a notice on the left door frame must give the old mileage and the date. If the notice is missing, ask for the repair invoice.' },
    ],
    related: ['accident-check', 'salvage-check', 'vin-decoder'],
    answer:
      'To check for odometer rollback, line up every recorded mileage by date: title transfers, inspections, service records, and auction sales. A reading lower than an earlier one is a red flag. Then compare the miles with the wear on the car. Federal law makes sellers state the mileage of a 2011 or newer car in writing until it is 20 years old, so a missing reading is a warning too.',
    sections: [],
    sources: [
      SRC.nhtsaOdometer, SRC.odoTransfer, SRC.odoDisclosure, SRC.odoExempt, SRC.odoRepair, SRC.odoPenalty, SRC.odoDamages, SRC.nmvtisStateData,
      SRC.rollbacks, SRC.odoStudy, SRC.wiTitleTerms, ...MILEAGE_LOOKUP_SOURCES,
    ],
    guides: ['read-vin-report', 'value-used-car'],
    resources: [{ href: "/glossary", label: "Odometer rollback defined" }],
    reviewed: '2027-01-01',
  },
  {
    slug: 'recalls',
    name: 'Recall check',
    h1: 'Recall Check by VIN',
    metaTitle: `Recall Check by VIN: Free Lookup for ${RECALL_LOOKUP_BRANDS} Car Brands`,
    metaDescription:
      `Free recall lookups by VIN or license plate: NHTSA and the official pages of ${RECALL_LOOKUP_BRANDS} car brands, what each one shows, and your rights to a free repair.`,
    icon: 'recall',
    intro:
      "Safety recalls are usually free to fix, but only if you know about them. See which free lookup shows the open recalls of a car, and what to do when it finds one.",
    whatItIs:
      "A recall check looks for safety recalls that apply to a vehicle. An unrepaired recall on a used car is a safety risk you inherit. The National Highway Traffic Safety Administration (NHTSA) gives every recall a campaign number, and our report lists campaigns for the car's make, model, and year. The list can miss some, and it doesn't say whether the work was done on one particular car. NHTSA's free VIN lookup does.",
    reportShows: [
      'Safety recalls from NHTSA for the make, model, and year',
      'The part affected, the defect, and the remedy, where available',
      'The campaign number to quote to the seller or a dealer',
      "The car's decoded details, such as trim and engine, to compare with each recall",
    ],
    steps: [
      { name: 'Get the VIN or the license plate', text: "The VIN is at the lower left corner of the windshield and on the label in the driver's door opening." },
      { name: 'Search at nhtsa.gov/recalls', text: 'Enter the VIN, or the plate and its state. The result shows the safety recalls that have not been repaired on that car.' },
      { name: "Add the maker's own lookup", text: 'Do this above all for an older car: many makers go back to the 1990s. Some also list service campaigns.' },
      { name: 'Have open recalls repaired', text: 'Any dealer of the brand does it, free in most cases. If you are buying the car, ask the seller to do it before you pay.' },
      { name: 'Check the rest of the history', text: 'A recall lookup says nothing about title brands, liens, theft, or the odometer. Enter the VIN at the top of this page for that.' },
    ],
    faq: [
      { q: 'Can I check recalls by license plate?', a: "Yes. NHTSA's search at nhtsa.gov/recalls takes the license plate and its state, and so does Check To Protect, a free service of the National Safety Council. Toyota's own lookup does too, for Toyota, Lexus, and Scion. Plate records can be out of date, so if the result shows another car, search by VIN." },
      { q: 'Are recall repairs free?', a: 'Usually. Manufacturers must provide the safety-recall remedy free of charge, except for vehicles first sold more than 15 years before the recall notice. It does not matter how many owners the car has had.' },
      { q: 'Do recalls expire?', a: 'No. A safety recall stays open until the car is repaired. Service campaigns and customer satisfaction programs are not safety recalls, and they often end after some time or mileage.' },
      { q: 'Can a dealer sell a used car with an open recall?', a: 'Yes. Federal law forbids it only for new cars and for the cars of rental companies with 35 or more vehicles. So look up the VIN yourself, and ask for the repair before you pay.' },
      { q: 'How many recalled cars get repaired?', a: `It depends on the age of the car. ${REPAIRED_BY_AGE_TEXT} The figures come from a report NHTSA published in January 2025.` },
      { q: 'Does the report show which recalls are still open?', a: "No. It lists recalls for the make, model, and year, and it can miss some, for example newer ones or ones NHTSA files under another model name. To see which recalls haven't been repaired on one car, enter its VIN at nhtsa.gov/recalls. It's free." },
    ],
    related: ['salvage-check', 'accident-check', 'vin-decoder'],
    answer:
      "To check a car for open recalls, enter its VIN, or its license plate and state, at nhtsa.gov/recalls. It's free and shows the safety recalls that haven't been repaired on that car. For an older car, use the car maker's own lookup, too: many go back to the 1990s. Our report lists the recalls for the make, model, and year, but not which ones are still open.",
    sections: [
      {
        h2: 'How many recalled cars are never repaired?',
        body: [
          `Many, above all older ones. ${REPAIRED_BY_AGE_TEXT}`,
          "As cars age, they change owners and go to the maker's dealers less often, NHTSA says. So before you buy a used car, take the minute the free VIN search needs. Our pages on single models show, recall by recall, how many of the vehicles were repaired.",
        ],
      },
      {
        h2: "Recalls vs. vehicle history",
        body: [
          "A recall is about a design or manufacturing defect shared by many cars. It says nothing about how this particular car was treated. That is what the rest of the report is for: title brands, total losses, damage listed at salvage auctions, theft records, liens, and odometer readings, when they are on record.",
        ],
      },
    ],
    sources: [SRC.nhtsaRecalls, SRC.recallLookupRule, SRC.recallFree, SRC.recallRefund, SRC.recallLetters, SRC.checkToProtect, SRC.recallRates],
    guides: ['check-vin-number', 'read-vin-report'],
    resources: [{ href: "/most-recalled-cars", label: "Most recalled cars, 2010–2024" }, { href: "/years-to-avoid", label: "Car years to avoid, by model" }, { href: "/glossary", label: "What a recall is" }],
    reviewed: '2027-01-01',
  },
  {
    slug: 'vin-decoder',
    name: 'VIN decoder',
    h1: 'Free VIN Decoder',
    metaTitle: 'Free VIN Decoder and VIN Year Chart, 1980–2039',
    metaDescription:
      'Decode any 17-digit VIN for free: see what each character means, check it for typing mistakes, and find the model year in the VIN year chart.',
    icon: 'decoder',
    intro:
      'Every VIN says what a car was built as. Decode it free, then check what has happened to the car since.',
    whatItIs:
      'A VIN decoder reads the 17 characters of a Vehicle Identification Number and translates them into the maker, the model year, and details such as body and engine. It tells you what the factory built. A history report tells you what happened to the car afterwards.',
    reportShows: [
      'The decoded car: make, model, year, body, and engine (also in the free preview)',
      'Title brands from any state, such as salvage, rebuilt, or flood',
      'Odometer readings with their dates',
      'Salvage-auction sales, theft records, and lien records when on file',
    ],
    steps: [
      { name: 'Enter the VIN', text: 'Type the 17 characters into the search box. You find them on the dashboard by the windshield, on the driver’s door frame, and on the title.' },
      { name: 'Compare the result with the car', text: 'The free preview shows the make, model, year, and engine. All of them should match the car in front of you.' },
      { name: 'Check the history', text: 'The full report adds title brands, odometer readings, theft records, and liens.' },
    ],
    faq: [
      { q: 'Is the VIN decoder free?', a: 'Yes. The reader on this page and the preview with make, model, year, and engine cost nothing and need no account. Only the full history report is paid. NHTSA has a free decoder too, called vPIC.' },
      { q: 'What does the 10th digit of a VIN mean?', a: 'It is the model year: R is 2024, S is 2025, T is 2026, and V is 2027. The codes repeat every 30 years, so T is also 1996. On cars, SUVs, and pickups, a digit in the 7th place means 1980 to 2009 and a letter 2010 to 2039.' },
      { q: 'What does the 8th digit of a VIN mean?', a: 'That depends on the maker. In NHTSA’s decoder it is the engine on a Ford F-150, a Chevrolet Silverado, or a Ram 1500. On a 2020 Honda Civic it is the trim, and on a 2021 Toyota Camry the model.' },
      { q: 'Does a VIN show where a car was built?', a: 'Yes, but only in code. The 11th character stands for the factory, and each maker has its own list. The first character is the country where the maker’s code is registered. That can be another country than the one where the car was built.' },
      { q: 'Can two cars have the same VIN?', a: 'They shouldn’t. The federal rule says that the VINs of any two vehicles built within 60 years must be different. If a second car with your VIN turns up, one of them may be a clone: a stolen car with a copied number.' },
      { q: 'Does a correct check digit mean that the VIN is real?', a: 'No. It only means that the 17 characters fit together, so they were probably copied without a mistake. Somebody who invents or copies a VIN can get it right too. Compare the VIN on the car with the title, and the decoded details with the car.' },
    ],
    related: ['odometer-check', 'salvage-check', 'license-plate-lookup'],
    answer:
      'A VIN decoder translates the 17 characters of a VIN into what the factory built. Characters 1 to 3 name the maker, 4 to 8 describe the model, body, and engine, 9 is a check digit, 10 is the model year, 11 is the plant, and 12 to 17 are the serial number.',
    sections: [],
    sources: [SRC.vinContent, SRC.vinPlacement, SRC.vinDefs, SRC.cfr565, SRC.vpic, SRC.vpicAbout],
    guides: ['check-vin-number', 'decode-wmi', 'find-motorcycle-vin', 'semi-truck-vin'],
    resources: [{ href: "/glossary", label: "VIN, WMI, and check digit defined" }, { href: "/vin-check", label: "VIN check by brand" }, { href: "/years-to-avoid", label: "Car years to avoid, by model" }],
    reviewed: '2027-01-01',
  },
  {
    slug: 'license-plate-lookup',
    name: 'License plate lookup',
    h1: 'License Plate Lookup',
    metaTitle: 'License Plate Lookup — Plate-to-VIN Search',
    metaDescription:
      'Plate-to-VIN search is launching soon for all 50 states. Until then, find the VIN on the windshield, door jamb, title, or registration and run a full check.',
    icon: 'plate',
    intro:
      'Plate-to-VIN search is launching soon. Until then, find the VIN in seconds and run the full history now.',
    whatItIs:
      "A license plate lookup resolves a plate and state to the vehicle and its VIN, which then unlocks the full history report. Personal owner details are protected by the federal Driver's Privacy Protection Act, so a lookup identifies the car — not a stranger's name and address.",
    reportShows: [
      'Vehicle identity — year, make, and model',
      'Plate-to-VIN resolution (launching soon)',
      'Full title, theft, lien, and odometer history from the VIN',
      'Coverage for cars titled in all 50 U.S. states',
    ],
    steps: [
      { name: 'Find the VIN', text: 'Read the 17-character VIN from the windshield, driver-side door jamb, title, or registration.' },
      { name: 'Enter the VIN', text: 'Type it into the search box to open the free preview.' },
      { name: 'Check it matches the listing', text: 'Confirm the year, make, and model in the preview match the listing before you go further. A mismatch means a typo or a VIN from another car.' },
      { name: 'Run the full report', text: 'Unlock the full history — title brands, theft, liens, and odometer.' },
    ],
    faq: [
      { q: 'Can I get the owner name from a plate?', a: 'No. The Driver Privacy Protection Act restricts personal information. A lookup identifies the vehicle and resolves the VIN, not the owner personal details.' },
      { q: 'What can I check with a license plate for free?', a: `Open safety recalls, and in some places thefts. NHTSA's search at nhtsa.gov/recalls takes the plate and its state, and so does Check To Protect, a service of the National Safety Council. ${FREE_PLATE_THEFT_PLACES} have free lookups of cars that were reported stolen there. None of them shows the owner or the title history.` },
      { q: 'When will plate lookup be available?', a: 'Plate-to-VIN search is launching soon for all 50 states. Until then, the VIN gives you exactly the same report — and it is printed on the car itself.' },
    ],
    related: ['vin-decoder', 'stolen-vehicle-check', 'salvage-check'],
    answer:
      "CarVinLookup's license plate lookup, which resolves a U.S. plate and state to the car's VIN, is launching soon. Until then, you can get the VIN straight from the car or its paperwork: it's at the lower-left corner of the windshield, on the driver-side door jamb label, and on the title, registration, and insurance card. Enter it above for the full history.",
    sections: [
      {
        h2: "Why our plate lookup won't show the owner's name",
        body: [
          "The federal Driver's Privacy Protection Act (DPPA) bars state DMVs from releasing personal information in motor-vehicle records, such as names and addresses, except for specific permitted uses like law enforcement, insurance claims, court proceedings, and licensed private investigators. A consumer plate lookup identifies the vehicle (year, make, model, and VIN), not the person. Be wary of any consumer site that promises an owner's identity from a plate.",
        ],
      },
      {
        h2: "What you can check with the plate today",
        body: [
          "Recalls. NHTSA's recall search takes a license plate and its state, free and without an account. The result shows the safety recalls that haven't been repaired on that car. The plate data come from the state motor vehicle agencies and can be out of date, so compare the car in the result with the one in the listing. Our recall check lists more free lookups, such as the ones of the car makers.",
          `Thefts. ${PLATE_THEFT_PLACES} have official lookups that take a plate and show whether the car was reported stolen there. Arkansas charges for it, the others are free. Plates are easy to swap, so look up the VIN as well before you buy. Our stolen vehicle check links all of them.`,
        ],
      },
      {
        h2: "When a listing shows only the plate",
        body: [
          "Write down the state as well as the plate number: plates are issued by each state, so the number alone doesn't pin down one car. Then ask the seller for the VIN. It's on the title and the registration, and an honest seller can share it before you travel to see the car.",
          "You can also read it yourself at the viewing. On cars, SUVs, and trucks of 10,000 lb GVWR or less, federal rules put the VIN inside the passenger compartment, readable from outside next to the left windshield pillar. Check that it matches the door-jamb label and the title before you run the report.",
        ],
      },
    ],
    sources: [SRC.dppa, SRC.nhtsaRecalls, SRC.checkToProtect, SRC.vinPlacement],
    guides: ['check-vin-number', 'read-vin-report'],
    reviewed: '2027-01-01',
    resources: [{ href: "/recalls#lookups", label: "Free recall lookups by plate or VIN" }, { href: "/stolen-vehicle-check#lookups", label: "Stolen-car lookups by plate or VIN" }, { href: "/vin-decoder", label: "Free VIN decoder" }],
  },
];

export function getCheckPage(slug: string): CheckPage | undefined {
  return CHECK_PAGES.find((c) => c.slug === slug);
}

export function allCheckPages(): CheckPage[] {
  return CHECK_PAGES;
}
