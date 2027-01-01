// What a state writes on the title of a salvage car that was repaired, and which states mark the car itself as well: for the two
// tables on /salvage-check. All of it comes from each state's own law, rule, form or agency page (read directly, or quoted by the
// search index where a site turns scripts away) on REBUILT_TITLES_CHECKED. Never add or change one from another list: the same word
// means something else in the next state, and many lists mix them up.

import { SRC } from '@/lib/sources';

export const REBUILT_TITLES_CHECKED = '2027-01-01';

export interface TitleWords {
  id: string;
  words: string;
  /** `words`: what this state writes, where that differs from the group's words. */
  states: readonly { state: string; href: string; words?: string }[];
}

/** All 50 states and DC, from the words most of them use to the rarest. */
export const TITLE_WORDS: readonly TitleWords[] = [
  {
    id: 'words-rebuilt',
    words: '“Rebuilt” or “Rebuilt vehicle”',
    states: [
      { state: 'Alabama', href: 'https://admincode.alaleg.gov/api/rule/810-5-75-.28' },
      { state: 'Arkansas', href: 'https://codeofarrules.arkansas.gov/Rules/Rule?levelType=section&titleID=27&chapterID=34&subChapterID=46&partID=1017&subPartID=5783&sectionID=37740' },
      { state: 'Connecticut', href: 'https://portal.ct.gov/dmv/vehicle-services/get-vehicle-inspection/salvaged-totaled-vehicles' },
      { state: 'Florida', href: 'https://www.flsenate.gov/Laws/Statutes/2026/319.14' },
      { state: 'Georgia', href: 'https://law.justia.com/codes/georgia/title-40/chapter-3/article-2/section-40-3-37/' },
      { state: 'Hawaii', href: 'https://www.capitol.hawaii.gov/hrscurrent/Vol05_Ch0261-0319/HRS0286/HRS_0286-0048.htm' },
      { state: 'Illinois', href: 'https://ilga.gov/Documents/legislation/ilcs/documents/062500050K3-118.1.htm' },
      { state: 'Indiana', href: 'https://iga.in.gov/ic/2026/Title_9/Article_22/Chapter_3.pdf' },
      { state: 'Iowa', words: '“Rebuilt-IA”', href: 'https://www.legis.iowa.gov/docs/iac/rule/761.405.4.pdf' },
      { state: 'Kentucky', href: 'https://apps.legislature.ky.gov/law/kar/titles/601/009/200/' },
      { state: 'Mississippi', href: 'https://www.dor.ms.gov/motor-vehicle/salvage-vehicles' },
      { state: 'Nevada', href: SRC.nvSalvage.href },
      { state: 'New Hampshire', href: 'https://www.dmv.nh.gov/vehicles-boats-and-titles/salvage-and-rebuilt-vehicles' },
      { state: 'Oklahoma', href: 'https://oklahoma.gov/service/all-services/auto-vehicle/glossary.html' },
      { state: 'South Dakota', href: 'https://sdlegislature.gov/Statutes/32-3-53' },
      { state: 'Tennessee', href: 'https://www.tn.gov/revenue/tax-fraud/salvage-certificates-and-rebuilt-vehicles.html' },
      { state: 'Vermont', href: 'https://legislature.vermont.gov/statutes/section/23/021/02093' },
      { state: 'Virginia', href: 'https://law.lis.virginia.gov/vacode/title46.2/chapter16/section46.2-1605/' },
      { state: 'Washington', words: '“WA rebuilt”', href: 'https://app.leg.wa.gov/WAC/default.aspx?cite=308-56A-530' },
      { state: 'Wyoming', href: 'https://law.justia.com/codes/wyoming/title-31/chapter-2/article-1/section-31-2-108/' },
    ],
  },
  {
    id: 'words-rebuilt-salvage',
    words: '“Rebuilt salvage”',
    states: [
      { state: 'Colorado', words: '“Rebuilt from salvage”', href: 'https://dmv.colorado.gov/sites/default/files/documents/DR2415.pdf' },
      { state: 'District of Columbia', href: 'https://code.dccouncil.gov/us/dc/council/code/sections/50-1331.01' },
      { state: 'Idaho', href: 'https://itd.idaho.gov/dmv/registrations-plates-titles/salvage-vehicles/' },
      { state: 'Kansas', href: 'https://ksrevisor.gov/statutes/chapters/ch08/008_001_0098.html' },
      { state: 'Maine', words: 'or “Rebuilt”', href: 'https://legislature.maine.gov/statutes/29-A/title29-Asec667.html' },
      { state: 'Maryland', href: 'https://mgaleg.maryland.gov/mgawebsite/laws/StatuteText?article=gtr&section=13-507' },
      { state: 'Michigan', href: 'https://www.legislature.mi.gov/Laws/MCL?objectName=mcl-257-217c' },
      { state: 'Montana', href: 'https://mca.legmt.gov/bills/mca/title_0610/chapter_0030/part_0020/section_0120/0610-0030-0020-0120.html' },
      { state: 'New York', words: '“Rebuilt salvage: NY”', href: 'https://dmv.ny.gov/salvage/buying-a-salvage-vehicle' },
      { state: 'Ohio', href: 'https://codes.ohio.gov/ohio-revised-code/section-4505.11' },
      { state: 'Texas', href: SRC.txSalvageManual.href },
      { state: 'Wisconsin', href: SRC.wiBrands.href },
    ],
  },
  {
    id: 'words-reconstructed',
    words: '“Reconstructed”',
    states: [
      { state: 'Alaska', words: 'a “reconstructed title”', href: 'https://dmv.alaska.gov/vehicle-services/salvage-vehicle-titles/' },
      { state: 'Delaware', href: 'https://delcode.delaware.gov/title21/c063/index.html' },
      { state: 'Louisiana', href: 'https://law.justia.com/codes/louisiana/revised-statutes/title-32/rs-32-707/' },
      { state: 'Massachusetts', href: 'https://www.mass.gov/info-details/title-types-and-definitions' },
      { state: 'Pennsylvania', href: 'https://www.pa.gov/content/dam/copapwp-pagov/en/penndot/documents/public/dvspubsforms/bmv/bmv-fact-sheets/fs-rvtp.pdf' },
      { state: 'Rhode Island', words: '“Re-constructed salvage”', href: 'https://webserver.rilegislature.gov/Statutes/TITLE31/31-46/31-46-4.htm' },
      { state: 'West Virginia', href: 'https://code.wvlegislature.gov/17A-4-10/' },
    ],
  },
  {
    id: 'words-prior-salvage',
    words: '“Prior salvage”',
    states: [
      { state: 'Minnesota', href: 'https://www.revisor.mn.gov/statutes/cite/168A.151' },
      { state: 'Missouri', href: 'https://dor.mo.gov/pdf/Section11.pdf' },
      { state: 'Nebraska', words: '“Previously salvaged”', href: 'https://dmv.nebraska.gov/dvr/title/vehicle-inspection' },
      { state: 'North Dakota', words: '“Previously salvaged”', href: 'https://ndlegis.gov/cencode/t39c05.pdf' },
    ],
  },
  {
    id: 'words-salvage',
    words: 'Still “Salvage”',
    states: [
      { state: 'California', words: '“Salvaged”', href: 'https://www.dmv.ca.gov/portal/vehicle-registration/titles/branded-titles/' },
      { state: 'New Jersey', words: 'an “operable salvage title”', href: 'https://www.nj.gov/mvc/pdf/about/OS-3.pdf' },
      { state: 'New Mexico', words: 'a “salvage title”', href: 'https://www.mvd.newmexico.gov/chapter-9-reconstructed-rebuilt-salvage-and-nonrepairable-vehicles/' },
    ],
  },
  {
    id: 'words-salvage-rebuilt',
    words: '“Salvage rebuilt”',
    states: [
      { state: 'North Carolina', href: 'https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_20/GS_20-71.3.html' },
      { state: 'South Carolina', words: '“Salvaged rebuilt”, with the reason', href: 'https://www.scstatehouse.gov/code/t56c019' },
    ],
  },
  {
    id: 'words-restored',
    words: '“Restored”',
    states: [
      { state: 'Arizona', words: '“Restored salvage”', href: 'https://www.azleg.gov/ars/28/02095.htm' },
      { state: 'Utah', words: '“Rebuilt/restored”', href: 'https://dmv.utah.gov/titles-overview/salvage-vehicles/' },
    ],
  },
  {
    id: 'words-totaled',
    words: '“Totaled”',
    states: [
      { state: 'Oregon', words: 'often “Totaled-reconstructed”', href: 'https://www.oregon.gov/odot/dmv/pages/vehicle/outliers.aspx' },
    ],
  },
];

/** The link of one state in TITLE_WORDS. */
export const titleSource = (state: string): string =>
  TITLE_WORDS.flatMap((g) => g.states).find((s) => s.state === state)!.href;

/** States that mark the repaired car itself, from A to Z. Only rules that are still current: Idaho, Iowa and South Dakota had one
 *  that we couldn't confirm any more. */
export const CAR_MARKS: readonly { state: string; where: string; mark: string; href: string }[] = [
  { state: 'Alabama', where: 'On the car', mark: 'A decal with a number of its own. Taking it off is a crime.', href: 'https://admincode.alaleg.gov/api/rule/810-5-75-.28' },
  { state: 'Colorado', where: 'Driver’s door frame', mark: '“Rebuilt from salvage”, stamped into the metal next to the latch.', href: 'https://csp.colorado.gov/sites/csp/files/documents/SALVAGE%20STAMP%20INFO%20SHEET.pdf' },
  { state: 'Florida', where: 'On the car', mark: 'A decal that shows the car was rebuilt. Taking it off to hide that is a felony.', href: 'https://www.flsenate.gov/Laws/Statutes/2026/319.14' },
  { state: 'Georgia', where: 'Door frame, or another place', mark: '“Rebuilt”, if two or more major parts were replaced.', href: 'https://law.justia.com/codes/georgia/title-40/chapter-3/article-2/section-40-3-37/' },
  { state: 'Kansas', where: 'Driver’s door frame', mark: 'A notice with the VIN that says it is a rebuilt salvage vehicle.', href: 'https://ksrevisor.gov/statutes/chapters/ch08/008_001_0098.html' },
  { state: 'New Hampshire', where: 'On the car', mark: 'A salvage decal that stays there for good.', href: 'https://www.dmv.nh.gov/vehicles-boats-and-titles/salvage-and-rebuilt-vehicles' },
  { state: 'North Carolina', where: 'Door frame', mark: '“Total loss claim vehicle” on a permanent marker, if an insurer totaled the car.', href: 'https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_20/GS_20-71.3.html' },
  { state: 'Tennessee', where: 'Driver’s door frame', mark: 'A decal that says “Rebuilt vehicle” and that the anti-theft inspection was passed.', href: 'https://www.tn.gov/revenue/tax-fraud/salvage-certificates-and-rebuilt-vehicles.html' },
  { state: 'Washington', where: 'Driver’s door frame', mark: 'A mark that the car was once destroyed or a total loss. Taking it off is a felony.', href: 'https://app.leg.wa.gov/rcw/default.aspx?cite=46.12.560' },
  { state: 'Wyoming', where: 'Driver’s door frame', mark: 'A decal that says “Rebuilt salvage vehicle”.', href: 'https://law.justia.com/codes/wyoming/title-31/chapter-2/article-1/section-31-2-108/' },
];
