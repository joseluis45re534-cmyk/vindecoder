// When does a state call a damaged car a salvage vehicle? One rule for every state and DC, for
// /total-loss-threshold-by-state and the five examples on /most-totaled-cars. Each rule was read on RULES_CHECKED in the
// state's own law or on its motor vehicle agency's page, which stands next to it: never add or change one from memory or
// from somebody else's list. Most lists copy each other, and laws change (Oklahoma went from 60% to 70% in November 2026).
//
// Once or twice a year: read all 51 pages again, change what changed, then set RULES_CHECKED. "More than" and "or more"
// are the law's own words, so keep them apart. Every sentence with a number in it is counted from this list.

import { SRC } from '@/lib/sources';
import { listText } from '@/lib/wording';

export const TOTAL_LOSS_RULES_PATH = '/total-loss-threshold-by-state';
export const RULES_CHECKED = '2027-01-01';

type Source = { readonly label: string; readonly href: string };

export interface StateRule {
  state: string;
  /** The car is a salvage vehicle when the repairs cost more than this percentage of its value. Left out when the rule names none. */
  line?: number;
  /** At exactly that percentage too ("75% or more"). */
  orMore?: true;
  /** The line is only for damage that no insurer pays for; otherwise the insurer's own decision counts. */
  noInsurer?: true;
  /** No percentage but a sum: repairs above the car's value minus what the wreck still brings. */
  sum?: true;
  /** The rule stops at a certain age, for all cars or for most. */
  age?: true;
  /** Hail damage isn't counted (`out`), not when only the looks of the car suffered (`looks`), or it gets a note of its own on the title (`note`). */
  hail?: 'out' | 'looks' | 'note';
  /** What else decides and what is left out, for the last column. Without a line it says who decides. */
  note: string;
  source: Source;
}

const NOT_WORTH_IT = "The owner or the insurer decides that a repair isn't worth it.";

/** From A to Z. */
export const STATE_RULES: readonly StateRule[] = [
  {
    state: 'Alabama', line: 75, orMore: true,
    note: 'Counts once an insurer, or someone else, has paid for the damage.',
    source: { label: 'Alabama Department of Revenue — salvage and rebuilt vehicles', href: 'https://www.revenue.alabama.gov/motor-vehicle/salvage-and-rebuilt-vehicles/' },
  },
  {
    state: 'Alaska',
    note: 'An insurer that pays a total loss on a car beyond repair marks its title as junk. Since August 2025 the DMV also issues salvage titles.',
    source: { label: 'Alaska DMV — salvage vehicle titles', href: 'https://dmv.alaska.gov/vehicle-services/salvage-vehicle-titles/' },
  },
  {
    state: 'Arizona',
    note: "The owner, the lender, or the insurer decides that a repair isn't worth it.",
    source: { label: 'Arizona Revised Statutes § 28-2091 — what a salvage vehicle is', href: 'https://www.azleg.gov/ars/28/02091.htm' },
  },
  {
    state: 'Arkansas', line: 70, orMore: true, age: true,
    note: 'Not for cars more than seven model years old. Water above the dashboard is enough on its own.',
    source: { label: 'Code of Arkansas Rules, 27 CAR § 14-101 — what a salvage vehicle is', href: 'https://codeofarrules.arkansas.gov/Rules/Rule?levelType=section&titleID=27&chapterID=34&subChapterID=46&partID=1017&subPartID=5783&sectionID=37738' },
  },
  {
    state: 'California',
    note: NOT_WORTH_IT,
    source: { label: 'California DMV — what a total loss salvage vehicle is (Vehicle Code § 544)', href: 'https://www.dmv.ca.gov/portal/handbook/vehicle-industry-registration-procedures-manual-2/salvage-nonrepairable-junk-vehicles/definitions/' },
  },
  {
    state: 'Colorado', line: 100, hail: 'out',
    note: "Hail damage doesn't count. A total loss that the insurer declares does.",
    source: { label: 'Colorado Session Laws 2017, chapter 162 — what a salvage vehicle is', href: 'https://content.leg.colorado.gov/sites/default/files/documents/2017A/bills/sl/2017a_sl_162.pdf' },
  },
  {
    state: 'Connecticut',
    note: 'The insurer decides. With ten or more major parts beyond repair, the title says “salvage parts only”.',
    source: { label: 'Connecticut General Statutes § 14-16c — totaled vehicles', href: 'https://www.cga.ct.gov/current/pub/chap_246.htm#sec_14-16c' },
  },
  {
    state: 'Delaware',
    note: 'The insurer decides. A car it takes over after paying a total loss is salvage.',
    source: { label: 'Delaware Code, title 21, § 2512 — transfer for salvage', href: 'https://delcode.delaware.gov/title21/c025/index.html#2512' },
  },
  {
    state: 'District of Columbia', line: 75,
    note: 'The owner can also ask for a salvage title below that line.',
    source: { label: 'DC Code § 50-1331.01 — what a salvage vehicle is', href: 'https://code.dccouncil.gov/us/dc/council/code/sections/50-1331.01' },
  },
  {
    state: 'Florida', line: 80, orMore: true, noInsurer: true,
    note: "An insured car is a total loss when the insurer pays to replace it. From 90%, a newer car worth $7,500 or more can't be rebuilt.",
    source: { label: 'Florida Statutes § 319.30 — total loss and salvage', href: 'https://www.flsenate.gov/Laws/Statutes/2026/319.30' },
  },
  {
    state: 'Georgia',
    note: "Salvage when two or more major parts must be replaced, or when an insurer has paid a total loss and the car isn't repaired.",
    source: { label: 'Georgia Department of Revenue — salvage titles', href: 'https://dor.georgia.gov/motor-vehicles/title-motor-vehicles/salvage-titles' },
  },
  {
    state: 'Hawaii', line: 100,
    note: 'Only with damage to the frame, the body structure, the suspension, or the electronics.',
    source: { label: 'Hawaii Revised Statutes § 286-2 — when a vehicle is a total loss', href: 'https://data.capitol.hawaii.gov/hrscurrent/Vol05_Ch0261-0319/HRS0286/HRS_0286-0002.htm' },
  },
  {
    state: 'Idaho',
    note: NOT_WORTH_IT,
    source: { label: 'Idaho Transportation Department — salvage vehicles', href: 'https://itd.idaho.gov/dmv/registrations-plates-titles/salvage-vehicles/' },
  },
  {
    state: 'Illinois', line: 70, noInsurer: true,
    note: 'For companies that insure their own cars. Any other car is salvage once an insurer pays a total loss, with exceptions for hail and for cars nine or more model years old.',
    source: { label: 'Illinois Vehicle Code, 625 ILCS 5/3-117.1 — when a salvage certificate is needed', href: 'https://www.ilga.gov/legislation/ilcs/fulltext?DocName=062500050K3-117.1' },
  },
  {
    state: 'Indiana', line: 70, noInsurer: true, age: true,
    note: 'For companies that insure their own cars, and for whoever buys a damaged one. Insurers decide for themselves. Only for the last seven model years.',
    source: { label: 'Indiana Code 9-22-3 — salvage titles', href: 'https://iga.in.gov/ic/2026/Title_9/Article_22/Chapter_3.pdf' },
  },
  {
    state: 'Iowa', line: 70,
    note: 'A car that an insurer takes over when it settles a claim is salvage as well.',
    source: SRC.iaSalvage,
  },
  {
    state: 'Kansas', line: 75, orMore: true, age: true, hail: 'looks',
    note: "Only for damage up to six years after the model year. Hail dents don't count, an insurer's total loss does.",
    source: { label: 'Kansas Statutes 8-197 — what a salvage vehicle is', href: 'https://ksrevisor.gov/statutes/chapters/ch08/008_001_0097.html' },
  },
  {
    state: 'Kentucky', line: 75, hail: 'note',
    note: "Putting air bags back in isn't counted. Hail damage alone only puts a hail note on the title.",
    source: { label: 'Kentucky Revised Statutes 186A.520 — salvage titles', href: 'https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=57592' },
  },
  {
    state: 'Louisiana', line: 75, orMore: true, hail: 'note',
    note: 'A car with hail dents only gets a hail note on its title instead.',
    source: { label: 'Louisiana Revised Statutes 32:702 — what a total loss is', href: 'https://legis.la.gov/Legis/Law.aspx?d=88513' },
  },
  {
    state: 'Maine',
    note: 'A car is salvage when the insurer or the owner declares it a total loss.',
    source: { label: 'Maine Revised Statutes, title 29-A, § 602 — what a salvage vehicle is', href: 'https://legislature.maine.gov/legis/statutes/29-A/title29-Asec602.html' },
  },
  {
    state: 'Maryland', line: 75,
    note: 'A car that an insurer takes over when it settles a claim is salvage as well.',
    source: { label: 'Maryland Transportation Code § 11-152 — what salvage is', href: 'https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gtr&section=11-152' },
  },
  {
    state: 'Massachusetts',
    note: "The insurer decides that a repair isn't worth it. Without insurance, the owner does.",
    source: { label: 'Massachusetts RMV — total loss and salvage vehicles', href: 'https://www.mass.gov/info-details/total-loss-and-salvage-vehicles' },
  },
  {
    state: 'Michigan', line: 75, orMore: true, age: true,
    note: 'From 91%, the car is scrap. For most cars, only this model year and the five before it.',
    source: { label: 'Michigan Compiled Laws 257.217c — salvage and scrap titles', href: 'https://www.legislature.mi.gov/Laws/MCL?objectName=mcl-257-217c' },
  },
  {
    state: 'Minnesota', line: 100, noInsurer: true, age: true,
    note: 'For whoever buys a damaged car; 80% for companies that insure their own. One that an insurer takes over is salvage. Only cars up to five model years old or worth over $9,000.',
    source: { label: 'Minnesota Statutes 168A.151 — salvage titles', href: 'https://www.revisor.mn.gov/statutes/cite/168A.151' },
  },
  {
    state: 'Mississippi',
    note: "The insurer decides. Damage to five or fewer small parts doesn't count, nor do cars ten years or older worth $1,500 or less.",
    source: { label: 'Mississippi Department of Revenue — salvage vehicles', href: 'https://www.dor.ms.gov/motor-vehicle/salvage-vehicles' },
  },
  {
    state: 'Missouri', line: 80, age: true, hail: 'out',
    note: "Only for damage up to six years after the model year. Air bags, tires, hail damage, and sales tax aren't counted.",
    source: SRC.moSalvage,
  },
  {
    state: 'Montana',
    note: NOT_WORTH_IT,
    source: { label: 'Montana Code 61-3-210 — what a salvage vehicle is', href: 'https://mca.legmt.gov/bills/mca/title_0610/chapter_0030/part_0020/section_0100/0610-0030-0020-0100.html' },
  },
  {
    state: 'Nebraska', line: 75, orMore: true, age: true,
    note: 'Only for this model year and the six before it, or for cars above a value set by law.',
    source: { label: 'Nebraska Revised Statutes 60-171 — what salvage is', href: 'https://nebraskalegislature.gov/laws/statutes.php?statute=60-171' },
  },
  {
    state: 'Nevada', line: 65,
    note: "Paint isn't counted. A car ten or more model years old is left out when it only needs a few body parts.",
    source: SRC.nvSalvage,
  },
  {
    state: 'New Hampshire', line: 75, orMore: true, age: true,
    note: "Only for damage up to four years after the model year. An insurer's total loss counts for older cars too.",
    source: { label: 'New Hampshire RSA 261:22 — total loss and salvage vehicles', href: 'https://gc.nh.gov/rsa/html/XXI/261/261-22.htm' },
  },
  {
    state: 'New Jersey', line: 100, orMore: true, age: true,
    note: 'For cars up to eight model years old. Older ones only count if they are worth as much as a five-year-old one.',
    source: { label: 'New Jersey MVC — salvage title rules (N.J.A.C. 13:21-22)', href: 'https://www.nj.gov/mvc/pdf/business/salvage-regs.pdf' },
  },
  {
    state: 'New Mexico', hail: 'out',
    note: `${NOT_WORTH_IT} Hail damage doesn't count.`,
    source: { label: 'New Mexico MVD — what a salvage vehicle is', href: 'https://www.mvd.newmexico.gov/vehicles/vehicle-definitions/' },
  },
  {
    state: 'New York', line: 75, age: true,
    note: 'The title is marked only for cars that are eight model years old or newer.',
    source: { label: 'New York DMV — salvage vehicles', href: 'https://dmv.ny.gov/salvage/salvage-vehicles' },
  },
  {
    state: 'North Carolina', line: 75,
    note: 'The repair bill includes parts and labor.',
    source: { label: 'North Carolina General Statutes § 20-4.01 — what a salvage motor vehicle is', href: 'https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_20/GS_20-4.01.html' },
  },
  {
    state: 'North Dakota', line: 75, hail: 'out',
    note: "Glass and hail damage don't count.",
    source: { label: 'North Dakota Century Code 39-05 — salvage titles (39-05-20.2)', href: 'https://ndlegis.gov/cencode/t39c05.pdf' },
  },
  {
    state: 'Ohio',
    note: "The insurer decides that a repair isn't worth it.",
    source: { label: 'Ohio Revised Code § 4505.11 — salvage titles', href: 'https://codes.ohio.gov/ohio-revised-code/section-4505.11' },
  },
  {
    state: 'Oklahoma', line: 70, orMore: true, age: true,
    note: 'For losses since November 1, 2026: before, the line was 60%. From 80%, the car is junk. Only for cars up to ten model years old.',
    source: { label: 'Service Oklahoma — glossary (salvage, junk)', href: 'https://oklahoma.gov/service/all-services/auto-vehicle/glossary.html' },
  },
  {
    state: 'Oregon', line: 80, orMore: true, noInsurer: true,
    note: 'When an insurer covers the damage, its total loss decides.',
    source: { label: 'Oregon DMV — damaged and totaled vehicles (ORS 801.527)', href: 'https://www.oregon.gov/odot/dmv/docs/chapter_j.pdf' },
  },
  {
    state: 'Pennsylvania', line: 100,
    note: "Only for a car that doesn't run or can't pass inspection.",
    source: { label: 'Pennsylvania Consolidated Statutes, title 75, § 102 — what a salvage vehicle is', href: 'https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/75/00.001.002.000..HTM' },
  },
  {
    state: 'Rhode Island', line: 75, noInsurer: true, age: true,
    note: 'For an owner who keeps a car less than seven years old. A totaled car that an insurer takes over is salvage as well.',
    source: { label: 'Rhode Island General Laws § 31-46-3 — salvage titles', href: 'https://webserver.rilegislature.gov/Statutes/TITLE31/31-46/31-46-3.htm' },
  },
  {
    state: 'South Carolina', line: 75, orMore: true,
    note: 'Not for cars worth $2,000 or less, and not for antiques.',
    source: { label: 'South Carolina Code § 56-19-480 — salvage and total loss', href: 'https://www.scstatehouse.gov/code/t56c019' },
  },
  {
    state: 'South Dakota', age: true,
    note: 'The insurer decides. Not for cars more than ten model years old.',
    source: { label: 'South Dakota Codified Law 32-3-51.19 — what a salvage vehicle is', href: 'https://sdlegislature.gov/Statutes/32-3-51.19' },
  },
  {
    state: 'Tennessee', line: 75, age: true,
    note: 'Only for cars less than ten years old.',
    source: { label: 'Tennessee Department of Revenue — salvage certificates and rebuilt vehicles', href: 'https://www.tn.gov/revenue/tax-fraud/salvage-certificates-and-rebuilt-vehicles.html' },
  },
  {
    state: 'Texas', line: 100, hail: 'out',
    note: "Hail damage, paint, and sales tax aren't counted.",
    source: SRC.txSalvageManual,
  },
  {
    state: 'Utah', line: 100,
    note: 'A car that an insurer or another state calls salvage counts too.',
    source: { label: 'Utah DMV — salvage vehicles and branded titles', href: 'https://dmv.utah.gov/titles-overview/salvage-vehicles/' },
  },
  {
    state: 'Vermont',
    note: 'The insurer decides.',
    source: { label: 'Vermont Statutes, title 23, § 2091 — salvage titles', href: 'https://legislature.vermont.gov/statutes/section/23/021/02091' },
  },
  {
    state: 'Virginia', sum: true, age: true,
    note: 'Only for this model year and the five before it, or for cars worth $10,000 or more. One that an insurer takes over is salvage too.',
    source: { label: 'Code of Virginia § 46.2-1600 — what a salvage vehicle is', href: 'https://law.lis.virginia.gov/vacode/46.2-1600/' },
  },
  {
    state: 'Washington', age: true,
    note: `${NOT_WORTH_IT} Most cars that are six model years or older are left out.`,
    source: { label: 'Revised Code of Washington 46.04.514 — what a salvage vehicle is', href: 'https://app.leg.wa.gov/rcw/default.aspx?cite=46.04.514' },
  },
  {
    state: 'West Virginia', line: 75, orMore: true,
    note: 'A flooded car counts too. Damage that only affects the looks gets its own note on the title.',
    // The code's own site, code.wvlegislature.gov, sends visitors from abroad to an FBI page; this is the same section as last changed.
    source: { label: 'West Virginia Code § 17A-4-10, as of July 2025 — salvage titles', href: 'https://www.wvlegislature.gov/Bill_Status/bills_text.cfm?billdoc=hb3089%20sub2%20enr.htm&yr=2025&sesstype=RS&i=3089' },
  },
  {
    state: 'Wisconsin', line: 70, age: true, hail: 'out',
    note: "Only for cars less than seven years old. Hail damage doesn't count.",
    source: SRC.wiBrands,
  },
  {
    state: 'Wyoming', line: 75, noInsurer: true, age: true,
    note: 'When an insurer settles the claim, its total loss decides. Not for cars already titled in Wyoming with more than eight years of service.',
    source: { label: 'Wyoming DOT — salvage vehicles', href: 'https://www.dot.state.wy.us/home/titles_plates_registration/salvage_vehicles.html' },
  },
];

export const ruleOf = (state: string): StateRule => STATE_RULES.find((r) => r.state === state)!;
/** "New York" → "new-york": the row's anchor on the page. */
export const ruleAnchor = (r: StateRule) => r.state.toLowerCase().replace(/ /g, '-');

/** "More than 65%", "75% or more"; undefined without a percentage. */
export const lineText = (r: StateRule) => r.line && (r.orMore ? `${r.line}% or more` : `More than ${r.line}%`);
export const SUM_TEXT = 'More than the value minus what the wreck still brings';
/** The whole rule: "75% or more", "More than 75%, only when no insurer pays", "No percentage". */
export const ruleText = (r: StateRule) =>
  `${lineText(r) ?? (r.sum ? SUM_TEXT : 'No percentage')}${r.noInsurer ? ', only when no insurer pays' : ''}`;

const DC = 'District of Columbia';
const isState = (r: StateRule) => r.state !== DC;
const names = (rules: readonly StateRule[]) => rules.map((r) => (isState(r) ? r.state : 'Washington, DC'));
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
/** "14 states and Washington, DC", "six states". */
export const statesText = (rules: readonly StateRule[]) => {
  const n = rules.filter(isState).length;
  return `${WORDS[n] ?? n} ${n === 1 ? 'state' : 'states'}${rules.every(isState) ? '' : ' and Washington, DC'}`;
};

/** States where the line counts whoever pays for the damage. */
export const STATES_WITH_LINE = STATE_RULES.filter((r) => r.line && !r.noInsurer);
/** One entry for each percentage, lowest first. */
export const RULES_BY_LINE: { line: number; rules: readonly StateRule[] }[] = [...new Set(STATES_WITH_LINE.map((r) => r.line!))]
  .sort((a, b) => a - b)
  .map((line) => ({ line, rules: STATES_WITH_LINE.filter((r) => r.line === line) }));
/** States whose line is only for damage that no insurer pays for, highest first. */
export const RULES_NO_INSURER = STATE_RULES.filter((r) => r.noInsurer).sort((a, b) => b.line! - a.line!);
export const RULES_SUM = STATE_RULES.filter((r) => r.sum);
/** No percentage and no sum: the insurer or the owner decides. */
export const RULES_DECIDED = STATE_RULES.filter((r) => !r.line && !r.sum);
/** States whose rule stops at a certain age. */
export const RULES_WITH_AGE = STATE_RULES.filter((r) => r.age);

const lowest = RULES_BY_LINE[0];
const highest = RULES_BY_LINE[RULES_BY_LINE.length - 1];
const commonest = [...RULES_BY_LINE].sort((a, b) => b.rules.length - a.rules.length)[0];
export const COMMONEST_LINE = commonest.line;

export const RULES_ANSWER =
  `It depends on the state. In ${statesText(STATES_WITH_LINE)}, a damaged car becomes a salvage vehicle once the repairs cost a set share of its ` +
  `value, most often ${commonest.line}%. The lowest line is ${listText(names(lowest.rules))}'s ${lowest.line}%, and in ${statesText(highest.rules)} the ` +
  `repairs must cost at least as much as the car was worth. In ${statesText(RULES_DECIDED)} no percentage applies: the insurer or the owner decides.`;

export const COMMONEST_LINE_ANSWER =
  `Most often ${commonest.line}% of its value, in ${statesText(commonest.rules)}. The line is ` +
  `${RULES_BY_LINE.filter((g) => g !== commonest).map((g) => `${g.line}% in ${listText(names(g.rules))}`).join('; ')}. ` +
  'The other states have no percentage, or one that only counts when no insurer pays for the damage.';

export const NO_LINE_ANSWER =
  `${listText(names(RULES_DECIDED))} name no percentage. There a car is salvage when the insurer, or in some of them the owner, decides that a ` +
  `repair isn't worth it. Georgia also counts how many major parts must be replaced. ${listText(names(RULES_SUM))} uses a sum instead: the repairs must cost more than the car's value minus what the wreck still brings.`;

const hailIn = (how: StateRule['hail']) => listText(names(STATE_RULES.filter((r) => r.hail === how)));
export const HAIL_TEXT =
  `${hailIn('out')} leave hail damage out. ${hailIn('looks')} leaves it out when only the looks of the car suffered. ${hailIn('note')} put a hail note on the title instead.`;
export const HAIL_ANSWER =
  `Not in every state. ${HAIL_TEXT} In another state, hail repairs may count like any other damage, so read its own rule.`;
