// Blog URLs from the retired third-party blog feed that search engines already
// know. They keep a permanent (308) redirect to the closest hand-written page
// so their links and indexing aren't thrown away. A post of our own with the
// same slug always wins (checked first in /blog/[slug]), and the blog runner
// never reuses these slugs.
export const RETIRED_BLOG_SLUGS: Record<string, string> = {
  'carvinlookup-vs-clearvin-comprehensive-comparison': '/compare',
  'carvinlookup-vs-autocheck-a-comprehensive': '/compare/carvinlookup-vs-autocheck',
  'autocheck-comparison-autocheck-vs-alternatives': '/autocheck-alternative',
  'free-autocheck-alternative-discover-comprehensive': '/autocheck-alternative',
  'carvinlookup-vs-vinaudit-a-comprehensive': '/compare/carvinlookup-vs-vinaudit',
  'vinaudit-comparison-choosing-the-right-option': '/vinaudit-alternative',
  'vincheckup-comparison-which-service-is-right': '/compare',
  'free-vincheckup-alternative-top-options': '/compare',
  'vehicle-vin-lookup-your-complete-guide-to-vin': '/vin-decoder',
  'carvinlookup-vs-vincheckup-a-comprehensive': '/compare',
  'carvinlookup-vs-vindecoded-which-vin-decoder': '/compare',
  'carvinlookup-vs-vinfreecheck-the-ultimate': '/compare',
  'carvinlookup-vs-vininspect-the-ultimate-comparison': '/compare',
  'comparing-vehicle-history-services-a-comprehensive': '/compare',
  'vin-search-your-ultimate-guide-to-vehicle': '/vin-check',
  'vincheckup-alternatives-discover-the-best-vehicle': '/compare',
  'car-history-report-by-vin-ultimate-guide': '/vin-check',
  'vehicle-vin-check-everything-you-need-to-know': '/vin-check',
  'vinfreecheck-alternatives-discover-the-best': '/compare',
  'vin-check-with-pictures-a-complete-guide': '/vin-check',
  'free-vin-look-up-uncover-vehicle-history-easily': '/vin-check',
  'vehicle-vin-lookup-your-ultimate-guide-to-vin': '/vin-decoder',
  'vindecoded-alternatives-the-best-options': '/compare',
  'vininspect-alternatives-discover-the-best-vehicle': '/compare',
  'how-to-interpret-vehicle-history-reports': '/how-to/read-vin-report',
  'vehicle-vin-decoder-unlocking-your-car-s-hidden': '/vin-decoder',
  'decoder-vin-number-your-ultimate-guide-to-vehicle': '/vin-decoder',
  'mazda-vin-decoder-unlocking-your-vehicle-s-secrets': '/vin-check/mazda',
  'vin-decoder-mazda-unlocking-your-vehicle-s-history': '/vin-check/mazda',
};

export const isRetiredBlogSlug = (slug: string) => Object.prototype.hasOwnProperty.call(RETIRED_BLOG_SLUGS, slug);
