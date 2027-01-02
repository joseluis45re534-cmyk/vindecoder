// JSON-LD builders — one source of truth for the site's structured data so
// agents and search engines extract correct, current facts. Pure functions
// returning plain objects; render them with <JsonLd data={...} />.

import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, SUPPORT_EMAIL, SUPPORT_PHONE, SITE_ADDRESS, SOCIAL_PROFILES } from '@/lib/site';
import { formatPrice, PACK_NOTE, planName, PLANS } from '@/lib/pricing';

type Json = Record<string, unknown>;

const ORG_ID = `${SITE_URL}/#organization`;

/** One Offer per plan, so agents read what a payment buys and whether it repeats. */
function reportOffers(): Json[] {
  return PLANS.map((p) => {
    const price = (p.cents / 100).toFixed(2);
    return {
      '@type': 'Offer',
      name: planName(p),
      price,
      priceCurrency: 'USD',
      description: p.monthly ? `${formatPrice(p.cents)} every month until cancelled. ${PACK_NOTE}` : `One-time payment. ${PACK_NOTE}`,
      ...(p.monthly && {
        priceSpecification: {
          '@type': 'UnitPriceSpecification',
          price,
          priceCurrency: 'USD',
          unitCode: 'MON',
          referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'MON' },
        },
      }),
      availability: 'https://schema.org/InStock',
      url: `${SITE_URL}/pricing`,
    };
  });
}

export function organizationLd(): Json {
  return {
    '@type': 'Organization',
    '@id': ORG_ID,
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    logo: { '@type': 'ImageObject', url: `${SITE_URL}/icon-512.png` },
    areaServed: { '@type': 'Country', name: 'United States' },
    email: SUPPORT_EMAIL,
    ...(SUPPORT_PHONE ? { telephone: SUPPORT_PHONE } : {}),
    // Entity signals for Google + AI engines — real profiles only (site.ts).
    ...(SOCIAL_PROFILES.length ? { sameAs: SOCIAL_PROFILES } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: `${SITE_ADDRESS.line1}${SITE_ADDRESS.line2 ? `, ${SITE_ADDRESS.line2}` : ''}`,
      addressLocality: SITE_ADDRESS.city,
      addressRegion: SITE_ADDRESS.region,
      postalCode: SITE_ADDRESS.postalCode,
      addressCountry: SITE_ADDRESS.country,
    },
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: SUPPORT_EMAIL,
      areaServed: 'US',
      availableLanguage: 'English',
      ...(SUPPORT_PHONE ? { telephone: SUPPORT_PHONE } : {}),
    },
  };
}

export function websiteLd(): Json {
  return {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: SITE_URL,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    publisher: { '@id': ORG_ID },
    inLanguage: 'en-US',
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/report/{vin}` },
      'query-input': 'required name=vin',
    },
  };
}

export function serviceLd(): Json {
  return {
    '@type': 'Service',
    '@id': `${SITE_URL}/#service`,
    name: 'Vehicle History Report',
    serviceType: 'VIN check and vehicle history report',
    provider: { '@id': ORG_ID },
    areaServed: { '@type': 'Country', name: 'United States' },
    description:
      'U.S. vehicle history reports covering title brands, salvage and flood records, a theft check, lien records, and odometer readings.',
    offers: reportOffers(),
  };
}

/** Site-wide identity graph (Organization + WebSite + Service). */
export function siteGraphLd(): Json {
  return {
    '@context': 'https://schema.org',
    '@graph': [organizationLd(), websiteLd(), serviceLd()],
  };
}

export function faqPageLd(items: { q: string; a: string }[]): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}

export function vinCheckHowToLd(): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'How to run a VIN check on CarVinLookup',
    description:
      'Check a used vehicle’s history in three steps using its 17-character VIN.',
    step: [
      {
        '@type': 'HowToStep',
        position: 1,
        name: 'Enter the VIN',
        text: 'Enter the 17-character VIN — it is on the windshield, the driver-side door jamb, and the title or registration.',
        url: `${SITE_URL}/#vin-search`,
      },
      {
        '@type': 'HowToStep',
        position: 2,
        name: 'Review the free preview',
        text: 'Confirm the vehicle’s identity — year, make, model — in the free preview.',
        url: `${SITE_URL}/#vin-search`,
      },
      {
        '@type': 'HowToStep',
        position: 3,
        name: 'Unlock the full report',
        text: 'Unlock the full history report — NMVTIS title data plus theft, lien, and odometer records.',
        url: `${SITE_URL}/#vin-search`,
      },
    ],
  };
}

/**
 * Generic HowTo builder for the /how-to/[slug] guides. Steps feed the visible
 * ordered list and this schema from the same source (src/lib/how-to.ts).
 */
export function howToLd(input: {
  name: string;
  description: string;
  url: string;
  steps: { name: string; text: string }[];
  totalTime?: string;
}): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: input.name,
    description: input.description,
    ...(input.totalTime ? { totalTime: input.totalTime } : {}),
    step: input.steps.map((s, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      name: s.name,
      text: s.text,
      url: input.url,
    })),
  };
}

/**
 * Schema for a curated SAMPLE report page (src/lib/sample-reports.ts). Uses
 * CreativeWork, not Product/Vehicle, and the description explicitly says
 * "illustrative example" — this must never read as a real individual vehicle
 * record, and must never carry AggregateRating/Review.
 */
export function sampleReportLd(sample: { vin: string; title: string; url: string }): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: `Sample vehicle history report — ${sample.title}`,
    description: `An illustrative example vehicle history report for a ${sample.title}, showing the kind of title, damage, odometer, theft, lien, and recall data a real CarVinLookup report covers. Not a record of an actual vehicle.`,
    url: sample.url,
    isPartOf: { '@id': `${SITE_URL}/#website` },
    about: { '@id': `${SITE_URL}/#service` },
    audience: { '@type': 'Audience', audienceType: 'Used car buyers' },
  };
}

export function breadcrumbLd(items: { name: string; url: string }[]): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: it.url,
    })),
  };
}

/** Breadcrumbs of a page right under the home page: "Home > name". */
export const topLevelBreadcrumbLd = (name: string, path: string): Json =>
  breadcrumbLd([{ name: 'Home', url: SITE_URL }, { name, url: `${SITE_URL}${path}` }]);

/** An ordered list of pages, such as the models on /most-recalled-cars, highest first. */
export function itemListLd(input: { name: string; items: { name: string; url: string }[] }): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: input.name,
    itemListOrder: 'https://schema.org/ItemListOrderDescending',
    numberOfItems: input.items.length,
    itemListElement: input.items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: it.url })),
  };
}

/**
 * A table of ours that people can download (Google's Dataset Search reads this). `basedOn`: the sources it was counted
 * from. No licence is named: choosing one is the owner's decision.
 */
export function datasetLd(input: {
  name: string;
  /** 50 to 5,000 characters. */
  description: string;
  /** The page that explains the table. */
  url: string;
  /** Address of the CSV file. */
  file: string;
  /** First and last model year, as "2010/2024", or the days the counts are from. */
  years: string;
  /** When the figures are about one state only. */
  where?: string;
  columns: string[];
  basedOn: string[];
  modified: string;
}): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': `${input.url}#dataset`,
    name: input.name,
    description: input.description,
    url: input.url,
    creator: { '@id': ORG_ID },
    isBasedOn: input.basedOn,
    temporalCoverage: input.years,
    spatialCoverage: input.where ?? 'United States',
    variableMeasured: input.columns,
    isAccessibleForFree: true,
    dateModified: input.modified,
    distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: input.file }],
  };
}

/** A free tool on a page of ours. `category`: one of the types Google lists for software apps. */
export function webApplicationLd(input: {
  name: string;
  url: string;
  category: 'FinanceApplication' | 'ReferenceApplication';
  modified: string;
}): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: input.name,
    url: input.url,
    applicationCategory: input.category,
    operatingSystem: 'Web',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    dateModified: input.modified,
    isPartOf: { '@id': `${SITE_URL}/#website` },
  };
}

/** BlogPosting for one of our own blog posts. Author and publisher are the Organization (no invented people). */
export function blogPostingLd(post: {
  slug: string;
  title: string;
  description: string;
  publishedAt: string;
  updatedAt: string;
  image?: string | null;
  keyword?: string | null;
}): Json {
  const url = `${SITE_URL}/blog/${post.slug}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    headline: post.title,
    description: post.description,
    url,
    mainEntityOfPage: url,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: { '@id': ORG_ID },
    publisher: { '@id': ORG_ID },
    isPartOf: { '@id': `${SITE_URL}/#website` },
    inLanguage: 'en-US',
    ...(post.image ? { image: post.image } : {}),
    ...(post.keyword ? { keywords: post.keyword } : {}),
  };
}

/** DefinedTermSet + DefinedTerm for /glossary — one citable definition per term, each with its own address. */
export function definedTermSetLd(terms: { term: string; definition: string; id: string }[]): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    '@id': `${SITE_URL}/glossary#glossary`,
    name: 'VIN & Vehicle Title Glossary',
    url: `${SITE_URL}/glossary`,
    hasDefinedTerm: terms.map(({ term, definition, id }) => ({
      '@type': 'DefinedTerm',
      '@id': `${SITE_URL}/glossary#${id}`,
      url: `${SITE_URL}/glossary#${id}`,
      name: term,
      description: definition,
      inDefinedTermSet: `${SITE_URL}/glossary#glossary`,
    })),
  };
}
