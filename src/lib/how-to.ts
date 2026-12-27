// How-to guides — step-by-step instructional content, mirrored (as original
// copy) from the market's /how-to/* tree. One data source drives the /how-to
// hub, every /how-to/[slug] page, the sitemap, and llms.txt — same
// source-of-truth pattern as BRANDS and DEMO_POSTS. Each guide's `steps` feed
// BOTH the visible ordered list AND the HowTo JSON-LD, so they can never drift.
//
// Topics already covered as editorial posts in blog.ts (odometer rollback,
// buying a salvage car, accident history, flood damage, salvage vs. rebuilt)
// are intentionally NOT duplicated here — the guides cross-link to them instead
// to avoid keyword cannibalization.

import { SRC } from '@/lib/sources';

export interface HowToStep {
  name: string;
  text: string;
}

export interface HowToGuide {
  slug: string;
  title: string; // H1 + <title>
  description: string; // meta description (~150 chars)
  keyword: string;
  category: 'VIN basics' | 'Buying safely' | 'Fraud & red flags' | 'Reports & records';
  readingMinutes: number;
  totalTime?: string; // ISO 8601 duration for HowTo schema
  intro: string;
  takeaways: string[];
  steps: HowToStep[];
  faq: { q: string; a: string }[];
  related: string[]; // other how-to slugs
  /** 40–70 word direct answer, rendered first — the passage answer engines quote. */
  answer?: string;
  /** Authority sources (keys of SRC in lib/sources.ts) — verified live. */
  sources?: (keyof typeof SRC)[];
  /** YYYY-MM-DD this guide was last re-reviewed (defaults to CONTENT_REVISED). */
  reviewed?: `${number}-${number}-${number}`;
  /** Explainer sections under the steps, same shape as check pages. Verified facts only. */
  sections?: { h2: string; body: string[] }[];
  /** Other pages on this site to read next (checks, blog posts, glossary). Link only to
   *  published pages; a blog post folded elsewhere keeps working through its 308. */
  resources?: { label: string; href: string }[];
}

export const HOW_TO_GUIDES: HowToGuide[] = [
  {
    slug: 'check-vin-number',
    title: 'How to Check a VIN Number: A Step-by-Step Guide',
    description:
      'Checking a VIN can save you from an expensive mistake. Learn where to find the VIN, how to validate it, and how to pull a full vehicle history.',
    keyword: 'how to check a VIN number',
    category: 'VIN basics',
    readingMinutes: 4,
    totalTime: 'PT2M',
    intro:
      'A VIN check is the fastest way to confirm a used car is what the seller claims. Here is exactly how to find, validate, and check any 17-character VIN.',
    takeaways: [
      'A VIN is 17 characters and never contains the letters I, O, or Q.',
      "The free preview confirms the car's identity before you pay.",
      'A history report checks title brands, theft, liens, and odometer across all 50 states, not just the one on the title.',
    ],
    steps: [
      { name: 'Find the VIN', text: 'Look at the lower-left corner of the windshield, the driver-side door jamb sticker, and the title or registration. All three should match.' },
      { name: 'Confirm it is valid', text: 'A real VIN is exactly 17 characters and uses no I, O, or Q. If it is shorter, it is likely a pre-1981 vehicle with a different format.' },
      { name: 'Enter the VIN for a free preview', text: 'Type the VIN into the search box to confirm the year, make, and model at no cost.' },
      { name: 'Unlock the full history report', text: 'Review title brands, the theft check, liens, and odometer readings — built on NMVTIS title data.' },
      { name: 'Compare against the paperwork', text: 'If the report shows a brand or odometer problem the seller did not disclose, you have your answer before spending a dollar more.' },
    ],
    faq: [
      { q: 'Is a VIN check free?', a: 'The identity preview — year, make, model, and VIN validation — is free. The full history report (title brands, theft, liens, odometer) is a paid unlock.' },
      { q: 'What if the VIN is not 17 characters?', a: 'Vehicles built before 1981 used shorter, non-standard VINs. Modern U.S. vehicles are always 17 characters; a short or malformed VIN on a newer car is a red flag.' },
      { q: 'Can I check by license plate instead?', a: 'Not on CarVinLookup yet — plate-to-VIN search is launching soon. The VIN printed on the car gets you exactly the same report today.' },
    ],
    related: ['decode-wmi', 'read-vin-report', 'check-title-status'],
    answer:
      "To check a VIN, find the 17-character number on the lower-left corner of the windshield or the driver-side door jamb, confirm it matches the title and registration, and enter it into a VIN check. A valid VIN never contains I, O, or Q. The free preview confirms the car; a full report adds title-brand, lien, and odometer records plus a theft check.",
    sources: ['nmvtis', 'nicb', 'vpic'],
  },
  {
    slug: 'read-vin-report',
    title: 'How to Read a Vehicle History Report',
    description:
      'A vehicle history report has five sections that matter. Learn how to read the title, odometer, theft, lien, and recall data and spot the red flags.',
    keyword: 'how to read a vehicle history report',
    category: 'Reports & records',
    readingMinutes: 5,
    totalTime: 'PT5M',
    intro:
      'A report is only useful if you know which sections to trust and what to compare. Here is how to read one section by section.',
    takeaways: [
      'Read the title section first — any brand changes the price you should pay.',
      'Odometer readings should climb over time; a later, lower number can mean a rollback or a recording error.',
      "Cross-check every section against the seller's paperwork before you decide.",
    ],
    steps: [
      { name: 'Start with the title section', text: 'Look for any brand — salvage, rebuilt, junk, or flood. A branded title is the single biggest hit to value and safety.' },
      { name: 'Follow the odometer trend', text: 'Put the reported readings in date order. They should climb steadily. If one drops, ask the seller to explain it and compare it with service records.' },
      { name: 'Check theft, total-loss, and damage records', text: "Look for a theft record, an insurer's total loss, a salvage record, or, in the sale history, an auction listing that names damage. Any of them means the car may hide structural damage even if it looks clean now. If a report says 0 accident records, don't stop there: ours has no accident reports to count, so the line can read 0 even for a totaled car." },
      { name: 'Review liens', text: 'An open lien means a lender still has a claim. Confirm it is released before money changes hands.' },
      { name: 'Confirm recalls are closed', text: 'Our report lists recalls for the make, model, and year, but it can miss some. Enter the VIN at nhtsa.gov/recalls to see which are still open, and ask the seller for proof of the repairs.' },
    ],
    faq: [
      { q: 'Does a clean report guarantee no accidents?', a: 'No. A report shows only what reached its sources. Ours has no police or body-shop accident reports: a crash appears only when it led to a total loss or salvage record, a title brand, or a salvage-auction listing. Always add a physical inspection.' },
      { q: 'What is the most important section?', a: 'The title/brand section. A salvage or flood brand affects safety, insurability, financing, and resale all at once.' },
    ],
    related: ['check-title-status', 'check-vin-number', 'avoid-curbstoner'],
    answer:
      "Read a vehicle history report from the title section down: look for brands such as salvage, flood, or rebuilt first, then confirm the odometer readings only increase, check for open liens and theft records, and look for a total loss or damage listed at a salvage auction. Compare every section with the seller's paperwork, and remember a clean report only means nothing was reported.",
    sources: ['nmvtis', 'ftcDealer', 'nhtsaRecalls'],
    reviewed: '2026-12-27',
  },
  {
    slug: 'decode-wmi',
    title: 'How to Decode a WMI (World Manufacturer Identifier)',
    description:
      'The first three characters of a VIN are the WMI. Learn how to decode the region and manufacturer from a VIN and what the WMI can and cannot tell you.',
    keyword: 'decode WMI',
    category: 'VIN basics',
    readingMinutes: 4,
    totalTime: 'PT3M',
    intro:
      'The World Manufacturer Identifier is the first three characters of every VIN. Decoding it tells you who made the car and the country its code is registered in.',
    takeaways: [
      'Characters 1–3 of a VIN are the WMI: region, country, and manufacturer.',
      'The first character tells you the region the code is registered in — 1, 4, and 5 (plus some newer 7s) are the United States. That is not necessarily where the car was built; position 11 names the plant.',
      'The WMI identifies the maker, not the car’s history — pair it with a full report.',
    ],
    steps: [
      { name: 'Isolate the first three characters', text: 'Write out the VIN and separate positions 1, 2, and 3 — that block is the WMI.' },
      { name: 'Read the region from character 1', text: '1, 4, and 5 (and some newer 7s) = United States; 2 = Canada; 3 = Mexico; J = Japan; K = South Korea; S–Z = Europe.' },
      { name: 'Identify the manufacturer', text: 'Characters 2 and 3 narrow it to a specific maker (for example, 1HG is a Honda code registered in the United States).' },
      { name: 'Cross-check the badge', text: 'If the WMI says one manufacturer and the badges say another, treat it as a serious red flag for a cloned VIN.' },
    ],
    faq: [
      { q: 'Can the WMI tell me the model?', a: 'No. The WMI only identifies region and manufacturer. Model, body, and engine live in positions 4–8 (the Vehicle Descriptor Section).' },
      { q: 'Why do some makers have several WMIs?', a: 'Large manufacturers use different WMIs per country and plant, so the same brand can start with different three-character codes.' },
    ],
    related: ['check-vin-number', 'read-vin-report', 'find-motorcycle-vin'],
    answer:
      "The World Manufacturer Identifier (WMI) is a VIN's first three characters and identifies the manufacturer. Its first character (sometimes two) shows the country the code is registered in — not necessarily where the vehicle was built: 1, 4, or 5 (and some newer 7s) for the United States, 2 Canada, 3 Mexico, J Japan, K South Korea, W Germany. NHTSA's free vPIC tool decodes it.",
    sources: ['vpic', 'cfr565'],
    reviewed: '2026-11-25',
  },
  {
    slug: 'value-used-car',
    title: 'How to Value a Used Car Before You Buy',
    description:
      'Learn how to value a used car step by step — from book values to condition and history adjustments — so you never overpay for a branded or high-risk vehicle.',
    keyword: 'how to value a used car',
    category: 'Buying safely',
    readingMinutes: 5,
    intro:
      "A fair price starts with a fair valuation. Here is how to build one from public data and the car's actual history.",
    takeaways: [
      'Start from published book values, then adjust for real condition and history.',
      "A branded title (salvage, rebuilt, flood) can substantially cut a car's value.",
      'A history report gives you documented leverage to negotiate.',
    ],
    steps: [
      { name: 'Gather the details', text: 'Note the VIN, exact trim, mileage, options, and honest condition — these drive every valuation tool.' },
      { name: 'Check published book values', text: 'Compare estimates from major valuation guides for the same year, trim, and mileage to get a baseline range.' },
      { name: 'Adjust for history', text: 'Run the VIN. Subtract for any title brand, damage on record, or odometer discrepancy — these materially lower a fair price.' },
      { name: 'Compare local listings', text: 'Look at what the same model actually sells for in your area, not just national averages.' },
      { name: 'Factor in needed repairs', text: 'Deduct the cost of tires, brakes, or deferred maintenance the car needs now.' },
    ],
    faq: [
      { q: 'How much does a salvage title lower value?', a: 'It varies by car and market, but a branded title typically sells well below a comparable clean-title car, and it can limit financing and insurance. See our salvage title check for what the brand means.' },
      { q: 'Do valuation tools account for accidents?', a: 'Not automatically. You have to adjust for past damage and title brands yourself — which is why you pull the history and have the car inspected first.' },
    ],
    related: ['negotiate-used-car-price', 'check-title-status', 'avoid-curbstoner'],
    answer:
      "To value a used car, start from published market values for the same year, make, model, trim, and mileage, then adjust for condition, options, and history. A branded title or past accident lowers what a car is worth, and an open lien must be paid off and released before the title can transfer, so run a history check and get an independent inspection before you settle on a number.",
    sources: ['ftcDealer'],
    reviewed: '2026-12-27',
  },
  {
    slug: 'avoid-curbstoner',
    title: 'How to Avoid Curbstoners When Buying a Used Car',
    description:
      "Curbstoners are unlicensed dealers posing as private sellers. Learn the warning signs, from a title in someone else's name to an open title, and what to check.",
    keyword: 'avoid curbstoners',
    category: 'Fraud & red flags',
    readingMinutes: 7,
    intro:
      'A curbstoner is an unlicensed dealer posing as a private seller: someone reselling cars for profit without making the disclosures a dealer has to. Here is how to spot one, what they skip, and how to protect yourself.',
    takeaways: [
      'Curbstoners pose as private sellers to skip the rules licensed dealers follow, such as displaying an FTC Buyers Guide on every used car.',
      "The biggest tell: the name on the title isn't the person selling the car, or the title is signed by someone else with the buyer left blank.",
      'A VIN check shows title brands, liens and odometer readings; an independent inspection covers what records miss.',
      'Report a suspected curbstoner to your state consumer protection office and the FTC.',
    ],
    steps: [
      { name: 'Search the phone number', text: "Paste the listing's phone number into a search engine. Several different cars listed under one number suggests someone reselling cars, not an owner selling their own." },
      { name: 'Ask whose name is on the title', text: 'Before you travel, ask the seller to confirm the title is in their own name and to send you the VIN. A vague answer about whose car it is, or a promise that the title will come later, is your cue to move on.' },
      { name: 'Run the VIN before you meet', text: "Check the VIN for title brands, liens and odometer readings, and run NICB's free VINCheck for theft and salvage reports. A title brand stays in the car's NMVTIS record even if the car is retitled in another state." },
      { name: 'Meet where the car is kept', text: "Ask to see the car at the seller's home, where it is registered and kept. A seller who will only meet in a parking lot is a warning sign." },
      { name: "Match the title to the seller's ID", text: "The name on the title should match the seller's photo ID. Don't accept an open title (signed by the previous owner, with the buyer left blank) from someone who isn't that owner: that is title jumping, and you may be unable to register the car." },
      { name: 'Get an independent inspection', text: 'The FTC suggests an inspection by a mechanic you choose, and the Justice Department strongly encourages one alongside an NMVTIS report. A genuine private seller can wait for it; cash-only, today-only pressure is a tactic.' },
      { name: 'Complete the paperwork properly', text: "For most vehicles, federal law requires the seller to disclose the mileage in writing on the title when ownership transfers, with both parties' printed names and addresses (older and very heavy vehicles can be exempt). If the car still has a loan, get the lender's lien release before you pay." },
      { name: 'Walk away and report it', text: "If the story doesn't add up, leave. Complaints about dealers and deceptive ads go to your state consumer protection office and the FTC." },
    ],
    sections: [
      {
        h2: 'What a curbstoner skips',
        body: [
          'The FTC\'s Used Car Rule covers dealers who sell or offer more than five used vehicles in 12 months. They must display a Buyers Guide on every used vehicle they offer, online listings included. The guide says whether the car is sold "as is", with implied warranties only, or with a warranty, and what percentage of repairs the dealer pays. Maine and Wisconsin are exempt because they have similar rules of their own.',
          "A curbstoner selling that many cars while posing as a private seller skips all of it. And because implied warranties of quality generally come from merchants, a private sale is usually as is. Every seller still normally warrants good title, free of liens you don't know about, unless that is clearly excluded, but enforcing it means finding the seller again.",
          'How many cars someone may sell before they need a dealer license is set by each state. Your state motor vehicle agency can tell you where the line is.',
        ],
      },
      {
        h2: 'Title jumping and open titles',
        body: [
          "The classic sign of a curbstoner is a title in someone else's name. Title jumping means selling a vehicle without first titling it in your own name. State title laws generally prohibit it, and the buyer may be unable to register the car. The paperwork that makes it possible is an open title: one the previous owner signed with the buyer's name left blank.",
          "For most vehicles, federal law also requires the seller to disclose the mileage in writing when ownership transfers; older and very heavy ones can be exempt. The disclosure goes on the title itself and lists the odometer reading, the date, both parties' printed names and addresses, and the vehicle's VIN. The seller certifies that the reading is the actual mileage, that it is beyond the odometer's mechanical limits, or that it isn't the actual mileage and shouldn't be relied on; the buyer signs too.",
          "Title forms, notary rules and deadlines differ by state. If you're unsure what a valid transfer looks like where you live, ask your state motor vehicle agency before you pay.",
        ],
      },
      {
        h2: 'What a resold car can hide',
        body: [
          "A history check and an inspection catch different things, so get both. A title brand such as salvage or flood stays in the car's NMVTIS record permanently, so retitling the car in another state doesn't erase it there. But a report can miss events that were never reported, and NICB notes that a flooded car can still have a clean title, for example when the owner had no insurance claim.",
          "So look for the flood signs NICB lists: water stains, mildew, and sand or silt under the carpets and behind the dashboard, and rust on screws where water doesn't normally settle. Compare the odometer with the title, the service and inspection records, and the wear on the pedals and tires, as NHTSA advises. Rolling back an odometer is illegal.",
        ],
      },
      {
        h2: 'Pressure and payment red flags',
        body: [
          "Some warning signs overlap with outright scams. The FTC's signs of a phony online car sale include a rushed sale, a story about why the seller can't meet you or let you inspect the car, a demand for payment by wire transfer or gift card, and a VIN that doesn't match the car.",
          "Pay only after the title, the seller's ID and the VIN all line up, and in a way that leaves a record.",
        ],
      },
      {
        h2: 'How to report a curbstoner',
        body: [
          'Complaints about dealers and deceptive ads go to your state consumer protection office and to the FTC. Keep the listing, your messages and the phone number: they show what was offered, and by whom.',
          "If you suspect the car itself is stolen, because the VIN doesn't match or the car turns up in a theft check, don't buy it, and contact local police.",
        ],
      },
    ],
    faq: [
      { q: 'Why are curbstoners dangerous?', a: 'They skip the disclosures a dealer has to make, such as the FTC Buyers Guide that says whether a car is sold as is or with a warranty. A branded, flood-damaged or unsafe car can then be sold as a clean private-party vehicle, usually with no implied warranty of quality.' },
      { q: 'Is curbstoning illegal?', a: "It can break rules at more than one level. The FTC's Used Car Rule covers dealers who sell or offer more than five used vehicles in 12 months and requires a Buyers Guide on each one, which a fake private seller doesn't post. Selling a car without titling it in your own name is generally prohibited by state title laws. Dealer licensing is a state matter, so ask your state motor vehicle agency where its line is." },
      { q: 'What is title jumping?', a: "Selling a vehicle without first titling it in your own name, by passing on the previous owner's signed title instead. State title laws generally prohibit it, and the buyer may be unable to register the car." },
      { q: 'Should I buy a car with an open title?', a: "Not from someone whose name isn't on it. An open title is signed by the owner with the buyer left blank. If the person selling isn't the one who signed it, they never titled the car in their own name: that is title jumping, and you may be unable to register the car." },
      { q: 'How many cars can a private seller sell before they count as a dealer?', a: "Under the FTC's Used Car Rule, the line is more than five used vehicles sold or offered in 12 months; above it, a Buyers Guide is required on each car (Maine and Wisconsin have similar rules of their own). Dealer-license thresholds are set by each state, so check with your state motor vehicle agency." },
      { q: 'Where do I report a curbstoner?', a: "Complaints about dealers and deceptive ads go to your state consumer protection office and the FTC. If you think the car is stolen, don't buy it, and contact local police." },
      { q: 'Does a clean VIN report mean the seller is legitimate?', a: "No. A report describes the car's records, not who is selling it, and records can miss events that were never reported. Check the title against the seller's ID and get an independent inspection as well." },
    ],
    related: ['value-used-car', 'check-title-status', 'read-vin-report'],
    resources: [
      { label: 'Stolen vehicle check', href: '/stolen-vehicle-check' },
      { label: 'Lien check', href: '/lien-check' },
      { label: 'Odometer check', href: '/odometer-check' },
      { label: 'Flood damage check', href: '/flood-damage-check' },
      { label: 'How to check a VIN for free before buying', href: '/blog/check-vin-for-free' },
      { label: 'Glossary: title jumping, open titles and more', href: '/glossary' },
    ],
    answer:
      "A curbstoner is an unlicensed dealer posing as a private seller, which lets them skip dealer duties such as the FTC Buyers Guide. To avoid one, check that the name on the title matches the seller's ID, refuse a title signed by someone else with the buyer left blank, be wary of a seller with many cars listed, and run the VIN before you pay.",
    sources: ['ftcUsedCarRule', 'buyersGuide', 'uccMerchant', 'uccTitle', 'odoTransfer', 'odoDisclosure', 'odoExempt', 'odoBan', 'nmvtis', 'nmvtisTips', 'nicb', 'nicbBuying', 'nhtsaOdometer', 'ftcPhonySales', 'ftcDealer', 'usaCarComplaints', 'usaDmv'],
    reviewed: '2026-12-13',
  },
  {
    slug: 'read-carfax-report',
    title: 'How to Read a Carfax Report (and What to Watch For)',
    description:
      'Learn how to read a vehicle history report section by section, what the common icons and events mean, and the limits every history report shares.',
    keyword: 'how to read a Carfax report',
    category: 'Reports & records',
    readingMinutes: 5,
    intro:
      'Whichever provider you use, a history report follows the same logic. Here is how to read the sections and understand their limits.',
    takeaways: [
      'Every history report is built from title, registration, and event records — not a live inspection.',
      'Focus on title brands, ownership timeline, reported accidents, and odometer readings.',
      'No single provider sees everything — cross-checking sources catches more.',
    ],
    steps: [
      { name: 'Read the title and brand summary', text: 'Confirm whether any salvage, rebuilt, junk, or flood brand was ever applied in any state.' },
      { name: 'Review the ownership timeline', text: 'Many owners in a short time, or a quick flip after purchase, can signal a problem car.' },
      { name: 'Scan reported accidents and damage', text: 'Note severity and location, and remember minor unreported repairs may not appear.' },
      { name: 'Trace the odometer readings', text: 'Confirm the mileage only ever increases across recorded dates.' },
      { name: 'Cross-check with a second source', text: 'Because providers draw on different data, a second report can surface events the first missed.' },
    ],
    faq: [
      { q: 'Do all history reports show the same data?', a: 'No. Providers license different data sets, so coverage varies. Ours, for example, shows title brands, total losses, and damage listed at salvage auctions, but has no police or body-shop accident reports. Running more than one source, and adding a physical inspection, gives the fullest picture.' },
      { q: 'Can a report miss an accident?', a: 'Yes. Only reported events appear. A crash repaired privately and never reported to any provider can be invisible on paper.' },
    ],
    related: ['read-vin-report', 'check-title-status', 'value-used-car'],
    answer:
      "Read a Carfax-style report the same way as any vehicle history report: check the title section for brands first, then the odometer readings, reported accidents and damage, ownership and service entries, and open recalls. Treat it as a record of what was reported, not an inspection, and compare it with a second source and the seller's paperwork.",
    sources: ['ftcDealer', 'nhtsaRecalls'],
    reviewed: '2026-12-27',
  },
  {
    slug: 'find-motorcycle-vin',
    title: 'How to Find a Motorcycle VIN',
    description:
      "Where a motorcycle's VIN is (the steering head, the label near the handlebars, the title), how to read its 17 characters, and what to do if they don't match.",
    keyword: 'find motorcycle VIN',
    category: 'VIN basics',
    readingMinutes: 6,
    totalTime: 'PT10M',
    intro:
      "A road motorcycle has the same 17-character VIN as a car, but not in the same places: there is no windshield to read it through. Here is where to look, how to read it, and what to do when the numbers don't line up.",
    takeaways: [
      'Road motorcycles built since the 1981 model year use the same 17-character VIN standard as cars.',
      'Look at the steering head first, then the certification label near the handlebars, then the title and registration. Every copy must match.',
      'On a motorcycle, VIN positions 4–8 describe the make, type of motorcycle, line, engine type and horsepower.',
      'A ground-down, restamped or mismatched VIN is a reason to walk away. Off-road-only bikes may carry a frame serial number in a different format.',
    ],
    steps: [
      { name: 'Check the steering head', text: 'The VIN is usually stamped into the frame at the steering head (headstock), the part of the frame the front fork turns in. Turn the handlebars to one side and shine a flashlight across the stamping at an angle; paint and powder coat can make it hard to read.' },
      { name: 'Find the certification label', text: "Federal rules put a motorcycle's certification label as close as practicable to where the steering post meets the handlebars, and the label must list the VIN. It has to be riveted or permanently attached so it can't be removed without being destroyed or defaced, so ask about one that is missing, loose or replaced." },
      { name: 'Note the engine number separately', text: 'The engine carries its own number. Write it down, but it is not the VIN: the title, registration and history records follow the frame VIN.' },
      { name: 'Copy all 17 characters', text: 'The VIN of a road motorcycle built since the 1981 model year is 17 characters long and never uses the letters I, O or Q. Photograph the stamping and the label so you can compare them later without misreading a character.' },
      { name: 'Match it to the title and registration', text: 'The frame stamping, the label and the paperwork should be identical, character for character. A single mismatch is a reason to stop and ask why before any money changes hands.' },
      { name: 'Decode it', text: "Run the VIN through a decoder, such as NHTSA's free vPIC, to confirm that the year, make and model match the bike and the listing." },
      { name: 'Run the history check', text: 'A decode shows what the factory built, not what happened since. Check the VIN for title brands, theft records and liens before you buy.' },
    ],
    sections: [
      {
        h2: "Why a motorcycle's VIN isn't where a car's is",
        body: [
          "On cars, SUVs and trucks up to 10,000 lb GVWR, federal rules require the VIN inside the passenger compartment, readable from outside next to the left windshield pillar. That rule doesn't cover motorcycles. The general one does: the VIN must be on a part that isn't designed to be removed, or on a plate or label permanently fixed to such a part. On most road bikes, that means a stamping on the steering head.",
          "Federal rules also say where the certification label goes, and for motorcycles they name a spot: on a permanent part of the bike, as close as practicable to where the steering post meets the handlebars, readable without moving anything except the steering. The label must list the VIN, and it has to be riveted or permanently attached so it can't be removed without being destroyed or defaced.",
          'The engine has its own number. Note it, but the title, the registration and history records all follow the VIN on the frame.',
        ],
      },
      {
        h2: 'How to read a motorcycle VIN',
        body: [
          'Positions 1–3 identify the manufacturer and the type of vehicle. Positions 4–8 describe the vehicle; for a motorcycle, federal rules list the make, type of motorcycle, line, engine type and net brake horsepower. Position 9 is a check digit, position 10 the model year, position 11 the plant, and positions 12–17 the production sequence.',
          "The check digit is calculated from the other 16 characters, so a correct one shows the VIN was probably copied without a typo. It doesn't prove the VIN belongs to the bike in front of you.",
          'The model-year code repeats every 30 years: L can mean 1990 or 2020. On cars and light trucks, position 7 tells the cycles apart (a number means 1980–2009, a letter 2010–2039), but that rule is written only for passenger cars and for SUVs and trucks up to 10,000 lb GVWR. On a motorcycle, confirm the year with the title or a decoder.',
          'If position 3 is a 9, the manufacturer uses a six-character identifier: positions 1–3 plus positions 12–14. That is how federal rules identify low-volume manufacturers.',
          "Manufacturers must file the information needed to decode their VINs with NHTSA at least 60 days before the first vehicle using it goes on sale, and NHTSA's vPIC decoder is free. A decode tells you what the factory built, not what has happened to the bike since.",
        ],
      },
      {
        h2: 'Dirt bikes and other off-road machines',
        body: [
          'Federal VIN rules cover motorcycles, but only motor vehicles: ones made mainly for use on public roads. A machine built only for off-road use, such as a motocross bike, falls outside them. Makers usually still stamp a serial number on the frame, but its format can differ, and a VIN decoder may not recognize it.',
          'Titles and registration are handled by your state motor vehicle agency, so ask it how an off-road bike is treated before you buy one you plan to ride on the road.',
        ],
      },
      {
        h2: 'When the frame number looks wrong',
        body: [
          "Walk away from a bike whose VIN is ground down, restamped, or different from the label or the title. Knowingly removing, altering or tampering with a VIN is a federal crime, punishable by a fine, up to five years in prison, or both. If paint or powder coat hides the stamping, ask the seller to show it to you; don't scrape at a bike you don't own.",
          'Two vehicles may not share a VIN for 60 years, starting with the 1980 model year, so two bikes showing the same VIN means an error or a clone. NICB warns that when a cloned vehicle is discovered, it is confiscated and returned to its owner or to the insurer that paid the claim, and the buyer loses it.',
          'A bike rebuilt on a replacement frame raises title questions of its own, and the answers come from your state motor vehicle agency. Get them before you pay.',
        ],
      },
    ],
    faq: [
      { q: 'Are motorcycle VINs 17 characters?', a: 'Yes, for road motorcycles built since the 1981 model year. Some older motorcycles used shorter, non-standard numbers, as pre-1981 cars did, and off-road-only machines may carry a frame serial number in a different format.' },
      { q: 'Is the engine number the VIN?', a: 'No. The engine number is separate. The frame VIN, usually stamped on the steering head and printed on the certification label near the handlebars, is the identifier used for titles and history reports.' },
      { q: "Why isn't a motorcycle's VIN on the windshield like a car's?", a: "Federal rules require a VIN readable through the windshield only on cars, SUVs and trucks up to 10,000 lb GVWR. A motorcycle's VIN has to be on a part not designed to be removed, or on a permanently fixed plate or label, and on the certification label near the handlebars." },
      { q: "How do I tell a motorcycle's model year from its VIN?", a: 'Position 10 holds the year code: L is 2020 and M is 2021, for example. The codes repeat every 30 years, and the position-7 rule that cars use to tell the cycles apart does not cover motorcycles, so confirm the year with the title or a decoder.' },
      { q: 'What if the VIN has been ground off or restamped?', a: "Don't buy the bike. Knowingly removing or altering a VIN is a federal crime, and a vehicle carrying another vehicle's VIN can be confiscated and returned to its owner or insurer, so the buyer loses it." },
      { q: 'Does a motorcycle VIN decode like a car VIN?', a: "Yes, for a road motorcycle built since the 1981 model year: it follows the same 17-character federal standard, with positions 4–8 describing motorcycle details, and manufacturers must file their VIN codes with NHTSA. An off-road-only bike's frame serial number may not follow the standard, so a decoder may not recognize it." },
    ],
    related: ['check-vin-number', 'decode-wmi', 'read-vin-report'],
    resources: [
      { label: 'How to check a motorcycle VIN before you buy', href: '/blog/how-to-check-a-motorcycle-vin' },
      { label: 'How to check a dirt bike VIN', href: '/blog/how-to-check-a-dirt-bike-vin' },
      { label: 'How to read every part of a VIN', href: '/blog/vin-code-decoding-how-to-read-every-part-of-a-vin' },
      { label: 'VIN decoder', href: '/vin-decoder' },
      { label: 'Stolen vehicle check', href: '/stolen-vehicle-check' },
      { label: 'Glossary: check digit, WMI and more', href: '/glossary' },
    ],
    answer:
      "On a road motorcycle, the 17-character VIN is usually stamped into the frame at the steering head (you may need to turn the handlebars to see it). It's also on the federal certification label, which must sit as close as practicable to where the steering post meets the handlebars, and on the title and registration. All of them should match.",
    sources: ['vinApplies', 'motorVehicle', 'vinPlacement', 'certLabel', 'vinContent', 'vinReporting', 'vpic', 'vinTamper', 'nicbBuying', 'usaDmv'],
    reviewed: '2026-12-13',
  },
  {
    slug: 'check-title-status',
    title: 'How to Check a Car Title Status',
    description:
      'A clean-looking title can hide a brand applied in another state. Learn how to check a car title status by VIN and catch title washing before you buy.',
    keyword: 'check car title status',
    category: 'Reports & records',
    readingMinutes: 4,
    totalTime: 'PT3M',
    intro:
      'The title in the seller hand is only part of the story. Here is how to verify a car true title status across all 50 states.',
    takeaways: [
      'A title brand applied in one state can be washed away by retitling in another.',
      'NMVTIS is the federal system that catches brands across state lines.',
      'Always compare the report title status against the physical title.',
    ],
    steps: [
      { name: 'Get the VIN', text: 'Take the 17-character VIN from the car and confirm it matches the title in hand.' },
      { name: 'Run the history report', text: 'Check the title section for salvage, rebuilt, junk, or flood brands in any state.' },
      { name: 'Understand NMVTIS coverage', text: 'The federal NMVTIS database aggregates state title data, which is how a hidden out-of-state brand surfaces.' },
      { name: 'Compare to the physical title', text: 'If the paper title says clean but the report shows a brand elsewhere, you have caught title washing.' },
    ],
    faq: [
      { q: 'What is title washing?', a: 'Moving a car across state lines and retitling it to drop a brand from the paperwork. A multi-state check via NMVTIS is what exposes it.' },
      { q: 'Is a clean title a guarantee?', a: 'No. It means no brand is currently on that state paperwork. A full history report checks whether a brand exists anywhere else.' },
    ],
    related: ['read-vin-report', 'check-vin-number', 'read-carfax-report'],
    answer:
      "To check a car's title status, run the VIN through a history check that searches NMVTIS, which collects title brands from state titling agencies and total-loss reports from insurers and salvage yards. Then compare the result with the physical title: a brand in the records that isn't on the paper title can be a sign of title washing.",
    sources: ['nmvtis', 'nmvtisTips'],
  },
  {
    slug: 'negotiate-used-car-price',
    title: 'How to Negotiate a Used Car Price',
    description:
      'The best negotiating leverage is documented facts. Learn how to use a valuation, a history report, and an inspection to negotiate a fair used-car price.',
    keyword: 'negotiate used car price',
    category: 'Buying safely',
    readingMinutes: 5,
    intro:
      'Confidence at the negotiating table comes from evidence. Here is how to build it and use it.',
    takeaways: [
      'Negotiate from a researched market value, not the asking price.',
      'A history report and inspection turn problems into documented leverage.',
      'Set a walk-away number before you start and stick to it.',
    ],
    steps: [
      { name: 'Research the market value', text: 'Establish a fair price range from book values and comparable local listings before you talk numbers.' },
      { name: 'Pull the history and inspect', text: 'Use the VIN report and a pre-purchase inspection to find documented issues that justify a lower offer.' },
      { name: 'Set your walk-away number', text: 'Decide your maximum before you engage, so emotion does not push you past it.' },
      { name: 'Negotiate on total price', text: 'Talk out-the-door price, not monthly payment — monthly framing hides the real cost.' },
      { name: 'Be ready to walk', text: 'The willingness to leave is your strongest position. There is always another car.' },
    ],
    faq: [
      { q: 'How does a history report help me negotiate?', a: 'A documented total loss, title brand, or odometer issue is objective leverage. It moves the conversation from opinion to fact and justifies a lower price.' },
      { q: 'Should I negotiate on monthly payments?', a: 'No. Always negotiate the total out-the-door price. Monthly-payment framing can hide a higher price stretched over a longer loan.' },
    ],
    related: ['value-used-car', 'check-title-status', 'read-vin-report'],
    answer:
      "To negotiate a used car price, research the market value for the same model, mileage, and condition, set a walk-away number, and use documented problems — a history-report finding or an inspection result — as leverage. Negotiate the total out-the-door price rather than the monthly payment, and be ready to walk away.",
    sources: ['ftcDealer'],
    reviewed: '2026-12-27',
  },
];

export function getGuide(slug: string): HowToGuide | undefined {
  return HOW_TO_GUIDES.find((g) => g.slug === slug);
}

export function allGuides(): HowToGuide[] {
  return HOW_TO_GUIDES;
}
