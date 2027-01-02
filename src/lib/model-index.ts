// Which /vin-check/[brand]/[model] pages are indexed and listed in sitemap.ts:
// the ones whose NHTSA data gives them something of their own to say. Light on
// purpose — it reads only the per-model totals (model-nhtsa-stats.ts and
// model-older-stats.ts), so the sitemap and llms.txt don't bundle the full data
// the model page renders.
// Pages that don't qualify still render for visitors, as noindex,follow.
import { MODEL_NHTSA_RETRIEVED, MODEL_NHTSA_STATS, type ModelNhtsaStats } from '@/lib/model-nhtsa-stats';
import { MODEL_OLDER_RETRIEVED, MODEL_OLDER_STATS, type ModelOlderStats } from '@/lib/model-older-stats';
import { MILEAGE_RETRIEVED, MILEAGE_WITHOUT } from '@/lib/mileage-stats';
import { MODEL_MAKES } from '@/lib/model-catalogue';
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

/** The day a model page's data was fetched: the latest day when it shows older cars or the typical mileage too. */
export function modelPageUpdated(brand: string, model: string): string {
  const key = `${brand}/${model}`;
  const days: string[] = [MODEL_NHTSA_RETRIEVED];
  if (MODEL_OLDER_STATS[key]) days.push(MODEL_OLDER_RETRIEVED);
  if (!MILEAGE_WITHOUT.includes(key)) days.push(MILEAGE_RETRIEVED);
  return days.sort()[days.length - 1];
}

/** Model pages to index (brand page exists + enough NHTSA data). Feeds sitemap.ts and llms.txt. */
export function indexedModelPages(): { brand: string; model: string }[] {
  return MODEL_MAKES.filter((m) => getBrand(m.slug)).flatMap((m) =>
    m.models
      .filter((x) => qualifies(MODEL_NHTSA_STATS[`${m.slug}/${x.slug}`], MODEL_OLDER_STATS[`${m.slug}/${x.slug}`]))
      .map((x) => ({ brand: m.slug, model: x.slug })),
  );
}
