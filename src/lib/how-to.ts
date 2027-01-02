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

import { LIEN_LOOKUPS } from '@/lib/lien-lookups';
import { SRC } from '@/lib/sources';
import { SAMPLE_REPORTS } from '@/lib/sample-reports';
import { statesText } from '@/lib/state-rules';
import { FREE_THEFT_PLACES } from '@/lib/theft-lookups';

export interface HowToStep {
  name: string;
  text: string;
}

/** The tables that src/app/(site)/how-to/[slug]/tables.tsx can draw. The name is the section's address too: …#truck-codes. */
export type GuideTableName = 'motorcycle-codes' | 'truck-places' | 'truck-codes' | 'truck-key' | 'truck-recalls' | 'truck-history';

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
  /** Explainer sections under the steps, same shape as check pages. Verified facts only. A table stands below `body`, and
   *  `after` below the table. */
  sections?: { h2: string; body: string[]; table?: GuideTableName; after?: string[] }[];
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
    readingMinutes: 5,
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
    sections: [
      {
        h2: 'Which kind of VIN check do I need?',
        body: [
          'There are four, and each answers a different question. A VIN decoder reads the number itself: year, make, model, engine, and plant. It says what the factory built, not what has happened to the car since. NHTSA has a free one, and so do we.',
          "A recall search shows the safety recalls still open on that one car. NHTSA runs it, and it's free.",
          `A theft screen looks for theft reports. NICB's VINCheck is free. It covers vehicles that participating insurers reported stolen in the past five years and that were not recovered, plus vehicles they reported as salvage. It doesn't search police records. ${FREE_THEFT_PLACES} have free lookups that do, for cars stolen there.`,
          'A history report collects what states, insurers, and salvage yards recorded about the car: title brands, total losses, and mileage readings. Ours adds salvage-auction sales, lien records, and theft records when they are on file. This is the one that costs money. For a car you want to buy, use all four.',
        ],
      },
      {
        h2: 'How can I tell if a VIN is valid?',
        body: [
          'Count the characters first. Cars built for the U.S. market since model year 1981 have exactly 17, and the letters I, O, and Q are never used. If you think you see one of them, it is a 1 or a 0.',
          "Position 9 is a check digit, calculated from the other 16 characters. It lets a decoder notice when one of them was typed wrong. A correct check digit doesn't prove that the VIN belongs to the car you are looking at.",
          'Position 10 stands for the model year: L is 2020, M 2021, N 2022, P 2023, R 2024, S 2025, and T 2026. The codes repeat every 30 years. On cars and light trucks, position 7 tells the cycles apart: a number means 1980–2009, a letter 2010–2039.',
          'Then compare what the decoder returns with the car itself. Year, make, model, and engine should all fit.',
        ],
      },
      {
        h2: "What if the VIN on the car doesn't match the title?",
        body: [
          'Rule out a typing mistake first. If the title has one wrong character, ask the seller to have the state motor vehicle agency correct it before you pay.',
          "If the plate at the windshield and the label in the door jamb don't match each other, or one of them looks scratched, lifted, or newer than the car, walk away. Knowingly removing or altering a VIN is a federal crime.",
          'Two vehicles may not share a VIN for 60 years, so a number that also belongs to another car means an error or a clone. NICB warns that a cloned car is confiscated and returned to its owner, or to the insurer that paid the claim. The buyer loses it.',
        ],
      },
      {
        h2: 'What if a VIN check finds nothing?',
        body: [
          "An empty result is not the same as a clean one. Look for typing mistakes, then try a decoder: if it doesn't know the VIN either, the number is probably wrong. Cars from before 1981 had shorter numbers, and machines built only for off-road use may carry a serial number in another format, so a search can come back empty for them.",
          'Records have gaps too. The Justice Department says a report on title history can miss something, because not every event is reported and reports arrive with a delay. So use the report together with a test drive and an inspection by a mechanic you choose.',
        ],
      },
      {
        h2: 'When should I check the VIN?',
        body: [
          "Before you go to see the car. Ask for the VIN in your first message: a salvage title or a lien can save you the trip. If the seller won't give it to you, look for another car.",
          'At the car, make sure the VIN on the windshield, in the door jamb, and on the title is the one you checked. Listings can show the VIN of a different car, by mistake or on purpose.',
        ],
      },
    ],
    resources: [
      { label: 'Free VIN decoder', href: '/vin-decoder' },
      { label: 'VIN year chart, 1980 to 2039', href: '/vin-decoder#year-chart' },
      { label: 'Recall check by VIN', href: '/recalls' },
      { label: 'Free lookups of stolen cars', href: '/stolen-vehicle-check#lookups' },
      { label: 'Salvage title check', href: '/salvage-check' },
      { label: 'Lien check', href: '/lien-check' },
      { label: 'What each brand’s VINs start with', href: '/vin-check' },
      { label: 'VIN inspection by state', href: '/vin-inspection-by-state' },
    ],
    faq: [
      { q: 'Is a VIN check free?', a: 'The identity preview — year, make, model, and VIN validation — is free. The full history report (title brands, theft, liens, odometer) is a paid unlock.' },
      { q: 'What if the VIN is not 17 characters?', a: 'Vehicles built before 1981 used shorter, non-standard VINs. Modern U.S. vehicles are always 17 characters; a short or malformed VIN on a newer car is a red flag.' },
      { q: 'Can I check by license plate instead?', a: 'Not on CarVinLookup yet — plate-to-VIN search is launching soon. The VIN printed on the car gets you exactly the same report today.' },
      { q: 'Where do I get the VIN if I have not seen the car yet?', a: 'Ask the seller for a photo of the VIN plate at the windshield and of the title. The registration shows it too. Many listings print it, but check at the car that it is the same one.' },
      { q: 'Can two cars have the same VIN?', a: 'No. Federal rules bar two vehicles from sharing a VIN for 60 years, starting with model year 1980. If the same VIN turns up on two cars, one of them has an error in its papers or is a clone of the other.' },
    ],
    related: ['decode-wmi', 'read-vin-report', 'check-title-status'],
    answer:
      "To check a VIN, find the 17-character number on the lower-left corner of the windshield or the driver-side door jamb, confirm it matches the title and registration, and enter it into a VIN check. A valid VIN never contains I, O, or Q. The free preview confirms the car; a full report adds title-brand, lien, and odometer records plus a theft check.",
    sources: ['nmvtis', 'nicb', 'nicbTerms', 'nicbBuying', 'vpic', 'nhtsaRecalls', 'vinPlacement', 'vinContent', 'vinTamper'],
    reviewed: '2026-12-31',
  },
  {
    slug: 'read-vin-report',
    title: 'How to Read a Vehicle History Report',
    description:
      'A vehicle history report has five sections that matter. Learn how to read the title, odometer, theft, lien, and recall data and spot the red flags.',
    keyword: 'how to read a vehicle history report',
    category: 'Reports & records',
    readingMinutes: 4,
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
    sections: [
      {
        h2: 'What does “no records found” mean?',
        body: [
          "That none of the report's sources has an entry. It doesn't mean that nothing happened. Not every event is reported, and reports arrive with a delay. A repair paid in cash may leave no trace at all.",
          'If a seller hands you a report, look at its date. It shows what was on file that day, so run the VIN yourself before you buy.',
        ],
      },
      {
        h2: 'Which findings should make me walk away?',
        body: [
          'A theft record that is still active, a junk brand, a VIN that belongs to another car, and mileage nobody can explain. A lower price solves none of them.',
          'Other findings need an answer before you decide. For a rebuilt title or old auction damage, ask for the repair papers and photos and have a mechanic look at that part of the car. For a lien, ask for the release from the lender.',
        ],
      },
      {
        h2: 'How do I tell a rollback from a typing error?',
        body: [
          'Look at the readings after the drop. If they return to the old, higher line, somebody probably mistyped one entry. If every later reading continues from the lower figure, suspect a rollback.',
          'Then look at the car. NHTSA advises comparing the odometer with the title, the maintenance and inspection records, and the wear on the pedals and tires.',
        ],
      },
      {
        h2: 'What does an auction listing in the report tell me?',
        body: [
          'That the car was offered at a salvage auction, and usually which damage was named there. If there are photos, study them: they show the car before it was repaired.',
          'Compare them with the car in front of you. Look at the gaps between the panels, the color of the paint, and the parts that were damaged. A car can go through an auction like this and still have a clean title.',
        ],
      },
      {
        h2: 'Why do two reports on the same car differ?',
        body: [
          'Because every company has its own sources. Title brands and total losses in NMVTIS are the common part. Auction photos, service visits, theft records, and police reports depend on where else the company buys its data.',
          'No report has everything, ours included. When two of them disagree, ask the seller for the paper behind the entry.',
        ],
      },
    ],
    faq: [
      { q: 'Does a clean report guarantee no accidents?', a: 'No. A report shows only what reached its sources. Ours has no police or body-shop accident reports: a crash appears only when it led to a total loss or salvage record, a title brand, or a salvage-auction listing. Always add a physical inspection.' },
      { q: 'What is the most important section?', a: 'The title/brand section. A salvage or flood brand affects safety, insurability, financing, and resale all at once.' },
    ],
    related: ['check-title-status', 'check-vin-number', 'avoid-curbstoner'],
    resources: SAMPLE_REPORTS.map((r) => ({ label: `Sample report: ${r.title} (${r.statusLabel.toLowerCase()})`, href: `/report/${r.vin}` })),
    answer:
      "Read a vehicle history report from the title section down: look for brands such as salvage, flood, or rebuilt first, then confirm the odometer readings only increase, check for open liens and theft records, and look for a total loss or damage listed at a salvage auction. Compare every section with the seller's paperwork, and remember a clean report only means nothing was reported.",
    sources: ['nmvtis', 'ftcDealer', 'nhtsaOdometer', 'nhtsaRecalls'],
    reviewed: '2026-12-31',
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
      { name: 'Cross-check the badge', text: 'If the WMI belongs to another company than the badge, decode the whole VIN. Sister brands share codes, but a decoder that returns another make or model than the car in front of you is a serious red flag for a cloned VIN.' },
    ],
    sections: [
      {
        h2: 'Which country does the first character stand for?',
        body: [
          'Some countries have a first character to themselves: 1, 4, and 5 belong to the United States, like the newer codes that start with 7. Canada has 2, Japan J, China L, and Germany W. For others you need the second character too. S is the United Kingdom only from SA to SM, and K is South Korea from KL to KR. V is shared by several countries, among them Austria, France, and Spain.',
          "It is the country where the code is registered, not proof of where the car was built. MINI's codes are German, for example, although many of its cars were built in the United Kingdom. Position 11 of the VIN names the plant, in a code of the maker's own.",
        ],
      },
      {
        h2: 'Why does a Jeep VIN start like a Dodge VIN?',
        body: [
          "Because a code belongs to a company, not to a brand. NHTSA's vPIC database lists 1C4 for SUVs of Jeep, Dodge, Ram, Chrysler, and Fiat. KND stands for Kia and Hyundai, 5TD for Toyota and Lexus, and 1N4 for Nissan and Infiniti. Companies that work together can share one as well: 7MM is listed for both Toyota and Mazda.",
          "So the first three characters can't tell sister brands apart. Positions 4–8 do that, and a decoder reads them for you.",
        ],
      },
      {
        h2: 'Why does one brand have several codes?',
        body: [
          "Makers use different codes for different countries and types of vehicle. In NHTSA's list, Ford has 1FA for cars, 1FM for SUVs, and 1FT for trucks registered in the United States, and codes starting with 2F for Canada and 3F for Mexico. Our brand pages list the codes of each car brand. Motorcycle brands and truck makers have lists of their own, linked below.",
        ],
      },
      {
        h2: 'What does a 9 in the third position mean?',
        body: [
          "It marks a maker that builds only a small number of vehicles. Its identifier is six characters long: positions 1–3 together with positions 12–14. On their own, the first three characters don't say who built the vehicle.",
        ],
      },
      {
        h2: "What can't a WMI tell you?",
        body: [
          "The model, the year, or anything about the car's past. The model is described in positions 4–8, and the year is in position 10. What happened to the car since it left the plant is in no part of the VIN. That takes a history report.",
          "A start that doesn't fit the badge is no proof of a fake, because codes are shared. It is a reason to decode the whole VIN and compare the result with the car.",
        ],
      },
    ],
    resources: [
      { label: 'What each car brand’s VINs start with', href: '/vin-check' },
      { label: 'What each motorcycle brand’s VIN starts with', href: '/how-to/find-motorcycle-vin#motorcycle-codes' },
      { label: 'What each truck maker’s VIN starts with', href: '/how-to/semi-truck-vin#truck-codes' },
      { label: 'Free VIN decoder', href: '/vin-decoder' },
      { label: 'VIN year chart, 1980 to 2039', href: '/vin-decoder#year-chart' },
      { label: 'Stolen vehicle check', href: '/stolen-vehicle-check' },
      { label: 'VIN & title glossary', href: '/glossary' },
    ],
    faq: [
      { q: 'Can the WMI tell me the model?', a: 'No. The WMI only identifies region and manufacturer. Model, body, and engine live in positions 4–8 (the Vehicle Descriptor Section).' },
      { q: 'Why do some makers have several WMIs?', a: 'Large manufacturers use different WMIs per country and type of vehicle, so the same brand can start with different three-character codes.' },
      { q: 'What does it mean when a VIN starts with 1?', a: 'The manufacturer code is registered in the United States, like codes that start with 4, 5, or 7. It does not prove the car was built there: position 11 names the plant.' },
      { q: 'What does it mean when a VIN starts with J?', a: 'The manufacturer code is registered in Japan. Toyota, Honda, Nissan, Subaru, Mazda, and Mitsubishi all have codes that start with J, and also codes from other countries.' },
    ],
    related: ['check-vin-number', 'read-vin-report', 'find-motorcycle-vin'],
    answer:
      "The World Manufacturer Identifier (WMI) is a VIN's first three characters and identifies the manufacturer. Its first character (sometimes two) shows the country the code is registered in — not necessarily where the vehicle was built: 1, 4, or 5 (and some newer 7s) for the United States, 2 Canada, 3 Mexico, J Japan, K South Korea, W Germany. NHTSA's free vPIC tool decodes it.",
    sources: ['vpic', 'cfr565', 'vinContent'],
    reviewed: '2026-12-31',
  },
  {
    slug: 'value-used-car',
    title: 'How to Value a Used Car Before You Buy',
    description:
      'Learn how to value a used car step by step — from book values to condition and history adjustments — so you never overpay for a branded or high-risk vehicle.',
    keyword: 'how to value a used car',
    category: 'Buying safely',
    readingMinutes: 3,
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
    sections: [
      {
        h2: 'Which of the published values applies to me?',
        body: [
          'Valuation guides give several values for the same car. Retail is what a dealer asks. Trade-in is what a dealer pays you for it. The private-party value is for a sale between two people and usually lies between the other two. Compare the asking price with the one that fits your deal.',
          'Pick the exact trim, not only the model, and be honest about the condition. The best category is meant for cars that look and drive like new.',
        ],
      },
      {
        h2: 'Why do valuation tools disagree?',
        body: [
          'Each uses its own sales data and its own idea of what “good” condition means. Look at two or three and work with the range, not with the figure you like best.',
          'Listings are a different thing again: they show what sellers hope to get, not what buyers paid. If a car has been listed for weeks, the price is worth questioning.',
        ],
      },
      {
        h2: 'Does a vehicle history report show what a car is worth?',
        body: [
          "Ours shows Black Book's retail, trade-in, and wholesale values by condition when they are available for the car. They aren't adjusted for its mileage or a title brand, so treat them as a starting point and correct them yourself.",
          'What the report adds is the reason for a correction: a brand on the title, damage on record, or mileage readings that don’t fit. An inspection adds what no record can show, such as worn tires or a tired transmission.',
        ],
      },
    ],
    resources: [
      { label: 'Depreciation calculator', href: '/depreciation-calculator' },
      { label: 'Average car mileage by model and year', href: '/average-car-mileage' },
      { label: 'Salvage title check', href: '/salvage-check' },
      { label: 'Odometer check', href: '/odometer-check' },
      { label: 'What a report contains', href: '/data-sources' },
    ],
    faq: [
      { q: 'How much does a salvage title lower value?', a: 'It varies by car and market, but a branded title typically sells well below a comparable clean-title car, and it can limit financing and insurance. See our salvage title check for what the brand means.' },
      { q: 'Do valuation tools account for accidents?', a: 'Not automatically. You have to adjust for past damage and title brands yourself — which is why you pull the history and have the car inspected first.' },
    ],
    related: ['negotiate-used-car-price', 'check-title-status', 'avoid-curbstoner'],
    answer:
      "To value a used car, start from published market values for the same year, make, model, trim, and mileage, then adjust for condition, options, and history. A branded title or past accident lowers what a car is worth, and an open lien must be paid off and released before the title can transfer, so run a history check and get an independent inspection before you settle on a number.",
    sources: ['ftcDealer', 'nmvtisTips', 'nhtsaOdometer'],
    reviewed: '2026-12-31',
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
    readingMinutes: 2,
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
    title: 'How to Find and Read a Motorcycle VIN',
    description:
      "Where a motorcycle's VIN is, what the VINs of 24 brands start with, how to read all 17 characters, and what to do if the numbers don't match.",
    keyword: 'find motorcycle VIN',
    category: 'VIN basics',
    readingMinutes: 8,
    totalTime: 'PT10M',
    intro:
      "A road motorcycle has the same 17-character VIN as a car, but not in the same places: there is no windshield to read it through. Here is where to look, how to read it, and what to do when the numbers don't line up.",
    takeaways: [
      'Road motorcycles built since the 1981 model year use the same 17-character VIN standard as cars.',
      'Look at the steering head first, then the certification label near the handlebars, then the title and registration. Every copy must match.',
      'The first three characters name the maker: 1HD is Harley-Davidson, JH2 is Honda, and JYA is Yamaha.',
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
        h2: "What does each motorcycle brand's VIN start with?",
        body: [
          "With three characters that stand for the company that made the bike. This table shows the codes that NHTSA's vPIC database lists for 24 brands, with the country where each code is registered.",
        ],
        table: 'motorcycle-codes',
        after: [
          'The country belongs to the code. It is not proof of where the bike was built: position 11 names the plant.',
          'Brands of one company can share a code. 5VP stands for Indian, Victory, and Polaris, and VBK for KTM and Husqvarna. No list has every code ever used, so a start that is missing here is a reason to decode the whole VIN, not proof of a fake.',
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
      { q: 'What does a motorcycle VIN start with?', a: "With a code of three characters for the maker. NHTSA lists 1HD and 5HD for Harley-Davidson, 1HF and JH2 for Honda, JYA for Yamaha, JKA and JKB for Kawasaki, JS1 for Suzuki, and WB1 for BMW. Most brands have more than one code, often from different countries." },
      { q: 'Is the engine number the VIN?', a: 'No. The engine number is separate. The frame VIN, usually stamped on the steering head and printed on the certification label near the handlebars, is the identifier used for titles and history reports.' },
      { q: "Why isn't a motorcycle's VIN on the windshield like a car's?", a: "Federal rules require a VIN readable through the windshield only on cars, SUVs and trucks up to 10,000 lb GVWR. A motorcycle's VIN has to be on a part not designed to be removed, or on a permanently fixed plate or label, and on the certification label near the handlebars." },
      { q: "How do I tell a motorcycle's model year from its VIN?", a: 'Position 10 holds the year code: L is 2020 and M is 2021, for example. The codes repeat every 30 years, and the position-7 rule that cars use to tell the cycles apart does not cover motorcycles, so confirm the year with the title or a decoder.' },
      { q: 'What if the VIN has been ground off or restamped?', a: "Don't buy the bike. Knowingly removing or altering a VIN is a federal crime, and a vehicle carrying another vehicle's VIN can be confiscated and returned to its owner or insurer, so the buyer loses it." },
      { q: 'Does a motorcycle VIN decode like a car VIN?', a: "Yes, for a road motorcycle built since the 1981 model year: it follows the same 17-character federal standard, with positions 4–8 describing motorcycle details, and manufacturers must file their VIN codes with NHTSA. An off-road-only bike's frame serial number may not follow the standard, so a decoder may not recognize it." },
    ],
    related: ['check-vin-number', 'decode-wmi', 'semi-truck-vin', 'read-vin-report'],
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
    sources: ['vinApplies', 'motorVehicle', 'vinPlacement', 'certLabel', 'vinContent', 'vinReporting', 'vpic', 'vinKeys', 'vinTamper', 'nicbBuying', 'usaDmv'],
    reviewed: '2027-01-01',
  },
  {
    slug: 'semi-truck-vin',
    title: 'Semi Truck VIN: How to Find, Read, and Check It',
    description:
      "Where a semi truck's VIN is, what each maker's VIN starts with, how to read the axles, engine, and year, and where to look up crashes and recalls.",
    keyword: 'semi truck VIN number',
    category: 'VIN basics',
    readingMinutes: 8,
    totalTime: 'PT15M',
    intro:
      "A heavy truck has a 17-character VIN like a car. But it doesn't have to show behind the windshield, the year is harder to read, and title records say less. Here is where to look, what each part means, and what to check before you buy.",
    takeaways: [
      "Open the driver's door: the VIN is on the certification label there. The rule about the windshield ends at 10,000 lb.",
      'The last six characters are the chassis number. Many trucks have it on the frame or the back of the cab too, so you can compare.',
      'The first three characters name the maker. A chassis that another company finishes often has a code of its own.',
      "On a truck over 10,000 lb, the 7th character doesn't tell you whether the year code means 1986 or 2016. The title does.",
      'Reported crashes and roadside inspections are public, so you can look them up by VIN for free.',
      'Title records have gaps, because federal law asks for reports only on vehicles under 10,000 lb. Ask for the maintenance file and the last yearly inspection as well.',
    ],
    steps: [
      { name: "Open the driver's door", text: 'Look at the edge of the door, the post it latches to, and the post it hangs on. The certification label there shows the VIN, the weight ratings, and the month and year when the truck was made.' },
      { name: 'Find the number on the truck itself', text: 'Many trucks carry the VIN, or its last six characters, on the frame rail or the back of the cab as well. The first table below shows the places for four makers. Take a photo of each one.' },
      { name: 'Copy all 17 characters', text: 'A VIN never has an I, an O, or a Q. If you think you see one, it is a 1 or a 0.' },
      { name: 'Compare the maker', text: 'Look up the first three characters in the second table. They should belong to the name on the hood. If they belong to another maker, ask the seller why.' },
      { name: 'Decode the rest', text: "NHTSA's free vPIC decoder shows the model, the weight class, the driven axles, the engine, the brakes, and the plant. All of it should fit the truck in front of you." },
      { name: 'Compare the papers', text: "The label, the frame, the title, and the registration must show the same VIN. The USDOT number on the door isn't the VIN: it belongs to the trucking company." },
      { name: 'Look up recalls', text: "Enter the VIN in the free lookup of the truck's maker. The last table has the links. For a Kenworth or a Peterbilt, ask a dealer." },
      { name: 'Check the past', text: "Look up the truck's crashes and roadside inspections in the free federal files. Then search the VIN for title, theft, and lien records, and compare everything with the maintenance file. On a heavy truck, no record doesn't mean that nothing happened." },
    ],
    sections: [
      {
        h2: 'Where is the VIN on a semi truck?',
        body: [
          "Federal law requires a certification label on every truck, and the VIN is part of it. The label goes on the post that the driver's door hangs on, the post it latches to, or the edge of the door. If none of them works, it goes on the left side of the dashboard, and if that doesn't work either, on the inside of the door.",
          "You don't have to find a VIN behind the windshield. That rule covers trucks only up to 10,000 lb. On a heavy truck, the makers put the number on the frame or the cab instead. These are the places in their own manuals:",
        ],
        table: 'truck-places',
        after: [
          "The last six characters are also called the chassis number. Peterbilt's manual says that the dealer asks for it when the truck comes in for service. To look up a truck, use all 17 characters, because the last six alone can belong to more than one.",
          "Don't confuse the VIN with the USDOT number on the door. That one identifies the trucking company, and all its trucks carry the same number.",
        ],
      },
      {
        h2: "What does each truck maker's VIN start with?",
        body: [
          'With three characters that stand for the company. Many makers use one code for a complete truck, such as a highway tractor, and another one for a chassis that a second company finishes, for example as a dump truck.',
        ],
        table: 'truck-codes',
        after: [
          'Codes that start with 1, 4, 5, or 7 are registered in the United States, 2 in Canada, 3 in Mexico, and J in Japan. That is no proof of where the truck was built: position 11 names the plant. Makers of one company can share a code, such as Freightliner and Western Star.',
          'No list has every code ever used. A start that is missing here is a reason to decode the whole VIN, not proof of a fake.',
        ],
      },
      {
        h2: 'How do you read the rest of a truck VIN?',
        body: [
          "Characters 4 to 8 describe the truck. Federal rules ask for its model, chassis, cab, engine, brakes, and weight rating, and each maker writes them in its own code. Here are two samples from the makers' own manuals: 1FUJGBDV4GLZZ9999 on a Freightliner Cascadia and 1M2GR4GC9JM001001 on a Mack Granite.",
        ],
        table: 'truck-key',
        after: [
          "So the same place means different things. The 7th character belongs to the engine on the Freightliner and stands for the axles on the Mack. Class 8 is the heaviest class, with a weight rating of 33,001 lb or more. Both numbers are samples, not real trucks, so their check digits don't add up.",
          'The VIN describes the truck as it left the factory. If somebody replaced the engine later, it still names the old one. You find the keys of other makers in NHTSA\'s Manufacturer Information Database: search for the maker and tick "Part 565".',
        ],
      },
      {
        h2: 'How do you tell the year of a semi truck from its VIN?',
        body: [
          'The 10th character is the model year, in a code that comes back after 30 years: G is 1986 or 2016. On a car, the 7th character tells the two apart, but that rule ends at 10,000 lb. Mack\'s sample for a 2015 truck, 1M2AW02Y9FM043291, has a digit in 7th place, which would mean 1985 on a car. So go by the title, and by the month and year on the certification label.',
          "The model year isn't the year when the truck was built, either. The label in Freightliner's manual shows a 2016 model that was made in July 2015.",
          "A glider is a special case. That is a new cab and frame that somebody finished with a used or rebuilt engine, so its year says nothing about the engine. On a Freightliner, an X in 4th place stands for a glider.",
        ],
      },
      {
        h2: "Which recall lookup takes a truck's VIN?",
        body: [
          "Heavy trucks are recalled too. For the 2020 Freightliner Cascadia alone, NHTSA lists 21 recalls (January 2027). The law requires a free lookup by VIN only from large makers of cars, light trucks, and motorcycles, but several truck makers offer one anyway:",
        ],
        table: 'truck-recalls',
        after: [
          "For any other make, ask a dealer, with the VIN at hand. NHTSA's website also lists the recalls of heavy trucks by make, model, and year. The maker has to repair a safety recall for free, unless the truck was first sold more than 15 years before the recall.",
        ],
      },
      {
        h2: "How do you look up a semi truck's history by VIN?",
        body: [
          "In several places, because no single report has everything. The best ones for a heavy truck are free: the U.S. Department of Transportation publishes the crashes that the states report, and every roadside inspection since January 2024.",
        ],
        table: 'truck-history',
      },
      {
        h2: 'What do title records show for a semi truck?',
        body: [
          'Less than for a car. States, insurers, and salvage yards have to report automobiles to NMVTIS, the federal title database, and under that law an automobile is rated at less than 10,000 lb. Some states report heavy equipment too. So a salvage record on a semi is a clear warning, but no record proves nothing.',
          "The seller doesn't have to certify the mileage under federal law either: that rule ends at 16,000 lb. But a truck has papers that a car doesn't have. A trucking company must keep a file on each truck with its inspections, repairs, and maintenance. And each of its trucks has to pass an inspection at least once in 12 months, with the proof on board. Ask for both.",
          'Our preview is free and shows how many records we find for a VIN before you pay. For a heavy truck, that can be none.',
        ],
      },
      {
        h2: "What if the numbers don't match?",
        body: [
          "Don't pay before you know why. The reason can be harmless, such as a cab from another truck, which brings its own label along. But it can also be a stolen truck with a false identity. Mack tells the companies that build on its trucks to check that the VIN is the same in every place.",
          'Knowingly removing or altering a VIN is a federal crime. So let the state motor vehicle agency or the police look at the truck first.',
        ],
      },
    ],
    faq: [
      { q: "How many characters does a semi truck's VIN have?", a: "17, like a car's, on trucks built since the 1981 model year. Older trucks usually have shorter numbers, because there was no common format yet. The chassis number, which a dealer may ask for, is only the last six characters." },
      { q: 'Is the USDOT number the same as the VIN?', a: "No. The USDOT number on the door identifies the trucking company, and all its trucks carry the same one. The VIN identifies one truck. It is on the label by the driver's door, on the title, and on the registration." },
      { q: "Can you tell the engine from a semi truck's VIN?", a: 'Yes, the one it was built with. Freightliner has a code for the engine and the brakes in places 7 and 8, and Mack one for the engine in place 6. A new engine doesn\'t change the VIN, so compare it with the plate on the engine itself.' },
      { q: 'What does "incomplete vehicle" mean on a truck\'s label?', a: "That the truck left its maker as a chassis, and another company built the rest, such as a dump body or a box. The truck then has two labels, one from each company. The VIN is the one of the chassis and doesn't change." },
      { q: 'Does a trailer have the same VIN as the truck?', a: "No. A trailer has a VIN of its own, and behind a commercial truck it needs its own yearly inspection. Its certification label is on the front half of the left side, where you can read it from outside." },
      { q: 'Does the seller have to tell me the mileage of a semi truck?', a: 'Not under federal law: the rule about the odometer statement ends at 16,000 lb. State law can ask for more. Ask for the maintenance file, and compare the readings in it with the odometer.' },
      { q: "Can you check a semi truck's VIN for free?", a: "Yes, for the most part. Our truck lookup shows its reported crashes and its roadside inspections since 2024 from federal files. NHTSA's vPIC decodes the VIN, and Freightliner, Western Star, International, Mack, and Volvo have free recall lookups. NICB's VINCheck shows thefts and salvage that its member insurers reported. For title records, our preview shows for free how many there are, and only the full report costs money." },
    ],
    related: ['find-motorcycle-vin', 'decode-wmi', 'check-vin-number', 'check-title-status'],
    resources: [
      { label: 'Semi truck VIN check: free crash and inspection records', href: '/semi-truck-vin-check' },
      { label: 'Free VIN decoder', href: '/vin-decoder' },
      { label: 'Free recall lookups by car brand', href: '/recalls' },
      { label: 'Stolen vehicle check: every free lookup', href: '/stolen-vehicle-check' },
      { label: 'Lien check', href: '/lien-check' },
    ],
    answer:
      "On a semi truck, the 17-character VIN is on the certification label by the driver's door: on the edge of the door, the post it latches to, or the post it hangs on. Many trucks have the last six characters, the chassis number, on the frame or the back of the cab too. The first three name the maker: 1FU is Freightliner, 1XK Kenworth, and 1XP Peterbilt.",
    sources: [
      'certLabel', 'stageLabel', 'vinPlacement', 'vinContent', 'vpic', 'vinKeys', 'freightlinerKey', 'cascadiaManual', 'kenworthManual', 'mackManual', 'peterbiltManual',
      'gliderDef', 'usdotMarking', 'recallLookupRule', 'recallFree', 'nmvtis', 'nmvtisInsurers', 'automobileDef', 'odoExempt', 'truckRecords', 'truckInspection', 'fmcsaCrashes',
      'fmcsaInspections', 'vinTamper', 'nicb',
    ],
    reviewed: '2027-01-02',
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
      "The title in the seller's hand is only part of the story. Here is how to check the records behind it.",
    takeaways: [
      'A title brand from one state can be missing from the paper title of another.',
      'In NMVTIS, the federal title database, a brand stays on record permanently.',
      'Always compare the title status in the report with the paper title.',
    ],
    steps: [
      { name: 'Get the VIN', text: 'Take the 17-character VIN from the car and confirm it matches the title in hand.' },
      { name: 'Run the history report', text: 'Check the title section for salvage, rebuilt, junk, or flood brands in any state.' },
      { name: 'Understand NMVTIS coverage', text: 'The federal NMVTIS database aggregates state title data, which is how a hidden out-of-state brand surfaces.' },
      { name: 'Compare to the physical title', text: 'If the paper title says clean but the report shows a brand elsewhere, you have caught title washing.' },
    ],
    sections: [
      {
        h2: 'What does the title status tell me?',
        body: [
          "Whether a state has put a brand on the title: a note about the car's past, such as salvage, rebuilt, junk, or flood. A title without one is called clean.",
          "Clean doesn't mean never damaged. A brand is added only when the damage was reported and meets the rules of that state. It doesn't mean paid off either: a car can have a clean title and a loan on it.",
        ],
      },
      {
        h2: 'Why can the paper title and the records disagree?',
        body: [
          'Every state writes its own titles, with its own names and thresholds for brands. One state may brand a damaged car as salvage while another does not, and some have no flood brand.',
          "When a car moves, the law of the new state decides what the new title shows, so an old brand can be missing from the paper. It isn't gone. Once a state has branded a title, the brand stays in the NMVTIS record permanently.",
        ],
      },
      {
        h2: "What if the report shows a brand the title doesn't?",
        body: [
          'Trust the record until somebody can explain it. Ask the seller for the papers from the state that applied the brand, and ask your own state motor vehicle agency how it would title the car.',
          "Then ask your insurer, and your lender if you need a loan, whether they accept that brand. Do it before you pay anything. If the seller knew and didn't tell you, that is reason enough to walk away.",
        ],
      },
      {
        h2: 'Does a title check show a loan on the car?',
        body: [
          "Not always. A lien is a lender's claim on the car, and it has to be paid and released before you get a clear title. Liens are not on the Justice Department's list of what an NMVTIS report contains.",
          `In ${statesText(LIEN_LOOKUPS)}, you can see online and for free whether the state has a lien on file. Our lien check links all of them.`,
          "Our report shows lien records from the National Vehicle Service when there are any. A record can be old, and it doesn't say whether the loan is still open. Ask the seller for the lender's lien release before you pay.",
        ],
      },
      {
        h2: "What if the title isn't in the seller's name?",
        body: [
          'Stop there. Selling a car without titling it in your own name first is called title jumping. State title laws generally prohibit it, and you may be unable to register the car.',
          "Watch for an open title too. That is one the owner signed with the buyer's name left blank. Ask the seller to title the car in their own name first, or look for another one.",
        ],
      },
    ],
    resources: [
      { label: 'Salvage title check', href: '/salvage-check' },
      { label: 'Lien check', href: '/lien-check' },
      { label: 'Flood damage check', href: '/flood-damage-check' },
      { label: 'Total loss threshold by state', href: '/total-loss-threshold-by-state' },
      { label: 'VIN inspection by state', href: '/vin-inspection-by-state' },
      { label: 'VIN & title glossary', href: '/glossary' },
    ],
    faq: [
      { q: 'What is title washing?', a: 'Moving a car across state lines and retitling it to drop a brand from the paperwork. A multi-state check via NMVTIS is what exposes it.' },
      { q: 'Is a clean title a guarantee?', a: "No. It means there is no brand on that state's paperwork. A full history report checks whether another state has put one on record." },
      { q: 'How long does a salvage brand stay with a car?', a: 'In NMVTIS, permanently. What the paper title shows depends on the law of the state that issued it, so check the record and not only the paper.' },
      { q: 'Can I check a title for free?', a: "Partly. NICB's VINCheck is free and shows vehicles that participating insurers reported as salvage, or as stolen in the past five years and not recovered. The title brands of the states are in NMVTIS reports, which approved providers offer, usually for a fee." },
    ],
    related: ['read-vin-report', 'check-vin-number', 'read-carfax-report'],
    answer:
      "To check a car's title status, run the VIN through a history check that searches NMVTIS, which collects title brands from state titling agencies and total-loss reports from insurers and salvage yards. Then compare the result with the physical title: a brand in the records that isn't on the paper title can be a sign of title washing.",
    sources: ['nmvtis', 'nmvtisTips', 'nmvtisStates', 'nmvtisProviders', 'nicbTerms', 'usaDmv'],
    reviewed: '2027-01-02',
  },
  {
    slug: 'negotiate-used-car-price',
    title: 'How to Negotiate a Used Car Price',
    description:
      'The best negotiating leverage is documented facts. Learn how to use a valuation, a history report, and an inspection to negotiate a fair used-car price.',
    keyword: 'negotiate used car price',
    category: 'Buying safely',
    readingMinutes: 4,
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
    sections: [
      {
        h2: 'What can I use to ask for a lower price?',
        body: [
          'Things you can put on the table: a title brand, damage on record, mileage readings that don’t fit, worn tires, or a repair quote from the mechanic who inspected the car. Say what you found, what it costs, and what you offer. A number with a reason is harder to wave away.',
          'An open safety recall is not one of them. The maker has to repair it free of charge, for a second or third owner too, so it costs you a visit to the dealer. That duty ends only if the car was first sold more than 15 years before the recall.',
        ],
      },
      {
        h2: 'What belongs in the out-the-door price?',
        body: [
          "Everything you pay to drive away: the car, the dealer's fees, sales tax, title, and registration. Ask for that figure in writing before you talk about a loan.",
          'Then compare loans by APR, term, and total cost, not only by the monthly payment. A longer loan makes the payment smaller and the car more expensive. You can ask a bank or credit union for an offer before you visit the dealer.',
        ],
      },
      {
        h2: 'Which extras can I say no to?',
        body: [
          'A service contract, often sold as an “extended warranty,” is optional and costs extra. The FTC says that it isn’t a warranty and can repeat coverage you already have.',
          'GAP is optional too. It is meant to cover the difference between what you owe and what the insurer pays when the car is stolen or totaled. Insurers and some lenders sell it as well, so compare prices before you take the dealer’s.',
        ],
      },
      {
        h2: 'Should I offer less for a car sold “as is”?',
        body: [
          'Find out what is wrong first, because repairs are your problem after the sale. A dealer’s Buyers Guide has to say whether the car comes with a warranty or is sold as is. State law can limit or ban as-is sales. A private sale is usually as is.',
          'If a dealer promises a repair or new tires to close the deal, have it written on the Buyers Guide. The Guide is part of the contract, and spoken promises are hard to enforce.',
        ],
      },
      {
        h2: 'When should I stop negotiating?',
        body: [
          'When the VIN on the car doesn’t match the title, when the title isn’t in the seller’s name, or when the seller refuses an inspection by a mechanic you choose. No discount makes up for those.',
          'The same goes for anyone who insists on a wire transfer before you have seen the car.',
        ],
      },
    ],
    resources: [
      { label: 'Auto loan calculator', href: '/auto-loan-calculator' },
      { label: 'Depreciation calculator', href: '/depreciation-calculator' },
      { label: 'Recall check by VIN', href: '/recalls' },
      { label: 'Lien check', href: '/lien-check' },
    ],
    faq: [
      { q: 'How does a history report help me negotiate?', a: 'A documented total loss, title brand, or odometer issue is objective leverage. It moves the conversation from opinion to fact and justifies a lower price.' },
      { q: 'Should I negotiate on monthly payments?', a: 'No. Always negotiate the total out-the-door price. Monthly-payment framing can hide a higher price stretched over a longer loan.' },
      { q: 'Can I still negotiate after the inspection?', a: 'Yes, and it is the best time. Make your offer depend on the inspection, then use the written findings to settle the final price.' },
      { q: 'Can I return the car if I paid too much?', a: 'Usually not. There is no general federal right to return a car, and the FTC Cooling-Off Rule does not cover vehicles sold at a dealership. Return policies depend on the contract and on state law.' },
    ],
    related: ['value-used-car', 'check-title-status', 'read-vin-report'],
    answer:
      "To negotiate a used car price, research the market value for the same model, mileage, and condition, set a walk-away number, and use documented problems — a history-report finding or an inspection result — as leverage. Negotiate the total out-the-door price rather than the monthly payment, and be ready to walk away.",
    sources: ['ftcDealer', 'ftcFinance', 'ftcServiceContract', 'cfpbGap', 'buyersGuide', 'buyersGuideContract', 'recallFree', 'coolingOffExempt'],
    reviewed: '2026-12-31',
  },
];

export function getGuide(slug: string): HowToGuide | undefined {
  return HOW_TO_GUIDES.find((g) => g.slug === slug);
}

export function allGuides(): HowToGuide[] {
  return HOW_TO_GUIDES;
}
