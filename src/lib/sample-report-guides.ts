// What each sample report (src/lib/sample-reports.ts) teaches a buyer, rendered
// server-side under the sample's example data on /report/[vin]. The four samples
// share one template, so without this Search Console filed them as "Duplicate
// without user-selected canonical" (Dec 2026, ~75% of their text was the same).
// Each guide explains its own scenario — clean history, theft record, salvage
// title, lien on record plus recall campaigns — using only facts verified on the
// cited page (the same ones the blog writer may use, src/lib/article-facts.ts).
// Kept out of SampleReport so the client report view isn't sent this text.

import type { SRC } from '@/lib/sources';

export interface SampleGuide {
  /** Meta description, ≤160 chars. */
  metaDescription: string;
  h2: string;
  paragraphs: string[];
  links: { href: string; label: string }[];
  sources: (keyof typeof SRC)[];
}

export const SAMPLE_GUIDES: Record<string, SampleGuide> = {
  // 2021 Toyota Camry — clean history
  '4T1G11AK5MU546321': {
    metaDescription:
      'Sample report for a 2021 Toyota Camry with a clean history: what a clean result does and does not prove, and what to check before you buy.',
    h2: "What a clean report does — and doesn't — tell you",
    paragraphs: [
      'This sample shows the best case: no title brand, no damage on record, no theft record, no lien, and five odometer readings that rise over time. That means none of the sources behind the report recorded a problem for this VIN — not that no problem ever happened.',
      "Records can be missing. Our reports don't include police or body-shop accident reports, so a crash that was repaired without a total loss may leave no trace in them. The Justice Department's NMVTIS program also notes that not every event is reported and that reports arrive with a delay, and a title-history report doesn't list repairs or routine maintenance.",
      'So a clean result is where checking starts. The FTC says a history report is no substitute for a paid inspection by an independent mechanic, the Justice Department\'s buying tips add a test drive on hills, highways and in stop-and-go traffic, and NHTSA advises comparing the odometer with the title, the service records, and the wear on the pedals and tires.',
      'This sample has no salvage-auction listing either. One that names damage would be a warning, even on a car with a clean title.',
    ],
    links: [
      { href: '/how-to/read-vin-report', label: 'How to read a vehicle history report' },
      { href: '/odometer-check', label: 'Odometer check' },
      { href: '/recalls', label: 'Recall check' },
    ],
    sources: ['nmvtis', 'ftcDealer', 'nhtsaOdometer'],
  },

  // 2019 Subaru WRX — theft record
  JF1VA2M62K980015S: {
    metaDescription:
      'Sample report for a 2019 Subaru WRX with a theft record: what it means, how to confirm it with NICB VINCheck, and how to spot a cloned VIN.',
    h2: 'What to do when a report shows a theft record',
    paragraphs: [
      "In this sample one line stands out: a theft record for this VIN is still marked active. That is a warning, not proof, because records can be out of date. But a clean title doesn't cancel the theft record, so stop before any money changes hands.",
      "Run the free NICB VINCheck next. It covers vehicles that participating insurers reported stolen in the past five years and that weren't recovered, plus vehicles they reported as salvage. NICB says it isn't complete and that it doesn't verify the data, so a clean VINCheck result doesn't clear the car either.",
      "Then match the VIN on the dashboard, the driver-side door jamb, and the title, and check the seller's photo ID against the name on the title. Federal rules bar two vehicles from sharing a VIN for 60 years starting with model year 1980, so two cars showing one VIN means an error or a clone. NICB warns that a cloned car, once discovered, is confiscated and returned to its owner or the insurer that paid the claim — the buyer loses it.",
      "If anything doesn't match, walk away and report the car to local police.",
    ],
    links: [
      { href: '/stolen-vehicle-check', label: 'Stolen vehicle check' },
      { href: '/most-stolen-cars', label: 'Most stolen cars in the U.S.' },
    ],
    sources: ['nicb', 'nicbTerms', 'nicbBuying', 'vinPlacement'],
  },

  // 2015 Chevrolet Malibu — salvage title
  '1G1ZE5ST5FF21984W': {
    metaDescription:
      'Sample report for a 2015 Chevrolet Malibu with a salvage title: how a total loss, front-end damage, and a salvage-auction sale show up, and what they mean.',
    h2: 'Reading a salvage title report',
    paragraphs: [
      'This sample shows the pattern buyers most need to catch: an insurer declared the car a total loss, it was sold through a salvage auction, and its title was branded salvage. The auction listing is where the front-end damage is named; the total loss and the title brand tell the same story from two other sources.',
      "A brand follows the car. Once a state brands a title, the brand stays in the car's NMVTIS record permanently, so retitling the car in another state doesn't erase it there. Each state has its own laws, thresholds, and names for brands, so the same damage can be branded differently from one state to the next.",
      'A salvage car isn\'t automatically a bad buy, but its value, the repairs it needs, and what it takes to put it back on the road all change. Your state motor vehicle agency sets those rules. Before buying, have a mechanic you choose inspect it independently, and ask the seller for the repair records.',
    ],
    links: [
      { href: '/salvage-check', label: 'Salvage title check' },
      { href: '/auctions', label: 'Salvage auctions explained' },
      { href: '/glossary', label: 'Title brands defined' },
    ],
    sources: ['nmvtis', 'usaDmv', 'ftcDealer'],
  },

  // 2023 Ford F-150 — lien on record + recall campaigns
  '1FTFW1ED5PFA1234F': {
    metaDescription:
      'Sample report for a 2023 Ford F-150 with a lien on record and recall campaigns: what each finding means and what to sort out before you pay.',
    h2: 'A lien on record and recall campaigns: what they mean for a buyer',
    paragraphs: [
      "This sample has a clean title and no damage on record, but two findings change how you buy it. First, a lien is on record. A lien is a lender's claim on the vehicle: the loan has to be paid and the lien released before the buyer gets clear title, and a seller can owe more than the car is worth. The record usually has a date, and it names the lender when known. It doesn't say whether the loan has been paid off since, so treat the lien as open until you have proof.",
      "Don't pay until the lender's release is in writing. Every seller normally warrants good title free of liens the buyer doesn't know about, unless that is clearly excluded, but recovering money after the fact is far harder than checking first. How the payoff and the title transfer work differs by state, so ask your state motor vehicle agency.",
      'Second, the report lists NHTSA\'s recall campaigns for the 2023 F-150. A campaign is filed for certain model years, and not necessarily for every truck built in them, so the list doesn\'t say whether this truck is affected or already repaired. The manufacturer must fix a safety recall free of charge, whoever owns the car now, unless the first buyer bought it more than 15 calendar years before the recall notice. Dealers may not deliver a new vehicle with an unrepaired recall, but no federal law generally stops a used one from being sold with an open recall, so look it up yourself: NHTSA\'s recall search by VIN is free and shows the recalls that haven\'t been repaired.',
    ],
    links: [
      { href: '/lien-check', label: 'Lien check' },
      { href: '/recalls', label: 'Recall check' },
      { href: '/vin-check/ford/f-150', label: 'Ford F-150: NHTSA recalls and complaints' },
    ],
    sources: ['uccTitle', 'usaDmv', 'recallFree', 'nhtsaRecalls'],
  },
};

export function getSampleGuide(vin: string): SampleGuide | undefined {
  return Object.prototype.hasOwnProperty.call(SAMPLE_GUIDES, vin) ? SAMPLE_GUIDES[vin] : undefined;
}
