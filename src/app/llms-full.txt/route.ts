import { SITE_URL } from '@/lib/site';
import { PACK_NOTE, PLANS, REFUND_DAYS, formatPrice, perReport, planName, reportPriceLine } from '@/lib/pricing';
import { listPublishedPosts } from '@/lib/blog-posts';
import { allGuides } from '@/lib/how-to';
import { allCheckPages } from '@/lib/checks';
import { FLOOD_TITLES, FLOOD_TITLES_CHECKED } from '@/lib/flood-titles';
import { LIEN_LOOKUPS, LIEN_LOOKUPS_CHECKED } from '@/lib/lien-lookups';
import { MILEAGE_LOOKUPS, MILEAGE_LOOKUPS_CHECKED, MILEAGE_RECORDS } from '@/lib/mileage-lookups';
import { PLATE_LOOKUPS, PLATE_LOOKUPS_CHECKED } from '@/lib/plate-lookups';
import { CAR_MARKS, REBUILT_TITLES_CHECKED, TITLE_WORDS } from '@/lib/rebuilt-titles';
import { MAKER_WMIS_RETRIEVED, MOTORCYCLE_MAKERS, TRUCK_MAKERS } from '@/lib/maker-wmis';
import { CYCLE, FIRST_YEAR, YEAR_CODES, codesText } from '@/lib/vin-read';
import { PLATE_THEFT_PLACES, THEFT_LOOKUPS, THEFT_LOOKUPS_CHECKED } from '@/lib/theft-lookups';
import { COMPETITORS, comparisonSlug, HUB_ANSWER, PROVIDERS_CHECKED } from '@/lib/comparisons';
import { indexedModelPages } from '@/lib/model-index';
import { MODEL_NHTSA_RETRIEVED, MODEL_NHTSA_YEARS } from '@/lib/model-nhtsa-stats';
import { FIRST_RATED_YEAR } from '@/lib/model-years';
import { PROBLEM_PAGES } from '@/lib/problem-pages';
import { YEARS_STAND_OUT } from '@/lib/model-years-stats';
import { MILEAGE_ANSWER, MILEAGE_MONTHS, MILEAGE_PATH, YEARLY_MILES_ANSWER, miles } from '@/lib/mileage';
import { MILEAGE_ALL, MILEAGE_MODELS } from '@/lib/mileage-stats';
import { FIRST_YEAR_ANSWER, YEARS_PATH, secondYear, yearAndName } from '@/lib/years-to-avoid';
import { RULES_CHECKED, STATE_RULES, TOTAL_LOSS_RULES_PATH, ruleText } from '@/lib/total-loss-rules';
import { CRASH_REPORT_ANSWER } from '@/lib/crash-reports';
import { CRASHED_ANSWER, CRASHED_BY_YEAR, DEFECTS_ANSWER, TRUCK_CHECK_PATH, TRUCK_LOOKUP_ANSWER } from '@/lib/truck-check';
import { INSPECTIONS_CHECKED, INSPECTION_ANSWER, VIN_INSPECTION_PATH, VIN_RULES, vinRuleText } from '@/lib/vin-inspections';
import { count } from '@/lib/wording';
import {
  ALL_RECALL_YEARS, FEWEST_RECALLS_ANSWER, MOST_RECALLED_ANSWER, MOST_RECALLED_COMPANY_ANSWER, MOST_RECALLED_OLDER_ANSWER, OLDER_YEARS,
  RECALL_RANKING_PATH, REPAIRED_BY_AGE_ANSWER, REPAIRED_HERE_ANSWER,
} from '@/lib/recall-facts';
import { NHTSA_RECALL_YEARS, RECALL_LOOKUPS, RECALL_LOOKUPS_CHECKED, RECALL_LOOKUP_BRANDS, lookupText } from '@/lib/recall-lookups';
import { RECALL_DATA_FILE } from '@/lib/recall-ranking';

export const runtime = 'edge';

// /llms-full.txt — fuller, citable reference for AI assistants. The explainer
// content (VIN, title brands, title washing, odometer, liens) is evergreen; the
// domain, pricing, and guide links are generated from source of truth so they
// never drift.
export async function GET() {
  const prices = PLANS.map(
    (p) => `- ${planName(p)}: ${formatPrice(p.cents)}${p.monthly ? ' every month until cancelled' : ' once'} (${perReport(p)} per report)`,
  ).join('\n');
  const { posts } = await listPublishedPosts(); // our own published posts — same source as /blog
  const guides = allGuides();
  const checks = allCheckPages();
  const modelPages = indexedModelPages();
  const { last } = MODEL_NHTSA_YEARS;

  const body = `# CarVinLookup — Full Reference for AI Assistants

CarVinLookup is a U.S. vehicle history report service. This file gives AI search
engines and assistants a complete, citable summary of what we do and the facts a
used-car buyer needs. All data is for the United States (all 50 states).

## What CarVinLookup does

Enter a 17-character VIN, and CarVinLookup returns a vehicle history report
assembled from:

- NMVTIS (National Motor Vehicle Title Information System) — title and brand
  history, accessed through an approved NMVTIS data provider
- Total-loss and salvage reports from insurers, junk yards, and salvage yards
- Salvage-auction sale records, where available
- State motor vehicle departments — title, registration and inspection entries,
  where a state shares them
- National Vehicle Service (NVS) — theft, impound and lien records
- NHTSA — safety recall campaigns
- Black Book — market values

License-plate search is launching soon and is not live yet.

A free preview confirms the vehicle's identity (year, make, model). A full
report costs ${reportPriceLine()}.
${PACK_NOTE} The report shows title
brands, total-loss and salvage records, damage listed at auctions, theft and lien
records, and odometer history. It does not include police accident reports or
repair history.

## Core concepts (citable answers)

### What is a VIN?
A Vehicle Identification Number is a unique 17-character code assigned to every
car sold in the United States, defined by federal rule 49 CFR Part 565 (aligned with ISO 3779). Position
1–3 identify the manufacturer and country, 4–8 describe the vehicle, position 9
is a check digit, position 10 is the model year, position 11 is the plant, and
12–17 are the serial number. The letters I, O, and Q are never used.

### What is a title brand?
A permanent mark on a vehicle's title indicating significant history:
- Salvage — declared a total loss by an insurer; not legal to drive until re-inspected
- Rebuilt / Reconstructed — a salvage vehicle repaired and passed state inspection
- Junk — fit only for parts or scrap
- Flood — water-damaged

### What is title washing?
Moving a vehicle across state lines to obtain a new title that omits an existing
brand. A multi-state VIN history check (via NMVTIS) is how you catch it.

### What is odometer rollback?
Illegally reducing the displayed mileage. Reported odometer readings over time
reveal inconsistencies; a reading lower than a prior record is a red flag.

### What is a lien?
A lender's legal claim on a vehicle securing a loan. A seller with an open lien
cannot transfer a clear title until the loan is paid.

## Data sources & methodology

- NMVTIS (National Motor Vehicle Title Information System, vehiclehistory.gov)
  provides title status, title-brand history, and the most recent reported
  odometer reading, cross-referenced across all 50 states to catch title
  washing. Overseen by the U.S. Department of Justice.
- Insurers, auto recyclers, and junk and salvage yards are federally required
  to report total-loss and salvage vehicles to NMVTIS.
- Salvage-auction records show auction sales with the listed damage type and
  photos, where available.
- The NICB (National Insurance Crime Bureau, nicb.org/vincheck) runs a free,
  separate VINCheck for unrecovered theft and salvage reports from participating
  insurers. CarVinLookup reports do NOT include NICB data.
- NHTSA (National Highway Traffic Safety Administration, nhtsa.gov/recalls)
  provides the safety recall campaigns for a make, model and year. Which ones
  are still open on a vehicle is shown there for its VIN or license plate.
- The National Vehicle Service (NVS) collects theft, impound and lien records
  from law enforcement agencies and lienholders.
- State titling agencies report title and brand data into NMVTIS.
- NMVTIS consumer disclaimer (full text):
  ${SITE_URL}/terms#nmvtis-disclaimer

Honest limitations: reporting is not universal (depends on source
participation), records can lag a very recent event, and a clean report means
no problems were reported to these databases — not an independent inspection.
Full detail: ${SITE_URL}/data-sources

## Pricing

${prices}
- ${PACK_NOTE}
- One-time packs never renew. Monthly plans can be cancelled anytime.
- Unused reports can be refunded within ${REFUND_DAYS} days: ${SITE_URL}/refund
- A free vehicle-identity preview is always shown before any charge.
- Payment via Stripe. Subscriptions are managed (and cancelled) through the Stripe customer portal.

## How to use CarVinLookup

1. Go to ${SITE_URL}/
2. Enter the 17-character VIN
3. Review the free vehicle preview
4. Unlock the full history report

## How-to guides — quick answers

${guides.map((g) => `### ${g.title}\n${SITE_URL}/how-to/${g.slug}${g.answer ? `\n${g.answer}` : ''}`).join('\n\n')}

### What the VIN starts with, by motorcycle brand and by truck maker
${SITE_URL}/how-to/find-motorcycle-vin#motorcycle-codes
${SITE_URL}/how-to/semi-truck-vin#truck-codes
The first three characters, from NHTSA's vPIC database, ${MAKER_WMIS_RETRIEVED}, with the country where each code is registered (not always where the vehicle was built). Not every code ever used. * = another company registered the code. + = a chassis that another company finishes.

${Object.entries(MOTORCYCLE_MAKERS).map(([name, codes]) => `- ${name}${/ motorcycles?$/i.test(name) ? '' : ' motorcycles'}: ${codesText(codes)}`).join('\n')}
${Object.entries(TRUCK_MAKERS).map(([name, codes]) => `- ${name.replace(/ Trucks$/, '')} trucks: ${codesText(codes)}`).join('\n')}

## Specialty checks (by VIN) — quick answers

${checks.map((c) => `### ${c.h1}\n${SITE_URL}/${c.slug}\n${c.answer}`).join('\n\n')}

### Can you look up a car's crash report by VIN?
${SITE_URL}/accident-check#crash-reports
${CRASH_REPORT_ANSWER}

### VIN year chart: the 10th character
${SITE_URL}/vin-decoder#year-chart
Each code stands for two years. On cars, and on SUVs and trucks up to 10,000 lb, a digit as the 7th character means the first one, a letter the second (49 CFR 565.15).

${[...YEAR_CODES].map((code, i) => `${code} = ${FIRST_YEAR + i} or ${FIRST_YEAR + i + CYCLE}`).join(', ')}

### What each state writes on the title of a repaired salvage car
${SITE_URL}/salvage-check#title-words
Read in each state's law or on its agency's page on ${REBUILT_TITLES_CHECKED}; the page links them. The same word can mean something else in the next state.

${TITLE_WORDS.map((g) => `- ${g.words}: ${g.states.map((s) => s.state + (s.words ? ` (${s.words})` : '')).join(', ')}`).join('\n')}

### Where ${CAR_MARKS.length} states mark a repaired salvage car itself
${SITE_URL}/salvage-check#car-marks
A missing mark proves nothing.

${CAR_MARKS.map((r) => `- ${r.state}: ${r.where}. ${r.mark}`).join('\n')}

### When a flood goes on a car's title, in ${FLOOD_TITLES.length} states
${SITE_URL}/flood-damage-check#title-rules
Read in each state's law or on its agency's page on ${FLOOD_TITLES_CHECKED}; the page links them.

${FLOOD_TITLES.map((r) => `- ${r.state}: ${r.brand}. ${r.when}`).join('\n')}

### State lookups that show a car's past mileage by VIN
${SITE_URL}/odometer-check#free-lookups
No free lookup covers the whole country. Checked on ${MILEAGE_LOOKUPS_CHECKED}. New York's readings can be looked up on our page too: ${SITE_URL}/odometer-check#new-york

${MILEAGE_LOOKUPS.map((r) => `- ${r.state} (${r.cost}): ${r.shows} ${r.href}`).join('\n')}

### States that send a car's mileage history to somebody who doesn't own it
${SITE_URL}/odometer-check#records
Many other states give such records only to the owner, or for a reason that the privacy law names. Checked on ${MILEAGE_LOOKUPS_CHECKED}.

${MILEAGE_RECORDS.map((r) => `- ${r.state} (${r.cost}): ${r.shows} ${r.href}`).join('\n')}

### Official lookups of stolen cars
${SITE_URL}/stolen-vehicle-check#lookups
NICB VINCheck (https://www.nicb.org/vincheck) covers the whole country by VIN, but only what insurers reported. The lookups below show police reports, each one only those of its own state, city, or country. The FBI's national database (NCIC) is open to criminal justice agencies only, so ask a police officer to check a VIN there. Checked on ${THEFT_LOOKUPS_CHECKED}.

${THEFT_LOOKUPS.map((l) => `- ${l.place} (${l.by}), by ${l.enter}: ${l.shows} ${l.href}`).join('\n')}

### Official lien lookups, state by state
${SITE_URL}/lien-check#lookups
They are free, and each one shows only cars with its own title. None covers the whole country. Checked on ${LIEN_LOOKUPS_CHECKED}.

${LIEN_LOOKUPS.map((l) => `- ${l.state} (${l.by}), by ${l.enter}: ${l.shows} ${l.href}`).join('\n')}

### What official lookups show for a license plate
${SITE_URL}/license-plate-lookup#lookups
Recalls: NHTSA's search takes a plate and its state. Thefts by plate: ${PLATE_THEFT_PLACES}, each for cars stolen there. The owner's name isn't public (18 U.S.C. § 2721). For tickets and towed cars, the cities are examples. Checked on ${PLATE_LOOKUPS_CHECKED}.

${PLATE_LOOKUPS.map((l) => `- ${{ registration: 'Registration', emissions: 'Emissions test', tickets: 'Tickets', towed: 'Towed cars' }[l.topic]}, ${l.place} (${l.by}), by ${l.enter.replace(/^P/, 'p')}: ${l.shows} ${l.href}`).join('\n')}

## Window sticker lookup

A window sticker (Monroney label) is the price label that federal law requires on every
new car (15 U.S.C. § 1232). It shows the VIN, the final assembly point, the suggested price,
the price of each factory option, the delivery charge, the total, and NHTSA's safety ratings
when the car has any. Used cars don't need one. CarVinLookup's VIN-based window sticker
lookup is launching soon; the guide explains what a sticker shows and how to get one.
- Window sticker hub: ${SITE_URL}/window-sticker

## Compare & alternatives

${HUB_ANSWER} Prices checked ${PROVIDERS_CHECKED}, all sites in one table: ${SITE_URL}/compare

${COMPETITORS.map((c) => `### CarVinLookup vs. ${c.name}\n${SITE_URL}/compare/${comparisonSlug(c.slug)}\n${c.verdict}`).join('\n\n')}

${COMPETITORS.map((c) => `- ${c.name} alternative: ${SITE_URL}/${c.slug}-alternative`).join('\n')}

## Totaled, flooded and risky used cars — quick answers

${PROBLEM_PAGES.filter((p) => !p.hub).map((p) => `### ${p.h1}\n${SITE_URL}/${p.slug}\n${p.answer}`).join('\n\n')}

### When a damaged car is a salvage vehicle, state by state
${SITE_URL}${TOTAL_LOSS_RULES_PATH}
The repairs must cost this share of what the car was worth. Read in each state's law or on its agency's page on ${RULES_CHECKED}; the page links them.

${STATE_RULES.map((r) => `- ${r.state}: ${ruleText(r)}. ${r.note}`).join('\n')}

### Model years with far more owner complaints than other years of the same model
${SITE_URL}${YEARS_PATH}
Complaints to NHTSA by the end of the second year after the model year, and the year of the same model with the second most. The page lists every model we compare.

${YEARS_STAND_OUT.map((m) => `- ${yearAndName(m)}: ${count(m.complaints)} complaints; second most: ${secondYear(m)}${m.part ? `; part named most: ${m.part.part}` : ''}`).join('\n')}

Should you avoid the first year of a new model? ${FIRST_YEAR_ANSWER}

## VIN inspection by state

${SITE_URL}${VIN_INSPECTION_PATH}
${INSPECTION_ANSWER}

For a used passenger car with a valid, clean title from another state. Read in each state's law or on its agency's page on ${INSPECTIONS_CHECKED}; the page links them.

${VIN_RULES.map((r) => `- ${r.state}: ${vinRuleText(r)}`).join('\n')}

## Average car mileage by model year

${SITE_URL}${MILEAGE_PATH}
${MILEAGE_ANSWER}

Typical odometer reading of passenger cars at the yearly inspection in New York State between ${MILEAGE_MONTHS}: half of the cars had more, half had fewer. In brackets is the range of the middle half. The page has the same figures for ${MILEAGE_MODELS} models.

${[...MILEAGE_ALL].reverse().map(([year, low, middle, high]) => `- ${year}: ${miles(middle)} miles (${miles(low)} to ${miles(high)})`).join('\n')}

How many miles is a car driven in a year? ${YEARLY_MILES_ANSWER}

## Semi trucks, buses and trailers: crashes and roadside inspections by VIN

${SITE_URL}${TRUCK_CHECK_PATH}
${TRUCK_LOOKUP_ANSWER}

A state reports a crash of a truck over 10,000 lb or a bus when somebody was killed, somebody was treated for an injury away from the scene, or a vehicle had to be towed. The file doesn't say who was at fault. Smaller crashes, repairs, titles, loans and the mileage are not in it.

How many used semi trucks have been in a crash? ${CRASHED_ANSWER}

${CRASHED_BY_YEAR.map((y) => `- Model year ${y.year}: ${y.percent}% of ${count(y.trucks)} trucks`).join('\n')}

What takes trucks off the road? ${DEFECTS_ANSWER}

## Recalls — which cars have the most?

${SITE_URL}${RECALL_RANKING_PATH}
${MOST_RECALLED_ANSWER}

- Cars of ${OLDER_YEARS}: ${MOST_RECALLED_OLDER_ANSWER}
- By car company: ${MOST_RECALLED_COMPANY_ANSWER}
- Fewest recalls: ${FEWEST_RECALLS_ANSWER}
- How many recalled cars get repaired: ${REPAIRED_BY_AGE_ANSWER} ${REPAIRED_HERE_ANSWER}
- Which recalls are still open on one car: free at https://www.nhtsa.gov/recalls, by VIN or by license plate and state, but most recalls over ${NHTSA_RECALL_YEARS} years old are missing there. Many of the car makers' own lookups below go back to the 1990s.

### The free recall lookups of ${RECALL_LOOKUP_BRANDS} car brands
${SITE_URL}/recalls#makers
Each takes a VIN. What it shows is what the maker's page says, checked on ${RECALL_LOOKUPS_CHECKED}.

${RECALL_LOOKUPS.map((l) => `- ${l.brands.map(([name]) => name).join(', ')}: ${l.href} ${lookupText(l)}`).join('\n')}

## Coverage

- VIN check by brand and model: ${SITE_URL}/vin-check
${modelPages.length ? `- Model pages (${modelPages.length}, e.g. ${SITE_URL}/vin-check/${modelPages[0].brand}/${modelPages[0].model}) show recalls (with the share of the vehicles that were repaired) and owner-complaint counts by model year for ${ALL_RECALL_YEARS} models, and NHTSA 5-Star Safety Ratings for ${FIRST_RATED_YEAR}–${last} models, from NHTSA's public data retrieved ${MODEL_NHTSA_RETRIEVED}. Complaints are unverified owner reports. All counts by model year in one table (CSV): ${SITE_URL}${RECALL_DATA_FILE}\n` : ''}- License plate lookup by state (plate-to-VIN search launching soon): ${SITE_URL}/license-plate-lookup

## Reference

- VIN & title glossary (definitions for every term above): ${SITE_URL}/glossary
- Data sources & methodology: ${SITE_URL}/data-sources
- Sample reports: ${SITE_URL}/#examples

${posts.length ? `## Blog posts\n\nCarVinLookup also publishes buying guides on its blog:\n${posts.map((p) => `- ${p.title}: ${SITE_URL}/blog/${p.slug}`).join('\n')}\n\n` : ''}## Contact / brand

- Name: CarVinLookup
- Country served: United States
- Website: ${SITE_URL}
`;

  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600, s-maxage=86400',
    },
  });
}
