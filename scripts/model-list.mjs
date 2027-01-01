// The models with a page of their own (/vin-check/[brand]/[model]), for the NHTSA scripts: the window-sticker catalogue
// (src/lib/window-stickers.ts) plus the list in src/lib/model-catalogue.ts. The scripts run without TypeScript, so both files
// are read as text; a changed format stops the run instead of dropping models.
import fs from 'node:fs';
import path from 'node:path';

const read = (f) => fs.readFileSync(path.join(process.cwd(), 'src', 'lib', f), 'utf8');
const models = (list) => [...list.matchAll(/\['([^']+)', '([^']+)'\]/g)].map(([, slug, name]) => ({ slug, name }));

/** Name of each brand that has a page, by slug, as src/lib/brands.ts (and NHTSA) spells it. */
export const brandNames = () => new Map([...read('brands.ts').matchAll(/slug: '([^']+)', name: '([^']+)'/g)].map(([, slug, name]) => [slug, name]));

/** [{ slug, name, models: [{ slug, name }] }] for every brand that has a page. */
export function modelMakes() {
  const makes = [...read('window-stickers.ts').matchAll(/\{ slug: '([^']+)', name: '[^']+', models: \[(.*?)\] \}/g)].map(([, slug, list]) => ({ slug, models: models(list) }));
  const more = [...read('model-catalogue.ts').matchAll(/\{ slug: '([^']+)', models: \[(.*?)\] \}/g)].map(([, slug, list]) => ({ slug, models: models(list) }));
  const size = (list) => list.reduce((n, m) => n + m.models.length, 0);
  if (size(makes) < 150 || size(more) < 50) throw new Error(`Parsed only ${size(makes)} models from window-stickers.ts and ${size(more)} from model-catalogue.ts. Has a format changed?`);
  for (const { slug, models: list } of more) {
    const make = makes.find((m) => m.slug === slug);
    if (!make) throw new Error(`model-catalogue.ts has models for "${slug}", which window-stickers.ts doesn't list`);
    for (const model of list) {
      if (make.models.some((x) => x.slug === model.slug)) throw new Error(`${slug}/${model.slug} is listed twice`);
      make.models.push(model);
    }
  }
  const names = brandNames();
  return makes.filter((m) => names.has(m.slug)).map((m) => ({ ...m, name: names.get(m.slug) }));
}
