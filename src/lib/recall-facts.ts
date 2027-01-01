// What /most-recalled-cars, its FAQ, llms.txt, llms-full.txt and the model pages say about recall counts. Every
// figure comes from a generated file (./recall-ranking.ts, ./model-nhtsa-stats.ts): never type a number here, or
// the texts go wrong the next time the scripts run.
import { getBrand } from '@/lib/brands';
import { getStickerModel } from '@/lib/window-stickers';
import { formatRevised } from '@/lib/site';
import { REPAIRED_BY_AGE_TEXT } from '@/lib/problem-figures';
import { count, listText, monthText, percent } from '@/lib/wording';
import { MODEL_NHTSA_RETRIEVED, MODEL_NHTSA_STATS, MODEL_NHTSA_YEARS } from '@/lib/model-nhtsa-stats';
import { MODEL_OLDER_RETRIEVED, MODEL_OLDER_YEARS } from '@/lib/model-older-stats';
import {
  FEWEST_RECALLS, MOST_RECALLED, MOST_RECALLED_OLDER, RECALL_COMPANIES, RECALL_COMPANIES_SINCE, RECALL_COMPANIES_THROUGH, RECALL_REPAIRS,
  RECALL_SUMMARY, REPAIRS_BEFORE,
  type RecallModel,
} from '@/lib/recall-ranking';

export const RECALL_RANKING_PATH = '/most-recalled-cars';
export const RECALL_YEARS = `${MODEL_NHTSA_YEARS.first}–${MODEL_NHTSA_YEARS.last}`;
/** The cars before those years: "2010–2019". */
export const OLDER_YEARS = `${MODEL_OLDER_YEARS.first}–${MODEL_OLDER_YEARS.last}`;
/** All the model years our model pages and the table to download cover. */
export const ALL_RECALL_YEARS = `${MODEL_OLDER_YEARS.first}–${MODEL_NHTSA_YEARS.last}`;

/** How many brands the models we track belong to. */
export const RECALL_BRANDS = new Set(Object.keys(MODEL_NHTSA_STATS).map((key) => key.split('/')[0])).size;

/** "Ford F-150". */
export const recallModelName = (m: RecallModel) =>
  `${getBrand(m.brand)?.name ?? m.brand} ${getStickerModel(m.brand, m.model)?.model.name ?? m.model}`;
export const recallModelPath = (m: RecallModel) => `/vin-check/${m.brand}/${m.model}`;

/** 58,400,000 → "58.4 million". */
export const millions = (n: number) => `${(n / 1e6).toFixed(1)} million`;

const [no1, no2, no3] = MOST_RECALLED;
const asOf = formatRevised(MODEL_NHTSA_RETRIEVED);

/** Shown first on the page. */
export const MOST_RECALLED_ANSWER =
  `The ${recallModelName(no1)} has the most recalls of the ${RECALL_SUMMARY.models} models we track. NHTSA lists ${no1.recalls} recalls ` +
  `for ${RECALL_YEARS} model years as of ${asOf}. The ${recallModelName(no2)} (${no2.recalls}) and ${recallModelName(no3)} (${no3.recalls}) ` +
  `come next. The number shows how often a model was recalled. It doesn't say how many cars had the problem, or whether one car was repaired.`;

const olderFirst = MOST_RECALLED_OLDER.filter((m) => m.rank === 1);
const olderNext = MOST_RECALLED_OLDER.slice(olderFirst.length, olderFirst.length + 2);
export const MOST_RECALLED_OLDER_ANSWER =
  `The ${listText(olderFirst.map(recallModelName))} ${olderFirst.length > 1 ? 'have' : 'has'} the most, with ${olderFirst[0].recalls} recalls` +
  `${olderFirst.length > 1 ? ' each' : ''} for ${OLDER_YEARS} model years, as of ${formatRevised(MODEL_OLDER_RETRIEVED)}. ` +
  `The ${listText(olderNext.map((m) => `${recallModelName(m)} (${m.recalls})`))} ${olderNext.length > 1 ? 'come' : 'comes'} next.`;

const [co1, co2, co3] = RECALL_COMPANIES;
export const MOST_RECALLED_COMPANY_ANSWER =
  `${co1.name} (${co1.brands.replace(/, ([^,]+)$/, ' and $1')}) filed the most: ${count(co1.recalls)} vehicle recalls from January ${RECALL_COMPANIES_SINCE} ` +
  `through ${formatRevised(RECALL_COMPANIES_THROUGH)}. ${co2.name} filed ${count(co2.recalls)} and ${co3.name} ${count(co3.recalls)}.`;

const none = FEWEST_RECALLS.filter((m) => m.recalls === 0).map(recallModelName);
const one = FEWEST_RECALLS.filter((m) => m.recalls === 1).map(recallModelName);
/** Only models NHTSA lists for every one of the years, so a model that was on sale for one year doesn't win. */
export const FEWEST_RECALLS_ANSWER = [
  none.length ? `As of ${asOf}, NHTSA lists no recall for the ${RECALL_YEARS} ${listText(none)}.` : '',
  one.length ? `The ${listText(one)} ${one.length === 1 ? 'has' : 'have'} one each.`.replace(/has one each/, 'has one') : '',
].filter(Boolean).join(' ');

/** NHTSA's study of all light vehicles: the older the car, the less likely the repair. */
export const REPAIRED_BY_AGE_ANSWER = `It depends on the age of the car. ${REPAIRED_BY_AGE_TEXT}`;
/** The models we track, from the makers' latest reports. NHTSA warns against comparing makers by these shares: don't. */
export const REPAIRED_HERE_ANSWER =
  `Of the vehicles in recalls of ${RECALL_YEARS} models, ${percent(RECALL_REPAIRS.share)} were repaired, by the makers' latest reports to NHTSA. ` +
  `That covers the ${count(RECALL_REPAIRS.recalls)} recalls reported before ${monthText(REPAIRS_BEFORE)} that have a figure. In ${count(RECALL_REPAIRS.few)} of them, ` +
  `fewer than three in four vehicles were repaired.`;

/** Where a model stands: how many of the models we track have more recalls than `recalls`. */
export const modelsWithMoreRecalls = (recalls: number) =>
  Object.values(MODEL_NHTSA_STATS).filter((s) => s.campaigns > recalls).length;
