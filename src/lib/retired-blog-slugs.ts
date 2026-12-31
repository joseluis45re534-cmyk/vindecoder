// Blog URLs from the retired third-party blog feed that search engines already
// know. They keep a permanent (308) redirect to the closest hand-written page
// so their links and indexing aren't thrown away. A post of our own with the
// same slug always wins (checked first in /blog/[slug]), and the blog runner
// never reuses these slugs.
//
// Four more posts from that feed answer 404 on purpose. They were about driving
// tests, another site's subject, and nothing here replaces them; Google counts
// a redirect to an unrelated page as a soft 404. Search Console lists them
// under "Not found (404)" until Google stops asking (checked 23 Dec 2026):
//   carvinlookup-vs-driving-tests-which-is-better
//   driving-tests-alternatives-exploring-your-options (and the same with -2651)
//   driving-tests-comparison-which-one-is-right
export const RETIRED_BLOG_SLUGS: Record<string, string> = {
  'carvinlookup-vs-clearvin-comprehensive-comparison': '/compare',
  'carvinlookup-vs-autocheck-a-comprehensive': '/compare/carvinlookup-vs-autocheck',
  'autocheck-comparison-autocheck-vs-alternatives': '/autocheck-alternative',
  'free-autocheck-alternative-discover-comprehensive': '/autocheck-alternative',
  'carvinlookup-vs-vinaudit-a-comprehensive': '/compare/carvinlookup-vs-vinaudit',
  'vinaudit-comparison-choosing-the-right-option': '/vinaudit-alternative',
  'vincheckup-comparison-which-service-is-right': '/compare#vincheckup',
  'free-vincheckup-alternative-top-options': '/compare#vincheckup',
  'vehicle-vin-lookup-your-complete-guide-to-vin': '/vin-decoder',
  'carvinlookup-vs-vincheckup-a-comprehensive': '/compare#vincheckup',
  'carvinlookup-vs-vindecoded-which-vin-decoder': '/compare#vindecoded',
  'carvinlookup-vs-vinfreecheck-the-ultimate': '/compare#vinfreecheck',
  'carvinlookup-vs-vininspect-the-ultimate-comparison': '/compare#vininspect',
  'comparing-vehicle-history-services-a-comprehensive': '/compare',
  'vin-search-your-ultimate-guide-to-vehicle': '/vin-check',
  'vincheckup-alternatives-discover-the-best-vehicle': '/compare#vincheckup',
  'car-history-report-by-vin-ultimate-guide': '/vin-check',
  'vehicle-vin-check-everything-you-need-to-know': '/vin-check',
  'vinfreecheck-alternatives-discover-the-best': '/compare#vinfreecheck',
  'vin-check-with-pictures-a-complete-guide': '/vin-check',
  'free-vin-look-up-uncover-vehicle-history-easily': '/vin-check',
  'vehicle-vin-lookup-your-ultimate-guide-to-vin': '/vin-decoder',
  'vindecoded-alternatives-the-best-options': '/compare#vindecoded',
  'vininspect-alternatives-discover-the-best-vehicle': '/compare#vininspect',
  'how-to-interpret-vehicle-history-reports': '/how-to/read-vin-report',
  'vehicle-vin-decoder-unlocking-your-car-s-hidden': '/vin-decoder',
  'decoder-vin-number-your-ultimate-guide-to-vehicle': '/vin-decoder',
  'mazda-vin-decoder-unlocking-your-vehicle-s-secrets': '/vin-check/mazda',
  'vin-decoder-mazda-unlocking-your-vehicle-s-history': '/vin-check/mazda',
  'international-dl-vs-idpglobe-understanding': '/blog/drivers-license-translation-or-idp',
};

// Posts of our own folded into a stronger page (13 Dec 2026). Search Console
// listed them as "Crawled - currently not indexed" next to a page on the same
// search: nine one-state/one-city "most stolen cars" posts that had no local
// ranking to give, and four repeats of another post or a brand page. They are
// unpublished in /admin/blog (kept, not deleted) and their URLs 308 here.
// Publishing one again brings it back, because our own live post wins.
export const MERGED_BLOG_SLUGS: Record<string, string> = {
  'most-frequently-stolen-cars': '/most-stolen-cars',
  'most-stolen-cars-california': '/most-stolen-cars',
  'most-stolen-cars-in-texas': '/most-stolen-cars',
  'most-stolen-cars-new-york': '/most-stolen-cars',
  'most-stolen-cars-in-nyc': '/most-stolen-cars',
  'most-stolen-cars-in-chicago': '/most-stolen-cars',
  'most-stolen-cars-in-philadelphia': '/most-stolen-cars',
  'most-stolen-cars-in-colorado': '/most-stolen-cars',
  'most-stolen-cars-in-michigan': '/most-stolen-cars',
  'how-to-check-for-salvage-title': '/blog/check-salvage-title-free',
  'how-to-check-a-recall-with-vin': '/blog/vin-number-check-recalls',
  'look-up-a-car-by-vin-number-free': '/blog/check-vin-for-free',
  'ford-identification-vin-number': '/vin-check/ford',
};

const has = (map: Record<string, string>, slug: string) => Object.prototype.hasOwnProperty.call(map, slug);

/** Where an old or merged blog URL now lives, if it moved. */
export function blogRedirect(slug: string): string | undefined {
  if (has(RETIRED_BLOG_SLUGS, slug)) return RETIRED_BLOG_SLUGS[slug];
  if (has(MERGED_BLOG_SLUGS, slug)) return MERGED_BLOG_SLUGS[slug];
  return undefined;
}

/** Slugs the blog runner must never give a new post. */
export const isRetiredBlogSlug = (slug: string) => blogRedirect(slug) !== undefined;
