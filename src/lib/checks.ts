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

import { AIR_BAG_DEATHS, REPAIRED_BY_AGE_TEXT } from '@/lib/problem-figures';
import { SRC } from '@/lib/sources';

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
    h1: 'Salvage Title Check',
    metaTitle: 'Salvage Title Check by VIN — Free Preview',
    metaDescription:
      'Run a salvage title check by VIN. See if a car was ever branded salvage, rebuilt, or junk in any state, using NMVTIS data. Free preview, then the full report.',
    icon: 'salvage',
    intro:
      'Find out whether a car was ever declared a total loss and branded salvage — in any state, not just the one on the title.',
    whatItIs:
      'A salvage title check looks for a salvage, rebuilt, or junk brand on a vehicle title. Each state sets its own rules: most brand a title salvage when an insurer declares the car a total loss or when damage exceeds a state-set share of its value, and some states exempt older vehicles. Because sellers sometimes move a car across state lines to wash the brand off the paperwork, a multi-state check via NMVTIS is what actually catches it.',
    reportShows: [
      'Salvage, rebuilt, reconstructed, and junk title brands',
      'The state and, where available, the date a brand was applied',
      'Total-loss events reported by insurers',
      'Flood and other damage brands recorded on the title',
    ],
    steps: [
      { name: 'Enter the VIN', text: 'Type the 17-character VIN into the search box.' },
      { name: 'Confirm the vehicle', text: 'Check the free preview so you know you are pulling the right car.' },
      { name: 'Review the title section', text: 'Unlock the report and read the title/brand section for any salvage history across all 50 states.' },
    ],
    faq: [
      { q: 'Is a salvage check free?', a: 'The identity preview is free. The full salvage and title history is part of the paid report. It checks brands recorded in any state via NMVTIS.' },
      { q: 'Can a salvage title be hidden?', a: 'Sellers sometimes retitle a car in another state to drop the brand — called title washing. A multi-state NMVTIS check is designed to surface it anyway.' },
    ],
    related: ['flood-damage-check', 'accident-check', 'lien-check'],
    answer:
      "To check whether a car has a salvage title, run its 17-character VIN through a history check that searches NMVTIS. NMVTIS collects title brands from state titling agencies plus total-loss and salvage reports from insurers and salvage yards, so a salvage, rebuilt, or junk brand is designed to show up even if the car was later retitled in another state.",
    sections: [
      {
        h2: "Salvage vs. rebuilt vs. junk titles",
        body: [
          "A salvage brand means an insurer or owner declared the car a total loss. In most states a salvage-titled car can't be registered for road use until it is repaired and passes a state inspection.",
          "Once it passes, the state issues a rebuilt (or reconstructed) title: the car is road-legal again, but the brand stays on its record for good. A junk or non-repairable title means the car may only be sold for parts or scrap. Exact brand names and rules vary by state.",
        ],
      },
      {
        h2: "What to do if the report shows a salvage brand",
        body: [
          "Don't walk away automatically, but do change how you buy. Ask for repair records and photos, and have an independent mechanic or body shop check the frame, airbags, and electrical systems before you pay.",
          "Price it accordingly: branded-title cars sell for substantially less than comparable clean-title cars, can be harder to finance, and some insurers limit coverage on them. If the seller told you the title was clean, treat the brand as a serious red flag.",
        ],
      },
      {
        h2: "Why the air bags of a repaired car need a check",
        body: [
          `A car with a salvage or rebuilt title may have had its air bags replaced after the crash. One replacement part has killed people: by September 2026, NHTSA had linked ${AIR_BAG_DEATHS} deaths to an air bag inflator marked DTN60DB, which can burst and throw metal into the cabin. Its sale and import have been banned since April 2026.`,
          "NHTSA calls an inspection especially urgent for cars with a salvage or rebuilt title. No VIN search shows this part, and neither does our report. Have a dealer or a mechanic look at it, and if it is marked DTN60DB, don't drive the car until it has a genuine part.",
        ],
      },
    ],
    sources: [SRC.nmvtis, SRC.nmvtisTips, SRC.ftcDealer, SRC.nhtsaAirBags, SRC.nhtsaAirBagAlert],
    guides: ['check-title-status', 'read-vin-report'],
    resources: [{ href: "/most-totaled-cars", label: "Which cars get totaled, and when" }, { href: "/total-loss-threshold-by-state", label: "Total loss threshold by state" }, { href: "/worst-cars-to-buy#air-bags", label: "Banned replacement air bags" }, { href: "/glossary", label: "Salvage, rebuilt & junk titles defined" }, { href: "/auctions", label: "Salvage auction guide" }],
    reviewed: '2026-12-31',
  },
  {
    slug: 'flood-damage-check',
    name: 'Flood damage check',
    h1: 'Flood Damage Check',
    metaTitle: 'Flood Damage Check by VIN — Free Preview',
    metaDescription:
      'Check a car for flood damage by VIN: flood and water-damage title brands from any state, plus salvage-auction listings that name flood damage.',
    icon: 'flood',
    intro:
      'After every major storm, flood cars are dried out and resold across state lines. Check the VIN before the damage becomes your problem.',
    whatItIs:
      'A flood damage check looks for a flood or water-damage title brand, and for a salvage-auction listing that names flood as the damage. Flood damage is uniquely dangerous because electrical faults, mold, and corrosion keep surfacing long after a cosmetic clean-up — which is why the records check matters as much as a test drive.',
    reportShows: [
      'Flood and water-damage title brands (NMVTIS)',
      'Flood named as the damage in salvage-auction listings, with photos when on file',
      'The state where a flood brand was recorded',
      'Other title brands that often accompany flood damage',
    ],
    steps: [
      { name: 'Enter the VIN', text: 'Type the 17-character VIN into the search box.' },
      { name: 'Preview the vehicle', text: 'Confirm the year, make, and model in the free preview.' },
      { name: 'Look for flood in two places', text: 'Unlock the report. Check the title section for a flood or water-damage brand from any state, and the sale history for an auction listing that names flood as the damage.' },
    ],
    faq: [
      { q: 'Does the report show flood damage?', a: 'Yes, when it is on record: as a flood or water-damage title brand in NMVTIS, or as the damage named in a salvage-auction listing. A car can have one without the other. A flood that nobody reported shows up in neither, so have the car inspected too.' },
      { q: 'Why check for flood damage separately?', a: 'Flood cars are frequently shipped far from the storm and retitled to hide the brand. A multi-state VIN check is the reliable way to catch it.' },
    ],
    related: ['salvage-check', 'accident-check', 'odometer-check'],
    answer:
      "To check a car for flood damage, run its VIN and look for two things: a flood or water-damage title brand, and a salvage-auction listing that names flood as the damage. Then inspect the car itself. A flood that nobody reported leaves no record, so an uninsured flood car can still carry a clean title, and the inspection matters as much as the records.",
    sections: [
      {
        h2: "Signs of flood damage to look for",
        body: [
          "Smell first: a musty, mildew odor, or a heavy air freshener masking one, is a classic sign. Pull back carpet edges and look under the seats for silt, sand, or water lines, and check seat-belt webbing, seat rails, and bolts under the dashboard for rust a car of that age shouldn't have.",
          "Test every electrical feature: windows, locks, lights, the infotainment screen, and warning lights. Fog inside the headlights or instrument cluster, and corrosion on exposed wiring connectors, also point to water exposure.",
        ],
      },
      {
        h2: "Why flood cars turn up far from the storm",
        body: [
          "After a major hurricane or flood, damaged cars are often cleaned up and sold in other states, where buyers aren't looking for flood damage. A multi-state title check catches a flood brand recorded anywhere, and the free NICB VINCheck can also flag flood losses reported by participating insurers.",
        ],
      },
    ],
    sources: [SRC.nicb, SRC.nmvtisTips, SRC.ftcUsed],
    guides: ['check-title-status', 'read-vin-report'],
    resources: [{ href: "/most-flooded-cars", label: "Flooded cars by state and storm" }, { href: "/glossary", label: "Flood titles defined" }],
    reviewed: '2026-12-27',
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
    metaTitle: 'Stolen Vehicle Check by VIN — Free Preview',
    metaDescription:
      'Run a stolen vehicle check by VIN. Screen for theft records so you do not buy a stolen car and lose both the vehicle and your money. Free preview, full report.',
    icon: 'stolen',
    intro:
      'Buying a stolen car can cost you both the car and the money you paid. A quick theft check protects you.',
    whatItIs:
      'A stolen vehicle check screens a VIN against theft records. If you unknowingly buy a stolen car, it can be seized and you may lose your payment. Checking theft records and confirming the VIN plates match the title is how buyers avoid that.',
    reportShows: [
      'Theft records, and impound records (the car was towed and held), from the National Vehicle Service (NVS), when on file',
      'Whether a theft record is still active, with its state and date',
      'Salvage and total-loss events that can accompany theft-recovery',
      "Title history (state and date of each title record) to compare with the seller's paperwork",
    ],
    steps: [
      { name: 'Enter the VIN', text: 'Type the 17-character VIN into the search box.' },
      { name: 'Preview the vehicle', text: "Confirm the car's identity in the free preview." },
      { name: 'Check theft records', text: 'Unlock the report and review the theft section, and confirm every VIN location matches the title.' },
      { name: 'Match the seller to the title', text: "The seller's photo ID should match the name on the title. Be wary of a rushed, cash-only sale with no paperwork." },
    ],
    faq: [
      { q: 'Is there a free stolen-car check?', a: 'Yes. The National Insurance Crime Bureau (NICB) runs a free VINCheck that screens for unrecovered theft and salvage reports from participating insurers. A full CarVinLookup report is a separate product: it has its own theft and impound records, plus title brands, total losses, liens, and odometer readings.' },
      { q: 'What is VIN cloning?', a: 'Cloning copies a real VIN onto a stolen car. Matching the windshield, door-jamb, and title VINs is how you catch it.' },
      { q: 'What should I do if I think a car is stolen?', a: "Don't buy it, and report the suspected stolen vehicle to local police. If your own car is stolen, NICB advises filing a police report right away, with the make, model, color, plate, and VIN ready, and then telling your insurer." },
    ],
    related: ['lien-check', 'salvage-check', 'accident-check'],
    answer:
      "To check if a car is stolen, run its VIN through a history report's theft check and the free NICB VINCheck, which screens for unrecovered theft reports from participating insurers. Then confirm that the VIN on the dashboard, the driver-side door jamb, and the title all match. If anything looks off, walk away and contact local police.",
    sections: [
      {
        h2: "Watch for VIN cloning",
        body: [
          "Thieves sometimes copy the VIN from a legally registered car of the same model onto a stolen one, so the paperwork appears to check out. Compare the VIN everywhere it appears — dashboard plate, door-jamb label, title, registration, and the history report — and look for tampered rivets, scratched labels, or stickers that look newer than the car.",
          "The stakes are high: NICB warns that when a cloned car is discovered, it is confiscated and returned to its owner or to the insurer that paid the theft claim, so the buyer loses the car. Federal rules also bar two vehicles from sharing a VIN for 60 years starting with model year 1980, so two cars showing the same VIN means an error or a clone.",
        ],
      },
      {
        h2: "What the free NICB VINCheck covers — and what it misses",
        body: [
          "NICB's VINCheck is free. It covers vehicles that participating insurers reported stolen in the past five years and that were not recovered, plus vehicles they reported as salvage. NICB says it is not complete: many stolen, salvage, and total-loss vehicles are not in it, and NICB does not verify the data. You can run up to five checks per 24 hours from one IP address.",
          "A clean result isn't proof that a car was never stolen. VINCheck and our report use different records (ours come from the National Vehicle Service, not NICB), and either can miss a theft, especially a recent one. Use both, then match the VIN on the car to the title.",
        ],
      },
      {
        h2: "Red flags in the deal",
        body: [
          "Be wary of a price far below market, a seller who won't meet at their home, can't produce a title in their own name, or insists on cash. A recovered-theft car can be sold legitimately, but it may be missing parts or hide damage, so inspect it carefully.",
          "If something doesn't line up, don't buy the car, and report a suspected stolen vehicle to local police.",
        ],
      },
    ],
    sources: [SRC.nicb, SRC.nicbTerms, SRC.nicbBuying, SRC.nicbTheft, SRC.vinPlacement, SRC.ftcUsed],
    guides: ['avoid-curbstoner', 'check-vin-number'],
    reviewed: '2026-12-27',
    resources: [{ href: "/most-stolen-cars", label: "Most stolen cars in the U.S." }, { href: "/glossary", label: "VIN cloning defined" }],
  },
  {
    slug: 'odometer-check',
    name: 'Odometer check',
    h1: 'Odometer Check',
    metaTitle: 'Odometer Rollback Check by VIN — Free Preview',
    metaDescription:
      'Run an odometer check by VIN. Compare reported mileage readings over time to spot a possible rollback or tampering before you overpay for a used car.',
    icon: 'odometer',
    intro:
      'Odometer fraud is common and illegal. Check the reported mileage history before you trust the number on the dash.',
    whatItIs:
      'An odometer check lines up the mileage readings reported over time, such as at title transfers and auction sales. Mileage should only go up, so a later reading that is lower than an earlier one is a warning sign that the odometer may have been rolled back.',
    reportShows: [
      'Reported odometer readings with their dates',
      'A warning when a later reading is lower than an earlier one',
      'Mileage disclosures recorded at title transfer',
      'Title brands about the mileage, such as “Not Actual”',
    ],
    steps: [
      { name: 'Enter the VIN', text: 'Type the 17-character VIN into the search box.' },
      { name: 'Preview the vehicle', text: "Confirm the car's identity in the free preview." },
      { name: 'Review the odometer trend', text: 'Unlock the report and check that reported readings only ever increase over time.' },
    ],
    faq: [
      { q: 'How does an odometer check catch fraud?', a: 'It lines up the reported readings by date. A newer reading that is lower than an older one can mean a rollback. It can also be a typing mistake, a replaced odometer, or an old mileage repeated on a new title, so ask the seller to explain it and compare it with service records.' },
      { q: 'Is odometer rollback illegal?', a: 'Yes. Rolling back an odometer is a federal crime, but it still happens on both mechanical and digital dashboards — which is why you check the records.' },
    ],
    related: ['accident-check', 'salvage-check', 'vin-decoder'],
    answer:
      "To check for odometer rollback, compare the car's mileage with the readings recorded over time in its title and history records. A reading lower than an earlier one is a red flag. Federal law requires sellers to disclose the mileage of model-year 2011 and newer vehicles until they're 20 years old. NHTSA estimates that more than 450,000 vehicles are sold each year with false odometer readings.",
    sections: [
      {
        h2: "How odometer fraud works",
        body: [
          "Rolling back an odometer is illegal under federal law, but digital odometers can be reprogrammed with off-the-shelf tools, and NHTSA notes that tampered digital odometers are even harder to detect than old mechanical ones. Rollback pays most on higher-mileage cars, where a lower reading adds the most value.",
        ],
      },
      {
        h2: "Signs the mileage isn't real",
        body: [
          "Compare wear with the miles shown: a worn steering wheel, brake pedal, driver's seat, or shifter on a supposedly low-mileage car doesn't add up. Check oil-change stickers, service and inspection records, and the title for recorded readings.",
          "Federal rules now require a mileage disclosure at each sale for the first 20 years of a vehicle's life, starting with model-year 2011 vehicles — so a newer car with no recorded readings deserves extra scrutiny.",
        ],
      },
    ],
    sources: [SRC.nhtsaOdometer, SRC.nmvtis],
    guides: ['read-vin-report', 'value-used-car'],
    resources: [{ href: "/glossary", label: "Odometer rollback defined" }],
    reviewed: '2026-12-27',
  },
  {
    slug: 'recalls',
    name: 'Recall check',
    h1: 'Recall Check by VIN',
    metaTitle: 'Recall Check by VIN: How to Find Open Recalls',
    metaDescription:
      "Check a used car for safety recalls by VIN: how to see which ones are still open with NHTSA's free lookup, and what our report lists for the model and year.",
    icon: 'recall',
    intro:
      "Safety recalls are usually free to fix — but only if you know about them. See recalls for a car's make, model, and year, then check which ones are still open on that car.",
    whatItIs:
      "A recall check looks for safety recalls that apply to a vehicle. An unrepaired recall on a used car is a safety risk you inherit. The National Highway Traffic Safety Administration (NHTSA) gives every recall a campaign number, and our report lists campaigns for the car's make, model, and year. The list can miss some, and it doesn't say whether the work was done on one particular car. NHTSA's free VIN lookup does.",
    reportShows: [
      'Safety recalls from NHTSA for the make, model, and year',
      'The part affected, the defect, and the remedy, where available',
      'The campaign number to quote to the seller or a dealer',
      "The car's decoded details, such as trim and engine, to compare with each recall",
    ],
    steps: [
      { name: 'Enter the VIN', text: 'Type the 17-character VIN into the search box.' },
      { name: 'Preview the vehicle', text: "Confirm the car's identity in the free preview." },
      { name: 'Read the recall section', text: 'Unlock the report and note the recalls listed for the make, model, and year. The list can miss some, so do the next step even when it is empty.' },
      { name: 'See which ones are still open', text: 'Enter the same VIN at nhtsa.gov/recalls, free. If a recall is still open, ask the seller to have it repaired before you buy.' },
    ],
    faq: [
      { q: 'Are recall repairs free?', a: 'Usually. Manufacturers must provide the safety-recall remedy free of charge, except for vehicles first sold more than 15 years before the recall notice. The risk with a used car is an open recall that was never taken care of.' },
      { q: 'How many recalled cars get repaired?', a: `It depends on the age of the car. ${REPAIRED_BY_AGE_TEXT} The figures come from a report NHTSA published in January 2025.` },
      { q: 'Does the report show which recalls are still open?', a: "No. It lists recalls for the make, model, and year, and it can miss some, for example newer ones or ones NHTSA files under another model name. To see which recalls haven't been repaired on one car, enter its VIN at nhtsa.gov/recalls. It's free." },
      { q: 'Where does recall data come from?', a: 'Safety recall information originates with the National Highway Traffic Safety Administration (NHTSA), which tracks manufacturer recalls.' },
    ],
    related: ['salvage-check', 'accident-check', 'vin-decoder'],
    answer:
      "To check a car for open safety recalls, enter its 17-character VIN in NHTSA's free recall lookup at nhtsa.gov/recalls. It shows the recalls that haven't been repaired on that car. Our report lists recalls for the make, model, and year, but it can miss some. Repairs are free at an authorized dealer for most vehicles, but used-car sellers generally don't have to fix an open recall before a sale.",
    sections: [
      {
        h2: "How recall repairs work",
        body: [
          "When a vehicle has a safety defect, the manufacturer must notify owners and provide a remedy, typically a free repair at an authorized dealer. You don't have to be the original owner: the remedy follows the vehicle, so a used car with an open recall can usually still be fixed at no cost.",
          "NHTSA's VIN lookup covers recalls from the past 15 years and shows only recalls that haven't been repaired yet. Some very recent recalls may not have every VIN loaded, so check again close to purchase.",
          "Federal law doesn't require used-car sellers to repair open recalls before a sale. The exception is rental companies with fleets of 35 or more vehicles, which must fix an open recall before renting or selling a car (Safe Rental Car Act).",
        ],
      },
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
    sources: [SRC.nhtsaRecalls, SRC.recallFree, SRC.recallRates],
    guides: ['check-vin-number', 'read-vin-report'],
    resources: [{ href: "/most-recalled-cars", label: "Most recalled cars, 2010–2024" }, { href: "/years-to-avoid", label: "Car years to avoid, by model" }, { href: "/glossary", label: "What a recall is" }],
    reviewed: '2026-12-31',
  },
  {
    slug: 'vin-decoder',
    name: 'VIN decoder',
    h1: 'Free VIN Decoder',
    metaTitle: 'Free VIN Decoder — Decode Any 17-Digit VIN',
    metaDescription:
      'Decode any 17-character VIN free. See the make, model, year, body, and engine, then run the full title, lien, and odometer history plus a theft check.',
    icon: 'decoder',
    intro:
      'Every VIN encodes what a car was built as. Decode it free, then check what actually happened to the car.',
    whatItIs:
      'A VIN decoder reads the 17 characters of a Vehicle Identification Number to reveal the manufacturer, model year, and build details defined by federal standard. Decoding tells you what the car should be; a history report tells you what happened to it.',
    reportShows: [
      'Make, manufacturer, and country of origin',
      'Model year',
      'Body, engine, and build details from the VIN',
      'A format check (17 characters, no I, O, or Q) before the lookup',
    ],
    steps: [
      { name: 'Enter the VIN', text: 'Type the 17-character VIN into the search box.' },
      { name: 'See the decoded identity', text: 'Review the make, model, year, and build details in the free preview.' },
      { name: 'Run the full history', text: 'Unlock title brands, theft, liens, and odometer history to complete the picture.' },
    ],
    faq: [
      { q: 'Is the VIN decoder free?', a: 'Yes. Decoding the VIN identity — make, model, year, and validation — is free. The full history report is a paid unlock.' },
      { q: 'What can a VIN decoder not tell me?', a: 'It cannot tell you what happened to the car — salvage titles, total losses, and odometer rollbacks live in title and insurance records, not in the VIN itself.' },
    ],
    related: ['odometer-check', 'salvage-check', 'license-plate-lookup'],
    answer:
      "A VIN decoder translates a car's 17-character Vehicle Identification Number into its factory details: manufacturer, country of origin, model year, body style, engine, and assembly plant. Characters 1–3 identify the manufacturer, 4–8 describe the vehicle, 9 is a check digit, 10 is the model year, 11 is the plant, and 12–17 are the serial number.",
    sections: [
      {
        h2: "How to read a VIN, character by character",
        body: [
          "Positions 1–3 are the World Manufacturer Identifier (WMI). The first character (sometimes two) shows the country the code is registered in — not necessarily where the car was built: 1, 4, or 5 for the United States (some newer U.S. codes start with 7), 2 for Canada, 3 for Mexico, J for Japan, K for South Korea, and W for Germany. Position 11 names the actual assembly plant. Positions 4–8 describe the model, body, and engine. Position 9 is a check digit calculated from the other characters. It catches most typos and some made-up VINs, but a cloned or carefully forged VIN can still pass.",
          "Position 10 is the model year: A was 2010, and the codes run through Y (skipping I, O, Q, U, Z, and 0) before cycling through 1–9 — R is 2024, S is 2025, and T is 2026. Position 11 is the assembly plant, and 12–17 are the production sequence number. The letters I, O, and Q never appear in a VIN.",
        ],
      },
      {
        h2: "Free decode vs. full history",
        body: [
          "Decoding is free: CarVinLookup's preview decodes the VIN instantly, and NHTSA's public vPIC decoder does too. But a decoder can't tell you about salvage brands, total losses, liens, or odometer rollback — those live in title and insurance records, which is what the full report checks.",
        ],
      },
    ],
    sources: [SRC.vpic, SRC.cfr565],
    guides: ['check-vin-number', 'decode-wmi', 'find-motorcycle-vin'],
    resources: [{ href: "/glossary", label: "VIN, WMI, and check digit defined" }, { href: "/vin-check", label: "VIN check by brand" }, { href: "/years-to-avoid", label: "Car years to avoid, by model" }],
    reviewed: '2026-12-27',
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
        h2: "When a listing shows only the plate",
        body: [
          "Write down the state as well as the plate number: plates are issued by each state, so the number alone doesn't pin down one car. Then ask the seller for the VIN. It's on the title and the registration, and an honest seller can share it before you travel to see the car.",
          "You can also read it yourself at the viewing. On cars, SUVs, and trucks of 10,000 lb GVWR or less, federal rules put the VIN inside the passenger compartment, readable from outside next to the left windshield pillar. Check that it matches the door-jamb label and the title before you run the report.",
        ],
      },
    ],
    sources: [SRC.dppa, SRC.vinPlacement],
    guides: ['check-vin-number', 'read-vin-report'],
    reviewed: '2026-12-13',
    resources: [{ href: "/vin-decoder", label: "Free VIN decoder" }],
  },
];

export function getCheckPage(slug: string): CheckPage | undefined {
  return CHECK_PAGES.find((c) => c.slug === slug);
}

export function allCheckPages(): CheckPage[] {
  return CHECK_PAGES;
}
