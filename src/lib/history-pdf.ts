// Our own vehicle history report as a PDF: what a customer downloads, prints or shows a seller.
// Page 1 is the summary: the verdict, the key findings beside the vehicle's grade, and the
// twelve checks. Then come the dated history, every section with all its records, what to do
// before buying, and the NMVTIS disclaimer.
//
// A pure function of the VehicleHistory plus the photo bytes the route downloads, so it also
// runs in Node. What the records mean is worked out in src/lib/history-model.ts, which the web
// report prints from too, and how things look is in src/lib/pdf/kit.ts. Every record is printed
// with all its fields. Page 1 and the timeline may shorten a text, because its section has it in
// full. Computing time on Cloudflare's edge is short, so there is no Intl, no toLocaleString and
// no Response in here.

import { termsOf } from '@/lib/history-terms';
import { easternDay } from '@/lib/eastern-time';
import {
  auctionFields, auctionTitle, brandFields, brandText, chartPoints, dateText, dayText, historyModel, isAftermarketRecall, isMileageBrand, listingText, milesOf, offChart, OWNER_CURRENT, ownerPeriod, ownerTime, SALVAGE_KIND,
  titleNote, usd, type Check, type CheckId, type HistoryModel, type Section, type SectionId, type Tone, type Zone,
} from '@/lib/history-model';
import { NMVTIS_DISCLAIMER } from '@/lib/nmvtis-disclaimer';
import { CAR, type IconName } from '@/lib/pdf/assets';
import { BOTTOM, C, M, Sheet, T, TONE, W, clip, lines, tint, type Cell, type Col, type Row, type Run, type Style } from '@/lib/pdf/kit';
import { dayNumber, parseDay, type Day } from '@/lib/pdf/report-model';
import { color, fit, pdfSafe, textWidth, type Color, type PdfImage } from '@/lib/pdf/writer';
import type { PdfPhoto } from '@/lib/report-build';
import { countText, outcomeOf } from '@/lib/report-format';
import { SITE_URL, SUPPORT_EMAIL } from '@/lib/site';
import { SRC } from '@/lib/sources';
import type { AuctionRecord, Field, RecallRecord, VehicleHistory } from '@/lib/vehicle-history';

export interface HistoryPdfOptions {
  /** The first photos of the auction listings as JPEG/PNG bytes (downloaded by the route, best-effort). */
  photos?: PdfPhoto[];
  /** How many photos the report has in total (the online report shows all). */
  photoTotal?: number;
}

interface Ctx {
  s: Sheet;
  h: VehicleHistory;
  m: HistoryModel;
  /** Every section, in order. */
  parts: Section[];
  /** Photos that could be embedded. */
  photos: Photo[];
  photoTotal: number;
  /** Height of the notes below the section that is being drawn. */
  after: number;
}

const SITE = SITE_URL.replace(/^https?:\/\//, '');
const ICON: Partial<Record<SectionId, IconName>> = {
  timeline: 'history', title: 'file-text', salvage: 'triangle-alert', damage: 'car', sales: 'gavel', photos: 'camera', owners: 'users',
  odometer: 'gauge', theft: 'shield-alert', liens: 'badge-dollar-sign', inspections: 'clipboard-check', recalls: 'bell', checked: 'shield-check',
  value: 'tag', warranty: 'badge-check', specs: 'wrench', grade: 'award', steps: 'list-checks', terms: 'book-open', about: 'info',
};
/** Records of a kind we have no section for (other-0, other-1 …) share one icon. */
const iconOf = (id: SectionId): IconName => ICON[id] ?? 'database';

const plural = (n: number, w: string, many = `${w}s`) => countText(n, w, many);
const lower = (t: string) => t && t[0].toLowerCase() + t.slice(1);
const total = (sizes: number[]) => sizes.reduce((a, b) => a + b, 0);
const sum = (rows: { h: number }[]) => total(rows.map((r) => r.h));
const scoreOf = (n: number) => String(+n.toFixed(1));
const checkOf = (m: HistoryModel, id: CheckId): Check => m.checks.find((x) => x.id === id)!;
const has = (m: HistoryModel, id: SectionId): boolean => m.sections.some((x) => x.id === id);

export async function buildHistoryPdf(h: VehicleHistory, downloadedAtISO: string, opts: HistoryPdfOptions = {}): Promise<Uint8Array> {
  const m = historyModel(h);
  const downloaded = new Date(downloadedAtISO);
  const s = new Sheet(
    { title: `Vehicle history report: ${pdfSafe(m.name)}, VIN ${h.vin}`, subject: 'Vehicle history report', author: 'CarVinLookup', created: downloaded },
    (sheet) => sheet.pdf.pageIndex > 0 && runningHeader(sheet, m),
  );
  const photos: Photo[] = [];
  for (const p of opts.photos ?? []) {
    const image = s.pdf.image(p.bytes);
    if (image) photos.push({ image, from: h.auctions.find((a) => p.url && a.photos.includes(p.url)) }); // one we can't read is left out
  }
  const parts = [...m.sections, ...m.closing].map((p) => (p.title ? p : { ...p, title: 'Other records' }));
  const c: Ctx = { s, h, m, parts, photos, photoTotal: Math.max(opts.photoTotal ?? m.photos, photos.length), after: 0 };

  s.newPage();
  cover(c, parseDay(easternDay(downloaded.getTime())));
  for (const part of parts) {
    try {
      drawSection(c, part);
    } catch (e) {
      // Data in a shape we have never seen must not cost the buyer the whole file.
      console.error(`history-pdf: the section "${part.id}" could not be drawn`, e);
      s.notice('info', 'This part could not be added to the PDF.', 'See it in your online report.');
    }
  }
  s.finish((page, count) => footer(s, h, page, count));
  return s.pdf.save();
}

// ---------- Every page ----------

function runningHeader(s: Sheet, m: HistoryModel): void {
  s.pdf.decor(() => {
    s.logo(M, 27, 15);
    const w = s.pdf.text(m.h.vin, M + W, 38.5, { ...T.mono, size: 8 }, 'right');
    s.pdf.text(fit(pdfSafe(m.name), 'semibold', 8, W - w - 121), M + W - w - 10, 38.5, { font: 'semibold', size: 8, color: C.soft }, 'right');
    s.pdf.line(M, 50, M + W, 50, C.line);
  });
}

function footer(s: Sheet, h: VehicleHistory, page: number, count: number): void {
  const { pdf } = s;
  pdf.line(M, 750, M + W, 750, C.line);
  pdf.text('Sources: NMVTIS (via an approved NMVTIS data provider), state motor vehicle departments, salvage auctions, NVS, NHTSA, Black Book.', M, 760.5, T.tiny);
  pdf.text('This report shows what was reported to these sources. It is not a substitute for an independent inspection.', M, 769.5, T.tiny);
  const report = h.reportId ? `Report ${fit(pdfSafe(h.reportId), 'semibold', T.tiny.size, 60)}  ·  ` : '';
  pdf.text(`${report}Page ${page} of ${count}`, M + W, 769.5, { ...T.tiny, font: 'semibold', color: C.soft }, 'right');
  const w = textWidth(SITE, 'bold', 7.4);
  pdf.text(SITE, M + W, 760.5, { font: 'bold', size: 7.4, color: C.blue }, 'right');
  pdf.link(M + W - w, 753, w, 9, SITE_URL, SITE);
}

// ---------- Page 1 ----------

const TILE_H = 42;
const TILE_GAP = 6;
/** The twelve checks with their heading and the legend. */
const GLANCE_H = 19 + TILE_H * 3 + TILE_GAP * 2 + 8 + 14;
/** The card beside the findings. */
const SIDE_W = 158;
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function cover(c: Ctx, today: Day | null): void {
  const { s, h } = c;
  const made = parseDay(h.madeOn);
  const about = [
    h.reportId && `Report no. ${h.reportId}`, made && `Made on ${dayText(made)}`,
    today && (!made || dayNumber(made) !== dayNumber(today)) && `Downloaded ${dayText(today)}`,
  ].filter(Boolean).join('  ·  ');
  s.logo(M, 30, 27);
  s.pdf.in('H1', () => s.pdf.text('Vehicle History Report', M + W, 42.5, { font: 'display', size: 13.5, color: C.ink }, 'right'));
  s.pdf.in('P', () => s.pdf.text(fit(pdfSafe(about), T.tiny.font, 7.4, 330), M + W, 55, { ...T.tiny, size: 7.4 }, 'right'));
  s.y = 70;
  hero(c);
  verdict(c);
  findings(c, BOTTOM - s.y - GLANCE_H - 12);
  glance(c);
  // Page 1 stands alone. Without room for the contents there, page 2 begins with them.
  const here = s.y + contentsH(c) <= BOTTOM;
  if (here) contents(c);
  s.newPage();
  if (!here) contents(c);
}

/** The vehicle: name, VIN, six key facts and its photo. */
function hero({ s, h, m, photos }: Ctx): void {
  const { pdf } = s;
  const photoW = 208;
  const pad = 18;
  const w = W - photoW - pad * 2;
  let nameStyle: Style = { font: 'display', size: 20, lead: 23, color: C.white };
  if (lines(m.name, nameStyle, w).length > 2) nameStyle = { ...nameStyle, size: 15.5, lead: 18 };
  const name = clip(m.name, nameStyle, w, 3);
  const column = (w - 20) / 3;
  const value: Style = { ...T.value, size: 8.4, lead: 10.6, color: C.white };
  const facts = m.facts.slice(0, 6).map((f) => ({ label: f.label, text: clip(f.value, value, column, 2) }));
  const rows = [facts.slice(0, 3), facts.slice(3)].filter((r) => r.length);
  const rowH = rows.map((r) => 18 + Math.max(...r.map((x) => x.text.length)) * value.lead);
  const height = Math.max(photos[0] ? 146 : 118, name.length * nameStyle.lead + total(rowH) + pad * 2 + 35);
  const top = s.y;

  pdf.gradient(M, top, W, height, 12, color('#0b1f4b'), color('#1d4ed8'));
  if (photos[0]) pdf.in('Figure', () => pdf.picture(photos[0].image, M + W - photoW, top, photoW, height, [0, 12, 12, 0]), `Photo of the ${pdfSafe(m.name)}${takenAt(photos[0].from)}`);
  else {
    const k = 170 / 200;
    for (const d of [CAR.body, CAR.glass, CAR.lines, CAR.lights, CAR.mirrors]) {
      pdf.path(d, M + W - photoW + 12, top + height / 2 - 46 * k, k, { stroke: color('#93b4f8'), line: 1.3 });
    }
  }
  let y = top + pad - 2;
  const x = M + pad;
  pdf.in('H2', () => s.put(name, x, y, nameStyle));
  y += name.length * nameStyle.lead + 8;
  const vinW = textWidth(h.vin, 'mono', 10.6, 0.3);
  pdf.rect(x, y, vinW + 42, 20, { fill: color('#1e3a8a'), stroke: color('#3b62c4'), line: 0.6, r: 6 });
  pdf.in('P', () => {
    pdf.text('VIN', x + 10, y + 13.3, { font: 'bold', size: 7.4, color: color('#bfdbfe'), track: 0.4 });
    pdf.text(h.vin, x + 31, y + 13.8, { font: 'mono', size: 10.6, color: C.white, track: 0.3 });
  });
  y += 34;
  rows.forEach((row, r) => {
    row.forEach((f, i) =>
      pdf.in('P', () => {
        s.label(f.label, x + i * (column + 10), y, column, color('#bfdbfe'));
        s.put(f.text, x + i * (column + 10), y + 9.5, value);
      }),
    );
    y += rowH[r];
  });
  s.y = top + height + 10;
}

/** One sentence on how the vehicle looks, and what to do about it. */
function verdict({ s, m }: Ctx): void {
  const { tone, title, text } = m.verdict;
  const heading: Style = { font: 'display', size: 13, lead: 15.5, color: TONE[tone].text };
  const w = W - 25 - 32;
  const top = clip(title, heading, w, 2);
  const body = linked(clip(text, T.small, w, 4).join(' '), tint(T.small, C.text));
  s.card(
    [{
      h: top.length * heading.lead + 2 + s.runsHeight(body, w),
      draw: (x, y) => {
        s.mark(tone, x + 11, y + 12, 10);
        s.pdf.in('H2', () => s.put(top, x + 32, y - 1, heading));
        s.pdf.in('P', () => s.runs(body, x + 32, y + top.length * heading.lead + 1.5, w));
      },
    }],
    { tone, pad: 11, gap: 10 },
  );
}

/** The findings, worst first, beside the vehicle's grade. `room` is the height they may take. */
function findings(c: Ctx, room: number): void {
  const { s, m } = c;
  const { pdf } = s;
  const counts = countsOf(c).slice(0, 9);
  // Without a grade, the numbers of records stand there, if there are some.
  const side = m.grade ? (has(m, 'grade') ? 168 : 150) : counts.length > 2 ? 40 + counts.length * 12.7 : 0;
  const least = Math.min(side, room);
  const w = W - (side ? SIDE_W + 10 : 0);
  const heading: Style = { ...T.value, size: 8.9, lead: 11.4 };
  const textW = w - 84;
  const rowOf = (tone: Tone, title: string, detail: string, to: string) => {
    const [t, d] = [clip(title, heading, textW, 2), detail ? clip(detail, T.small, textW, 2) : []];
    return { tone, title, to, t, d, h: t.length * heading.lead + d.length * 10.6 + 9 };
  };
  const found = m.findings.map((f) => rowOf(f.tone, f.title, f.detail, f.brand === undefined ? checkOf(m, f.to).to : `brand-${f.brand}`));
  // Then what was looked up without a result: all of it when there is nothing else to say, else
  // only what fits beside the grade anyway.
  const clear = m.checks.filter((x) => x.tone === 'ok' && (x.to === 'checked' || x.id === 'title')).map((x) => rowOf(x.tone, x.label, x.note || x.status, x.to));
  if (!found.length && !clear.length && !side) return;

  const head = 27;
  let shown = found.length;
  let height = head + sum(found) + 4;
  while (shown > 1 && height > room) {
    shown -= 1;
    height = head + sum(found.slice(0, shown)) + 18;
  }
  const more = found.length - shown;
  const list = found.slice(0, shown);
  for (const x of more ? [] : clear) {
    if (height + x.h > (found.length ? least : room)) break;
    list.push(x);
    height += x.h;
  }
  height = Math.max(height, least);

  const top = s.y;
  pdf.rect(M, top, w, height, { fill: C.white, stroke: C.line, line: 0.75, r: 8 });
  pdf.in('H2', () => s.put(found.length ? 'Key findings' : 'What we checked', M + 14, top + 10, T.h2));
  let y = top + head;
  for (const r of list) {
    s.mark(r.tone, M + 21, y + 8, 5.8);
    pdf.in('P', () => {
      s.put(r.t, M + 36, y + 1.4, heading);
      s.put(r.d, M + 36, y + 1.8 + r.t.length * heading.lead, { ...T.small, lead: 10.6 });
      s.jump({ to: r.to, label: r.title, box: [M + 8, y - 1, w - 16, r.h], number: { x: M + w - 14, y: y + 10.4, ...PAGE } });
    });
    y += r.h;
  }
  if (more) pdf.in('P', () => s.put(`${plural(more, 'more point')} on the next pages.`, M + 36, y, T.small));

  if (side) {
    const x = M + w + 10;
    pdf.rect(x, top, SIDE_W, height, { fill: C.white, stroke: C.line, line: 0.75, r: 8 });
    pdf.in('H2', () => s.put(m.grade ? 'Vehicle grade' : 'Records on file', x + 14, top + 10, T.h2));
    if (m.grade) grade1(c, m.grade, x + 14, top, height);
    else {
      counts.forEach(([n, what], i) =>
        pdf.in('P', () => {
          s.put(String(n), x + 32, top + 28 + i * 12.7, T.value, undefined, 'right');
          s.put([what], x + 38, top + 28.4 + i * 12.7, T.small);
        }),
      );
    }
  }
  s.y = top + height + 12;
}

/** "Page 4" at the right of a line that leads there. */
const PAGE = { style: { font: 'semibold' as const, size: 7.6, color: C.blue }, text: (page: number) => `Page ${page}` };

/** How many records of each kind the report has. */
const countsOf = ({ h, m }: Ctx): [n: number, what: string][] =>
  (
    [
      [h.brands.length, 'title brand', 'title brands'], [h.titles.length, 'title', 'titles'], [h.salvage.length, 'salvage record', 'salvage records'],
      [h.auctions.length, 'salvage auction', 'salvage auctions'], [h.listings.length, 'other listing', 'other listings'], [m.photos, 'photo', 'photos'],
      [h.owners.length, 'owner', 'owners'], [h.odometer.length, 'mileage reading', 'mileage readings'], [h.inspections.length, 'inspection', 'inspections'],
      [h.recalls.length, 'safety recall', 'safety recalls'], [h.titleEntries.length, 'title entry', 'title entries'],
    ] as [number, string, string][]
  ).flatMap(([n, one, many]): [number, string][] => (n ? [[n, n === 1 ? one : many]] : []));

/** The six letters with the vehicle's own marked. */
function scale(s: Sheet, letter: string, x: number, y: number, w: number, h: number, c: Color): void {
  const box = (w - 15) / 6;
  s.pdf.in('Figure', () =>
    LETTERS.forEach((l, i) => {
      const own = l === letter;
      const bx = x + i * (box + 3);
      s.pdf.rect(bx, y, box, h, { fill: own ? c : C.panel, stroke: own ? c : C.line, line: 0.6, r: 3.5 });
      s.pdf.text(l, bx + box / 2, y + h / 2 + 2.8, { font: 'bold', size: 7.6, color: own ? C.white : C.mute }, 'center');
    }), `Grade ${letter} on a scale from A, the best, to F`);
}

/** The grade on page 1: the letter, its place on the scale, and what to make of it. */
function grade1({ s, m }: Ctx, g: NonNullable<HistoryModel['grade']>, x: number, top: number, height: number): void {
  const { pdf } = s;
  const w = SIDE_W - 28;
  // The scale shows what the note says first, so the card goes on with the rest of it.
  const note = clip((m.notes.grade?.[0] ?? '').replace(/^[^.]*\.\s*/, ''), T.tiny, w, 4);
  const link = has(m, 'grade') && height >= 168;
  const y = top + 29 + Math.max(0, (height - 39 - (link ? 18 : 0) - 77 - note.length * T.tiny.lead) / 2);
  const { solid, text } = TONE[g.tone];
  pdf.decor(() => pdf.rect(x, y, 44, 44, { fill: solid, r: 10 }));
  pdf.in('P', () => pdf.text(g.letter, x + 22, y + 32, { font: 'display', size: 28, color: C.white }, 'center'));
  pdf.in('P', () => {
    const score = g.score === undefined ? [] : [`${scoreOf(g.score)} of 100,`, 'higher is better'];
    const word: Style = { font: 'display', size: g.word.length > 9 ? 11 : 13, lead: 16, color: text };
    const wy = y + 22 - (word.lead + score.length * T.tiny.lead) / 2;
    s.put([g.word], x + 54, wy, word);
    s.put(score, x + 54, wy + word.lead, tint(T.tiny, C.soft));
  });
  const at = x + LETTERS.indexOf(g.letter) * ((w - 15) / 6 + 3) + (w - 15) / 12;
  // White on the lighter shade is too faint for a letter this small.
  pdf.decor(() => pdf.polyline([[at - 3.5, y + 52], [at + 3.5, y + 52], [at, y + 56]], { fill: text }));
  scale(s, g.letter, x, y + 58, w, 14, text);
  pdf.in('P', () => s.put(note, x, y + 77, T.tiny));
  if (!link) return;
  pdf.in('P', () => {
    const by = top + height - 11;
    pdf.text('What the grade is made of', x, by, { ...PAGE.style, size: 7.4 });
    s.jump({ to: 'grade', label: 'What the grade is made of', box: [x - 14, top, SIDE_W, height], number: { x: x + w, y: by, ...PAGE } });
  });
}

/** The twelve checks, each with its status and a link to its records. */
function glance(c: Ctx): void {
  const { s, m } = c;
  const { pdf } = s;
  // What is left of the page makes the tiles a little taller, unless the contents fit below them.
  const spare = BOTTOM - s.y - GLANCE_H;
  const tall = TILE_H + (spare >= contentsH(c) ? 0 : Math.max(0, Math.min(8, spare / 3)));
  pdf.in('H2', () => s.put('History at a glance', M, s.y - 1, { ...T.h1, size: 12 }));
  pdf.in('P', () => s.put('A green mark is not proof that nothing happened.', M + W, s.y + 3, { ...T.small, size: 7.4 }, undefined, 'right'));
  s.y += 19;
  const cols = 4;
  const w = (W - TILE_GAP * (cols - 1)) / cols;
  m.checks.forEach((x, i) => {
    const tx = M + (i % cols) * (w + TILE_GAP);
    const top = s.y + Math.floor(i / cols) * (tall + TILE_GAP);
    const ty = top + (tall - TILE_H) / 2;
    const alert = x.tone === 'bad' || x.tone === 'warn';
    pdf.rect(tx, top, w, tall, { fill: alert ? TONE[x.tone].soft : C.white, stroke: alert ? TONE[x.tone].line : C.line, line: 0.75, r: 7 });
    s.icon(iconOf(x.id), tx + 10, ty + 8, 12, alert ? TONE[x.tone].solid : C.mute, 2.1);
    s.mark(x.tone, tx + w - 14, ty + 14, 5.6);
    pdf.in('P', () => {
      pdf.text(x.label, tx + 26, ty + 16.8, { font: 'regular', size: 7.6, color: C.soft });
      const status = pdfSafe(x.status || 'Not available');
      let size = 9.6;
      while (size > 7 && textWidth(status, 'bold', size) > w - 20) size -= 0.2;
      pdf.text(fit(status, 'bold', size, w - 20), tx + 10, ty + 33, { font: 'bold', size, color: alert ? TONE[x.tone].text : C.ink });
      s.jump({ to: x.to, label: `${x.label}: ${x.status}`, box: [tx, top, w, tall] });
    });
  });
  s.y += tall * 3 + TILE_GAP * 2 + 8;
  // What the signs mean, in the words of the web report (src/components/report/history/parts.tsx).
  const legend: [Tone, string][] = [['bad', 'Problem on record'], ['warn', 'Worth checking'], ['ok', 'No problem reported'], ['info', 'For information'], ['none', 'No data or expired']];
  let x = M + 4;
  for (const [tone, text] of legend) {
    s.mark(tone, x, s.y + 4, 3.6);
    pdf.in('P', () => (x += pdf.text(text, x + 7, s.y + 6.6, { ...T.tiny, size: 7.2 }) + 24));
  }
  s.y += 14;
}

const CONTENTS_COLS = 3;
const contentsH = ({ parts }: Ctx): number => 39 + Math.ceil(parts.length / CONTENTS_COLS) * 12.6;
/** What is where. */
function contents(c: Ctx): void {
  const { s, parts } = c;
  const perCol = Math.ceil(parts.length / CONTENTS_COLS);
  const top = s.atTop ? s.y : s.y + 6;
  const height = contentsH(c) - 6;
  s.pdf.rect(M, top, W, height, { fill: C.panel, r: 8 });
  s.pdf.in('H2', () => s.put('In this report', M + 14, top + 9, T.h2));
  const w = (W - 28 - 24 * (CONTENTS_COLS - 1)) / CONTENTS_COLS;
  const style: Style = { ...T.small, color: C.text };
  s.pdf.in('TOC', () =>
    parts.forEach((p, i) => {
      const x = M + 14 + Math.floor(i / perCol) * (w + 24);
      const y = top + 27 + (i % perCol) * 12.6;
      s.pdf.in('TOCI', () => {
        const tw = s.pdf.text(fit(pdfSafe(p.title), style.font, style.size, w - 18), x, y + 7.6, style);
        if (tw < w - 24) s.pdf.decor(() => s.pdf.line(x + tw + 5, y + 7.2, x + w - 13, y + 7.2, C.faint, 0.6, '0 2.4'));
        s.jump({ to: p.id, label: p.title, box: [x - 2, y - 2, w + 4, 13], number: { x: x + w, y: y + 7.6, style: { ...style, font: 'semibold' } } });
      });
    }),
  );
  s.y = top + height + 4;
}

// ---------- Shared pieces ----------

const LINKS: Record<string, string> = {
  'nhtsa.gov/recalls': SRC.nhtsaRecalls.href,
  'nicb.org/vincheck': SRC.nicb.href,
  [SUPPORT_EMAIL]: `mailto:${SUPPORT_EMAIL}`,
};
const ADDRESS = new RegExp(`(${Object.keys(LINKS).map((t) => t.replace(/\./g, '\\.')).join('|')})`);
const plain = (text: string, s: Style = T.small): Run => ({ text, s });
const strong = (text: string, s: Style = T.small): Run => ({ text, s: tint({ ...s, font: 'bold' }, C.ink) });
const link = (text: string, href: string, s: Style = T.small): Run => ({ text, s, href });
/** A text of the model, with the addresses in it as real links. */
const linked = (text: string, s: Style = T.small): Run[] => text.split(ADDRESS).filter(Boolean).map((t) => ({ text: t, s, href: LINKS[t] }));

/** A paragraph with a sign before its first line, both on the same page. */
function signed(s: Sheet, runs: Run[], type: string, sign: () => void, gap = 4): void {
  const w = W - 18;
  s.ensure(Math.min(s.runsHeight(runs, w), T.small.lead * 3));
  sign();
  s.runPara(runs, gap, M + 16, w, type);
}
/** Something to know about the records above it. */
const hint = (s: Sheet, text: string) => signed(s, linked(text), 'P', () => s.mark('info', M + 6, s.y + 5, 4));

/** The findings of a check whose records don't show by themselves why it has its sign. */
function remarks({ s, m }: Ctx, id: CheckId): void {
  for (const f of m.findings) if (f.to === id) s.notice(f.tone, `${f.title}.`, f.detail);
}

/** A table with its heading before it, also for screen readers. */
function table({ s, after }: Ctx, cols: Col[], rows: Cell[][]): void {
  const { head, body } = s.tableRows(cols, rows);
  s.group('Table', body, { pad: 0, head, rules: true, after });
}
// The cells of a table have one size, so that the texts of a row stand on one line.
const TD: Style = { ...T.small, size: 8, color: C.text };
const KEY: Style = { ...T.value, size: 8.1 };
/** A cell, which says so when there is nothing to show. */
const cell = (text: string, style = TD, none = 'Not reported') => (text ? { text, style } : { text: none, style: tint(TD, C.mute) });
const dateCell = (date: string) => cell(dateText(date), KEY, 'No date');

/** Stands at the right of a card's title when the card goes on from the page before. */
const CONTINUED = 'Continued';
const space = (h: number): Row => ({ h, draw: () => {} });
/** Rows that must stay on one page, as one. */
const joined = (rows: Row[]): Row => ({
  h: sum(rows),
  draw: (x, y, w) => {
    for (const r of rows) {
      r.draw(x, y, w);
      y += r.h;
    }
  },
});

/** The height of a drawing in a card: a little less than `full` when it then fits on this page.
 *  `rests` is what the card needs besides it, first with the note below the card, then without. */
function drawingH(s: Sheet, full: number, least: number, ...rests: number[]): number {
  const room = rests.map((rest) => s.room - rest).find((r) => r >= least);
  return room ? Math.min(room, full) : full;
}

/** Short texts as a list in columns, each read from top to bottom. */
function list(s: Sheet, items: string[], cols: number, { again, ...o }: { fill?: Color; gap?: number; after?: number; again?: string } = {}): void {
  const [pad, gap] = [13, 14];
  const w = (W - pad * 2 - gap * (cols - 1)) / cols;
  const style: Style = { ...T.small, size: 7.6, lead: 9.8, color: C.text };
  const tall = (text: string[]) => text.length * style.lead + 2.6;
  /** Where each text stands when the columns are this high. */
  const place = (texts: string[][], height: number) => {
    let [col, y] = [0, 0];
    return texts.map((text) => {
      if (y + tall(text) > height + 0.1) [col, y] = [col + 1, 0];
      y += tall(text);
      return { col, y: y - tall(text) };
    });
  };
  const row = (texts: string[][]): Row => {
    // The lowest height that takes all of them in this many columns.
    let height = Math.max(...texts.map(tall), total(texts.map(tall)) / cols);
    let spots = place(texts, height);
    while (spots[spots.length - 1].col >= cols) spots = place(texts, (height += 2));
    return {
      h: height - 3,
      draw: (x, y) =>
        texts.forEach((text, i) => {
          const [cx, cy] = [x + spots[i].col * (w + gap), y + spots[i].y];
          s.pdf.in('LI', () => {
            s.pdf.decor(() => s.pdf.circle(cx + 1.8, cy + 5, 1.2, { fill: C.faint }));
            s.pdf.in('LBody', () => s.put(text, cx + 9, cy, style));
          });
        }),
      // What fits here, but at least two lines in every column on either page.
      cut: (room) => {
        const n = Math.min(place(texts, room).filter((spot) => spot.col < cols).length, texts.length - cols * 2);
        return n >= cols * 2 && room >= tall(['']) * 4 ? [row(texts.slice(0, n)), row(texts.slice(n))] : undefined;
      },
    };
  };
  // Without it the names at the top of the next page would read as this vehicle's own.
  const more = again && { h: 16, draw: (x: number, y: number) => s.pdf.decor(() => s.put([again], x, y - 1, { ...T.value, size: 8.2 })) };
  s.group('L', [row(items.map((text) => lines(text, style, w - 9)))], { pad, again: more || undefined, ...o });
}

// ---------- The sections ----------

const DRAW: Record<Exclude<SectionId, `other-${number}`>, (c: Ctx) => void> = {
  timeline, title: titles, salvage, damage, sales, photos: gallery, owners, odometer: mileage, theft, liens, inspections, recalls, checked,
  value: marketValue, warranty, specs: details, grade, steps, terms, about,
};

function drawSection(c: Ctx, part: Section): void {
  const { s, h, m } = c;
  const { id } = part;
  const notes = m.notes[id] ?? [];
  c.after = notes.length && 8 + total(notes.map((text) => s.runsHeight(linked(text), W - 18) + 4));
  // These sections begin with a sentence, or with boxes that name what was found. The chart, or the start of the table, follows on the same page.
  const rows = { owners: h.owners.length, inspections: h.inspections.length, odometer: m.mileage.length, grade: h.grade?.criteria.length }[id as string] ?? 0;
  const boxes = m.findings.filter((f) => f.to === id).length + (id === 'odometer' ? h.brands.filter(isMileageBrand).length : 0);
  const first = id === 'grade' ? 18 : boxes * 48;
  const keep = rows && first ? first + (id === 'odometer' && rows > 1 ? 150 : 18 + Math.min(rows, 4) * 27) : 70;
  s.section(id, iconOf(id), part.title, { status: part.status || undefined, tone: part.tone, about: part.about || undefined, keep });
  if (id in DRAW) DRAW[id as keyof typeof DRAW](c);
  else others(c, h.other[Number(id.slice('other-'.length))].records);
  for (const text of notes) hint(s, text);
}

/** Everything with a date, on a line from the oldest to the newest. */
function timeline({ s, m }: Ctx): void {
  const { pdf } = s;
  const at = { rail: 62, date: 80, event: 148, place: W - 178, miles: W - 12 };
  const eventW = at.place - at.event - 12;
  const heading: Style = { ...T.value, size: 8.7, lead: 11.2 };
  const small: Style = { ...T.small, lead: 10.4 };
  const head: Row = {
    h: 18,
    draw: (x, y) =>
      pdf.in('TR', () => {
        for (const [label, cx] of [['DATE', at.date], ['EVENT', at.event], ['PLACE', at.place]] as const) {
          pdf.in('TH', () => pdf.text(label, x + cx, y + 11.4, T.label));
        }
        pdf.in('TH', () => pdf.text('MILEAGE', x + at.miles, y + 11.4, T.label, 'right'));
      }),
  };
  const rows = m.events.map((e, i): Row => {
    // Each record is in full in its own section; here it gets a few lines.
    const top = clip(e.title, heading, eventW, 2);
    const detail = e.detail ? clip(e.detail, small, eventW, 3) : [];
    const place = clip(e.place, small, 100, 3);
    const newYear = i === 0 || m.events[i - 1].day.y !== e.day.y;
    // When the mileage went down, that is what is wrong, not the inspection or title it came with.
    const drop = !!e.miles && m.mileage.some((p) => p.flag === 'drop' && p.mileage === e.miles && p.day && dayNumber(p.day) === dayNumber(e.day));
    const red = (style: Style, on: boolean) => (on && e.tone === 'bad' ? tint(style, TONE.bad.text) : style);
    const quiet = e.tone === 'info' || e.tone === 'none';
    const height = Math.max(top.length * heading.lead + detail.length * small.lead, place.length * small.lead) + 14;
    return {
      h: height,
      draw: (x, y) => {
        pdf.decor(() => {
          if (i) pdf.line(x + at.date, y, x + W - 12, y, C.line, 0.5);
          const cy = y + 12;
          pdf.line(x + at.rail, i ? y : cy, x + at.rail, i === m.events.length - 1 ? cy : y + height, color('#cbd5e1'), 1.2);
          if (newYear) {
            pdf.rect(x + 10, y + 5, 36, 14, { fill: C.ink, r: 7 });
            pdf.text(String(e.day.y), x + 28, y + 14.7, { font: 'bold', size: 7.8, color: C.white }, 'center');
          }
          pdf.circle(x + at.rail, cy, 7, { fill: C.white });
          if (quiet) pdf.circle(x + at.rail, cy, 3.4, { fill: C.blue });
        });
        if (!quiet) s.mark(e.tone, x + at.rail, y + 12, 5);
        pdf.in('TR', () => {
          pdf.in('TD', () => pdf.text(dayText(e.day), x + at.date, y + 14.9, { ...T.small, font: 'semibold', color: C.text }));
          pdf.in('TD', () => {
            s.put(top, x + at.event, y + 6.6, red(heading, !drop));
            s.put(detail, x + at.event, y + 7 + top.length * heading.lead, small);
          });
          pdf.in('TD', () => s.put(place, x + at.place, y + 7.2, small));
          pdf.in('TD', () => e.miles && pdf.text(fit(pdfSafe(e.miles), 'semibold', 8.2, 70), x + at.miles, y + 14.9, red({ ...T.value, size: 8.2 }, drop), 'right'));
        });
      },
    };
  });
  s.group('Table', rows, { pad: 0, head });
  const left = [
    m.undated && `${countText(m.undated, 'record without a date is listed only in its own section', 'records without a date are listed only in their own sections')}.`,
    m.readingsLeftOut && `${countText(m.readingsLeftOut, 'plain mileage reading is', 'plain mileage readings are')} listed under Mileage instead.`,
  ].filter(Boolean);
  if (left.length) hint(s, left.join(' '));
}

function titles(c: Ctx): void {
  const { s, h, m } = c;
  if (h.brands.length) s.subheading(`Title brands (${h.brands.length})`);
  for (const [i, b] of h.brands.entries()) {
    const name = s.titleRow(b.name || 'Unnamed brand', '', { ...T.h2, size: 10.4 }, b.tone);
    s.card(
      [
        { ...name, draw: (...at) => (s.place(`brand-${i}`), name.draw(...at)) },
        ...s.fieldRows(brandFields(b), W - 29, 4, C.soft),
        ...(b.about ? [space(11), ...s.leadRows('What it means.', b.about, W - 29, tint(T.small, C.text))] : []),
      ],
      { tone: b.tone, again: s.titleRow(b.name || 'Unnamed brand', CONTINUED) },
    );
  }
  const { tone, note } = checkOf(m, 'title');
  if (note) s.notice(tone, '', note);
  if (h.titles.length) {
    s.subheading(`Titles on record (${h.titles.length})`);
    const odd = h.titles.map((t) => m.mileage.find((p) => p.date === t.date && p.miles === t.miles && p.flag));
    table(
      c,
      [{ label: 'Date', w: 82 }, { label: 'State', w: 130 }, { label: 'Mileage', w: 80, right: true }, { label: '', w: 16 }, { label: 'Note', w: 224 }],
      h.titles.map((t, i) => {
        const about: [text: string, tone?: Tone][] = [];
        if (titleNote(m, t)) about.push([titleNote(m, t)]);
        if (odd[i]) about.push([odd[i].note, FLAG[odd[i].flag]]);
        // With a sign in one row, the notes of all rows leave room for it, so that they stand below each other.
        const signs = odd.some(Boolean) ? about.map(([, sign]) => sign) : undefined;
        return [dateCell(t.date), cell(t.state), cell(t.mileage, KEY), '', { text: about.map(([text]) => text).join('\n'), style: TD, tone: signs }];
      }),
    );
  }
  brandsClear(s, h);
}
const FLAG: Record<string, Tone | undefined> = { drop: 'bad', repeat: 'warn' };

/** The title brands that were looked up and that no state reported. */
function brandsClear(s: Sheet, { brands, brandsClear: clear, missing }: VehicleHistory): void {
  if (!clear.length || missing.includes('titles')) return;
  s.subheading(`${plural(clear.length, `${brands.length ? 'other ' : ''}title brand`)} looked up, not reported for this VIN`);
  list(s, clear, 4, { fill: C.panel, again: 'Looked up, not reported for this VIN (continued)' });
}

function salvage(c: Ctx): void {
  table(
    c,
    [{ label: 'Date', w: 68 }, { label: 'Type of record', w: 140 }, { label: 'Office', w: 94 }, { label: 'Disposition', w: 66 }, { label: 'Contact', w: 164 }],
    c.h.salvage.map((r) => [
      dateCell(r.date), { text: SALVAGE_KIND[r.kind], style: KEY, sub: r.by ? `Reported by ${r.by}` : 'Business not named' },
      cell([r.city, r.state].filter(Boolean).join(', ')), { ...cell(r.disposition), sub: r.forExport && `For export: ${lower(r.forExport)}` },
      { ...cell(r.phone || r.email), sub: r.phone && r.email },
    ]),
  );
}

/** Where the damage is, on a drawing of the car, and which records name it. */
function damage({ s, m, after }: Ctx): void {
  const { pdf } = s;
  // The numbers of the list stand on the areas they name, the same as on the web. An entry that names no area has none.
  const drawn = m.damage.filter((d) => d.zones.length);
  const zones = [...new Set(drawn.flatMap((d) => d.zones))];
  const numbers: Partial<Record<Zone, string>> = {};
  for (const z of zones) numbers[z] = drawn.flatMap((d, i) => (d.zones.includes(z) ? [i + 1] : [])).join(', ');
  const { tone } = checkOf(m, 'damage');
  const big: Style = { ...T.value, size: 9.4, lead: 11.8 };
  const rowsOf = (w: number): Row[] =>
    m.damage.map((d): Row => {
      // "Side" without saying left or right: both sides are marked.
      const unsure = d.zones.includes('left') && d.zones.includes('right') && !/left|right/i.test(d.text);
      const [text, from] = [lines(d.text, big, w - 20), lines(`${d.from}${unsure ? '. The record does not say which side.' : ''}`, T.small, w - 20)];
      return {
        h: text.length * big.lead + from.length * T.small.lead + 8,
        draw: (x, y) =>
          pdf.in('P', () => {
            if (d.zones.length) {
              pdf.rect(x, y - 0.5, 13, 13, { fill: TONE.bad.text, r: 6.5 });
              pdf.text(String(drawn.indexOf(d) + 1), x + 6.5, y + 8.7, { font: 'bold', size: 7.2, color: C.white }, 'center');
            } else s.mark(tone, x + 6.5, y + 6, 5.6);
            s.put(text, x + 20, y, big);
            s.put(from, x + 20, y + text.length * big.lead, T.small);
          }),
      };
    });
  if (!zones.length) return s.card(rowsOf(W - 24), { after });

  // The drawing with as many entries beside it as fit; the others go below.
  const mapH = drawingH(s, 95, 83, 64 + after, 64);
  const mapW = mapH / 0.46;
  const left = 262;
  const all = rowsOf(W - 24 - left);
  let shown = 1;
  while (shown < all.length && sum(all.slice(0, shown + 1)) <= 200) shown += 1;
  const beside = joined(all.slice(0, shown));
  const height = Math.max(mapH + 26, beside.h - 8);
  s.card([
    {
      h: height + 14,
      draw: (x, y) => {
        const [mx, my] = [x + 119 - mapW / 2, y + (height - mapH) / 2];
        s.carMap(mx, my, mapW, zones, `Car seen from above. Damage on record: ${m.damage.map((d) => d.text).join(', ')}.`, numbers);
        pdf.decor(() => {
          pdf.text('Left side', mx + mapW / 2, my - 4, T.tiny, 'center');
          pdf.text('Right side', mx + mapW / 2, my + mapH + 10, T.tiny, 'center');
          pdf.text('Rear', mx - 1, my + mapH / 2 + 2.4, T.tiny, 'right');
          pdf.text('Front', mx + mapW + 1, my + mapH / 2 + 2.4, T.tiny);
        });
        pdf.in('Caption', () => s.put(['The numbers belong to the list. The drawing shows which areas the records name, not how bad the damage was.'], x, y + height + 6, T.tiny));
        beside.draw(x + left, y + Math.max(0, (height - beside.h + 8) / 2), W - 24 - left);
      },
    },
  ], { after: shown < all.length ? 0 : after });
  if (shown < all.length) s.card(rowsOf(W - 24).slice(shown), { after });
}

function sales(c: Ctx): void {
  const { s, h } = c;
  const both = h.auctions.length > 0 && h.listings.length > 0;
  if (both) s.subheading(`Salvage auctions (${h.auctions.length})`);
  for (const a of h.auctions) {
    const title = auctionTitle(a) || 'Salvage auction';
    s.card([s.titleRow(title, a.photos.length ? plural(a.photos.length, 'photo') : ''), ...s.fieldRows(auctionFields(a), W - 24)], { again: s.titleRow(title, CONTINUED) });
  }
  if (!h.listings.length) return;
  if (both) s.subheading(`Other listings (${h.listings.length})`);
  table(
    c,
    [{ label: 'Date', w: 82 }, { label: 'Listing', w: 350 }, { label: 'Price', w: 100, right: true }],
    h.listings.map((l) => [dateCell(l.date), { ...cell(listingText(l)), sub: l.miles === undefined ? '' : `Mileage: ${milesOf(l.miles)}` }, cell(usd(l.price), KEY, 'Not listed')]),
  );
}

/** A photo, and the auction listing it is from. */
interface Photo {
  image: PdfImage;
  from?: AuctionRecord;
}
const listingOf = (a: AuctionRecord) => [auctionTitle(a), dateText(a.date)].filter(Boolean).join(', ');
const takenAt = (a?: AuctionRecord) => (a ? `, from the listing ${pdfSafe(listingOf(a))}` : '');

function gallery({ s, h, m, photos, photoTotal }: Ctx): void {
  const { pdf } = s;
  if (!photos.length) {
    const it = photoTotal === 1 ? 'it' : 'them';
    return s.notice('info', '', `${plural(photoTotal, 'photo is', 'photos are')} on file for this VIN but could not be added to this PDF. See ${it} in your online report.`);
  }
  const gap = 7;
  let next = 0;
  const show = (x: number, y: number, w: number, height: number) => {
    const i = next++;
    pdf.in('Figure', () => pdf.picture(photos[i].image, x, y, w, height, 7), `Photo ${i + 1} of ${photoTotal} of the ${pdfSafe(m.name)}${takenAt(photos[i].from)}`);
  };
  const third = (W - gap * 2) / 3;
  const row = (count: number) => {
    const [w, height] = count === 1 ? [372, 250] : count === 2 ? [(W - gap) / 2, 184] : [third, 114];
    s.ensure(height);
    for (let i = 0; i < count; i++) show(M + i * (w + gap), s.y, w, height);
    s.y += height + gap;
  };
  // Every row is full: rows of three, with larger ones two by two when the photos don't come out
  // even. The large ones come first when this page has room for them.
  const lay = (count: number) => {
    const pairs = count > 1 ? (3 - (count % 3)) % 3 : 0;
    const rows = count === 1 ? [1] : [...Array(pairs).fill(2), ...Array((count - pairs * 2) / 3).fill(3)];
    const room = s.room < 114 ? 600 : s.room; // without room for a small row, all of them go on the next page
    if (room < 184) rows.reverse();
    if (!pairs && rows.length > 1 && room >= 232) {
      s.ensure(232);
      show(M, s.y, third * 2 + gap, 232);
      show(M + (third + gap) * 2, s.y, third, 112.5);
      show(M + (third + gap) * 2, s.y + 119.5, third, 112.5);
      s.y += 232 + gap;
      rows.pop();
    }
    rows.forEach(row);
  };
  // With more than one auction, each listing's photos stand under its name and date.
  const listings = [...new Set(photos.map((p) => p.from))];
  if (h.auctions.length > 1 && listings.every(Boolean)) {
    for (const a of listings) {
      s.subheading(listingOf(a!));
      lay(photos.filter((p) => p.from === a).length);
    }
  } else lay(photos.length);
  if (photoTotal > photos.length) {
    s.runPara([plain(`${photos.length} of ${photoTotal} photos are shown here. Open the report from the email we sent you or from your account to see all of them.`, TD)], 4, M + 2);
  }
}

function owners(c: Ctx): void {
  remarks(c, 'owners');
  table(
    c,
    [{ label: 'Owner', w: 84 }, { label: 'Owned', w: 128 }, { label: 'For', w: 92 }, { label: 'Place', w: 92 }, { label: 'Use', w: 66 }, { label: 'Last mileage', w: 70, right: true }],
    c.h.owners.map((o) => [
      { text: `Owner ${o.number}`, style: KEY, sub: o.current ? OWNER_CURRENT : '' }, cell(ownerPeriod(o)), cell(ownerTime(o)),
      cell(o.place), cell(o.use), cell(milesOf(o.miles), KEY),
    ]),
  );
}

function mileage(c: Ctx): void {
  const { s, m } = c;
  const { pdf } = s;
  remarks(c, 'odometer');
  // A state's brand about the mileage belongs here too.
  for (const b of c.h.brands) {
    if (isMileageBrand(b)) s.notice(b.tone, `Title brand: ${brandText(b)}.`, [b.by, dateText(b.date)].filter(Boolean).join(' · '));
  }
  const points = chartPoints(m).map((p) => ({ day: p.day, miles: p.miles, drop: p.flag === 'drop', repeat: p.flag === 'repeat' }));
  const [first, last] = [points[0], points[points.length - 1]];
  const drawn = points.length > 1 && dayNumber(first.day) < dayNumber(last.day);
  if (drawn) {
    const height = drawingH(s, 138, 120, 24);
    const facts: [label: string, value: string, note: string][] = [['First reading', milesOf(first.miles), dayText(first.day)]];
    if (m.latest?.mileage) facts.unshift(['Last mileage', m.latest.mileage, dateText(m.latest.date) || m.latest.source]);
    if (m.perYear) facts.push(['Average per year', m.perYear, m.perYearSpan]);
    s.card([{
      h: height,
      draw: (x, y) => {
        s.mileageChart(x, y, 356, height, points, { dropTone: 'bad', clear: true });
        pdf.decor(() => pdf.line(x + 368, y + 4, x + 368, y + height - 4, C.line));
        const step = height / facts.length;
        facts.forEach(([label, value, note], i) =>
          pdf.in('P', () => {
            const fy = y + i * step + (step - 36) / 2;
            const size = i ? 11.5 : 14;
            s.label(label, x + 382, fy);
            s.put([fit(pdfSafe(value), 'display', size, 124)], x + 382, fy + 10, { font: 'display', size, lead: 15, color: C.ink });
            s.put([fit(pdfSafe(note), T.tiny.font, T.tiny.size, 126)], x + 382, fy + 27, T.tiny);
          }),
        );
      },
    }]);
  }
  table(
    c,
    [{ label: 'Date', w: 68 }, { label: 'Mileage', w: 72, right: true }, { label: '', w: 6 }, { label: 'Source', w: 116 }, { label: 'Place', w: 100 }, { label: 'Note', w: 172 }],
    m.mileage.map((p) => [
      dateCell(p.date), { ...cell(p.mileage, KEY), tone: FLAG[p.flag] }, '', cell(p.source), cell(p.place), { text: [p.event, p.note].filter(Boolean).join('\n'), style: TD },
    ]),
  );
  const off = m.mileage.length - points.length;
  if (drawn && off) hint(s, offChart(off));
}

function theft(c: Ctx): void {
  table(
    c,
    [{ label: 'Record', w: 170 }, { label: 'State', w: 130 }, { label: 'Status', w: 122 }, { label: 'Last change', w: 110 }],
    [...c.h.thefts].sort((a, b) => Number(b.active) - Number(a.active)).map((t) => [
      { text: t.active ? 'Open theft record' : 'Past theft record', style: KEY, tone: t.active ? 'bad' : 'warn' }, cell(t.state), cell(t.status),
      cell(dateText(t.date), KEY, 'No date on record'),
    ]),
  );
}

function liens(c: Ctx): void {
  const { s, h } = c;
  const loans = h.liens.length + h.impounds.length;
  if (loans) {
    const date = (d: string) => cell(dateText(d), KEY, 'No date on record');
    table(
      c,
      [{ label: 'Record', w: 190 }, { label: 'Lender or state', w: 232 }, { label: 'Date', w: 110 }],
      [
        ...h.liens.map((l): Cell[] => [
          { text: 'Lien reported by a lender', style: KEY, tone: 'bad', sub: 'It may not be on the title.' }, cell(l.holder, TD, 'Lender not named'), date(l.date),
        ]),
        ...h.impounds.map((i): Cell[] => [{ text: 'Impounded', style: KEY, tone: 'warn' }, cell(i.state), date(i.date)]),
      ],
    );
  }
  if (!h.titleEntries.length) return;
  if (loans) s.subheading(`Title and registration entries (${h.titleEntries.length})`);
  const signs = h.titleEntries.some((t) => t.lien);
  table(
    c,
    [{ label: 'Date', w: 72 }, { label: 'Entry', w: 184 }, { label: 'Place', w: 90 }, { label: 'Source', w: 118 }, { label: 'Mileage', w: 68, right: true }],
    h.titleEntries.map((t) => [
      dateCell(t.date), { ...cell(t.events.join('\n'), TD, 'No details'), tone: signs ? [t.lien ? 'info' : undefined] : undefined }, cell(t.place), cell(t.source),
      cell(t.mileage, KEY),
    ]),
  );
}

function inspections(c: Ctx): void {
  remarks(c, 'inspections');
  table(
    c,
    [{ label: 'Date', w: 72 }, { label: 'Result', w: 184 }, { label: 'Place', w: 90 }, { label: 'Source', w: 118 }, { label: 'Mileage', w: 68, right: true }],
    c.h.inspections.map((i) => {
      // Failed for good is worse than failed and passed later: the timeline has worked that out.
      const failed = c.m.events.some((e) => e.to === 'inspections' && e.tone === 'bad' && i.results.includes(e.title) && dayText(e.day) === dateText(i.date)) ? 'bad' : 'warn';
      const signs = i.results.map((r): Tone | undefined => (outcomeOf(r) === 'failed' ? failed : outcomeOf(r) ? 'ok' : undefined));
      return [dateCell(i.date), { ...cell(i.results.join('\n'), TD, 'No result'), tone: signs }, cell(i.place), cell(i.source), cell(i.mileage, KEY)];
    }),
  );
}

function recalls({ s, h }: Ctx): void {
  // NHTSA adds the same sentence about its hotline to most recalls. It is printed once.
  const uses = (note: string) => h.recalls.filter((r) => r.notes === note);
  const shared = [...new Set(h.recalls.map((r) => r.notes))].filter((n) => n && uses(n).length > 1);
  for (const r of h.recalls) s.card(recallRows(s, r, shared.includes(r.notes) ? '' : r.notes), { pad: 13, again: s.titleRow(r.component || 'Recall', CONTINUED) });
  for (const n of shared) {
    const of = uses(n);
    const which = of.length === h.recalls.length ? 'all of these recalls' : of.map((r) => r.campaign || dateText(r.date)).filter(Boolean).join(', ');
    s.leadPara(`Notes on ${which}:`, n, T.small, 5, M + 2, W - 4);
  }
}

function recallRows(s: Sheet, r: RecallRecord, note: string): Row[] {
  const w = W - 26;
  const body = tint(T.small, C.text);
  const meta = [r.campaign && `NHTSA campaign ${r.campaign}`, r.maker].filter(Boolean).join('  ·  ');
  const top = [s.titleRow(r.component || 'Recall', dateText(r.date))];
  if (meta) top.push(...s.textRows(meta, { ...T.small, font: 'semibold' }, w));
  if (isAftermarketRecall(r)) {
    top.push({
      h: 15,
      draw: (x, y) => {
        s.mark('info', x + 4.5, y + 7.6, 4.2);
        s.pdf.in('P', () => s.put(['For parts or accessories that were sold separately.'], x + 13, y + 2.6, { ...T.small, font: 'semibold', color: TONE.info.text }));
      },
    });
  }
  const texts = ([['Summary.', r.summary], ['Consequence.', r.consequence], ['Remedy.', r.remedy], ['Notes.', note]] as const)
    .filter(([, text]) => text)
    .map(([bold, text]) => [strong(`${bold} `, body), plain(text, body)]);
  if (!texts.length) return [joined(top)];
  // Side by side, but below each other when one text is so long that the other column would stay empty.
  const [beside, below] = [false, true].map((single) => s.columns(texts, w, { byLine: true, single }));
  return [joined([...top, space(6)]), beside.h < below.h * 1.4 ? beside : below];
}

/** Records of a kind we don't know: a table when they are short and alike, else a card each. */
function others(c: Ctx, all: Field[][]): void {
  const { s } = c;
  const records = all.map((r) => r.map((f) => (/date/i.test(f.label) ? { ...f, value: dateText(f.value) } : f)));
  const labels = records[0]?.map((f) => f.label) ?? [];
  const alike = labels.length > 0 && labels.length <= 5 && records.every((r) => r.length === labels.length && r.every((f, i) => f.label === labels[i] && f.value.length <= 40));
  if (alike) return table(c, labels.map((label) => ({ label, w: 1 })), records.map((r) => r.map((f, i) => cell(f.value, i ? TD : KEY))));
  records.forEach((r, i) => {
    const rows = r.length ? s.fieldRows(r, W - 24) : s.textRows('No details came with this record.', T.small, W - 24);
    const title = `Record ${i + 1} of ${records.length}`;
    s.card([s.titleRow(title), ...rows], { again: s.titleRow(title, CONTINUED) });
  });
  if (!records.length) s.para('No details came with these records.', T.small, 4, M + 2, W - 4);
}

/** Checks without records of their own: what was looked for and what came back. */
function checked({ s, h, m }: Ctx): void {
  const noteW = W - 24 - 34 - 130;
  const rows = m.checks.filter((x) => x.to === 'checked').map((x): Row => {
    const note = linked(x.note);
    return {
      h: Math.max(26, 24 + (note.length ? s.runsHeight(note, noteW) : 0)),
      draw: (rx, y, w) => {
        s.icon(iconOf(x.id), rx + 12, y + 8, 17, C.mute, 1.8);
        s.pdf.in('P', () => {
          s.put(x.label, rx + 46, y + 6, T.value);
          if (note.length) s.runs(note, rx + 46, y + 18, noteW);
        });
        s.pdf.in('P', () => s.pill(x.status, x.tone, rx + w - 12, y + 8));
      },
    };
  });
  s.card(rows, { pad: 0, rules: true, list: true });
  if (!has(m, 'title')) brandsClear(s, h);
}

function marketValue(c: Ctx): void {
  const price = (n: number | undefined, style = TD) => cell(usd(n), style, 'Not available');
  table(
    c,
    [{ label: 'Kind of value', w: 220 }, { label: 'Clean', w: 104, right: true }, { label: 'Average', w: 104, right: true }, { label: 'Rough', w: 104, right: true }],
    (c.h.values?.rows ?? []).map((r) => [{ text: r.kind, style: KEY, sub: r.about }, price(r.clean), price(r.average, KEY), price(r.rough)]),
  );
}

function warranty(c: Ctx): void {
  table(
    c,
    [{ label: 'Coverage', w: 128 }, { label: 'Distance', w: 92 }, { label: 'Time', w: 76 }, { label: 'Today', w: 236 }],
    c.m.warranty.map((w) => [{ ...cell(w.name, KEY), ...(w.by && { sub: `Listed by ${w.by}` }) }, cell(w.distance), cell(w.time), { ...cell(w.state), tone: w.ended ? 'none' : 'info' }]),
  );
}

/** What identifies the vehicle, without the lines that the decoded details repeat. */
function vehicleRows({ h }: Ctx): Field[] {
  const v = h.vehicle;
  const all: [label: string, value: string][] = [
    ['VIN', h.vin], ['Year', v.year], ['Make', v.make], ['Model', v.model], ['Trim', v.trim], ['Body', v.body], ['Engine', v.engine],
    ['Transmission', v.transmission], ['Drive', v.drive], ['Fuel', v.fuel], ['Made in', v.country],
  ];
  return all.map(([label, value]) => ({ label, value })).filter((f) => f.value && !h.specs.some((g) => g.rows.some((r) => r.label === f.label && r.value.toLowerCase().includes(f.value.toLowerCase()))));
}

/** Cards for two columns: which go left (0), right (1) or on the next page (2), so that the columns are
 *  as full as they can be here and end at about the same height. The first card always goes left. */
function arrange(heights: number[], room: number): number[] {
  let best: number[] = [];
  let most = 0;
  for (let n = 0; n < 3 ** (heights.length - 1); n++) {
    const tall = [0, 0, 0];
    const where = heights.map((height, i) => {
      const side = i ? Math.floor(n / 3 ** (i - 1)) % 3 : 0;
      tall[side] += height;
      return side;
    });
    const [low, high] = tall[0] < tall[1] ? [tall[0], tall[1]] : [tall[1], tall[0]];
    const full = low * 100 + high; // the shorter column counts first
    if (high <= room && full > most) [best, most] = [where, full];
  }
  return best;
}

function details(c: Ctx): void {
  const { s, h } = c;
  const { pdf } = s;
  const w = (W - 10) / 2;
  /** "Horsepower   295 hp at 6,400 rpm", a line each. */
  const rowOf = (f: Field, i: number): Row => {
    const label: Style = { ...tint(TD, C.mute), lead: 10.4 };
    const value: Style = { ...KEY, lead: 10.4 };
    const [a, b] = [lines(f.label, label, 96), lines(f.value, value, w - 128)];
    return {
      h: Math.max(a.length, b.length) * 10.4 + 3.6,
      draw: (x, y, rw) => {
        if (i) pdf.decor(() => pdf.line(x, y, x + rw, y, C.line, 0.5));
        pdf.in('P', () => {
          s.put(a, x, y + 2, label);
          s.put(b, x + 104, y + 2, value);
        });
      },
    };
  };
  let cards: { title: string; body: Row }[] = [];
  const inColumns = () => {
    while (cards.length) {
      const now = cards.slice(0, 8);
      const where = arrange(now.map((g) => g.body.h + 41), s.room + 8);
      // One card alone at the end of a page looks lost.
      if (!s.atTop && !where.includes(1) && (cards.length > 1 || !where.length)) {
        s.newPage();
        continue;
      }
      s.ensure(0);
      const ys = [s.y, s.y, 0];
      now.forEach(({ title, body }, i) => {
        const side = where[i];
        if (side > 1) return;
        const [x, y] = [M + side * (w + 10), ys[side]];
        pdf.rect(x, y, w, body.h + 33, { fill: C.white, stroke: C.line, line: 0.75, r: 7 });
        pdf.in('H3', () => s.put([fit(pdfSafe(title), T.h2.font, T.h2.size, w - 24)], x + 12, y + 9, T.h2));
        body.draw(x + 12, y + 26, w - 24);
        ys[side] += body.h + 41;
      });
      s.y = Math.max(...ys);
      cards = cards.filter((_, i) => (where[i] ?? 2) > 1);
    }
  };
  const long = (r: Field) => r.value.length > 90;
  const names = (r: Field) => /offered$/.test(r.label); // the colors: a list of names, in one style whatever its length
  for (const { title, rows } of [{ title: 'Vehicle', rows: vehicleRows(c) }, ...h.specs]) {
    if (!rows.length) continue;
    const body = joined(rows.map(rowOf));
    if (body.h < 390 && !rows.some(long)) {
      cards.push({ title, body });
      continue;
    }
    // Too much for a narrow column, such as the names of all colors: over the full width.
    inColumns();
    s.card([s.titleRow(title), ...s.fieldRows(rows.map((r) => ({ ...r, long: long(r) || names(r) })), W - 24)], { again: s.titleRow(title, CONTINUED) });
  }
  inColumns();
  const { standard, optional } = h.equipment;
  if (standard.length) {
    s.subheading(`Standard equipment (${standard.length})`);
    list(s, standard, 3, { again: 'Standard equipment (continued)' });
  }
  if (optional.length) {
    s.subheading(`Optional equipment (${optional.length})`);
    list(s, optional, 3, { gap: 5, after: 5 + T.small.lead, again: 'Optional equipment (continued)' }); // with the sentence below on the same page
    s.para('Optional equipment was offered as an option when the vehicle was new. The list does not say whether this vehicle has it.', T.small, 4, M + 2, W - 4);
  }
}

/** What the grade is made of: each point with its own letter on the scale. */
function grade({ s, h, m, after }: Ctx): void {
  const { pdf } = s;
  const at = { value: 214, scale: W - 12 - 126 };
  const head: Row = {
    h: 18,
    draw: (x, y) =>
      pdf.in('TR', () => {
        for (const [label, cx] of [['WHAT COUNTS', 12], ['VALUE USED', at.value], ['GRADE', at.scale]] as const) pdf.in('TH', () => pdf.text(label, x + cx, y + 11.4, T.label));
      }),
  };
  const rows = (h.grade?.criteria ?? []).map((k): Row => {
    const [name, value] = [cell(k.name, KEY), cell(k.value)];
    const [a, b] = [lines(name.text, name.style, at.value - 24), lines(value.text, value.style, at.scale - at.value - 12)];
    return {
      h: Math.max(a.length, b.length) * 11.2 + 9,
      draw: (x, y) =>
        pdf.in('TR', () => {
          pdf.in('TD', () => s.put(a, x + 12, y + 4.6, { ...name.style, lead: 11.2 }));
          pdf.in('TD', () => s.put(b, x + at.value, y + 4.6, { ...value.style, lead: 11.2 }));
          pdf.in('TD', () => {
            if (LETTERS.includes(k.letter)) scale(s, k.letter, x + at.scale, y + 4, 126, 12.4, C.soft);
            else s.put([cell(k.letter).text], x + at.scale, y + 4.6, cell(k.letter).style);
          });
        }),
    };
  });
  if (m.grade) s.leadPara(`Grade ${m.grade.letter}, ${lower(m.grade.word)}.`, m.grade.score === undefined ? '' : `${scoreOf(m.grade.score)} of 100, higher is better.`, T.body, 6, M + 2, W - 4);
  s.group('Table', rows, { pad: 0, head, rules: true, after });
}

// ---------- What to do, and what the report is ----------

function steps({ s, m }: Ctx): void {
  const w = W - 24 - 22;
  const rows = m.steps.map((step): Row => {
    const runs = [strong(`${step.lead} `, T.body), ...linked(step.text, T.body)];
    return {
      h: s.runsHeight(runs, w) + 9,
      draw: (x, y) =>
        s.pdf.in('LI', () => {
          s.pdf.decor(() => s.pdf.rect(x + 12, y + 5.6, 10, 10, { stroke: C.faint, line: 1, r: 2.4 }));
          s.pdf.in('LBody', () => s.runs(runs, x + 34, y + 4.6, w));
        }),
    };
  });
  s.group('L', rows, { pad: 0, rules: true, list: true });
}

/** The words this report uses, explained by the site's own glossary. */
function terms({ s, m }: Ctx): void {
  const texts = termsOf(m).map((g) => [strong(`${g.term}. `), plain(g.definition)]);
  s.card([s.columns(texts, W - 28, { gap: 8, between: 24 })], { pad: 14 });
}

const SOURCES: [source: string, what: string][] = [
  ['NMVTIS, through an approved NMVTIS data provider', 'Titles, title brands, and what insurers, junk yards and salvage businesses report.'],
  ['Salvage auctions, such as Copart and IAAI', 'Listings with damage, photos, mileage and prices.'],
  ['State motor vehicle departments', 'Title and registration entries, inspections and mileage.'],
  ['National Vehicle Service (NVS)', 'Theft, impound and lien records.'],
  ['NHTSA', 'Safety recall campaigns.'],
  ['Black Book', 'Market values.'],
];

function about(c: Ctx): void {
  const { s, h, m } = c;
  // What the cover can't show in full, when there is no section for it.
  const vehicle = vehicleRows(c);
  if (!has(m, 'specs') && vehicle.length > 1) s.card([s.titleRow('Vehicle'), ...s.fieldRows(vehicle, W - 24)]);
  const sources = SOURCES.map(([a, b]) => [strong(`${a}. `), plain(b)]);
  s.card([joined([s.titleRow('Where the records come from'), s.columns(sources, W - 28, { gap: 5, between: 24 })])], { pad: 14 });
  s.card([joined([s.columns([
    [strong('Records change. '), plain(`This report shows what was on record on ${dateText(h.madeOn) || 'the day it was made'}. Records can be added or corrected after that day, and not everything that happens to a vehicle is reported.`)],
    [strong('No guarantee. '), plain('The data provider and its sources do not guarantee that the data is complete or correct. More about the sources and their limits: '), link(`${SITE}/data-sources`, `${SITE_URL}/data-sources`), plain('.')],
    [strong('Did someone hand you this report? '), plain('A PDF can be changed. Compare the VIN in it with the VIN on the vehicle, and look the VIN up yourself at '), link(`${SITE}/report/${h.vin}`, `${SITE_URL}/report/${h.vin}`), plain('.')],
    [strong('Questions about a record? '), plain('Email '), link(SUPPORT_EMAIL, `mailto:${SUPPORT_EMAIL}`), plain(` with the report number${h.reportId && `, ${h.reportId}`}, and we will look into it.`)],
  ], W - 28, { gap: 7, between: 24 })])], { fill: C.panel, pad: 14 });
  if (m.grade && !has(m, 'grade')) s.leadPara('The vehicle’s grade.', (m.notes.grade ?? []).join(' '), T.small, 6, M + 2, W - 4);
  disclaimer(s);
}

/** The NMVTIS disclaimer, word for word: a condition of the data provider. Never cut it. */
function disclaimer(s: Sheet): void {
  s.subheading('NMVTIS Consumer Access Product Disclaimer', 70);
  const first = NMVTIS_DISCLAIMER.findIndex((b) => b.kind === 'li');
  const after = NMVTIS_DISCLAIMER.reduce((last, b, i) => (b.kind === 'li' ? i + 1 : last), 0); // no findLastIndex(): browsers draw this too, and Safari knows it since 15.4 only
  const runs = (b: (typeof NMVTIS_DISCLAIMER)[number]): Run[] => b.runs.map((r) => (typeof r === 'string' ? plain(r) : link(r.text, r.href)));
  // The paragraphs stand a little closer when that saves another page with a line or two on it.
  const tall = total(NMVTIS_DISCLAIMER.map((b) => s.runsHeight(runs(b), W - (b.kind === 'li' ? 18 : 4))));
  const space = (s.room - tall) / NMVTIS_DISCLAIMER.length;
  const gap = space > 1.5 && space < 5 ? space : 5;
  const paras = (from: number, to: number) => NMVTIS_DISCLAIMER.slice(from, to).forEach((b) => s.runPara(runs(b), gap, M + 2, W - 4));
  paras(0, first);
  s.pdf.in('L', () => {
    for (const b of NMVTIS_DISCLAIMER.slice(first, after)) {
      s.pdf.in('LI', () => signed(s, runs(b), 'LBody', () => s.pdf.decor(() => s.pdf.circle(M + 8, s.y + 5, 1.5, { fill: C.mute })), Math.min(gap, 4)));
    }
  });
  paras(after, NMVTIS_DISCLAIMER.length);
}
