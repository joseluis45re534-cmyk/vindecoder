// The articles and lists that the home page (home/Guides.tsx) and the footer of every page (SiteChrome.tsx) link to.
//
// These two pages are visited most, by people and by search engines, so what they link to gets found first. The links
// are written into static pages: nothing checks whether a post is live. Take a post off these lists before you unpublish
// it. The labels say what the page answers, and each page has one name here and there.

export interface GuideLink {
  href: string;
  label: string;
}

const G = {
  inspection: { href: '/blog/pre-purchase-inspection', label: 'Pre-purchase inspection' },
  checklist: { href: '/blog/used-car-inspection-checklist', label: 'Used car inspection checklist' },
  findVin: { href: '/blog/where-to-find-car-vin-number', label: 'Where to find the VIN' },
  readVin: { href: '/blog/vin-code-decoding-how-to-read-every-part-of-a-vin', label: 'How to read a VIN' },
  titles: { href: '/blog/types-of-car-titles', label: 'Types of car titles' },
  salvageOrRebuilt: { href: '/blog/reconstructed-vs-rebuilt-vs-salvage-title', label: 'Salvage vs. rebuilt title' },
  years: { href: '/years-to-avoid', label: 'Car years to avoid' },
  mileage: { href: '/average-car-mileage', label: 'Average car mileage' },
} satisfies Record<string, GuideLink>;

/** On the home page, by the question a buyer has. */
export const HOME_GUIDES: { title: string; links: GuideLink[] }[] = [
  {
    title: 'Before you buy',
    links: [
      G.inspection,
      G.checklist,
      { href: '/blog/questions-to-ask-when-buying-a-used-car', label: 'Questions to ask the seller' },
      { href: '/blog/how-to-buy-a-car-from-a-private-seller', label: 'Buying from a private seller' },
      { href: '/blog/how-much-mileage-is-too-much-for-a-used-car', label: 'How much mileage is too much?' },
    ],
  },
  {
    title: 'The title',
    links: [
      G.titles,
      { href: '/blog/is-a-rebuilt-title-bad', label: 'Is a rebuilt title bad?' },
      G.salvageOrRebuilt,
      { href: '/blog/how-to-buy-a-car-with-a-lien', label: 'Buying a car with a lien' },
      { href: '/blog/how-to-sign-over-a-car-title', label: 'How to sign over a title' },
    ],
  },
  {
    title: 'The VIN',
    links: [
      G.findVin,
      G.readVin,
      { href: '/blog/check-vin-for-free', label: 'What you can check for free' },
      { href: '/blog/vin-on-title-does-not-match-car', label: 'When the VIN and the title differ' },
      { href: '/vin-inspection-by-state', label: 'VIN inspection by state' },
      { href: '/semi-truck-vin-check', label: 'Semi truck VIN check' },
    ],
  },
  {
    title: 'Models and damage',
    links: [
      G.years,
      G.mileage,
      { href: '/most-recalled-cars', label: 'Most recalled cars' },
      { href: '/worst-cars-to-buy', label: 'Red flags on a used car' },
      { href: '/most-flooded-cars', label: 'Flood-damaged cars' },
      { href: '/total-loss-threshold-by-state', label: 'Total loss rules by state' },
    ],
  },
];

/** In the footer's "Guides", next to the hubs. */
export const FOOTER_GUIDES: readonly GuideLink[] = [
  G.inspection,
  G.checklist,
  G.findVin,
  G.readVin,
  { href: '/how-to/read-vin-report', label: 'How to read a history report' },
  G.titles,
  G.salvageOrRebuilt,
  G.years,
  G.mileage,
];

/** The posts among them. */
export const KEY_POSTS: ReadonlySet<string> = new Set(
  [...HOME_GUIDES.flatMap((g) => g.links), ...FOOTER_GUIDES].flatMap(({ href }) => (href.startsWith('/blog/') ? [href.slice(6)] : [])),
);
