// When does a state write a flood on a car's title? For the table on /flood-damage-check, not all 50 states: only those whose own
// law, rule or agency page confirms it (read directly, or quoted by the search index where a site turns scripts away). Checked on
// FLOOD_TITLES_CHECKED; never add one from another list. New Jersey is left out on
// purpose: its agencies named a "Flood Vehicle" mark in 2013 and 2017, but the rule they cited no longer mentions floods.
// The percentages of the repair bill are in ./total-loss-rules.ts.

import { SRC } from '@/lib/sources';

export const FLOOD_TITLES_CHECKED = '2027-01-01';

export interface FloodTitle {
  state: string;
  /** What the title says: in quotation marks where the law or the agency gives the words. */
  brand: string;
  when: string;
  /** `water`: the water itself decides. `loss`: only after an insurer's payment, a total loss, or as a salvage car. `none`: no flood
   *  brand of its own. Left out where the rule doesn't say. */
  by?: 'water' | 'loss' | 'none';
  href: string;
}

/** From A to Z. */
export const FLOOD_TITLES: readonly FloodTitle[] = [
  { state: 'Alabama', by: 'loss', brand: '“Flood vehicle”', when: 'An insurer paid a total loss, and water was at least part of the reason. Every later title keeps it.', href: 'https://admincode.alaleg.gov/api/rule/810-5-75-.57' },
  { state: 'California', by: 'none', brand: '“Salvaged”', when: 'The DMV has no flood brand of its own. “Salvaged” covers crashes, floods, and other heavy damage.', href: 'https://www.dmv.ca.gov/portal/vehicle-registration/titles/branded-titles/' },
  { state: 'Florida', by: 'loss', brand: 'Flood vehicle', when: 'The car was declared a total loss because of water. The seller has to tell you in writing.', href: 'https://www.flsenate.gov/Laws/Statutes/2026/319.14' },
  { state: 'Georgia', by: 'loss', brand: 'Flood damaged', when: 'The car is a salvage car because of a flood, and the repair doesn’t need two or more major parts.', href: 'https://law.justia.com/codes/georgia/title-40/chapter-3/article-2/section-40-3-36-1/' },
  { state: 'Kentucky', by: 'water', brand: 'Salvage, or “Water damaged”', when: 'Water above the dashboard makes it a salvage car, whatever the repair costs. A water brand from another state is printed on the title.', href: 'https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=6209' },
  { state: 'Louisiana', by: 'water', brand: 'Water damage', when: 'Water damaged the power train, the computer, or the electrical system. After a declared disaster, a car that is a total loss gets a certificate of destruction instead.', href: 'https://law.justia.com/codes/louisiana/revised-statutes/title-32/rs-32-707/' },
  { state: 'Maryland', by: 'loss', brand: '“Flood Damaged”', when: 'The insurer reports flood damage when it applies for the salvage certificate.', href: 'https://mgaleg.maryland.gov/mgawebsite/laws/StatuteText?article=gtr&section=13-507' },
  { state: 'Minnesota', by: 'loss', brand: '“Flood damaged”', when: 'The car was a total loss because of water. Every later Minnesota title keeps it.', href: SRC.mnFlood.href },
  { state: 'Mississippi', brand: '“Flood Damage”', when: 'The state can add it to the title of a flooded car, and every later title keeps it.', href: 'https://www.sos.ms.gov/adminsearch/ACCode/00000162c.pdf' },
  { state: 'New York', by: 'none', brand: '“Salvage rebuilt”', when: 'New York’s rule has no flood brand. A water brand from another state turns into “Salvage rebuilt” on the New York title.', href: 'https://www.law.cornell.edu/regulations/new-york/15-NYCRR-20.20' },
  { state: 'North Carolina', by: 'water', brand: '“Flood vehicle”', when: 'The car was at least partly under water, and that damaged its body, engine, or transmission.', href: 'https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_20/GS_20-4.01.html' },
  { state: 'Oregon', by: 'none', brand: '“Totaled”', when: 'The DMV has no flood brand of its own. A flooded car that counts as a total loss gets “Totaled”. A flood brand from another state is printed with that state’s name.', href: 'https://www.oregon.gov/odot/dmv/pages/vehicle/outliers.aspx' },
  { state: 'Pennsylvania', by: 'water', brand: '“Flood vehicle”', when: 'Even when the repair costs less than the car is worth.', href: 'https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/75/00.011..HTM' },
  { state: 'South Carolina', by: 'loss', brand: '“Salvage Flood”', when: 'An insurer paid a total loss because water rose above the door sill, got inside, or reached the electronics.', href: 'https://dmv.sc.gov/vehicle-owners/titles/title-brands' },
  { state: 'Tennessee', by: 'water', brand: '“Flood”', when: 'The car has substantial water damage. After a total loss in salt or brackish water, it never gets a Tennessee title again.', href: 'https://revenue.support.tn.gov/hc/en-us/articles/360059908952-VTR-21-Flooded-Vehicle' },
  { state: 'Texas', by: 'loss', brand: '“Flood Damage”', when: 'The car is a salvage car, and the flood is its only damage. Salt water gets the same words.', href: SRC.txSalvageManual.href },
  { state: 'Virginia', by: 'loss', brand: 'A water damage mark', when: 'An insurer paid $3,500 or more for water damage.', href: 'https://law.lis.virginia.gov/vacode/title46.2/chapter6/section46.2-624/' },
  { state: 'Wisconsin', by: 'water', brand: '“Flood damaged”', when: 'The car was under water, or repairing the water damage costs more than 70% of its value.', href: SRC.wiBrands.href },
];

export const floodTitles = (by: NonNullable<FloodTitle['by']>) => FLOOD_TITLES.filter((r) => r.by === by);
