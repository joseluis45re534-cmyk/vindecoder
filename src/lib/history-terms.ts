import { GLOSSARY, type GlossaryTerm } from '@/lib/glossary';
import type { HistoryModel } from '@/lib/history-model';

/** The glossary's words that occur in this report, for the web report and the PDF. Every report
 *  has checks for liens and recalls. */
export function termsOf({ h, mileage }: HistoryModel): GlossaryTerm[] {
  const brands = h.brands.map((b) => `${b.name} ${b.about}`).join(' ');
  const words = [brands, ...h.salvage.map((r) => r.disposition), ...h.auctions.map((a) => a.document)].join(' ');
  const salvage = h.salvage.length > 0;
  const used: [when: boolean, term: RegExp][] = [
    [true, /^NMVTIS/], [h.brands.length > 0, /^Branded title/], [salvage || /salvage/i.test(words), /^Salvage title/], [/rebuil|reconstruct/i.test(words), /^Rebuilt/],
    [/junk|scrap|dismantl|crush/i.test(words), /^Junk/], [/flood|water/i.test(words), /^Flood/], [/lemon|buy ?back/i.test(words), /^Lemon/],
    [salvage || h.auctions.some((a) => a.cashValue !== undefined), /^Total loss/], [mileage.some((p) => p.flag) || /odometer/i.test(brands), /^Odometer rollback/],
    [true, /^Lien$/], [true, /^Recall$/], [true, /^NICB/], [true, /^NHTSA/], [true, /^VIN \(/],
  ];
  return used
    .filter(([when]) => when)
    .flatMap(([, term]) => GLOSSARY.find((g) => term.test(g.term)) ?? [])
    // The glossary sets some words between dashes. In a report, brackets and commas stand there instead.
    .map((g) => ({ ...g, definition: g.definition.replace(/ — ([^—]+) — /g, ' ($1) ').replace(/ — /g, ', ') }));
}
