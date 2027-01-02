import { SITE_URL } from '@/lib/site';
import { PACK_NOTE, PLANS, REFUND_DAYS, formatPrice, perReport, planName, reportPriceLine } from '@/lib/pricing';
import { AFFILIATE } from '@/lib/affiliate-terms';
import { BRANDS } from '@/lib/brands';
import { CALCULATORS } from '@/lib/calculators';
import { listPublishedPosts } from '@/lib/blog-posts';
import { allGuides } from '@/lib/how-to';
import { COMPETITORS, PROVIDERS_CHECKED, SITES_COMPARED } from '@/lib/comparisons';
import { allCheckPages } from '@/lib/checks';
import { indexedModelPages } from '@/lib/model-index';
import { MODEL_NHTSA_RETRIEVED, MODEL_NHTSA_YEARS } from '@/lib/model-nhtsa-stats';
import { FIRST_RATED_YEAR } from '@/lib/model-years';
import { ALL_RECALL_YEARS, RECALL_RANKING_PATH } from '@/lib/recall-facts';
import { YEARS_COMPARED } from '@/lib/model-years-stats';
import { YEARS_PATH } from '@/lib/years-to-avoid';
import { MILEAGE_DATA_FILE, MILEAGE_MONTHS, MILEAGE_PATH } from '@/lib/mileage';
import { MILEAGE_MODELS } from '@/lib/mileage-stats';
import { RULES_CHECKED, TOTAL_LOSS_RULES_PATH } from '@/lib/total-loss-rules';
import { CRASHED_IN, SEMI_CRASHED, TRUCK_CHECK_PATH } from '@/lib/truck-check';
import { INSPECTIONS_CHECKED, VIN_INSPECTION_PATH } from '@/lib/vin-inspections';
import { RECALL_DATA_FILE } from '@/lib/recall-ranking';
import { FEED_PATH } from '@/lib/seo';

export const runtime = 'edge';

// /llms.txt — concise, agent-facing summary. Generated from the same source of
// truth as the site (SITE_URL, pricing, brands, blog) so the domain, pricing,
// and links can never drift out of sync again.
export async function GET() {
  const prices = PLANS.map(
    (p) => `- ${planName(p)}: ${formatPrice(p.cents)}${p.monthly ? ' every month until cancelled' : ' once'} (${perReport(p)} per report)`,
  ).join('\n');
  const { posts } = await listPublishedPosts(); // our own published posts — same source as /blog
  const guides = allGuides();
  const checks = allCheckPages();
  const topBrands = BRANDS.slice(0, 14);
  const modelPages = indexedModelPages();
  const { last } = MODEL_NHTSA_YEARS;

  const body = `# CarVinLookup

> CarVinLookup runs U.S. vehicle history reports from a 17-character VIN, built on NMVTIS title data (via an approved NMVTIS data provider) plus insurance, salvage-auction, lien, odometer, and NHTSA recall records.

CarVinLookup helps used-car buyers in the United States check a vehicle before purchase. Enter any 17-character VIN (cars titled in all 50 states) to get a report. License-plate search is launching soon and is not live yet. A free preview confirms the vehicle's identity first; a full report costs ${reportPriceLine()}. ${PACK_NOTE}

## What a report covers

- Title brands: salvage, rebuilt, junk, and flood-damage titles (sourced from NMVTIS)
- Total-loss and salvage records reported by insurers and salvage yards; salvage-auction records where available
- Theft, impound and lien records from the National Vehicle Service (NVS), when on record (not NICB records)
- Odometer history: reported mileage readings with dates
- Safety recall campaigns for the make, model and year (NHTSA); which ones are still open on a vehicle is shown at nhtsa.gov/recalls
- Owners (how many, when and where, never names), inspections and market values, when on record
- Not included: police accident reports, repair or service history
- Vehicle identity: make, model, year, body type, and engine

## How it works

1. Enter the 17-character VIN.
2. Review the free vehicle preview (year, make, model).
3. Unlock the full history report online after checkout.

## Pricing

${prices}
- ${PACK_NOTE}
- One-time packs never renew. Monthly plans can be cancelled anytime.
- Unused reports can be refunded within ${REFUND_DAYS} days: ${SITE_URL}/refund
- A free vehicle-identity preview is always shown before any charge.

## Data sources

- NMVTIS — National Motor Vehicle Title Information System (U.S. DOJ), accessed through an approved NMVTIS data provider
- Insurers, junk and salvage yards — total-loss and salvage reports (federally required NMVTIS reporting)
- Salvage-auction sale records, where available
- State motor vehicle departments — title, registration and inspection entries, where a state shares them
- National Vehicle Service (NVS) — theft, impound and lien records
- Black Book — market values
- NHTSA — National Highway Traffic Safety Administration (safety recall campaigns)
- Not a source: the NICB's free VINCheck is a separate tool; CarVinLookup reports do not include NICB data
- Full methodology, honest limitations, and the NMVTIS disclaimer: ${SITE_URL}/data-sources

## Specialty checks

${checks.map((c) => `- ${c.h1}: ${SITE_URL}/${c.slug}`).join('\n')}

## Free lookups by VIN on this site

- Reported crashes and roadside inspections of semi trucks, other commercial trucks, buses and trailers, from the files of the U.S. Department of Transportation: ${SITE_URL}${TRUCK_CHECK_PATH} (${SEMI_CRASHED} of the semi trucks inspected at the roadside in ${CRASHED_IN} have a crash on file)
- Mileage of a car at each inspection in New York State in the last five years: ${SITE_URL}/odometer-check#new-york
- What a VIN says by itself (country, maker, model year, check digit, likely typing mistakes): ${SITE_URL}/vin-decoder#read-a-vin

## How-to guides

${guides.map((g) => `- ${g.title}: ${SITE_URL}/how-to/${g.slug}`).join('\n')}

## Key pages

- VIN check (home): ${SITE_URL}/
- Pricing: ${SITE_URL}/pricing
${posts.length ? `- Blog (buying guides): ${SITE_URL}/blog\n` : ''}- How-to guides: ${SITE_URL}/how-to
- Window sticker guide (VIN-based sticker lookup launching soon): ${SITE_URL}/window-sticker
- Salvage auction guide: ${SITE_URL}/auctions
- Compare providers: ${SITE_URL}/compare
- Affiliate program (${AFFILIATE.oncePercent}% of packs paid once, ${AFFILIATE.monthlyPercent}% of monthly plans for up to ${AFFILIATE.monthlyPayments} payments): ${SITE_URL}/affiliates

## Popular brand VIN checks

${topBrands.map((b) => `- ${b.name} VIN check: ${SITE_URL}/vin-check/${b.slug}`).join('\n')}
${modelPages.length ? `\nEach brand page links to model pages (${modelPages.length} of them, e.g. ${SITE_URL}/vin-check/${modelPages[0].brand}/${modelPages[0].model}) showing recalls and owner-complaint counts for ${ALL_RECALL_YEARS} model years and crash-test star ratings for ${FIRST_RATED_YEAR}–${last}, from NHTSA's public data retrieved ${MODEL_NHTSA_RETRIEVED}. The counts by model year as one table (CSV): ${SITE_URL}${RECALL_DATA_FILE}\n` : ''}
## Compare & alternatives

- ${SITES_COMPARED} VIN check sites compared (price of one report, NMVTIS title data, what is free; checked ${PROVIDERS_CHECKED}): ${SITE_URL}/compare
${COMPETITORS.map((c) => `- ${c.name} alternative: ${SITE_URL}/${c.slug}-alternative`).join('\n')}

## Reference

- Most recalled cars (${ALL_RECALL_YEARS} model years, recalls by car company, do-not-drive warnings; NHTSA data): ${SITE_URL}${RECALL_RANKING_PATH}
- Car years to avoid (the model year owners complained about most, compared at the same age, for ${YEARS_COMPARED.models} models; NHTSA data): ${SITE_URL}${YEARS_PATH}
- Average car mileage by year, make and model (the typical odometer reading of ${MILEAGE_MODELS} models by model year, and the miles a car is driven in a year; counted from New York State's yearly inspections between ${MILEAGE_MONTHS}): ${SITE_URL}${MILEAGE_PATH} (as a table: ${SITE_URL}${MILEAGE_DATA_FILE})
- Most stolen cars (NICB data): ${SITE_URL}/most-stolen-cars
- Most totaled cars (share of insurance claims, age of totaled cars): ${SITE_URL}/most-totaled-cars
- Total loss threshold by state (when a damaged car is a salvage vehicle, for all 50 states and DC, each with its law or agency; checked ${RULES_CHECKED}): ${SITE_URL}${TOTAL_LOSS_RULES_PATH}
- VIN inspection by state (who must check the VIN on a used car from another state before it gets a title, and the fee, for all 50 states and DC, each with its law or agency; checked ${INSPECTIONS_CHECKED}): ${SITE_URL}${VIN_INSPECTION_PATH}
- Flood-damaged cars by state and hurricane: ${SITE_URL}/most-flooded-cars
- Red flags in used cars (banned replacement air bag part, models with a do-not-drive recall): ${SITE_URL}/worst-cars-to-buy
${CALCULATORS.map((c) => `- ${c.name} (${c.gives}): ${SITE_URL}${c.path}`).join('\n')}
- VIN & title glossary: ${SITE_URL}/glossary
- Data sources & methodology: ${SITE_URL}/data-sources
- Sample reports: ${SITE_URL}/#examples

${posts.length ? `## Blog posts\n\nNewest posts as RSS: ${SITE_URL}${FEED_PATH}\n\n${posts.map((p) => `- ${p.title}: ${SITE_URL}/blog/${p.slug}`).join('\n')}\n\n` : ''}## Full content

- ${SITE_URL}/llms-full.txt
`;

  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600, s-maxage=86400',
    },
  });
}
