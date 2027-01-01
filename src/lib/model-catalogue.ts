// Every model with a page of its own, /vin-check/[brand]/[model]: the window-sticker catalogue (window-stickers.ts) plus MORE,
// the models that have no window-sticker page. MORE holds cars that are common on the used market, many of them no longer sold
// new. The model pages, sitemap.ts, llms.txt, the recall ranking and the NHTSA scripts (scripts/model-list.mjs reads both files)
// all start from this list, so a model is added here and then fetched: see "Model pages show NHTSA data" in CLAUDE.md.
import { STICKER_MAKES, type StickerMake, type StickerModel } from '@/lib/window-stickers';

// Left out on purpose: models whose recalls are nearly all those of a sister model, because the two pages would read alike
// (Silverado 3500 and Sierra 3500 next to the 2500s; the Atlas Cross Sport page was 80% the same as the Atlas page).
// Keep one brand per line in this form: the scripts read it as text. [slug, name as NHTSA and the maker write it]
const MORE: { slug: string; models: [string, string][] }[] = [
  { slug: 'toyota', models: [['avalon', 'Avalon'], ['c-hr', 'C-HR'], ['corolla-cross', 'Corolla Cross'], ['grand-highlander', 'Grand Highlander'], ['prius-c', 'Prius c'], ['prius-v', 'Prius v'], ['venza', 'Venza'], ['yaris', 'Yaris'], ['land-cruiser', 'Land Cruiser'], ['fj-cruiser', 'FJ Cruiser']] },
  { slug: 'honda', models: [['fit', 'Fit'], ['crosstour', 'Crosstour']] },
  { slug: 'nissan', models: [['armada', 'Armada'], ['leaf', 'Leaf'], ['rogue-sport', 'Rogue Sport'], ['juke', 'Juke'], ['xterra', 'Xterra'], ['quest', 'Quest'], ['370z', '370Z']] },
  { slug: 'hyundai', models: [['ioniq-5', 'Ioniq 5'], ['santa-cruz', 'Santa Cruz'], ['veloster', 'Veloster'], ['genesis', 'Genesis'], ['azera', 'Azera']] },
  { slug: 'kia', models: [['optima', 'Optima'], ['rio', 'Rio'], ['sedona', 'Sedona'], ['seltos', 'Seltos'], ['ev6', 'EV6']] },
  { slug: 'mazda', models: [['cx-90', 'CX-90'], ['cx-3', 'CX-3'], ['cx-7', 'CX-7'], ['mazda5', 'Mazda5']] },
  { slug: 'lexus', models: [['gs', 'GS'], ['ct-200h', 'CT 200h'], ['rc', 'RC']] },
  { slug: 'acura', models: [['tl', 'TL'], ['tsx', 'TSX']] },
  { slug: 'infiniti', models: [['g37', 'G37'], ['qx56', 'QX56']] },
  { slug: 'mitsubishi', models: [['lancer', 'Lancer']] },
  { slug: 'ford', models: [['fusion', 'Fusion'], ['focus', 'Focus'], ['fiesta', 'Fiesta'], ['taurus', 'Taurus'], ['flex', 'Flex'], ['ecosport', 'EcoSport'], ['c-max', 'C-Max'], ['bronco-sport', 'Bronco Sport'], ['mustang-mach-e', 'Mustang Mach-E'], ['transit', 'Transit'], ['transit-connect', 'Transit Connect']] },
  { slug: 'chevrolet', models: [['cruze', 'Cruze'], ['impala', 'Impala'], ['blazer', 'Blazer'], ['bolt-ev', 'Bolt EV'], ['volt', 'Volt'], ['sonic', 'Sonic'], ['spark', 'Spark'], ['hhr', 'HHR'], ['avalanche', 'Avalanche'], ['captiva-sport', 'Captiva Sport'], ['express', 'Express']] },
  { slug: 'jeep', models: [['patriot', 'Patriot'], ['liberty', 'Liberty']] },
  { slug: 'dodge', models: [['grand-caravan', 'Grand Caravan'], ['journey', 'Journey'], ['dart', 'Dart'], ['avenger', 'Avenger'], ['caliber', 'Caliber'], ['nitro', 'Nitro']] },
  { slug: 'chrysler', models: [['200', '200'], ['town-and-country', 'Town & Country']] },
  { slug: 'buick', models: [['lacrosse', 'LaCrosse'], ['regal', 'Regal'], ['verano', 'Verano']] },
  { slug: 'cadillac', models: [['srx', 'SRX'], ['cts', 'CTS'], ['ats', 'ATS'], ['xts', 'XTS'], ['ct6', 'CT6']] },
  { slug: 'lincoln', models: [['mkz', 'MKZ'], ['mkx', 'MKX'], ['mkc', 'MKC'], ['mks', 'MKS'], ['mkt', 'MKT'], ['continental', 'Continental']] },
  { slug: 'bmw', models: [['2-series', '2 Series'], ['4-series', '4 Series'], ['7-series', '7 Series'], ['x2', 'X2'], ['x4', 'X4'], ['x6', 'X6'], ['i3', 'i3']] },
  { slug: 'mercedes-benz', models: [['cla', 'CLA'], ['glb', 'GLB'], ['glk', 'GLK'], ['m-class', 'M-Class'], ['gla', 'GLA'], ['a-class', 'A-Class'], ['cls', 'CLS'], ['gl-class', 'GL-Class']] },
  { slug: 'audi', models: [['a3', 'A3'], ['a5', 'A5'], ['a7', 'A7'], ['tt', 'TT']] },
  { slug: 'volkswagen', models: [['beetle', 'Beetle'], ['cc', 'CC'], ['touareg', 'Touareg']] },
  { slug: 'volvo', models: [['xc70', 'XC70'], ['s80', 'S80']] },
  { slug: 'land-rover', models: [['range-rover-evoque', 'Range Rover Evoque'], ['discovery-sport', 'Discovery Sport'], ['lr4', 'LR4'], ['lr2', 'LR2']] },
  { slug: 'jaguar', models: [['xe', 'XE'], ['xj', 'XJ']] },
  { slug: 'fiat', models: [['500', '500'], ['500l', '500L']] },
];

export const MODEL_MAKES: StickerMake[] = STICKER_MAKES.map((m) => ({
  ...m,
  models: [...m.models, ...(MORE.find((x) => x.slug === m.slug)?.models ?? []).map(([slug, name]) => ({ slug, name }))],
}));

export const getModelMake = (slug: string): StickerMake | undefined => MODEL_MAKES.find((m) => m.slug === slug);

export function getModel(makeSlug: string, modelSlug: string): { make: StickerMake; model: StickerModel } | undefined {
  const make = getModelMake(makeSlug);
  const model = make?.models.find((x) => x.slug === modelSlug);
  return make && model ? { make, model } : undefined;
}
