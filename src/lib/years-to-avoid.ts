// What /years-to-avoid, its FAQ, the card on /problems and llms-full.txt say about model years. Every figure comes from a generated
// file (./model-years-stats.ts): never type a number here, or the texts go wrong the next time the scripts run.
import { ENOUGH_COMPLAINTS, ENOUGH_YEARS } from '@/lib/model-years';
import { YEARS_COMPARED, YEARS_STAND_OUT, type ComparedModel } from '@/lib/model-years-stats';
import { count, listText, thePart, yearsText } from '@/lib/wording';

export const YEARS_PATH = '/years-to-avoid';

/** "2010 Toyota Prius". */
export const yearAndName = (m: ComparedModel) => `${listText(m.years.map(String))} ${m.name}`;
const yearsWithCount = (years: readonly number[], complaints: number) => `${yearsText(years)} (${count(complaints)}${years.length > 1 ? ' each' : ''})`;
/** The year with the most complaints: "2010 (1,682)", "2013 and 2019 (23 each)". */
export const firstYear = (m: ComparedModel) => yearsWithCount(m.years, m.complaints);
/** The year with the second most: "2012 (104)", "2010 and 2014 (72 each)". Call it "second most", never "next year". */
export const secondYear = (m: ComparedModel) => yearsWithCount(m.next.years, m.next.complaints);
/** How many times as many complaints as that second year: "16", "6.7". */
export const timesSecond = (m: ComparedModel) => {
  const times = m.complaints / Math.max(1, m.next.complaints);
  return String(times >= 10 ? Math.round(times) : Math.round(times * 10) / 10);
};

const { models, from, to, newModels, everyYear, parts } = YEARS_COMPARED;
const [no1, no2, no3] = YEARS_STAND_OUT;

/** Shown first on the page. */
export const YEARS_ANSWER =
  'NHTSA names no model years to avoid, but the complaints owners file with it show which ones stand out. Compared at the same age, the ' +
  `${yearAndName(no1)}, ${yearAndName(no2)} and ${yearAndName(no3)} drew far more complaints than any other year of the same model. ` +
  `Our list covers ${models} models. A listed year is a reason to look closer, not proof of a bad car.`;

export const FIRST_YEAR_ANSWER =
  `The first model year often draws the most complaints. ${newModels.models} models in our list were new after ${from}, or came back under a new ` +
  `name or after a break. For ${newModels.first} of them, the first year had the most, compared at the same age. If every year had the same ` +
  `chance, it would be about ${newModels.chance}. The second year had the most for ${newModels.second < newModels.chance ? 'only ' : ''}${newModels.second}.`;

export const ONE_YEAR_ANSWER =
  `No. ${everyYear.models} of the models can be compared for every model year from ${from} to ${to}. Over all of them, ${everyYear.most.year} cars drew the ` +
  `most complaints in their first three years (${count(everyYear.most.complaints)}) and ${everyYear.fewest.year} cars the fewest ` +
  `(${count(everyYear.fewest.complaints)}). Which year stands out depends on the model.`;

const [part1, part2, part3] = parts.map((p) => ({ name: thePart(p.part), models: p.models }));
export const YEAR_PARTS_ANSWER =
  `In the model year with the most complaints, owners name ${part1.name} most for ${part1.models} of the ${models} models, ${part2.name} for ` +
  `${part2.models} and ${part3.name} for ${part3.models}. Ask a mechanic to check the part our list names for the car you want.`;

export const MISSING_YEARS_ANSWER =
  `We compare a model when at least ${ENOUGH_YEARS} of its model years are old enough, and one of them has ${ENOUGH_COMPLAINTS} early complaints or more. ` +
  `Cars of ${to + 1} and later are still too new, our figures start with ${from} models, and we track popular models, not every car on the road.`;
