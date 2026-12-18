// The vehicle history report as a PDF: what a customer downloads, prints or shows a
// seller. Page 1 is the summary (the verdict, key findings, the eight checks and where to
// find what). Then come the dated history, the records of each section, the photos, the
// risk score and what to do before buying.
//
// A pure function of the mapped FullReport plus the photo bytes the route downloads, so it
// also runs in Node. What the report says is worked out in src/lib/pdf/report-model.ts, how
// things look in src/lib/pdf/kit.ts, and src/lib/pdf/writer.ts writes the file (no PDF
// library: computing time on Cloudflare's edge is short). It renders only what the data
// contains, never invents records, and never drops one either.

import { CAR, type IconName } from '@/lib/pdf/assets';
import { BOTTOM, C, M, Sheet, T, TONE, W, clip, fitsSide, lines, tint, type Row, type Style } from '@/lib/pdf/kit';
import {
  buyerSteps, brandName, dateField, dateText, dayNumber, dayText, find, list, mileageText, milesText, parseDay, properName, rec,
  reportModel, str, tidy, tierTone, worse, yearsOf, type Check, type CheckId, type Finding, type Reading, type ReportModel, type Tone,
} from '@/lib/pdf/report-model';
import { color, fit, pdfSafe, textWidth, type PdfImage } from '@/lib/pdf/writer';
import { GLOSSARY } from '@/lib/glossary';
import type { FullReport } from '@/lib/goodcar';
import type { PdfPhoto } from '@/lib/report-build';
import {
  countSummary, countText, damageElsewhereNote, humanizeKey, missingDetailsNote, recordFields, riskEstimates, riskScoreNote, specRows,
  thousands, type FieldRow,
} from '@/lib/report-format';
import { SITE_URL, SUPPORT_EMAIL } from '@/lib/site';

export { pdfSafe } from '@/lib/pdf/writer';

export interface PdfOptions {
  /** The vehicle's photos as JPEG/PNG bytes (downloaded by the route, best-effort). */
  photos?: PdfPhoto[];
  /** How many photos the report has in total (the online report shows all). */
  photoTotal?: number;
}

interface Ctx {
  s: Sheet;
  report: FullReport;
  m: ReportModel;
  /** Photos that could be embedded. */
  photos: PdfImage[];
  photoTotal: number;
  /** "Records as of … · Downloaded …" */
  dates: string;
}

/** A section of the report after page 1. */
interface Part {
  id: string;
  title: string;
  draw: () => void;
}

const SITE = SITE_URL.replace(/^https?:\/\//, '');
const TEST_NOTE =
  "Made with the data provider's test key, which sends sample data: the vehicle details and figures may not match this VIN, and records are counted but not listed. A report made with the live key lists the records themselves.";
const NMVTIS_SUMMARY =
  'NMVTIS holds title and brand information reported by state titling agencies, plus total-loss and salvage reports from insurers and junk and salvage yards. Some states do not yet provide complete data, so NMVTIS does not contain information on every vehicle, and it does not include detailed repair history. Significant past damage may not appear if the vehicle was never declared a total loss by an insurer or branded by a state, and states report on different schedules, so recent events may be missing. A vehicle history report is not a substitute for an independent vehicle inspection.';
const NMVTIS_DISCLAIMER = 'https://vehiclehistory.bja.ojp.gov/sites/vehiclehist/files/media/document/CAPDisclaimer_1_0.pdf';

const ICON: Record<CheckId, IconName> = {
  title: 'file-text', salvage: 'triangle-alert', accidents: 'car', odometer: 'gauge',
  theft: 'shield-check', liens: 'badge-dollar-sign', auctions: 'gavel', recalls: 'bell',
};

const plural = (n: number, w: string) => countText(n, w, `${w}s`);
const sum = (rows: { h: number }[]) => rows.reduce((t, r) => t + r.h, 0);

export async function buildReportPdf(report: FullReport, generatedAtISO: string, opts: PdfOptions = {}): Promise<Uint8Array> {
  const m = reportModel(report);
  const created = new Date(generatedAtISO);
  const s = new Sheet(
    { title: `Vehicle history report: ${pdfSafe(m.name)}, VIN ${report.vin}`, subject: 'Vehicle history report', author: 'CarVinLookup', created },
    (sheet) => sheet.pdf.pageIndex > 0 && runningHeader(sheet, m.name, report.vin),
  );

  // A stored report can be weeks old, so it says when its records were made.
  const asOf = parseDay(rec(report.raw).generated_at);
  const today = parseDay(generatedAtISO);
  const dates = [asOf && `Records as of ${dayText(asOf)}`, today && (!asOf || dayNumber(asOf) !== dayNumber(today)) && `Downloaded ${dayText(today)}`]
    .filter(Boolean)
    .join('  ·  ');

  const photos: PdfImage[] = [];
  for (const p of opts.photos ?? []) {
    const image = s.pdf.image(p.bytes);
    if (image) photos.push(image); // one we can't read is left out
  }
  const ctx: Ctx = { s, report, m, photos, photoTotal: Math.max(opts.photoTotal ?? 0, photos.length), dates };

  s.newPage();
  const parts = partsOf(ctx);
  cover(ctx, parts);
  for (const p of parts) {
    try {
      p.draw();
    } catch (e) {
      // Data in a shape we have never seen must not cost the buyer the whole file.
      console.error('report-pdf: a section could not be drawn', e);
      s.notice('info', 'This part could not be added to the PDF.', 'See it in your online report.');
    }
  }
  s.finish((page, count) => footer(s, page, count));
  return s.pdf.save();
}

// ---------- Every page ----------

function runningHeader(s: Sheet, name: string, vin: string): void {
  s.pdf.decor(() => {
    s.logo(M, 27, 15);
    const w = s.pdf.text(vin, M + W, 38.5, { ...T.mono, size: 8 }, 'right');
    s.pdf.text(fit(pdfSafe(name), 'semibold', 8, 240), M + W - w - 10, 38.5, { font: 'semibold', size: 8, color: C.soft }, 'right');
    s.pdf.line(M, 50, M + W, 50, C.line);
  });
}

function footer(s: Sheet, page: number, count: number): void {
  const { pdf } = s;
  pdf.line(M, 750, M + W, 750, C.line);
  pdf.text('Sources: NMVTIS (via an approved data provider), insurers, salvage auctions, NHTSA.', M, 760.5, T.tiny);
  pdf.text('This report shows what was reported to these databases. It is not a substitute for a professional inspection.', M, 769.5, T.tiny);
  pdf.text(`Page ${page} of ${count}`, M + W, 769.5, { ...T.tiny, font: 'semibold', color: C.soft }, 'right');
  const sw = textWidth(SITE, 'bold', 7.4);
  pdf.text(SITE, M + W, 760.5, { font: 'bold', size: 7.4, color: C.blue }, 'right');
  pdf.link(M + W - sw, 753, sw, 9, SITE_URL, SITE);
}

// ---------- Page 1 ----------

const TILE_H = 58;
const GLANCE_H = 20 + TILE_H * 2 + 8 + 24;

function cover(ctx: Ctx, parts: Part[]): void {
  const { s, m } = ctx;
  s.logo(M, 30, 27);
  s.pdf.in('H1', () => s.pdf.text('Vehicle History Report', M + W, 42.5, { font: 'display', size: 13.5, color: C.ink }, 'right'));
  s.pdf.in('P', () => s.pdf.text(ctx.dates, M + W, 55, { ...T.tiny, size: 7.4 }, 'right'));
  s.y = 70;
  hero(ctx);
  if (m.testMode) s.notice('warn', 'Test report.', TEST_NOTE);
  verdict(ctx);
  keyFindings(ctx, BOTTOM - s.y - GLANCE_H);
  glance(ctx, parts);
  contents(ctx, parts);
}

/** The vehicle: name, VIN, key facts and its photo. */
function hero({ s, m, report, photos }: Ctx): void {
  const { pdf } = s;
  const sp = rec(report.specs);
  // "4WD/4-Wheel Drive/4x4" → "4WD": the full wording is under Vehicle details.
  const short = (v: unknown) => properName(str(v).split('/')[0]);
  const facts = (
    [
      ['Last mileage', m.latest?.text], ['Body', short(sp.bodyStyle)], ['Engine', str(sp.engine)], ['Drive', short(sp.drivetrain)],
      ['Fuel', short(sp.fuelType)], ['Transmission', short(sp.transmission)], ['Country', properName(sp.country)],
    ] as [string, string | undefined][]
  )
    .filter((f): f is [string, string] => !!f[1])
    .slice(0, 6);

  const photoW = 208;
  const pad = 18;
  const w = W - photoW - pad * 2;
  let nameStyle: Style = { font: 'display', size: 20, lead: 23, color: C.white };
  if (lines(m.name, nameStyle, w).length > 2) nameStyle = { ...nameStyle, size: 15.5, lead: 18 };
  const name = clip(m.name, nameStyle, w, 3);
  const cell = (w - 20) / 3;
  const value: Style = { ...T.value, size: 8.4, lead: 10.6, color: C.white };
  const rows = [facts.slice(0, 3), facts.slice(3)]
    .filter((r) => r.length)
    .map((r) => r.map(([label, v]) => ({ label, text: clip(v, value, cell, 2) })));
  const rowH = rows.map((r) => 11 + Math.max(...r.map((c) => c.text.length)) * value.lead + 7);
  const h = Math.max(photos[0] ? 146 : 118, pad + name.length * nameStyle.lead + 8 + 22 + 14 + rowH.reduce((t, x) => t + x, 0) - 7 + pad - 2);
  const top = s.y;

  pdf.gradient(M, top, W, h, 12, color('#0b1f4b'), color('#1d4ed8'));
  if (photos[0]) pdf.in('Figure', () => pdf.picture(photos[0], M + W - photoW, top, photoW, h, [0, 12, 12, 0]), `Photo of the ${pdfSafe(m.name)}`);
  else {
    const k = 170 / 200;
    for (const d of [CAR.body, CAR.glass, CAR.lines, CAR.lights, CAR.mirrors]) {
      pdf.path(d, M + W - photoW + 12, top + h / 2 - 46 * k, k, { stroke: color('#93b4f8'), line: 1.3 });
    }
  }
  let y = top + pad - 2;
  const x = M + pad;
  pdf.in('H2', () => s.put(name, x, y, nameStyle));
  y += name.length * nameStyle.lead + 8;
  const vin = pdfSafe(report.vin);
  const vinW = textWidth(vin, 'mono', 10.6, 0.3);
  pdf.rect(x, y, vinW + 42, 20, { fill: color('#1e3a8a'), stroke: color('#3b62c4'), line: 0.6, r: 6 });
  pdf.in('P', () => {
    pdf.text('VIN', x + 10, y + 13.3, { font: 'bold', size: 7.4, color: color('#bfdbfe'), track: 0.4 });
    pdf.text(vin, x + 31, y + 13.8, { font: 'mono', size: 10.6, color: C.white, track: 0.3 });
  });
  y += 22 + 12;
  rows.forEach((row, r) => {
    row.forEach((c, i) =>
      pdf.in('P', () => {
        s.label(c.label, x + i * (cell + 10), y, cell, color('#bfdbfe'));
        s.put(c.text, x + i * (cell + 10), y + 9.5, value);
      }),
    );
    y += rowH[r];
  });
  s.y = top + h + 10;
}

/** One sentence on how the vehicle looks: the provider's own when the records agree with it. */
function verdict({ s, m, report }: Ctx): void {
  const rp = rec(report.riskProfile);
  const tier = tierTone(rp.tier);
  const theirs = !!str(rp.headline) && !worse(m.overall, tier);
  // A test report counts records without listing them, so it can't be called clean.
  if (m.testMode && !theirs) return;
  const own = m.findings.length && m.findings.every((f) => f.gap) ? ['Some records are counted but not listed', `The details of the records below were not included in this report. Email ${SUPPORT_EMAIL} and we will look into it.`] : {
    bad: ['Problems are on record for this vehicle', 'Read the findings below before you agree on a price, and have the vehicle inspected.'],
    warn: ['Some records need a closer look', 'Clear up the points below with the seller before you buy.'],
    ok: ['No problems reported', 'The databases we checked hold no problem records for this VIN. That is not proof that nothing happened, so have the vehicle inspected before you buy.'],
  }[m.overall];
  const [title, text] = theirs ? [str(rp.headline), tidy(rp.summary)] : own;
  const tone = theirs ? tier : m.overall;
  const heading: Style = { font: 'display', size: 13, lead: 15.5, color: TONE[tone].text };
  const w = W - 25 - 32;
  const top = clip(title, heading, w, 2);
  const body = text ? clip(text, T.small, w, 3) : [];
  s.card(
    [{
      h: top.length * heading.lead + body.length * T.small.lead + (body.length ? 2 : 0),
      draw: (x, y) => {
        s.mark(tone, x + 11, y + 12, 10);
        s.pdf.in('H2', () => s.put(top, x + 32, y - 1, heading));
        s.pdf.in('P', () => s.put(body, x + 32, y + top.length * heading.lead + 1.5, tint(T.small, C.text)));
      },
    }],
    { tone, pad: 11, gap: 10 },
  );
}

/** The findings, worst first, beside the risk score. `room` is the height they may take. */
function keyFindings(ctx: Ctx, room: number): void {
  const { s, m, report } = ctx;
  const { pdf } = s;
  const rp = rec(report.riskProfile);
  const score = str(rp.score) ? Number(rp.score) : NaN;
  const counts = [
    countText(m.titles.length, 'title record', 'title records'), countText(m.salvage.length, 'salvage record', 'salvage records'),
    countText(m.accidents.length, 'accident record', 'accident records'), countText(m.odometer.length, 'odometer reading', 'odometer readings'),
    countText(m.auctions.length, 'auction record', 'auction records'), countText(m.liens.length, 'lien record', 'lien records'),
    countText(m.recalls.length, 'safety recall', 'safety recalls'), countText(ctx.photoTotal, 'photo', 'photos'),
  ].filter((t) => !t.startsWith('0 '));
  const side = Number.isFinite(score) || counts.length > 2 ? 158 : 0;
  const w = W - (side ? side + 10 : 0);

  // With nothing to report, the list says what was checked and came back empty.
  const found: (Omit<Finding, 'tone'> & { tone: Tone })[] = m.findings.length
    ? [...m.findings]
    : m.checks
        .filter((c) => c.tone === 'ok' || c.tone === 'warn')
        .map((c) => ({ tone: c.tone, title: (c.tone === 'ok' ? c.notes[0] : c.notes[0]?.split('. ')[0]) || c.status, detail: '', to: c.id }));
  if (!found.length && !side) return;
  // Beside problems, also say what came back empty.
  const clear = m.findings.length ? m.checks.filter((c) => c.tone === 'ok') : [];
  if (clear.length) found.push({ tone: 'ok', title: 'Nothing reported', detail: clear.map((c) => c.label).join(' · '), to: clear[0].id });
  const heading: Style = { ...T.value, size: 8.9, lead: 11.4 };
  const tw = w - 14 - 22 - 48;
  const rows = found.map((f) => {
    const title = clip(f.title, heading, tw, 2);
    const detail = f.detail ? clip(f.detail, T.small, tw, 2) : [];
    return { f, title, detail, h: title.length * heading.lead + detail.length * 10.6 + 9 };
  });
  const head = 27;
  let shown = rows.length;
  let h = head + sum(rows) + 4;
  while (shown > 1 && h > room) {
    shown -= 1;
    h = head + sum(rows.slice(0, shown)) + 14 + 4;
  }
  h = Math.max(h, side ? 134 : 0);
  const top = s.y;
  pdf.rect(M, top, w, h, { fill: C.white, stroke: C.line, line: 0.75, r: 8 });
  pdf.in('H2', () => s.put(m.findings.length ? 'Key findings' : 'What we checked', M + 14, top + 10, T.h2));
  let y = top + head;
  rows.slice(0, shown).forEach(({ f, title, detail, h: rh }) => {
    s.mark(f.tone, M + 21, y + 8, 5.8);
    pdf.in('P', () => {
      s.put(title, M + 36, y + 1.4, heading);
      s.put(detail, M + 36, y + 1.8 + title.length * heading.lead, { ...T.small, lead: 10.6 });
      s.jump({
        to: partFor(ctx, f.to), label: f.title, box: [M + 8, y - 1, w - 16, rh],
        number: { x: M + w - 14, y: y + 10.4, style: { font: 'semibold', size: 7.6, color: C.blue }, text: (p) => `Page ${p}` },
      });
    });
    y += rh;
  });
  if (shown < rows.length) pdf.in('P', () => s.put(`${plural(rows.length - shown, 'more point')} on the next pages.`, M + 36, y, T.small));

  if (side) {
    const x = M + w + 10;
    const mid = x + side / 2;
    pdf.rect(x, top, side, h, { fill: C.white, stroke: C.line, line: 0.75, r: 8 });
    if (Number.isFinite(score)) {
      const tone = tierTone(rp.tier);
      const t = top + (h - 134) / 2;
      pdf.in('P', () => s.put('Risk score', mid, t + 10, T.h2, undefined, 'center'));
      s.dial(mid, t + 84, 46, score, tone);
      const tier = properName(rp.tier);
      pdf.in('P', () => {
        const text = tier && `${tier[0].toUpperCase()}${tier.slice(1)}${/risk/i.test(tier) ? '' : ' risk'}`;
        s.put([fit(pdfSafe(text), 'bold', 9.4, side - 16)], mid, t + 97, { ...T.h2, size: 9.4, color: TONE[tone].text }, undefined, 'center');
        s.put('Higher means more risk', mid, t + 111, T.tiny, undefined, 'center');
      });
    } else {
      pdf.in('H2', () => s.put('Records on file', x + 14, top + 10, T.h2));
      pdf.in('P', () => s.put(counts, x + 14, top + 27, { ...T.small, lead: 13 }));
    }
  }
  s.y = top + h + 12;
}

/** The eight checks, each with its status. */
function glance(ctx: Ctx, parts: Part[]): void {
  const { s, m } = ctx;
  const { pdf } = s;
  pdf.in('H2', () => s.put('History at a glance', M, s.y, { ...T.h1, size: 12 }));
  s.y += 20;
  const gap = 8;
  const w = (W - gap * 3) / 4;
  m.checks.forEach((c, i) => {
    const x = M + (i % 4) * (w + gap);
    const y = s.y + Math.floor(i / 4) * (TILE_H + gap);
    const strong = c.tone === 'bad' || c.tone === 'warn';
    pdf.rect(x, y, w, TILE_H, { fill: strong ? TONE[c.tone].soft : C.white, stroke: strong ? TONE[c.tone].line : C.line, line: 0.75, r: 8 });
    s.icon(ICON[c.id], x + 10, y + 8, 16, strong ? TONE[c.tone].solid : C.mute, 1.8);
    s.mark(c.tone, x + w - 16, y + 16, 6.2);
    pdf.in('P', () => {
      const status = pdfSafe(c.status);
      let size = 9.2;
      while (size > 7 && textWidth(status, 'bold', size) > w - 20) size -= 0.2;
      pdf.text(fit(status, 'bold', size, w - 20), x + 10, y + 39, { font: 'bold', size, color: strong ? TONE[c.tone].text : C.ink });
      pdf.text(c.label, x + 10, y + 49.6, { font: 'regular', size: 7.4, color: C.soft });
      if (parts.length) s.jump({ to: partFor(ctx, c.id), label: `${c.label}: ${c.status}`, box: [x, y, w, TILE_H] });
    });
  });
  s.y += TILE_H * 2 + gap + 9;
  // What the signs mean.
  const legend: Style = { ...T.tiny, size: 7.2 };
  let x = M + 4;
  for (const [tone, text] of [['bad', 'Problem on record'], ['warn', 'Worth checking'], ['ok', 'Nothing reported'], ['none', 'No data']] as [Tone, string][]) {
    s.mark(tone, x, s.y + 4, 3.6);
    pdf.in('P', () => (x += s.pdf.text(text, x + 7, s.y + 6.6, legend) + 20));
  }
  pdf.in('P', () => pdf.text('A green mark is not proof that nothing happened.', M + W, s.y + 6.6, legend, 'right'));
  s.y += 15;
}

/** What is where, if there is room left on page 1. */
function contents({ s }: Ctx, parts: Part[]): void {
  const cols = 4;
  const perCol = Math.ceil(parts.length / cols);
  const h = 27 + perCol * 12.6 + 5;
  if (!parts.length || s.y + h > BOTTOM) return;
  const top = Math.min(s.y + 6, BOTTOM - h);
  s.pdf.rect(M, top, W, h, { fill: C.panel, r: 8 });
  s.pdf.in('H2', () => s.put('In this report', M + 14, top + 9, T.h2));
  const w = (W - 28 - 20 * (cols - 1)) / cols;
  const style: Style = { ...T.small, size: 7.6, color: C.text };
  s.pdf.in('TOC', () =>
    parts.forEach((p, i) => {
      const x = M + 14 + Math.floor(i / perCol) * (w + 20);
      const y = top + 27 + (i % perCol) * 12.6;
      s.pdf.in('TOCI', () => {
        const tw = s.pdf.text(fit(pdfSafe(p.title), style.font, style.size, w - 16), x, y + 7.6, style);
        if (tw < w - 22) s.pdf.decor(() => s.pdf.line(x + tw + 5, y + 7.2, x + w - 12, y + 7.2, C.faint, 0.6, '0 2.4'));
        s.jump({ to: p.id, label: p.title, box: [x - 2, y - 2, w + 4, 13], number: { x: x + w, y: y + 7.6, style: { ...style, font: 'semibold' } } });
      });
    }),
  );
  s.y = top + h;
}

// ---------- Which sections the report has ----------

/** The section that shows a check's records, or the list of checks without any. */
const partFor = ({ m }: Ctx, id: CheckId): string => (hasPart(m, id) ? id : 'checked');

function hasPart(m: ReportModel, id: CheckId): boolean {
  switch (id) {
    case 'title': return m.brands.length + m.titles.length + m.issues.length > 0;
    case 'salvage': return m.salvage.length > 0;
    case 'accidents': return m.accidents.length + m.damage.length > 0;
    case 'odometer': return m.odometer.length > 0;
    case 'theft': return checkOf(m, 'theft').tone === 'bad';
    case 'liens': return m.liens.length > 0;
    case 'auctions': return m.auctions.length > 0;
    case 'recalls': return m.recalls.length > 0;
  }
}

function partsOf(ctx: Ctx): Part[] {
  const { m, report } = ctx;
  const parts: Part[] = [];
  const add = (when: boolean, id: string, title: string, draw: (c: Ctx, title: string) => void) => {
    if (when) parts.push({ id, title, draw: () => draw(ctx, title) });
  };
  const other = m.checks.filter((c) => !hasPart(m, c.id));
  add(m.events.length > 1, 'history', 'History in date order', history);
  add(hasPart(m, 'title'), 'title', 'Title & brand history', titleAndBrands);
  add(hasPart(m, 'salvage'), 'salvage', 'Salvage / total loss', salvage);
  add(hasPart(m, 'accidents'), 'accidents', 'Accident history', accidents);
  add(hasPart(m, 'auctions'), 'auctions', 'Auction & sale history', auctions);
  add(ctx.photoTotal > 0 || (m.counts?.photos ?? 0) > 0, 'photos', 'Photos', gallery);
  add(hasPart(m, 'odometer'), 'odometer', 'Odometer readings', odometer);
  add(hasPart(m, 'theft'), 'theft', 'Theft records', theft);
  add(hasPart(m, 'liens'), 'liens', 'Liens & loans', liens);
  add(hasPart(m, 'recalls'), 'recalls', 'Safety recalls', recalls);
  add(other.length > 0, 'checked', other.length < m.checks.length ? 'Also checked' : 'What we checked', (c, title) => alsoChecked(c, title, other));
  add(Object.keys(rec(report.marketValue)).length > 0, 'market', 'Estimated market value', marketValue);
  list(report.otherSections).map(rec).forEach((o, i) => {
    const records = list(o.records);
    add(records.length > 0, `other-${i}`, str(o.label) || 'Other records', (c, title) => {
      c.s.section(`other-${i}`, 'database', title, { status: plural(records.length, 'record'), tone: 'info' });
      showRecords(c, records, 20);
    });
  });
  add(specRows(report.specs).length > 0 || countSummary(m.counts).length > 0, 'details', 'Vehicle details', details);
  add(Object.keys(rec(report.riskProfile)).length > 0, 'risk', 'Risk score explained', risk);
  add(true, 'steps', 'Before you buy', beforeYouBuy);
  add(true, 'terms', 'Terms in this report', terms);
  add(true, 'about', 'About this report', about);
  return parts;
}

// ---------- Records of any shape ----------

/** Short, flat records (a title timeline) read best as a table. Null for anything else. */
function asTable(records: unknown[]): { cols: { label: string; w: number; right?: boolean }[]; rows: string[][] } | null {
  const objs = records.map(rec);
  if (objs.some((r) => !Object.keys(r).length || Object.values(r).some((v) => v !== null && typeof v === 'object'))) return null;
  const keys = [...new Set(objs.flatMap((r) => Object.keys(r).filter((k) => str(r[k]))))];
  if (!keys.length || keys.length > 5) return null;
  const rows = objs.map((r) => keys.map((k) => (/mileage|odometer/i.test(k) ? mileageText(r[k]) : /date/i.test(k) ? dateText(r[k]) : recordFields({ v: r[k] })[0]?.value ?? '')));
  if (rows.flat().some((v) => v.length > 60)) return null;
  const cols = keys.map((k, i) => ({
    label: humanizeKey(k),
    w: Math.min(220, Math.max(60, textWidth(pdfSafe(humanizeKey(k)).toUpperCase(), 'semibold', 7) + 12, ...rows.map((r) => textWidth(pdfSafe(r[i]), 'semibold', 8.6)))),
    right: /mileage|odometer|amount|price/i.test(k),
  }));
  return { cols, rows };
}

/** Dates and mileage the way we write them, phone numbers with their dashes; the rest as reported. */
const pretty = (fields: FieldRow[], date = dateText): FieldRow[] =>
  fields.map((f) => {
    if (/date|obtained|applied$/i.test(f.label) && f.value.length <= 30) return { ...f, value: date(f.value) };
    if (/^(?:mileage|miles|odometer(?: reading)?)$/i.test(f.label)) return { ...f, value: mileageText(f.value) };
    if (/phone/i.test(f.label)) return { ...f, value: f.value.replace(/^1?(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3') };
    return f;
  });

interface Title {
  title: string;
  right?: string;
  /** Fields the title already shows. */
  skip?: (FieldRow | undefined)[];
}

/** Every record of a section: a table when they are simple, else one card each. */
function showRecords({ s, report }: Ctx, records: unknown[], max: number, titleOf?: (fields: FieldRow[], i: number) => Title | null): void {
  const shown = records.slice(0, max);
  const table = asTable(shown);
  if (table) s.table(table.cols, table.rows);
  else
    shown.forEach((r, i) => {
      const fields = recordFields(r);
      const when = dateField(fields);
      const t = titleOf?.(fields, i) ?? { title: `Record ${i + 1} of ${records.length}`, right: sideDate(when) };
      const rest = fields.filter((f) => !t.skip?.includes(f));
      if (typeof r !== 'object') return s.card([s.titleRow(t.title), ...s.textRows(String(rest[0]?.value ?? ''), T.small, W - 24)]);
      s.card([s.titleRow(t.title, t.right), ...s.fieldRows(pretty(rest), W - 24)]);
    });
  if (records.length > max) {
    s.ensure(14);
    s.pdf.in('P', () => {
      const text = `${thousands(records.length - max)} more in your online report`;
      s.web(text, `${SITE_URL}/report/${report.vin}`, M + 2, s.y, T.small);
    });
    s.y += 16;
  }
}

const checkOf = (m: ReportModel, id: CheckId): Check => m.checks.find((c) => c.id === id)!;
/** Short enough to stand in a card's title line beside a date. */
const fitsTitle = (v: string) => textWidth(pdfSafe(v), T.h2.font, T.h2.size) <= W - 24 - 80;
/** A record's date for the right end of its title line, when it is short enough to stand there. */
const sideDate = (when: FieldRow | undefined, as: (v: string) => string = dateText): string | undefined => {
  const t = when ? as(when.value) : '';
  return t && fitsSide(t) ? t : undefined;
};
/** "COPART INC." with its date, for records that name who reported them. */
const byName = (fields: FieldRow[]): Title | null => {
  const who = find(fields, /\bname\b|lender|lien ?holder|insurer|company/i, fitsTitle);
  const when = dateField(fields);
  const right = sideDate(when);
  return who ? { title: who.value, right, skip: [who, right ? when : undefined] } : null;
};

// ---------- The sections ----------

function history({ s, m }: Ctx, title: string): void {
  const { pdf } = s;
  s.section('history', 'history', title, { status: plural(m.events.length, 'event'), tone: 'info', about: 'Records with a date, oldest first.', keep: 120 });
  const at = { rail: 62, date: 80, event: 148, place: W - 178, miles: W - 12 };
  const eventW = at.place - at.event - 12;
  const placeW = 100;
  const heading: Style = { ...T.value, size: 8.7, lead: 11.2 };
  const detailStyle: Style = { ...T.small, lead: 10.4 };
  const head: Row = {
    h: 18,
    draw: (x, y) =>
      pdf.in('TR', () => {
        for (const [label, cx] of [['Date', at.date], ['Event', at.event], ['Location', at.place]] as const) {
          pdf.in('TH', () => pdf.text(label.toUpperCase(), x + cx, y + 11.4, T.label));
        }
        pdf.in('TH', () => pdf.text('MILEAGE', x + at.miles, y + 11.4, T.label, 'right'));
      }),
  };
  const rows = m.events.map((e, i): Row => {
    // Each record is in full in its own section; here it gets a few lines.
    const top = clip(e.title, heading, eventW, 2);
    const detail = e.detail ? clip(e.detail, detailStyle, eventW, 3) : [];
    const place = clip(e.place, detailStyle, placeW, 3);
    const newYear = i === 0 || m.events[i - 1].day.y !== e.day.y;
    const h = Math.max(top.length * 11.2 + detail.length * 10.4, place.length * 10.4) + 14;
    return {
      h,
      draw: (x, y) => {
        pdf.decor(() => {
          if (i) pdf.line(x + at.date, y, x + W - 12, y, C.line, 0.5);
          const cy = y + 12;
          pdf.line(x + at.rail, i ? y : cy, x + at.rail, i === m.events.length - 1 ? cy : y + h, color('#cbd5e1'), 1.2);
          if (newYear) {
            pdf.rect(x + 10, y + 5, 36, 14, { fill: C.ink, r: 7 });
            pdf.text(String(e.day.y), x + 28, y + 14.7, { font: 'bold', size: 7.8, color: C.white }, 'center');
          }
          pdf.circle(x + at.rail, cy, 7, { fill: C.white });
          if (e.tone === 'info' || e.tone === 'none') pdf.circle(x + at.rail, cy, 3.4, { fill: C.blue });
        });
        if (e.tone !== 'info' && e.tone !== 'none') s.mark(e.tone, x + at.rail, y + 12, 5);
        pdf.in('TR', () => {
          pdf.in('TD', () => pdf.text(dayText(e.day), x + at.date, y + 14.9, { ...T.small, font: 'semibold', color: C.text }));
          pdf.in('TD', () => {
            s.put(top, x + at.event, y + 6.6, e.tone === 'bad' ? tint(heading, TONE.bad.text) : heading);
            s.put(detail, x + at.event, y + 7 + top.length * 11.2, detailStyle);
          });
          pdf.in('TD', () => s.put(place, x + at.place, y + 7.2, detailStyle));
          pdf.in('TD', () => e.miles && pdf.text(fit(pdfSafe(e.miles), 'semibold', 8.2, 70), x + at.miles, y + 14.9, { ...T.value, size: 8.2 }, 'right'));
        });
      },
    };
  });
  pdf.in('Table', () => s.card(rows, { pad: 0, head }));
  const notes = [
    m.readingsLeftOut && `${plural(m.readingsLeftOut, 'plain odometer reading')} ${m.readingsLeftOut === 1 ? 'is' : 'are'} listed under Odometer readings instead.`,
    m.undated && `${plural(m.undated, 'record')} without a date ${m.undated === 1 ? 'is' : 'are'} listed only in ${m.undated === 1 ? 'its own section' : 'their own sections'}.`,
  ].filter(Boolean);
  if (notes.length) s.para(notes.join(' '), T.small, 4, M + 2, W - 4);
}

function titleAndBrands(ctx: Ctx, title: string): void {
  const { s, m } = ctx;
  const check = checkOf(m, 'title');
  s.section('title', ICON.title, title, { status: check.status, tone: check.tone, about: 'Title records and brands reported by state titling agencies.', keep: 90 });
  const meanings = [...m.issues];
  for (const b of m.brands) {
    const name = brandName(b);
    const same = meanings.findIndex((i) => str(i.title) === name);
    const meaning = same < 0 ? null : meanings.splice(same, 1)[0];
    const fields = pretty(recordFields(b).filter((f) => f.value !== name)).map((f) => ({ ...f, label: f.label === 'Applied' ? 'Date' : f.label }));
    const w = W - 29;
    const about = str(meaning?.description);
    s.card(
      [
        s.titleRow(`Title brand: ${name}`, '', tint({ ...T.h2, size: 10.4 }, TONE.bad.text)),
        ...s.fieldRows(fields, w),
        ...(about ? [{ h: 11, draw: () => {} }, ...s.leadRows('What it means.', about, w, tint(T.small, C.text))] : []),
      ],
      { tone: 'bad' },
    );
  }
  if (!m.brands.length) s.notice(check.tone, '', check.notes[0] ?? check.status);
  if (m.titles.length) {
    if (m.brands.length) subheading(s, 'Title records');
    showRecords(ctx, m.titles, 30);
  }
  // Brand explanations that belong to no brand above.
  for (const i of meanings) {
    const where = [str(i.state), dateText(i.date)].filter(Boolean).join(', ');
    const side = fitsSide(where) ? where : '';
    s.card([
      s.titleRow(str(i.title) || 'Title issue', side),
      ...(where && !side ? s.textRows(where, T.small, W - 24) : []),
      ...(str(i.description) ? s.textRows(str(i.description), T.small, W - 24) : []),
    ]);
  }
}

function subheading(s: Sheet, text: string): void {
  s.ensure(60);
  s.y += 2;
  s.pdf.in('H3', () => s.put(text, M + 2, s.y, T.h2));
  s.y += 16;
}

function salvage(ctx: Ctx, title: string): void {
  const { s, m } = ctx;
  const check = checkOf(m, 'salvage');
  s.section('salvage', ICON.salvage, title, { status: check.status, tone: check.tone, about: 'Junk, salvage and insurer total-loss records.' });
  showRecords(ctx, m.salvage, 10, byName);
}

function accidents(ctx: Ctx, title: string): void {
  const { s, m } = ctx;
  const { pdf } = s;
  const check = checkOf(m, 'accidents');
  s.section('accidents', ICON.accidents, title, { status: check.status, tone: check.tone, about: 'Accident and damage records, and damage named in auction listings.', keep: 130 });
  if (!m.accidents.length) {
    const note = damageElsewhereNote({ brands: m.brands, salvage: m.salvage, auctions: m.auctions });
    check.notes.filter((n) => n !== note).forEach((n) => s.notice(check.tone, '', n));
    if (note) s.notice('warn', 'No accident records in this report,', note.replace(/^No accident records in this report, /, ''));
  }
  if (m.damage.length) {
    const zones = [...new Set(m.damage.flatMap((d) => d.zones))];
    const mapW = zones.length ? 196 : 0;
    const x0 = zones.length ? 262 : 0;
    const w = W - 28 - x0;
    const rows = m.damage.slice(0, 5).map((d) => {
      const side = d.zones.length === 2 && d.zones.includes('left') && d.zones.includes('right') ? ' The record does not say which side.' : '';
      return { text: clip(d.text, { ...T.value, size: 9.4 }, w - 16, 2), from: clip(`${d.from}.${side}`, T.small, w - 16, 3) };
    });
    const more = m.damage.length - rows.length;
    const listH = 20 + rows.reduce((t, r) => t + r.text.length * 11.6 + r.from.length * 10.9 + 6, 0) + (more ? 11 : 0);
    const h = Math.max(zones.length ? mapW * 0.46 + 8 : 0, listH);
    s.card(
      [{
        h,
        draw: (x, y) => {
          if (zones.length) {
            const my = y + (h - mapW * 0.46) / 2;
            s.carMap(x + 27, my, mapW, zones, `Car seen from above. Damage on record: ${m.damage.map((d) => d.text).join(', ')}.`);
            pdf.decor(() => {
              pdf.text('REAR', x + 22, my + mapW * 0.23 + 2.2, T.label, 'right');
              pdf.text('FRONT', x + 27 + mapW + 5, my + mapW * 0.23 + 2.2, T.label);
            });
          }
          const lx = x + x0;
          let ly = y + (h - listH) / 2;
          pdf.in('H3', () => s.put('Where damage was reported', lx, ly, T.h2));
          ly += 20;
          rows.forEach((r) => {
            s.mark('warn', lx + 5, ly + 5.5, 4.6);
            pdf.in('P', () => {
              s.put(r.text, lx + 16, ly, { ...T.value, size: 9.4, lead: 11.6 });
              s.put(r.from, lx + 16, ly + r.text.length * 11.6, T.small);
            });
            ly += r.text.length * 11.6 + r.from.length * 10.9 + 6;
          });
          if (more) pdf.in('P', () => s.put(`And ${more} more in the records below.`, lx + 16, ly, T.small));
        },
      }],
      { pad: 14 },
    );
  }
  showRecords(ctx, m.accidents, 10);
}

function auctions(ctx: Ctx, title: string): void {
  const { s, m } = ctx;
  const check = checkOf(m, 'auctions');
  s.section('auctions', ICON.auctions, title, { status: check.status, tone: check.tone, about: 'Sales and salvage-auction listings for this VIN.' });
  showRecords(ctx, m.auctions, 10, (fields) => {
    const house = find(fields, /^auction$/i);
    const lot = find(fields, /^lot(?: number)?$/i);
    const when = find(fields, /^sale date$/i) ?? dateField(fields);
    if (!house) return null;
    const withLot = lot ? `${house.value}, lot ${lot.value}` : '';
    const title = withLot && fitsTitle(withLot) ? withLot : fitsTitle(house.value) ? house.value : '';
    if (!title) return null;
    const right = sideDate(when);
    return { title, right, skip: [house, title === withLot ? lot : undefined, right ? when : undefined] };
  });
}

function gallery(ctx: Ctx, title: string): void {
  const { s, m, photos, photoTotal, report } = ctx;
  const { pdf } = s;
  const counted = m.counts?.photos ?? 0;
  const total = Math.max(photoTotal, photos.length);
  s.section('photos', 'camera', title, { status: plural(total || counted, 'photo'), tone: 'info', about: 'Photos on file for this VIN.', keep: photos.length ? 170 : 40 });
  if (!photos.length) {
    if (m.testMode) s.notice('info', '', missingDetailsNote(Math.max(counted, total), 'photo', 'photos', true, SUPPORT_EMAIL));
    else if (total > 0) s.notice('info', '', `${total === 1 ? '1 photo is' : `${total} photos are`} on file for this VIN but could not be added to this PDF. View ${total === 1 ? 'it' : 'them'} in your online report.`);
    else s.notice('info', '', missingDetailsNote(counted, 'photo', 'photos', false, SUPPORT_EMAIL));
    return;
  }
  const gap = 7;
  const alt = (i: number) => `Photo ${i + 1} of ${total} of the ${pdfSafe(m.name)}`;
  const show = (i: number, x: number, y: number, w: number, h: number) => pdf.in('Figure', () => pdf.picture(photos[i], x, y, w, h, 7), alt(i));
  const third = (W - gap * 2) / 3;
  let i = 0;
  if (photos.length >= 3) {
    // One large photo with two beside it, then rows of three.
    const h = 232;
    s.ensure(h);
    show(0, M, s.y, third * 2 + gap, h);
    show(1, M + (third + gap) * 2, s.y, third, (h - gap) / 2);
    show(2, M + (third + gap) * 2, s.y + (h + gap) / 2, third, (h - gap) / 2);
    s.y += h + gap;
    i = 3;
  } else if (photos.length === 2) {
    const w = (W - gap) / 2;
    s.ensure(190);
    show(0, M, s.y, w, 190);
    show(1, M + w + gap, s.y, w, 190);
    s.y += 190 + gap;
    i = 2;
  } else {
    s.ensure(250);
    show(0, M, s.y, 372, 250);
    s.y += 250 + gap;
    i = 1;
  }
  for (; i < photos.length; i += 3) {
    s.ensure(114);
    for (let j = i; j < Math.min(i + 3, photos.length); j++) show(j, M + (j - i) * (third + gap), s.y, third, 114);
    s.y += 114 + gap;
  }
  if (total > photos.length) {
    s.ensure(14);
    pdf.in('P', () => {
      const w = pdf.text(`${photos.length} of ${total} photos are shown here. `, M + 2, s.y + 7.5, T.small);
      s.web('See all of them in your online report', `${SITE_URL}/report/${report.vin}`, M + 4 + w, s.y, T.small);
    });
    s.y += 16;
  }
}

function odometer(ctx: Ctx, title: string): void {
  const { s, m } = ctx;
  const { pdf } = s;
  const check = checkOf(m, 'odometer');
  const dated = m.readings
    .filter((r): r is Reading & { day: NonNullable<Reading['day']>; miles: number } => !!r.day && !r.estimate && r.miles !== undefined)
    .sort((a, b) => dayNumber(a.day) - dayNumber(b.day))
    // Without repeats, and without a later 0 or 1, which means that no mileage was recorded.
    .filter((r, i, all) => !i || ((dayNumber(r.day) !== dayNumber(all[i - 1].day) || r.miles !== all[i - 1].miles) && r.miles > 1));
  const [first, last] = [dated[0], dated[dated.length - 1]];
  const chart = dated.length > 1 && dayNumber(first.day) !== dayNumber(last.day);
  s.section('odometer', ICON.odometer, title, { status: plural(m.odometer.length, 'reading'), tone: check.tone, about: 'Mileage on record for this VIN.' });
  const drop = m.readings.some((r) => r.drop);
  if (chart) {
    const h = 138;
    const years = yearsOf(last.day) - yearsOf(first.day);
    const perYear = !drop && years >= 1 && last.miles > first.miles ? Math.round((last.miles - first.miles) / years / 100) * 100 : 0;
    const facts: [string, string, string][] = [
      ['Last reported', m.latest?.text || milesText(last.miles), m.latest?.day ? dayText(m.latest.day) : m.latest?.source || dayText(last.day)],
      ['First dated reading', milesText(first.miles), dayText(first.day)],
      ...(perYear ? [['Average per year', `About ${milesText(perYear)}`, `From ${first.day.y} to ${last.day.y}`] as [string, string, string]] : []),
    ];
    s.card([{
      h,
      draw: (x, y) => {
        s.mileageChart(x, y, 356, h, dated);
        pdf.decor(() => pdf.line(x + 368, y + 4, x + 368, y + h - 4, C.line));
        const step = h / facts.length;
        facts.forEach(([label, value, note], i) =>
          pdf.in('P', () => {
            const fy = y + i * step + (step - 36) / 2;
            s.label(label, x + 382, fy);
            s.put([fit(pdfSafe(value), 'display', i ? 11.5 : 14, 122)], x + 382, fy + 10, { font: 'display', size: i ? 11.5 : 14, lead: 15, color: C.ink });
            s.put([fit(pdfSafe(note), T.tiny.font, 7.4, 122)], x + 382, fy + 27, { ...T.tiny, size: 7.4 });
          }),
        );
      },
    }], { pad: 12 });
  }
  if (drop) s.notice('warn', 'A later reading is lower than an earlier one.', 'It can be a typing mistake, a replaced odometer or a rollback. Ask the seller to explain it and compare service records.');
  if (m.readings.every((r) => r.plain)) {
    const shown = m.readings.slice(0, 30);
    s.table(
      [{ label: 'Date', w: 130 }, { label: 'Mileage', w: 110, right: true }, { label: '', w: 20 }, { label: 'Source', w: 272 }],
      shown.map((r) => [r.date || 'No date', { text: r.text, style: T.value, tone: r.drop ? 'warn' : undefined }, '', r.drop ? `${r.source ? `${r.source}. ` : ''}Lower than an earlier reading.` : r.source]),
    );
    if (m.readings.length > 30) showRecords(ctx, m.odometer.slice(30), 0);
  } else showRecords(ctx, m.odometer, 30);
}

function theft({ s, m }: Ctx, title: string): void {
  const check = checkOf(m, 'theft');
  s.section('theft', ICON.theft, title, { status: check.status, tone: check.tone });
  s.notice('bad', 'The theft check flagged this VIN.', check.notes[0] ?? '');
}

function liens(ctx: Ctx, title: string): void {
  const check = checkOf(ctx.m, 'liens');
  ctx.s.section('liens', ICON.liens, title, { status: check.status, tone: check.tone, about: 'Loans and other claims recorded against the vehicle.' });
  showRecords(ctx, ctx.m.liens, 10, byName);
}

/** NHTSA writes dates both ways round (its recall list puts the day first), so a date with
 *  slashes stays as it was sent. */
const recallDate = (v: unknown): string => (/^\d{1,2}\/\d{1,2}\//.test(str(v)) ? str(v) : dateText(v));

function recalls(ctx: Ctx, title: string): void {
  const { s, m } = ctx;
  const check = checkOf(m, 'recalls');
  s.section('recalls', ICON.recalls, title, { status: check.status, tone: check.tone, about: 'Safety recalls, from NHTSA data.' });
  m.recalls.slice(0, 15).forEach((r, i) => {
    const fields = recordFields(r);
    const name = find(fields, /^(?:component|title)$/i) ?? find(fields, /camp/i);
    const when = dateField(fields);
    const skip = name && fitsTitle(name.value) ? name : undefined;
    s.card([s.titleRow(skip?.value ?? `Recall ${i + 1}`, sideDate(when, recallDate)), ...s.fieldRows(pretty(fields.filter((f) => f !== skip), recallDate), W - 24)]);
  });
  if (m.recalls.length > 15) showRecords(ctx, m.recalls.slice(15), 0);
  s.notice('info', 'Is it still open?', 'Check each recall for this VIN, free, at nhtsa.gov/recalls.');
}

/** Checks without records of their own: what was looked for and what came back. */
function alsoChecked({ s }: Ctx, title: string, checks: Check[]): void {
  s.section('checked', 'shield-check', title, { about: 'Looked up for this VIN. “None” means nothing was reported to the databases we checked.' });
  const noteW = W - 24 - 34 - 130;
  const rows = checks.map((c): Row => {
    const notes = c.notes.flatMap((n) => clip(n, T.small, noteW, 3));
    return {
      h: Math.max(26, 13 + notes.length * T.small.lead + 11),
      draw: (x, y, w) => {
        s.icon(ICON[c.id], x, y + 8, 17, C.mute, 1.8);
        s.pdf.in('P', () => {
          s.put(c.label, x + 34, y + 6, T.value);
          s.put(notes, x + 34, y + 18, T.small);
        });
        s.pdf.in('P', () => s.pill(c.status, c.tone, x + w, y + 8));
      },
    };
  });
  s.card(rows.map((r) => ({ ...r, draw: (x, y, w) => r.draw(x + 12, y, w - 24) })), { pad: 0, rules: true });
}

function marketValue({ s, report }: Ctx, title: string): void {
  const { pdf } = s;
  const mv = rec(report.marketValue);
  const currency = str(mv.currency).match(/^[a-z]{3}$/i)?.[0].toUpperCase() ?? 'USD';
  const money = (v: unknown) => {
    const n = str(v) ? Number(v) : NaN;
    if (!Number.isFinite(n)) return undefined;
    return currency === 'USD' ? `$${thousands(n)}` : `${thousands(n)} ${currency}`;
  };
  const [low, avg, high] = [money(mv.low), money(mv.average), money(mv.high)];
  s.section('market', 'badge-dollar-sign', title, { about: 'An estimate from the data provider, not an offer.' });
  if (!avg && !(low && high)) return s.notice('info', '', 'Market value estimates are available for this vehicle in your online report.');
  s.card([{
    h: low && high ? 62 : 30,
    draw: (x, y, w) => {
      pdf.in('P', () => avg && s.put(`Average ${avg}`, x, y, { font: 'display', size: 16, lead: 20, color: C.ink }));
      if (!(low && high)) return;
      pdf.decor(() => {
        pdf.rect(x, y + 32, w, 8, { fill: TONE.info.line, r: 4 });
        const [lo, hi] = [Number(mv.low), Number(mv.high)];
        if (avg && hi > lo) pdf.circle(x + Math.min(1, Math.max(0, (Number(mv.average) - lo) / (hi - lo))) * w, y + 36, 7, { fill: C.blue, stroke: C.white, line: 2 });
      });
      pdf.in('P', () => {
        s.put(`Low ${low}`, x, y + 48, T.value);
        s.put(`High ${high}`, x + w, y + 48, T.value, undefined, 'right');
      });
    },
  }], { pad: 14 });
}

function risk({ s, report }: Ctx, title: string): void {
  const rp = rec(report.riskProfile);
  const tier = properName(rp.tier);
  const tone = tierTone(rp.tier);
  const score = str(rp.score) && Number.isFinite(Number(rp.score)) ? str(rp.score) : '';
  s.section('risk', 'activity', title, {
    status: [score && `${score}/100`, tier && `${tier}${/risk/i.test(tier) ? '' : ' risk'}`].filter(Boolean).join(', ') || undefined,
    tone, about: "How the data provider's model scored this vehicle. Higher means more risk.", keep: 110,
  });
  const factors = list(rp.factors).map(rec).filter((f) => str(f.label));
  const headline = str(rp.headline) && `${str(rp.headline).replace(/[.]$/, '')}.`;
  if (headline || str(rp.summary)) {
    s.ensure(Math.min(s.leadHeight(headline, tidy(rp.summary), W - 4, T.body), 160));
    s.leadPara(headline, tidy(rp.summary), T.body, 8, M + 2, W - 4);
  }
  if (factors.length) {
    s.table(
      [{ label: 'What it looks at', w: 190 }, { label: 'What the records show', w: 250 }, { label: 'Raises the risk', w: 92 }],
      factors.map((f) => [str(f.label), tidy(f.detail), f.bad === true ? { text: 'Yes', tone: 'bad' as Tone, style: tint(T.value, TONE.bad.text) } : { text: 'No', tone: 'none' as Tone, style: tint(T.value, C.soft) }]),
    );
  }
  const est = riskEstimates(rp);
  if (est) {
    const cols = 2;
    const w = (W - 24 - 24) / cols;
    const bars: Row[] = [];
    for (let i = 0; i < est.rows.length; i += cols) {
      const pair = est.rows.slice(i, i + cols);
      bars.push({ h: 29, draw: (x, y) => pair.forEach((r, j) => s.shareBar(x + j * (w + 24), y + 2, w, r.label, r.value)) });
    }
    s.card([s.titleRow('Estimated likelihood'), ...bars, ...s.textRows(est.note, T.tiny, W - 24)]);
  }
  const note = riskScoreNote(report.addedAuctionRecords);
  if (note) s.para(note, T.small, 4, M + 2, W - 4);
}

function details({ s, m, report }: Ctx, title: string): void {
  s.section('details', 'list-plus', title, { about: 'Decoded from the VIN.' });
  const rows = s.fieldRows(specRows(report.specs).map((r) => ({ label: r.label, value: /^(?:Make|Model|Country)$/.test(r.label) ? properName(r.value) : r.value })), W - 24);
  const counted = countSummary(m.counts);
  if (counted.length) rows.push({ h: 11, draw: () => {} }, ...s.textRows(`Records counted for this VIN: ${counted.join(', ')}.`, T.small, W - 24));
  s.card(rows);
}

function beforeYouBuy({ s, m }: Ctx, title: string): void {
  s.section('steps', 'clipboard-check', title, { about: 'What to do next, based on this report.', keep: 110 });
  const w = W - 24 - 22;
  s.card(
    buyerSteps(m).map((step): Row => ({
      h: s.leadHeight(step.lead, step.text, w, T.body) + 9,
      draw: (x, y) => {
        s.pdf.decor(() => s.pdf.rect(x + 12, y + 5.6, 10, 10, { stroke: C.faint, line: 1, r: 2.4 }));
        s.pdf.in('P', () => s.lead(step.lead, step.text, x + 34, y + 4.6, w, T.body));
      },
    })),
    { pad: 0, rules: true },
  );
}

/** The words this report uses, explained by the site's own glossary. */
function terms({ s, m, report }: Ctx, title: string): void {
  const words = [...m.brands.map(brandName), ...m.issues.map((i) => str(i.title)), ...m.salvage.flatMap((r) => recordFields(r).map((f) => f.value))].join(' ');
  const scored = !!riskEstimates(report.riskProfile);
  const used = (
    [
      [m.brands.length, /^Branded title/], [m.salvage.length || /salvage/i.test(words), /^Salvage title/], [/rebuil|reconstruct/i.test(words), /^Rebuilt/],
      [/junk|scrap|dismantl|crush/i.test(words), /^Junk/], [/flood|water/i.test(words), /^Flood/], [/lemon|buy ?back/i.test(words), /^Lemon/],
      [m.salvage.length || scored, /^Total loss/], [scored, /^Title washing/], [m.odometer.length, /^Odometer rollback/], [1, /^NMVTIS/], [1, /^Lien$/],
      [1, /^Recall$/],
    ] as [unknown, RegExp][]
  )
    .filter(([when]) => when)
    .slice(0, 8)
    .flatMap(([, term]) => GLOSSARY.find((g) => term.test(g.term)) ?? []);
  s.section('terms', 'file-text', title, { about: 'What the words on these pages mean.' });
  const w = (W - 28 - 24) / 2;
  // Two columns, each term in the shorter one.
  const depth = [0, 0];
  const spots = used.map((g) => {
    const col = depth[1] < depth[0] ? 1 : 0;
    const y = depth[col];
    depth[col] += s.leadHeight(`${g.term}.`, g.definition, w) + 8;
    return { g, x: col * (w + 24), y };
  });
  s.card([{
    h: Math.max(...depth) - 8,
    draw: (x, y) => spots.forEach((t) => s.pdf.in('P', () => s.lead(`${t.g.term}.`, t.g.definition, x + t.x, y + t.y, w))),
  }], { pad: 14 });
}

function about({ s, report }: Ctx, title: string): void {
  s.section('about', 'info', title);
  const w = W - 28;
  const text = (bold: string, rest: string): Row => ({
    h: s.leadHeight(bold, rest, w) + 6,
    draw: (x, y) => s.pdf.in('P', () => s.lead(bold, rest, x, y, w)),
  });
  const link = (before: string, label: string, url: string, gap = 6): Row => ({
    h: T.small.lead + gap,
    draw: (x, y) =>
      s.pdf.in('P', () => {
        const bw = s.pdf.text(pdfSafe(before), x, y + T.small.size * 0.95, T.small);
        s.web(label, url, x + bw + 3, y, T.small);
      }),
  });
  s.card(
    [
      text('Where the data comes from.', 'Title and brand records come from NMVTIS through an approved data provider. Other records come from insurers, salvage auctions and NHTSA. A record appears here only if it was reported to one of these sources.'),
      link('What we check and what we can’t see:', `${SITE}/data-sources`, `${SITE_URL}/data-sources`),
      text('About NMVTIS data (summary).', NMVTIS_SUMMARY),
      link('Full NMVTIS consumer disclaimer:', 'vehiclehistory.bja.ojp.gov (PDF)', NMVTIS_DISCLAIMER),
      text('Did someone hand you this report?', 'A PDF can be changed. Compare the VIN with the one on the vehicle and look it up yourself.'),
      link('Look up this VIN:', `${SITE}/report/${report.vin}`, `${SITE_URL}/report/${report.vin}`),
      link('Questions about this report?', SUPPORT_EMAIL, `mailto:${SUPPORT_EMAIL}`, 0),
    ],
    { fill: C.panel, pad: 14 },
  );
}
