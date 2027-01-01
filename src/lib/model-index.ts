// Which /vin-check/[brand]/[model] pages are indexed and listed in sitemap.ts:
// the ones whose NHTSA data gives them something of their own to say. Light on
// purpose — it reads only the per-model totals (model-nhtsa-stats.ts and
// model-older-stats.ts), so the sitemap and llms.txt don't bundle the full data
// the model page renders.
// Pages that don't qualify still render for visitors, as noindex,follow.
import { MODEL_NHTSA_RETRIEVED, MODEL_NHTSA_STATS, type ModelNhtsaStats } from '@/lib/model-nhtsa-stats';
import { MODEL_OLDER_RETRIEVED, MODEL_OLDER_STATS, type ModelOlderStats } from '@/lib/model-older-stats';
import { STICKER_MAKES } from '@/lib/window-stickers';
import { getBrand } from '@/lib/brands';

const MIN_CAMPAIGNS = 3;
const MIN_COMPLAINTS = 25;

/**
 * A crash-test rating for at least one year, or enough recall campaigns or complaints that a section is more than a line,
 * for the newer model years or for the older ones.
 */
export function qualifies(s: ModelNhtsaStats | null | undefined, older: Pick<ModelOlderStats, 'recalls' | 'complaints'> | null | undefined): boolean {
  return (
    (!!s && (s.ratedYears > 0 || s.campaigns >= MIN_CAMPAIGNS || s.complaints >= MIN_COMPLAINTS)) ||
    (!!older && (older.recalls >= MIN_CAMPAIGNS || older.complaints >= MIN_COMPLAINTS))
  );
}

/** The day a model page's data was fetched: the later day when it shows older cars too. */
export const modelPageUpdated = (brand: string, model: string): string =>
  MODEL_OLDER_STATS[`${brand}/${model}`] && MODEL_OLDER_RETRIEVED > MODEL_NHTSA_RETRIEVED ? MODEL_OLDER_RETRIEVED : MODEL_NHTSA_RETRIEVED;

/** Model pages to index (brand page exists + enough NHTSA data). Feeds sitemap.ts and llms.txt. */
export function indexedModelPages(): { brand: string; model: string }[] {
  return STICKER_MAKES.filter((m) => getBrand(m.slug)).flatMap((m) =>
    m.models
      .filter((x) => qualifies(MODEL_NHTSA_STATS[`${m.slug}/${x.slug}`], MODEL_OLDER_STATS[`${m.slug}/${x.slug}`]))
      .map((x) => ({ brand: m.slug, model: x.slug })),
  );
}
