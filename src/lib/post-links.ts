// Which blog posts our other pages point to, best match first.
//
// RelatedPosts.tsx looks the posts up in D1 and shows the ones that are live,
// so a post that is still on the calendar can be listed here: its link
// appears on the day it goes public. Links from these long-standing pages are
// how search engines find a new post. A post no list names gets its page by the
// words in its address (PAGE_BY_WORDS below), so the posts the automation writes
// need no entry; a hand-picked one is still the better match.
// The post links back to the guides and lists it stands on (pagesForPost below).

export const POSTS_FOR_PAGE: Record<string, readonly string[]> = {
  // Checks
  '/salvage-check': [
    'types-of-car-titles', 'reconstructed-vs-rebuilt-vs-salvage-title', 'is-a-rebuilt-title-bad', 'clean-title',
    'rebuilt-salvage-title-insurance', 'can-you-drive-a-car-with-a-salvage-title', 'how-to-get-a-rebuilt-title',
    'junk-title-vs-salvage-title', 'check-salvage-title-free', 'rebuilt-title-what-it-means-and-what-to-check',
  ],
  '/flood-damage-check': ['title-washing', 'used-car-inspection-checklist', 'clean-title', 'pre-purchase-inspection'],
  '/lien-check': [
    'how-to-buy-a-car-with-a-lien', 'how-to-sell-a-car-with-a-loan', 'lien-release-letter', 'registered-owner-vs-legal-owner',
    'electronic-car-title', 'trading-in-a-car-you-still-owe-money-on', 'negative-equity-on-a-car',
  ],
  '/accident-check': [
    'should-i-buy-a-car-with-an-accident-history', 'what-happens-when-your-car-is-totaled', 'is-a-car-totaled-if-airbags-deploy',
    'frame-damage-on-a-car', 'how-to-tell-if-a-car-has-been-repainted',
    'how-long-does-it-take-for-an-accident-to-show-on-a-vehicle-history',
  ],
  '/stolen-vehicle-check': [
    'what-happens-if-you-buy-a-stolen-car', 'what-is-vin-cloning', 'how-to-tell-if-a-vin-has-been-tampered-with',
    'theft-recovery-title', 'vin-on-title-does-not-match-car', 'what-to-do-if-your-car-is-stolen', 'vin-number-check-nicb',
  ],
  '/odometer-check': [
    'how-much-mileage-is-too-much-for-a-used-car', 'odometer-disclosure-statement', 'not-actual-mileage-title',
    'bought-a-car-with-a-rolled-back-odometer',
  ],
  '/recalls': ['vin-number-check-recalls', 'pre-purchase-inspection', 'buying-a-used-electric-car'],
  '/license-plate-lookup': [
    'where-to-find-car-vin-number', 'is-it-safe-to-give-out-your-vin-number', 'car-title-vs-registration',
    'registered-owner-vs-legal-owner',
  ],
  '/window-sticker': ['how-to-find-trim-level-by-vin', 'vin-decoder-paint-code', 'mopar-vin-decoder', 'matching-numbers-car-meaning'],
  '/vin-decoder': [
    'vin-code-decoding-how-to-read-every-part-of-a-vin', 'how-to-find-trim-level-by-vin', 'where-to-find-car-vin-number',
    'classic-car-vin-lookup-before-1981', 'trailer-vin-number-location', 'rv-vin-check', 'matching-numbers-car-meaning',
    'mopar-vin-decoder', 'vin-decoder-paint-code', 'freightliner-vin-breakdown',
  ],

  // How-to guides
  '/how-to/check-vin-number': [
    'where-to-find-car-vin-number', 'check-vin-for-free', 'vin-on-title-does-not-match-car', 'is-it-safe-to-give-out-your-vin-number',
    'trailer-vin-number-location', 'rv-vin-check',
  ],
  '/how-to/read-vin-report': [
    'clean-title', 'should-i-buy-a-car-with-an-accident-history', 'how-to-correct-a-vehicle-history-report',
    'how-long-does-it-take-for-an-accident-to-show-on-a-vehicle-history',
  ],
  '/how-to/decode-wmi': [
    'vin-code-decoding-how-to-read-every-part-of-a-vin', 'how-to-find-trim-level-by-vin', 'classic-car-vin-lookup-before-1981',
    'freightliner-vin-breakdown', 'mopar-vin-decoder',
  ],
  '/how-to/value-used-car': [
    'how-much-mileage-is-too-much-for-a-used-car', 'is-a-rebuilt-title-bad', 'what-is-a-doc-fee', 'negative-equity-on-a-car',
    'trading-in-a-car-you-still-owe-money-on',
  ],
  '/how-to/avoid-curbstoner': [
    'title-jumping', 'how-to-buy-a-car-from-a-private-seller', 'facebook-marketplace-car-scams', 'safest-way-to-pay-for-a-used-car',
  ],
  '/how-to/read-carfax-report': ['clean-title', 'how-to-correct-a-vehicle-history-report', 'vehicle-history-report-scam'],
  '/how-to/find-motorcycle-vin': [
    'how-to-check-a-motorcycle-vin', 'decode-harley-vin-number', 'decode-yamaha-vin-number', 'kawasaki-vin-decoder',
    'how-to-check-a-dirt-bike-vin', 'atv-vin-number', 'polaris-vin-lookup', 'can-am-vin-decoder',
  ],
  '/how-to/semi-truck-vin': ['freightliner-vin-breakdown', 'peterbilt-vin-number', 'trailer-vin-number-location'],
  '/semi-truck-vin-check': ['freightliner-vin-breakdown', 'peterbilt-vin-number', 'trailer-vin-number-location', 'pre-purchase-inspection'],
  '/how-to/check-title-status': [
    'types-of-car-titles', 'branded-title-mean', 'what-is-a-bonded-title', 'electronic-car-title',
    'is-the-title-number-the-same-as-the-vin', 'names-on-car-title-and-vs-or', 'how-to-fix-a-mistake-on-a-car-title',
    'buying-a-car-without-a-title', 'can-you-sell-a-car-without-a-title', 'how-to-replace-a-lost-car-title', 'not-actual-mileage-title',
    'registered-owner-vs-legal-owner',
  ],
  '/average-car-mileage': [
    'how-much-mileage-is-too-much-for-a-used-car', 'bought-a-car-with-a-rolled-back-odometer', 'not-actual-mileage-title',
    'used-car-inspection-checklist', 'questions-to-ask-when-buying-a-used-car',
  ],
  '/vin-inspection-by-state': [
    'what-is-vin-verification', 'vin-on-title-does-not-match-car', 'where-to-find-car-vin-number', 'how-to-sign-over-a-car-title',
    'buying-a-car-without-a-title', 'what-is-a-bonded-title', 'how-to-get-a-rebuilt-title', 'how-to-tell-if-a-vin-has-been-tampered-with',
  ],
  '/how-to/negotiate-used-car-price': [
    'pre-purchase-inspection', 'questions-to-ask-when-buying-a-used-car', 'what-is-a-doc-fee', 'bill-of-sale-for-a-car',
  ],

  // Comparisons
  '/compare': [
    'check-vin-for-free', 'vin-number-check-nicb', 'vehicle-history-report-scam',
    'how-long-does-it-take-for-an-accident-to-show-on-a-vehicle-history', 'how-to-correct-a-vehicle-history-report',
    'check-salvage-title-free',
  ],

  // Hubs: posts of every kind, so read-next.ts leaves these lists out. Put a post on the list of its own subject too.
  '/vin-check': [
    'where-to-find-car-vin-number', 'vin-code-decoding-how-to-read-every-part-of-a-vin', 'check-vin-for-free',
    'vin-on-title-does-not-match-car', 'vin-number-check-recalls', 'is-it-safe-to-give-out-your-vin-number',
    'how-to-find-trim-level-by-vin', 'what-is-vin-verification',
  ],
  '/how-to': [
    'how-to-buy-a-car-from-a-private-seller', 'used-car-inspection-checklist', 'how-to-buy-a-car-with-a-lien',
    'how-to-sell-a-car-with-a-loan', 'how-to-sign-over-a-car-title', 'how-to-replace-a-lost-car-title',
    'how-to-fix-a-mistake-on-a-car-title', 'how-to-get-a-rebuilt-title', 'how-to-correct-a-vehicle-history-report',
    'how-to-tell-if-a-car-has-been-repainted', 'how-to-tell-if-a-vin-has-been-tampered-with', 'how-to-check-a-motorcycle-vin',
  ],
  '/problems': [
    'pre-purchase-inspection', 'questions-to-ask-when-buying-a-used-car', 'frame-damage-on-a-car', 'title-washing',
    'what-is-vin-cloning', 'bought-a-car-with-a-rolled-back-odometer', 'facebook-marketplace-car-scams', 'as-is-used-car',
    'can-you-return-a-used-car', 'lemon-law-buyback-title',
  ],

  // Problem pages, glossary, auctions
  '/most-totaled-cars': [
    'what-happens-when-your-car-is-totaled', 'is-a-car-totaled-if-airbags-deploy', 'who-gets-the-insurance-check-when-a-car-is-totaled',
    'can-you-keep-a-totaled-car', 'junk-title-vs-salvage-title', 'can-you-drive-a-car-with-a-salvage-title',
    'reconstructed-vs-rebuilt-vs-salvage-title', 'rebuilt-title-what-it-means-and-what-to-check',
  ],
  '/total-loss-threshold-by-state': [
    'what-happens-when-your-car-is-totaled', 'is-a-car-totaled-if-airbags-deploy', 'can-you-keep-a-totaled-car',
    'junk-title-vs-salvage-title', 'types-of-car-titles', 'branded-title-mean', 'title-washing', 'how-to-get-a-rebuilt-title',
  ],
  '/most-flooded-cars': [
    'title-washing', 'clean-title', 'branded-title-mean', 'used-car-inspection-checklist', 'buying-a-used-electric-car',
    'types-of-car-titles',
  ],
  '/most-stolen-cars': [
    'what-to-do-if-your-car-is-stolen', 'what-happens-if-you-buy-a-stolen-car', 'theft-recovery-title', 'vin-etching', 'what-is-vin-cloning',
  ],
  '/most-recalled-cars': [
    'vin-number-check-recalls', 'pre-purchase-inspection', 'questions-to-ask-when-buying-a-used-car', 'used-car-inspection-checklist',
    'buying-a-used-electric-car',
  ],
  '/worst-cars-to-buy': [
    'pre-purchase-inspection', 'used-car-inspection-checklist', 'questions-to-ask-when-buying-a-used-car',
    'bought-a-car-with-a-rolled-back-odometer', 'how-to-tell-if-a-vin-has-been-tampered-with', 'how-to-buy-a-car-with-a-lien',
    'how-to-tell-if-a-car-has-been-repainted', 'frame-damage-on-a-car', 'as-is-used-car', 'can-you-return-a-used-car',
    'lemon-law-buyback-title',
  ],
  // Calculators
  '/auto-loan-calculator': [
    'negative-equity-on-a-car', 'trading-in-a-car-you-still-owe-money-on', 'what-is-a-doc-fee', 'how-to-sell-a-car-with-a-loan',
  ],
  '/lease-calculator': ['what-is-a-doc-fee', 'registered-owner-vs-legal-owner'],
  '/depreciation-calculator': [
    'negative-equity-on-a-car', 'how-much-mileage-is-too-much-for-a-used-car', 'is-a-rebuilt-title-bad',
    'should-i-buy-a-car-with-an-accident-history',
  ],
  '/glossary': [
    'types-of-car-titles', 'how-to-sign-over-a-car-title', 'title-jumping', 'car-title-vs-registration',
    'what-is-a-bonded-title', 'odometer-disclosure-statement', 'how-to-replace-a-lost-car-title',
    'can-you-sell-a-car-without-a-title', 'lien-release-letter', 'matching-numbers-car-meaning',
  ],
  '/auctions': [
    'buying-a-car-at-an-auto-auction', 'is-a-rebuilt-title-bad', 'rebuilt-salvage-title-insurance', 'how-to-get-a-rebuilt-title',
    'junk-title-vs-salvage-title',
  ],
};

/** The page for a post that no list above names, by the words in its address. First match wins; no match, no page. */
const PAGE_BY_WORDS: readonly [slug: RegExp, path: string][] = [
  [/motorcycle|harley|yamaha|kawasaki|suzuki|ducati|dirt-bike|\batv\b|polaris|can-am|scooter/, '/how-to/find-motorcycle-vin'],
  [/freightliner|peterbilt|kenworth|\bmack\b|western-star|\bhino\b|semi-truck|big-rig/, '/how-to/semi-truck-vin'],
  [/recall/, '/recalls'],
  [/stolen|theft|cloned|cloning|tampered|etching/, '/stolen-vehicle-check'],
  [/odometer|mileage|rollback/, '/odometer-check'],
  [/\blien|\bloan|\bowe\b|equity|legal-owner|repossess/, '/lien-check'],
  [/flood|water-damage|washing/, '/flood-damage-check'],
  [/auction|copart|iaai/, '/auctions'],
  [/totaled|total-loss/, '/most-totaled-cars'],
  [/salvage|rebuilt|\bjunk\b/, '/salvage-check'],
  [/accident|crash|collision|frame|airbag|air-bag|repainted/, '/accident-check'],
  [/title/, '/how-to/check-title-status'],
  [/scam|private-seller|marketplace|craigslist|curbston/, '/how-to/avoid-curbstoner'],
  [/history-report/, '/how-to/read-vin-report'],
  [/negotiat|\bfees?\b|price/, '/how-to/negotiate-used-car-price'],
  [/worth|\bvalue\b/, '/how-to/value-used-car'],
  [/\bvin\b|decod|\btrim\b/, '/vin-decoder'],
  [/buy|used-car|inspect|dealer|test-drive|lemon|warranty/, '/worst-cars-to-buy'],
];

const listed = new Set(Object.values(POSTS_FOR_PAGE).flat());

/** The page an unlisted post belongs on; undefined for a listed one. */
export const pageByWords = (slug: string): string | undefined =>
  listed.has(slug) ? undefined : PAGE_BY_WORDS.find(([words]) => words.test(slug))?.[1];

/** The pages that point to a post, so that the post can link back to them. */
export const pagesForPost = (slug: string): string[] =>
  listed.has(slug) ? Object.keys(POSTS_FOR_PAGE).filter((path) => POSTS_FOR_PAGE[path].includes(slug)) : [pageByWords(slug) ?? []].flat();
