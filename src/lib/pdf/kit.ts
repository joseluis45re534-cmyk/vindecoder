// The building blocks of the report PDF: colors, text styles, pages with a running header,
// section headings, status marks, cards and tables that continue on the next page, the
// mileage chart, the risk dial and the car drawing. What goes into them is decided in
// src/lib/report-pdf.ts (VinCheck reports) and src/lib/history-pdf.ts (our own report).

import { CAR, ICONS, LOGO, type IconName } from '@/lib/pdf/assets';
import {
  Pdf, PAGE_W, PAGE_H, color, fit, pdfSafe, textWidth, wrap, type Color, type FontName, type Tag, type TextStyle,
} from '@/lib/pdf/writer';
import { dayText, yearsOf, type Day, type Tone, type Zone } from '@/lib/pdf/report-model';
import { thousands, type FieldRow } from '@/lib/report-format';

/** Page margins. */
export const M = 40;
export const W = PAGE_W - M * 2;
const TOP = 66;
const SECTION_GAP = 15;
export const BOTTOM = PAGE_H - 54;

// The site's palette (globals.css and Tailwind's slate).
export const C = {
  ink: color('#0f172a'),
  text: color('#1e293b'),
  soft: color('#475569'),
  mute: color('#64748b'),
  faint: color('#94a3b8'),
  line: color('#e2e8f0'),
  panel: color('#f8fafc'),
  white: color('#ffffff'),
  blue: color('#2563eb'),
  deep: color('#1e3a8a'),
  orange: color('#ea580c'),
};
export const TONE: Record<Tone, { solid: Color; text: Color; soft: Color; line: Color }> = {
  bad: { solid: color('#dc2626'), text: color('#991b1b'), soft: color('#fef2f2'), line: color('#fecaca') },
  warn: { solid: color('#d97706'), text: color('#92400e'), soft: color('#fffbeb'), line: color('#fde68a') },
  ok: { solid: color('#059669'), text: color('#065f46'), soft: color('#ecfdf5'), line: color('#a7f3d0') },
  info: { solid: color('#2563eb'), text: color('#1e40af'), soft: color('#eff6ff'), line: color('#bfdbfe') },
  none: { solid: color('#64748b'), text: color('#475569'), soft: color('#f1f5f9'), line: color('#e2e8f0') },
};

export interface Style extends TextStyle {
  /** Distance between lines. */
  lead: number;
}
const style = (font: FontName, size: number, lead: number, c: Color, track = 0): Style => ({ font, size, lead, color: c, track });
export const T = {
  h1: style('display', 13.5, 16, C.ink),
  h2: style('bold', 9.6, 12.4, C.ink),
  body: style('regular', 8.8, 12.6, C.text),
  small: style('regular', 7.8, 10.9, C.soft),
  tiny: style('regular', 6.9, 9.4, C.mute),
  label: style('semibold', 6.4, 8, C.mute, 0.3),
  value: style('semibold', 8.6, 11.2, C.ink),
  mono: style('mono', 8.4, 11.2, C.ink),
};
export const tint = (s: Style, c: Color): Style => ({ ...s, color: c });

/** Text wrapped to a width, ready to draw. */
export const lines = (text: string, s: Style, w: number): string[] => wrap(pdfSafe(text), s.font, s.size, w);
/** The same, but at most `max` lines: the last one ends in "…" when there is more. */
export function clip(text: string, s: Style, w: number, max: number): string[] {
  const all = lines(text, s, w);
  return all.length <= max ? all : [...all.slice(0, max - 1), fit(all.slice(max - 1).join(' '), s.font, s.size, w)];
}
/** A piece of a text in its own style. With `href` it is a link. */
export interface Run {
  text: string;
  s: Style;
  href?: string;
}
/** A piece as it stands on a line. */
interface Piece {
  dx: number;
  text: string;
  run: Run;
}
/** A paragraph set in lines. Its parts on two pages are one element for screen readers. */
interface Para {
  lines: Piece[][];
  lead: number;
  element: { tag: Tag | null };
}
/** Bold words, then the rest in regular. */
const leadRuns = (bold: string, rest: string, s: Style): Run[] => [{ text: `${bold} `, s: tint({ ...s, font: 'bold' }, C.ink) }, { text: rest, s }];
/** Lines per row of a long text, so that it can go on on the next page. */
const ROW_LINES = 14;
/** Room for the short text at the right end of a card's title line (a date). */
export const SIDE_MAX = 150;
export const fitsSide = (text: string): boolean => textWidth(pdfSafe(text), 'semibold', 8.2) <= SIDE_MAX;

/** A table's column. The widths are shares of the table's width. */
export interface Col {
  label: string;
  w: number;
  right?: boolean;
}
/** A table's cell: a text, with its own style, a status sign before it or a small second text below it. */
export type Cell = string | { text: string; style?: Style; tone?: Tone | (Tone | undefined)[]; sub?: string };
const SUB: Style = { ...T.small, size: 7.2, lead: 11.2, color: C.mute };

/** One row of a card or table: its height, and how to draw it at a place. */
export interface Row {
  h: number;
  draw: (x: number, y: number, w: number) => void;
  /** Goes on from the row before (a long one cut in pieces): no rule line between them. */
  joined?: boolean;
  /** Cuts a tall row in two, so that it goes on on the next page. The first part is at most `room`
   *  high. Nothing comes back when that much room isn't worth it. */
  cut?: (room: number) => [Row, Row] | undefined;
}

export interface CardOptions {
  pad?: number;
  tone?: Tone;
  fill?: Color;
  /** A heading row, repeated on every page. */
  head?: Row;
  /** The first row on the next page when the card goes on there: what it is about. */
  again?: Row;
  /** Lines between the rows. */
  rules?: boolean;
  /** Separate things: also a short card may be cut in two between them. */
  list?: boolean;
  /** Height of the note that follows, which should not stand alone on the next page. */
  after?: number;
  gap?: number;
  x?: number;
  w?: number;
}

/** A clickable box that leads to a section. The section may come later in the report, so the
 *  link and the page number are added at the end. */
export interface Jump {
  to: string;
  label: string;
  box: [number, number, number, number];
  number?: { x: number; y: number; style: TextStyle; text?: (page: number) => string };
}

export class Sheet {
  readonly pdf: Pdf;
  /** Where the next thing goes. */
  y = TOP;
  private readonly sections: { id: string; page: number; y: number }[] = [];
  private readonly jumps: (Jump & { page: number; element: Tag | null })[] = [];
  /** A heading that waits for its first block, so the two are never on different pages. */
  private heading: { h: number; gap: number; keep: number; draw: () => void } | null = null;

  constructor(
    info: { title: string; subject: string; author: string; created: Date },
    private readonly header: (sheet: Sheet) => void,
  ) {
    this.pdf = new Pdf(info);
  }

  // ---------- Pages ----------

  newPage(): void {
    this.pdf.addPage();
    this.y = TOP;
    this.header(this);
  }
  /** Makes room for a block of height `h`: on a new page when this one has too little left. */
  ensure(h: number): void {
    if (!this.atTop && this.y + this.headingH + Math.max(h, this.heading?.keep ?? 0) > BOTTOM) this.newPage();
    this.placeHeading();
  }
  get atTop(): boolean {
    return this.y <= TOP + 1;
  }
  /** The height left on this page, below a heading that is still waiting. */
  get room(): number {
    return BOTTOM - this.y - this.headingH;
  }
  private get headingH(): number {
    return this.heading ? this.heading.h + (this.atTop ? 0 : this.heading.gap) : 0;
  }
  private placeHeading(): void {
    const { heading } = this;
    if (!heading) return;
    this.heading = null;
    if (!this.atTop) this.y += heading.gap;
    heading.draw();
    this.y += heading.h;
  }
  /** A place inside a section that a jump can lead to. Call it while the thing there is drawn. */
  place(id: string): void {
    this.sections.push({ id, page: this.pdf.pageIndex, y: this.y - 8 });
  }
  jump(j: Jump): void {
    this.jumps.push({ ...j, page: this.pdf.pageIndex, element: this.pdf.element });
  }
  /** A clickable web address in blue. */
  web(text: string, url: string, x: number, y: number, s: Style): number {
    const w = this.pdf.text(pdfSafe(text), x, y + s.size * 0.95, { ...s, color: C.blue });
    this.pdf.link(x - 1, y - 1, w + 2, s.lead, url, text);
    return w;
  }
  /** Adds what needs the finished page count: the links to sections, and the footers. */
  finish(footer: (page: number, count: number) => void): void {
    const { pdf } = this;
    for (const j of this.jumps) {
      const target = this.sections.find((x) => x.id === j.to);
      if (!target) continue;
      pdf.onPage(j.page, () =>
        pdf.resume(j.element, () => {
          const page = target.page + 1;
          if (j.number) pdf.text(j.number.text?.(page) ?? String(page), j.number.x, j.number.y, j.number.style, 'right');
          pdf.link(...j.box, { page: target.page, y: target.y }, `${j.label}, page ${page}`);
        }),
      );
    }
    for (let i = 0; i < pdf.pageCount; i++) pdf.onPage(i, () => footer(i + 1, pdf.pageCount));
  }

  // ---------- Text ----------

  /** Draws text at a place (top left corner of its first line). Returns its height. */
  put(text: string | string[], x: number, y: number, s: Style, w = 1e4, align: 'left' | 'right' | 'center' = 'left'): number {
    const all = Array.isArray(text) ? text : lines(text, s, w);
    all.forEach((t, i) => t && this.pdf.text(t, x, y + i * s.lead + s.size * 0.95, s, align));
    return all.length * s.lead;
  }
  /** One line in capitals above a value. */
  label(text: string, x: number, y: number, w = 1e4, c = C.mute): void {
    const s = { ...T.label, color: c };
    const t = pdfSafe(text).toUpperCase();
    this.pdf.text(fit(t, s.font, s.size * 1.05, w), x, y + s.size, s);
  }
  /** Pieces of one text wrapped together. Words of one line and one piece are drawn in one go, so
   *  the text can be copied out whole. A piece that follows without a space (the full stop after a
   *  link) stays on the line of the word before it. */
  private flow(runs: Run[], w: number): Piece[][] {
    const words: { t: string; run: Run; w: number; joined: boolean }[] = [];
    let open = false; // the text so far ends without a space
    for (const run of runs) {
      const { font: f, size } = run.s;
      const text = pdfSafe(run.text);
      text.split(/[ \n]+/).forEach((word, i) => {
        if (!word) return;
        const wide = textWidth(word, f, size);
        if (wide <= w) words.push({ t: word, run, w: wide, joined: open && !i });
        else wrap(word, f, size, w).forEach((t, j) => words.push({ t, run, w: textWidth(t, f, size), joined: open && !i && !j }));
      });
      if (text) open = !/[ \n]$/.test(text);
    }
    const last = runs[runs.length - 1].s;
    const space = textWidth(' ', last.font, last.size);
    const out: Piece[][] = [[]];
    let cx = 0;
    words.forEach((word, i) => {
      let need = word.w;
      for (let j = i + 1; words[j]?.joined; j++) need += words[j].w;
      if (word.joined) cx -= space;
      else if (cx > 0 && cx + need > w) {
        out.push([]);
        cx = 0;
      }
      const line = out[out.length - 1];
      const piece = line[line.length - 1];
      if (piece?.run === word.run) piece.text += ` ${word.t}`;
      else line.push({ dx: cx, text: word.t, run: word.run });
      cx += word.w + space;
    });
    return out;
  }
  private drawLine(line: Piece[], x: number, y: number): void {
    for (const { dx, text, run } of line) {
      if (run.href) this.web(text, run.href, x + dx, y, run.s);
      else this.pdf.text(text, x + dx, y + run.s.size * 0.95, run.s);
    }
  }
  /** Draws a text of several pieces at a place. Returns its height. */
  runs(runs: Run[], x: number, y: number, w: number): number {
    const all = this.flow(runs, w);
    const { lead } = runs[0].s;
    all.forEach((line, i) => this.drawLine(line, x, y + i * lead));
    return all.length * lead;
  }
  runsHeight(runs: Run[], w: number): number {
    return this.flow(runs, w).length * runs[0].s.lead;
  }
  /** The same as rows for a card, a few lines each, so that a long text can go on on the next page. */
  runRows(runs: Run[], w: number): Row[] {
    const all = this.flow(runs, w);
    const { lead } = runs[0].s;
    const rows: Row[] = [];
    for (let i = 0; i < all.length; i += ROW_LINES) {
      const part = all.slice(i, i + ROW_LINES);
      rows.push({
        h: part.length * lead,
        joined: i > 0,
        draw: (x, y) => this.pdf.in('P', () => part.forEach((line, j) => this.drawLine(line, x, y + j * lead))),
      });
    }
    return rows;
  }
  /** Texts in two columns, the first ones on the left, split where the columns come out most alike.
   *  On the next page they go on with the next text, or `byLine`: each column with its next line.
   *  With `single` they stand below each other over the full width. */
  columns(texts: Run[][], w: number, { gap = 6, between = 22, byLine = false, single = false } = {}): Row {
    const col = single ? w : (w - between) / 2;
    const tall = (paras: Para[]) => paras.reduce((h, p) => h + p.lines.length * p.lead + gap, -gap);
    const put = (paras: Para[], x: number, y: number) => {
      for (const { lines: all, lead, element } of paras) {
        const draw = () => all.forEach((line, i) => this.drawLine(line, x, y + i * lead));
        if (element.tag) this.pdf.resume(element.tag, draw);
        else {
          this.pdf.in('P', () => {
            element.tag = this.pdf.element;
            draw();
          });
        }
        y += all.length * lead + gap;
      }
    };
    /** What of a column fits, and its rest. A text has two lines or more on either page. */
    const split = (paras: Para[], room: number): [Para[], Para[]] => {
      for (const [i, p] of paras.entries()) {
        const n = Math.floor(room / p.lead);
        room -= p.lines.length * p.lead + gap;
        if (n >= p.lines.length) continue;
        const k = Math.min(n, p.lines.length - 2);
        if (k < 2) return [paras.slice(0, i), paras.slice(i)];
        return [[...paras.slice(0, i), { ...p, lines: p.lines.slice(0, k) }], [{ ...p, lines: p.lines.slice(k) }, ...paras.slice(i + 1)]];
      }
      return [paras, []];
    };
    const row = (left: Para[], right: Para[], cut: Row['cut']): Row => ({
      h: Math.max(tall(left), tall(right)),
      draw: (x, y) => {
        put(left, x, y);
        put(right, x + col + between, y);
      },
      cut,
    });
    const fixed = (left: Para[], right: Para[]): Row =>
      row(left, right, (room) => {
        if (room < 64) return undefined;
        const at = Math.min(room, Math.max(tall(left), tall(right)) - 44); // four lines or more for the next page
        const [a, b] = [split(left, at), split(right, at)];
        return [fixed(a[0], b[0]), fixed(a[1], b[1])];
      });
    const even = (paras: Para[]): Row => {
      const at = (k: number) => Math.max(tall(paras.slice(0, k)), tall(paras.slice(k)));
      let k = 1;
      for (let i = 2; i < paras.length; i++) if (at(i) < at(k)) k = i;
      const [left, right] = [paras.slice(0, k), paras.slice(k)];
      if (byLine) return fixed(left, right);
      return row(left, right, (room) => {
        for (let n = paras.length - 2; n >= 2; n--) {
          const first = even(paras.slice(0, n));
          if (first.h <= room) return [first, even(paras.slice(n))];
        }
      });
    };
    const all = texts.map((t): Para => ({ lines: this.flow(t, col), lead: t[0].s.lead, element: { tag: null } }));
    return single ? fixed(all, []) : even(all);
  }
  /** Room for the next line of a paragraph, which has two lines or more on either page. */
  private ensureLine(i: number, count: number, lead: number): void {
    this.ensure(lead * (count < 4 ? (i ? 1 : count) : i === 0 || i === count - 2 ? 2 : 1));
  }
  /** The same as a paragraph at the cursor, over more than one page when needed. */
  runPara(runs: Run[], gap = 8, x = M, w = W, type = 'P'): void {
    const { lead } = runs[0].s;
    const all = this.flow(runs, w);
    if (all.length) this.ensureLine(0, all.length, lead); // a waiting heading is drawn here, outside the paragraph's own tag
    this.pdf.in(type, () => {
      all.forEach((line, i) => {
        if (i) this.ensureLine(i, all.length, lead);
        this.drawLine(line, x, this.y);
        this.y += lead;
      });
    });
    this.y += gap;
  }
  /** Text that starts with bold words and goes on in regular. Returns its height. */
  lead(bold: string, rest: string, x: number, y: number, w: number, s: Style = T.small): number {
    return this.runs(leadRuns(bold, rest, s), x, y, w);
  }
  leadHeight(bold: string, rest: string, w: number, s: Style = T.small): number {
    return this.runsHeight(leadRuns(bold, rest, s), w);
  }
  leadRows(bold: string, rest: string, w: number, s: Style = T.small): Row[] {
    return this.runRows(leadRuns(bold, rest, s), w);
  }
  leadPara(bold: string, rest: string, s: Style = T.body, gap = 8, x = M, w = W): void {
    this.runPara(leadRuns(bold, rest, s), gap, x, w);
  }
  /** A paragraph at the cursor, over more than one page when needed. */
  para(text: string, s: Style = T.body, gap = 6, x = M, w = W): void {
    const all = lines(text, s, w);
    if (all.length) this.ensureLine(0, all.length, s.lead);
    this.pdf.in('P', () => {
      all.forEach((t, i) => {
        if (i) this.ensureLine(i, all.length, s.lead);
        this.put([t], x, this.y, s);
        this.y += s.lead;
      });
    });
    this.y += gap;
  }

  // ---------- Signs ----------

  icon(name: IconName, x: number, y: number, size: number, c: Color, line = 2): void {
    this.pdf.decor(() => this.pdf.path(ICONS[name], x, y, size / 24, { stroke: c, line }));
  }
  /** An icon on a soft square. */
  badge(name: IconName, x: number, y: number, size: number, tone: Tone): void {
    this.pdf.decor(() => this.pdf.rect(x, y, size, size, { fill: TONE[tone].soft, r: size * 0.28 }));
    this.icon(name, x + size * 0.2, y + size * 0.2, size * 0.6, TONE[tone].solid);
  }
  /** The status sign. Each status has its own shape, so it also works in a black-and-white print. */
  mark(tone: Tone, cx: number, cy: number, r = 6.5): void {
    const { pdf } = this;
    const c = TONE[tone].solid;
    const white = (points: [number, number][], line = r * 0.27) =>
      pdf.polyline(points.map(([px, py]) => [cx + px * r, cy + py * r]), { stroke: C.white, line });
    pdf.decor(() => {
      if (tone === 'bad') {
        pdf.polyline([[cx, cy - r * 0.82], [cx + r * 0.94, cy + r * 0.78], [cx - r * 0.94, cy + r * 0.78]], { fill: c, stroke: c, line: r * 0.36 });
        white([[0, -0.3], [0, 0.2]]);
        white([[0, 0.58], [0, 0.581]], r * 0.3);
        return;
      }
      pdf.circle(cx, cy, r, { fill: c });
      if (tone === 'ok') white([[-0.42, 0.04], [-0.1, 0.36], [0.44, -0.3]]);
      if (tone === 'warn') {
        white([[0, -0.5], [0, 0.12]]);
        white([[0, 0.5], [0, 0.501]], r * 0.3);
      }
      if (tone === 'info') {
        white([[0, -0.04], [0, 0.5]]);
        white([[0, -0.48], [0, -0.479]], r * 0.3);
      }
      if (tone === 'none') white([[-0.4, 0], [0.4, 0]]);
    });
  }
  /** A colored status label, its right edge at `right`. Returns its width. */
  pill(text: string, tone: Tone, right: number, y: number): number {
    const t = fit(pdfSafe(text), 'semibold', 7.6, 170);
    const w = textWidth(t, 'semibold', 7.6) + 24;
    this.pdf.decor(() => this.pdf.rect(right - w, y, w, 16, { fill: TONE[tone].soft, stroke: TONE[tone].line, line: 0.6, r: 8 }));
    this.mark(tone, right - w + 9, y + 8, 4);
    this.pdf.text(t, right - w + 16.5, y + 10.7, { font: 'semibold', size: 7.6, color: TONE[tone].text });
    return w;
  }

  /** The shield and "CarVinLookup", `h` tall. */
  logo(x: number, y: number, h: number, dark = C.ink): void {
    const k = h / 48;
    const { pdf } = this;
    pdf.path(LOGO.shield, x - 12 * k, y - 9.6 * k, k, { fill: C.blue });
    pdf.path(LOGO.check, x - 12 * k, y - 9.6 * k, k, { stroke: C.white, line: 8.5 });
    pdf.path(LOGO.check, x - 12 * k, y - 9.6 * k, k, { stroke: C.orange, line: 5 });
    const size = h * 0.83;
    let tx = x + 40 * k + h * 0.22;
    for (const [t, c] of [['Car', dark], ['Vin', C.blue], ['Lookup', dark]] as const) {
      tx += pdf.text(t, tx, y + h * 0.76, { font: 'display', size, color: c, track: -size * 0.013 }) - size * 0.013;
    }
  }

  // ---------- Sections, cards and tables ----------

  /** A section heading, with at least `keep` points of what follows on the same page. */
  section(id: string, icon: IconName, title: string, o: { status?: string; tone?: Tone; about?: string; keep?: number } = {}): void {
    this.heading = {
      h: o.about ? 37 : 32,
      gap: SECTION_GAP,
      keep: o.keep ?? 0,
      draw: () => {
        const top = this.y;
        this.sections.push({ id, page: this.pdf.pageIndex, y: top - 8 });
        this.pdf.bookmark(title, top - 8);
        this.badge(icon, M, top, 24, 'info');
        let room = W - 33;
        if (o.status) this.pdf.in('P', () => (room -= 12 + this.pill(o.status!, o.tone ?? 'info', M + W, top + 4)));
        this.pdf.in('H2', () => this.put([fit(pdfSafe(title), T.h1.font, T.h1.size, room)], M + 33, top + (o.about ? -0.5 : 4.5), T.h1));
        if (o.about) this.pdf.in('P', () => this.put([fit(pdfSafe(o.about!), T.small.font, 7.4, W - 150)], M + 33, top + 15.5, { ...T.small, size: 7.4, color: C.mute }));
      },
    };
  }

  /** A smaller heading inside a section, with at least `keep` points of what follows on the same page. */
  subheading(text: string, keep = 0): void {
    const all = lines(text, T.h2, W - 4);
    const h = all.length * T.h2.lead + 4.6;
    const draw = () => this.pdf.in('H3', () => this.put(all, M + 2, this.y, T.h2));
    const { heading: over } = this;
    this.heading = !over ? { h, gap: 3, keep, draw } : {
      h: over.h + 3 + h, gap: over.gap, keep: Math.max(keep, over.keep - 3 - h),
      draw: () => { const top = this.y; over.draw(); this.y = top + over.h + 3; draw(); this.y = top; },
    };
  }

  /** The rows of a card that go on this page, and those left for the next one. None go on this page
   *  when the card should start on a fresh one. */
  private share(rows: Row[], { pad = 12, head, list, after = 0 }: CardOptions): [Row[], Row[]] {
    const room = this.room + 0.01; // heights added up in another order differ by a rounding error
    const sum = (r: Row[]) => r.reduce((t, row) => t + row.h, 0);
    const fixed = pad * 2 + (head?.h ?? 0);
    const all = fixed + sum(rows);
    if (!this.atTop && room < (this.heading?.keep ?? 0)) return [[], rows];
    if (all <= room) {
      if (!after || all + after <= room) return [rows, []];
      if (rows.length > 4) return [rows.slice(0, -2), rows.slice(-2)];
      return this.atTop ? [rows, []] : [[], rows]; // a short one goes with its note
    }
    let take = 0;
    let used = fixed;
    while (take < rows.length && used + rows[take].h <= room) used += rows[take++].h;
    if (!head && !list && all <= 225 && !this.atTop) return [[], rows];
    const parts = rows[take].cut?.(room - used);
    if (parts) return [[...rows.slice(0, take), parts[0]], [parts[1], ...rows.slice(take + 1)]];
    // Start on a fresh page instead of leaving a row or two behind, or cutting a short card in
    // two. A table may go on: its heading row is repeated.
    const small = !head && !list && all <= 260;
    if ((head || list) && rows.length - take < 2) take = rows.length - 2;
    if (!this.atTop && (take < Math.min(head ? 3 : 2, rows.length) || small)) return [[], rows];
    take = Math.max(1, take);
    return [rows.slice(0, take), rows.slice(take)];
  }
  /** Rows inside a bordered card. A card too long for the page goes on in a new one on the next. */
  card(rows: Row[], o: CardOptions = {}): void {
    const pad = o.pad ?? 12;
    const { x = M, w = W, head, tone } = o;
    const inset = tone ? 5 : 0;
    const fixed = pad * 2 + (head?.h ?? 0);
    const sum = (r: Row[]) => r.reduce((t, row) => t + row.h, 0);
    let rest = rows;
    while (rest.length) {
      const [part, left] = this.share(rest, o);
      if (!part.length) {
        this.newPage();
        continue;
      }
      this.placeHeading();
      const h = fixed + sum(part);
      const top = this.y;
      this.pdf.decor(() => {
        this.pdf.rect(x, top, w, h, { fill: o.fill ?? (tone ? TONE[tone].soft : C.white), stroke: tone ? TONE[tone].line : C.line, line: 0.75, r: 7 });
        if (tone) this.pdf.rect(x, top, 4, h, { fill: TONE[tone].solid, r: [4, 0, 0, 4] });
        if (head) {
          this.pdf.rect(x + 0.4, top + 0.4, w - 0.8, head.h - 0.4, { fill: C.panel, r: [6.6, 6.6, 0, 0] });
          this.pdf.line(x, top + head.h, x + w, top + head.h, C.line);
        }
      });
      let y = top + pad;
      const [rx, rw] = [x + pad + inset, w - pad * 2 - inset];
      if (head) {
        head.draw(x, top, w);
        y += head.h;
      }
      part.forEach((row, i) => {
        if (o.rules && i && !row.joined) this.pdf.decor(() => this.pdf.line(x + (pad ? pad : 0), y, x + w - (pad ? pad : 0), y, C.line, 0.5));
        row.draw(rx, y, rw);
        y += row.h;
      });
      this.y = top + h;
      rest = left.length && o.again ? [o.again, ...left] : left;
      if (rest.length) this.newPage();
    }
    this.y += o.gap ?? 8;
  }
  /** A card that is one element for screen readers ('Table', 'L'), with its heading before it. */
  group(type: string, rows: Row[], o: CardOptions = {}): void {
    if (rows.length && !this.share(rows, o)[0].length) this.newPage();
    this.placeHeading();
    this.pdf.in(type, () => this.card(rows, o));
  }

  /** A record's fields as "LABEL / value" cells. Long values get more room, up to the full width. */
  fieldRows(fields: FieldRow[], w: number, cols = 4, labels = C.mute): Row[] {
    const gap = 14;
    const cell = (w - gap * (cols - 1)) / cols;
    const rows: Row[] = [];
    let line: { f: FieldRow; col: number; w: number; text: string[] }[] = [];
    let used = 0;
    const flush = () => {
      if (!line.length) return;
      const cells = line;
      const tall = Math.max(...cells.map((c) => c.text.length));
      for (let from = 0; from < tall; from += ROW_LINES) {
        const count = Math.min(ROW_LINES, tall - from);
        rows.push({
          h: (from ? 0 : 10) + count * T.value.lead + (from + count < tall ? 0 : 5),
          draw: (x, y) =>
            cells.forEach((c) => {
              const text = c.text.slice(from, from + count);
              if (!text.length) return;
              const cx = x + c.col * (cell + gap);
              this.pdf.in('P', () => {
                if (!from) this.label(c.f.label, cx, y, c.w, labels);
                this.put(text, cx, y + (from ? -0.5 : 9.5), c.f.long ? { ...T.body, size: 8.2, lead: T.value.lead } : T.value);
              });
            }),
        });
      }
      line = [];
      used = 0;
    };
    for (const f of fields) {
      const value = pdfSafe(f.value);
      const need = Math.max(textWidth(value, T.value.font, T.value.size), Math.min(textWidth(pdfSafe(f.label).toUpperCase(), 'semibold', T.label.size, 0.3), cell * 2));
      const span = f.long ? cols : Math.min(cols, need <= cell ? 1 : need <= cell * 2 + gap ? 2 : cols);
      if (used + span > cols) flush();
      const cw = span * cell + (span - 1) * gap;
      line.push({ f, col: used, w: cw, text: wrap(value, f.long ? 'regular' : T.value.font, f.long ? 8.2 : T.value.size, cw) });
      used += span;
    }
    flush();
    if (rows.length) rows[rows.length - 1] = { ...rows[rows.length - 1], h: rows[rows.length - 1].h - 8 };
    return rows;
  }

  /** A heading row for a card: title on the left, with a status sign before it, and something short on the right. */
  titleRow(title: string, right = '', s: Style = T.h2, sign?: Tone): Row {
    const indent = sign ? 17 : 0;
    const side = fit(pdfSafe(right), 'semibold', 8.2, SIDE_MAX);
    const sideW = side ? textWidth(side, 'semibold', 8.2) + 12 : 0;
    const all = clip(title, s, W - 29 - indent - sideW, ROW_LINES);
    return {
      h: 17 + (all.length - 1) * s.lead,
      draw: (x, y, w) =>
        this.pdf.in('H3', () => {
          if (sign) this.mark(sign, x + 5.5, y + s.size * 0.6 - 0.4, 5.5);
          this.put(all, x + indent, y - 1, s);
          if (side) this.put([side], x + w, y - 0.4, { ...T.value, size: 8.2, color: C.soft }, undefined, 'right');
        }),
    };
  }

  textRows(text: string, s: Style, w: number): Row[] {
    const all = lines(text, s, w);
    const rows: Row[] = [];
    for (let i = 0; i < all.length; i += ROW_LINES) {
      const part = all.slice(i, i + ROW_LINES);
      rows.push({ h: part.length * s.lead, draw: (x, y) => this.pdf.in('P', () => this.put(part, x, y, s)) });
    }
    return rows;
  }

  /** A table with a heading row that is repeated on every page it runs over. */
  table(cols: Col[], rows: Cell[][], gap = 8): void {
    const { head, body } = this.tableRows(cols, rows);
    this.pdf.in('Table', () => this.card(body, { pad: 0, head, rules: true, gap }));
  }
  tableRows(cols: Col[], rows: Cell[][]): { head: Row; body: Row[] } {
    const total = cols.reduce((t, c) => t + c.w, 0);
    const at = (w: number) => {
      let x = 0;
      return cols.map((c) => {
        const cw = (c.w / total) * w;
        const spot = { x, w: cw - 12, right: c.right };
        x += cw;
        return spot;
      });
    };
    const spots = at(W - 12).map((s) => ({ ...s, x: s.x + 12 }));
    const head: Row = {
      h: 18,
      draw: (x, y) =>
        this.pdf.in('TR', () =>
          cols.forEach((c, i) =>
            this.pdf.in('TH', () => {
              const t = c.label && fit(pdfSafe(c.label).toUpperCase(), T.label.font, T.label.size * 1.05, spots[i].w);
              this.pdf.text(t, x + spots[i].x + (c.right ? spots[i].w : 0), y + 11.4, T.label, c.right ? 'right' : 'left');
            }),
          ),
        ),
    };
    const body = rows.flatMap((cells): Row[] => {
      const drawn = cells.map((c, i) => {
        const cell = { style: i ? T.small : T.value, tone: undefined, sub: '', ...(typeof c === 'string' ? { text: c } : c) };
        const s = { ...cell.style, lead: 11.2 };
        const cw = spots[i].w - (cell.tone ? 12 : 0);
        const marks: { line: number; tone: Tone }[] = [];
        let main: string[];
        if (Array.isArray(cell.tone)) {
          main = [];
          for (const [n, part] of cell.text.split('\n').entries()) {
            const tone = cell.tone[n];
            if (tone) marks.push({ line: main.length, tone });
            main.push(...lines(part, s, cw));
          }
        } else {
          main = lines(cell.text, s, cw);
          if (cell.tone) marks.push({ line: 0, tone: cell.tone });
        }
        return { s, marks, indent: cell.tone ? 12 : 0, main: main.length, text: cell.sub ? [...main, ...lines(cell.sub, SUB, cw)] : main };
      });
      // A very long row goes on in pieces, so that it can continue on the next page.
      const tall = Math.max(...drawn.map((d) => d.text.length));
      const pieces: Row[] = [];
      for (let from = 0; from < tall; from += ROW_LINES) {
        const count = Math.min(ROW_LINES, tall - from);
        const [first, last] = [from === 0, from + count >= tall];
        pieces.push({
          h: count * 11.2 + (first ? 4.6 : 0) + (last ? 4.4 : 0),
          joined: !first,
          draw: (x, y) =>
            this.pdf.in('TR', () =>
              drawn.forEach((d, i) =>
                this.pdf.in('TD', () => {
                  const sx = x + spots[i].x;
                  const part = d.text.slice(from, from + count);
                  const own = Math.max(0, d.main - from); // of these lines; the others are the small second text
                  const [cx, cy, align] = [spots[i].right ? sx + spots[i].w : sx + d.indent, y + (first ? 4.6 : 0), spots[i].right ? 'right' : 'left'] as const;
                  for (const { line, tone } of d.marks) if (line >= from && line < from + count) this.mark(tone, sx + 4, cy + 5.4 + (line - from) * 11.2, 4);
                  this.put(part.slice(0, own), cx, cy, d.s, undefined, align);
                  if (own < part.length) this.put(part.slice(own), cx, cy + own * SUB.lead, SUB, undefined, align);
                }),
              ),
            ),
        });
      }
      return pieces;
    });
    return { head, body };
  }

  /** A short message with its sign, in the color of its status. */
  notice(tone: Tone, bold: string, text: string, gap = 8): void {
    const w = W - 24 - 5 - 22;
    const rows = this.leadRows(bold, text, w).map((r, i): Row => ({
      ...r,
      h: i ? r.h : Math.max(r.h, T.small.lead),
      draw: (x, y, rw) => {
        if (!i) this.mark(tone, x + 7, y + 5.5, 6.5);
        r.draw(x + 22, y, rw);
      },
    }));
    this.card(rows, { tone, gap, pad: 10 });
  }

  // ---------- Pictures of data ----------

  /** The car from above with the named areas in red. 200 x 92 units, drawn `w` wide. `numbers`
   *  puts the numbers of a list on the areas ("1, 3"). */
  carMap(x: number, y: number, w: number, zones: Zone[], alt: string, numbers: Partial<Record<Zone, string>> = {}): void {
    const k = w / 200;
    const { pdf } = this;
    const areas: Record<Zone, [number, number, number, number]> = {
      front: [150, 0, 50, 92], rear: [0, 0, 41, 92], left: [0, 0, 200, 25], right: [0, 67, 200, 25],
      'front-left': [132, 0, 68, 46], 'front-right': [132, 46, 68, 46], 'rear-left': [0, 0, 62, 46], 'rear-right': [0, 46, 62, 46],
      roof: [57, 24, 60, 44], all: [0, 0, 200, 92],
    };
    pdf.in('Figure', () => {
      pdf.path(CAR.mirrors, x, y, k, { fill: C.line, stroke: C.mute, line: 1.4 });
      pdf.path(CAR.body, x, y, k, { fill: C.white });
      if (zones.length) pdf.fillInside(CAR.body, x, y, k, zones.map((z) => areas[z]), color('#fca5a5'));
      pdf.path(CAR.glass, x, y, k, { fill: color('#e2e8f0'), stroke: C.mute, line: 1.2 });
      pdf.path(CAR.lights, x, y, k, { fill: C.white, stroke: C.mute, line: 1 });
      pdf.path(CAR.lines, x, y, k, { stroke: C.faint, line: 1.1 });
      pdf.path(CAR.body, x, y, k, { stroke: C.soft, line: 2 });
      // Where the numbers of an area stand. The web report's map (CarMap.tsx) has the same places.
      const spots: Record<Zone, [number, number]> = {
        front: [172, 46], rear: [21, 46], left: [87, 15], right: [87, 77], 'front-left': [164, 25], 'front-right': [164, 67],
        'rear-left': [27, 25], 'rear-right': [27, 67], roof: [87, zones.includes('all') ? 55 : 46], all: [87, zones.includes('roof') ? 37 : 46],
      };
      for (const z of zones) {
        const n = numbers[z];
        if (!n) continue;
        const nw = Math.max(13, textWidth(n, 'bold', 7.4) + 7);
        const cx = Math.min(Math.max(x + spots[z][0] * k, x + nw / 2 + 2), x + w - nw / 2 - 2);
        const cy = y + spots[z][1] * k;
        pdf.rect(cx - nw / 2, cy - 6.5, nw, 13, { fill: TONE.bad.text, stroke: C.white, line: 1.2, r: 6.5 });
        pdf.text(n, cx, cy + 2.7, { font: 'bold', size: 7.4, color: C.white }, 'center');
      }
    }, alt);
  }

  /** The risk score as a dial: a half circle filled up to the score. */
  dial(cx: number, cy: number, r: number, score: number, tone: Tone): void {
    const { pdf } = this;
    const to = 180 * Math.min(1, Math.max(0, score / 100));
    pdf.in('Figure', () => {
      pdf.arc(cx, cy, r, 0, 180, C.line, 10);
      if (to > 0) pdf.arc(cx, cy, r, 0, to, TONE[tone].solid, 10);
      const t = String(Math.round(score));
      const size = 27;
      const tw = textWidth(t, 'display', size);
      const all = tw + 2 + textWidth('/100', 'semibold', 8.5);
      pdf.text(t, cx - all / 2, cy - 3, { font: 'display', size, color: C.ink });
      pdf.text('/100', cx - all / 2 + tw + 2, cy - 3, { font: 'semibold', size: 8.5, color: C.mute });
    }, `Risk score ${Math.round(score)} out of 100`);
  }

  /** Mileage over time. Every point is a reading from the report; none are filled in. An old
   *  mileage that was sent again (`repeat`) is a ring beside the line. With `clear`, a value never
   *  stands on the line: it moves below or beside its point, or is left to the table. */
  mileageChart(
    x: number, y: number, w: number, h: number, points: { day: Day; miles: number; drop: boolean; repeat?: boolean }[],
    { dropTone = 'warn', clear = false }: { dropTone?: Tone; clear?: boolean } = {},
  ): void {
    const { pdf } = this;
    const left = x + 34;
    const [right, top, base] = [x + w - 26, y + 14, y + h - 16];
    const t0 = yearsOf(points[0].day);
    const t1 = yearsOf(points[points.length - 1].day);
    const peak = Math.max(...points.map((p) => p.miles), 1);
    const rough = peak / 3;
    const mag = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map((v) => v * mag).find((v) => v >= rough)!;
    const ceil = Math.ceil(peak / step) * step;
    const px = (t: number) => left + ((t - t0) / Math.max(t1 - t0, 0.01)) * (right - left);
    const py = (v: number) => base - (v / ceil) * (base - top);
    const short = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(v));
    const at = points.map((p) => [px(yearsOf(p.day)), py(p.miles)] as [number, number]);
    const path = at.filter((_, i) => !points[i].repeat);
    const newest = at.indexOf(path[path.length - 1]);
    const said = points.map((p) => `${p.day.y}: ${thousands(p.miles)} miles${p.repeat ? ' again' : ''}`).join(', ');
    pdf.in('Figure', () => {
      for (let v = 0; v <= ceil + 0.01; v += step) {
        pdf.line(left, py(v), right, py(v), C.line, v ? 0.5 : 0.8);
        pdf.text(short(v), left - 7, py(v) + 2.3, T.tiny, 'right');
      }
      const span = Math.floor(t1) - Math.ceil(t0);
      const every = Math.max(1, Math.ceil((span + 1) / 7));
      // Readings from one calendar year: no January 1 falls between them, so the first and the last day stand there.
      if (Math.ceil(t0 - 0.02) > t1 + 0.02) {
        pdf.text(dayText(points[0].day), left, base + 11.5, T.tiny);
        pdf.text(dayText(points[points.length - 1].day), right, base + 11.5, T.tiny, 'right');
      }
      for (let yr = Math.ceil(t0 - 0.02); yr <= t1 + 0.02; yr++) {
        if ((yr - Math.ceil(t0 - 0.02)) % every) continue;
        const tx = px(Math.min(Math.max(yr, t0), t1));
        pdf.line(tx, base, tx, base + 3, C.faint, 0.6);
        pdf.text(String(yr), tx, base + 11.5, T.tiny, 'center');
      }
      pdf.polyline([[path[0][0], base], ...path, [path[path.length - 1][0], base]], { fill: TONE.info.soft });
      pdf.line(left, base, right, base, C.faint, 0.8);
      pdf.polyline(path, { stroke: C.blue, line: 1.8 });
      const few = points.length <= 14;
      at.forEach(([ax, ay], i) => {
        const { drop, repeat } = points[i];
        if (!few && i && i !== newest && !drop && !repeat) return;
        pdf.circle(ax, ay, 4.2, { fill: C.white });
        if (repeat) pdf.circle(ax, ay, 2.6, { fill: C.white, stroke: TONE.warn.solid, line: 1.4 });
        else pdf.circle(ax, ay, 3, { fill: drop ? TONE[dropTone].solid : C.blue });
      });
      // Values on the points when there are few; else on the last one and on any drop. The last
      // one always shows; another that would touch a label already there is left out (the
      // readings are all in the table below the chart).
      const placed: { x: number; y: number; w: number }[] = [];
      /** Whether the line or the dot of another reading runs through a label. */
      const crossed = (cx: number, ty: number, lw: number, own: number) =>
        at.some(([dx, dy], k) => k !== own && (few || k === 0 || k === newest || points[k].drop || points[k].repeat) && Math.hypot(dx - at[own][0], dy - at[own][1]) > 1
          && Math.abs(dx - cx) < lw / 2 + 3.5 && dy > ty - 9 && dy < ty + 3.5) ||
        path.some(([bx, by], k) => {
          const [ax, ay] = path[Math.max(0, k - 1)];
          const [from, to] = [Math.max(ax, cx - lw / 2 - 2), Math.min(bx, cx + lw / 2 + 2)];
          if (from > to) return false;
          const yAt = (at: number) => (bx > ax ? ay + ((at - ax) / (bx - ax)) * (by - ay) : by);
          const [y1, y2] = bx > ax ? [yAt(from), yAt(to)] : [ay, by];
          return Math.max(y1, y2) > ty - 7 && Math.min(y1, y2) < ty + 1.5;
        });
      for (const i of [newest, ...at.map((_, k) => at.length - 1 - k).filter((k) => k !== newest)]) {
        const [ax, ay] = at[i];
        if (!(i === newest || points[i].drop || points.length <= 6) || points[i].repeat) continue;
        const label = thousands(points[i].miles);
        const lw = textWidth(label, 'semibold', 7.4);
        let lx = Math.min(Math.max(ax, left + lw / 2 + 2), right + 24 - lw / 2);
        let ly = points[i].drop ? Math.min(ay + 12, base - 2) : ay - 7; // the line comes down to a drop
        if (clear && crossed(lx, ly, lw, i)) {
          const other = [[lx, ay - 7], [lx, ay + 12.5], [ax - lw / 2 - 6, ay - 2], [ax + lw / 2 + 6, ay + 6]].find(
            ([ox, oy]) => ox - lw / 2 > left && ox + lw / 2 < right + 26 && oy < base - 1 && !crossed(ox, oy, lw, i),
          );
          if (other) [lx, ly] = other;
          else if (i !== newest && !points[i].drop) continue;
        }
        if (placed.some((p) => Math.abs(lx - p.x) < (lw + p.w) / 2 + 4 && Math.abs(ly - p.y) < 9)) continue;
        placed.push({ x: lx, y: ly, w: lw });
        pdf.text(label, lx, ly, { font: 'semibold', size: 7.4, color: points[i].drop ? TONE[dropTone].text : C.ink }, 'center');
      }
    }, `Mileage over time. ${said}.`);
  }

  /** A share of 100 as a bar with its number. */
  shareBar(x: number, y: number, w: number, label: string, value: string): void {
    const pct = Math.min(100, Math.max(0, parseFloat(value) || 0));
    const tone: Tone = pct >= 50 ? 'bad' : pct >= 20 ? 'warn' : 'info';
    this.pdf.in('P', () => {
      this.put([fit(pdfSafe(label), 'semibold', 7.8, w - 32)], x, y, { ...T.small, font: 'semibold', color: C.text });
      this.put([value], x + w, y, { ...T.value, size: 8.6 }, undefined, 'right');
    });
    this.pdf.decor(() => {
      this.pdf.rect(x, y + 13, w, 5, { fill: C.line, r: 2.5 });
      if (pct > 0) this.pdf.rect(x, y + 13, Math.max(5, (w * pct) / 100), 5, { fill: TONE[tone].solid, r: 2.5 });
    });
  }
}
