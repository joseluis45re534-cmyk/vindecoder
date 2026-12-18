// The building blocks of the report PDF: colors, text styles, pages with a running header,
// section headings, status marks, cards and tables that continue on the next page, the
// mileage chart, the risk dial and the car drawing. What goes into them is decided in
// src/lib/report-pdf.ts.

import { CAR, ICONS, LOGO, type IconName } from '@/lib/pdf/assets';
import {
  Pdf, PAGE_W, PAGE_H, color, fit, pdfSafe, textWidth, wrap, type Color, type FontName, type Tag, type TextStyle,
} from '@/lib/pdf/writer';
import { yearsOf, type Day, type Tone, type Zone } from '@/lib/pdf/report-model';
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
/** The words of a text; one that is wider than the line comes in pieces. */
const wordsOf = (text: string, f: FontName, size: number, w: number): string[] =>
  pdfSafe(text).split(/[ \n]+/).filter(Boolean).flatMap((t) => (textWidth(t, f, size) > w ? wrap(t, f, size, w) : t));
/** Lines per row of a long text, so that it can go on on the next page. */
const ROW_LINES = 14;
/** Room for the short text at the right end of a card's title line (a date). */
export const SIDE_MAX = 150;
export const fitsSide = (text: string): boolean => textWidth(pdfSafe(text), 'semibold', 8.2) <= SIDE_MAX;

/** One row of a card or table: its height, and how to draw it at a place. */
export interface Row {
  h: number;
  draw: (x: number, y: number, w: number) => void;
  /** Goes on from the row before (a long one cut in pieces): no rule line between them. */
  joined?: boolean;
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
  /** A section heading that waits for its first block, so the two are never on different pages. */
  private heading: { h: number; keep: number; draw: () => void } | null = null;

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
  private get headingH(): number {
    return this.heading ? this.heading.h + (this.atTop ? 0 : SECTION_GAP) : 0;
  }
  private placeHeading(): void {
    const { heading } = this;
    if (!heading) return;
    this.heading = null;
    if (!this.atTop) this.y += SECTION_GAP;
    heading.draw();
    this.y += heading.h;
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
  /** Text that starts with bold words and goes on in regular, as lines of runs. Words of one
   *  line and one style go in one run, so the text can be copied out whole. */
  private leadLines(bold: string, rest: string, w: number, s: Style): { dx: number; text: string; s: Style }[][] {
    const strong = tint({ ...s, font: 'bold' }, C.ink);
    const space = textWidth(' ', s.font, s.size);
    const words = [
      ...wordsOf(bold, 'bold', s.size, w).map((t) => ({ t, s: strong })),
      ...wordsOf(rest, s.font, s.size, w).map((t) => ({ t, s })),
    ];
    const out: { dx: number; text: string; s: Style }[][] = [[]];
    let cx = 0;
    for (const word of words) {
      const ww = textWidth(word.t, word.s.font, word.s.size);
      if (cx > 0 && cx + ww > w) {
        out.push([]);
        cx = 0;
      }
      const line = out[out.length - 1];
      const run = line[line.length - 1];
      if (run && run.s === word.s) run.text += ` ${word.t}`;
      else line.push({ dx: cx, text: word.t, s: word.s });
      cx += ww + space;
    }
    return out;
  }
  private drawLead(line: { dx: number; text: string; s: Style }[], x: number, y: number, s: Style): void {
    for (const r of line) this.pdf.text(r.text, x + r.dx, y + s.size * 0.95, r.s);
  }
  /** Draws it at a place. Returns its height. */
  lead(bold: string, rest: string, x: number, y: number, w: number, s: Style = T.small): number {
    const all = this.leadLines(bold, rest, w, s);
    all.forEach((line, i) => this.drawLead(line, x, y + i * s.lead, s));
    return all.length * s.lead;
  }
  leadHeight(bold: string, rest: string, w: number, s: Style = T.small): number {
    return this.leadLines(bold, rest, w, s).length * s.lead;
  }
  /** The same as rows for a card, a few lines each, so that a long text can go on on the next page. */
  leadRows(bold: string, rest: string, w: number, s: Style = T.small): Row[] {
    const all = this.leadLines(bold, rest, w, s);
    const rows: Row[] = [];
    for (let i = 0; i < all.length; i += ROW_LINES) {
      const part = all.slice(i, i + ROW_LINES);
      rows.push({
        h: part.length * s.lead,
        joined: i > 0,
        draw: (x, y) => this.pdf.in('P', () => part.forEach((line, j) => this.drawLead(line, x, y + j * s.lead, s))),
      });
    }
    return rows;
  }
  /** The same as a paragraph at the cursor, over more than one page when needed. */
  leadPara(bold: string, rest: string, s: Style = T.body, gap = 8, x = M, w = W): void {
    this.pdf.in('P', () => {
      for (const line of this.leadLines(bold, rest, w, s)) {
        this.ensure(s.lead);
        this.drawLead(line, x, this.y, s);
        this.y += s.lead;
      }
    });
    this.y += gap;
  }
  /** A paragraph at the cursor, over more than one page when needed. */
  para(text: string, s: Style = T.body, gap = 6, x = M, w = W): void {
    this.pdf.in('P', () => {
      for (const t of lines(text, s, w)) {
        this.ensure(s.lead);
        this.put([t], x, this.y, s);
        this.y += s.lead;
      }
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

  /** Rows inside a bordered card. A card too long for the page goes on in a new one on the next. */
  card(rows: Row[], o: { pad?: number; tone?: Tone; fill?: Color; head?: Row; rules?: boolean; gap?: number; x?: number; w?: number } = {}): void {
    const pad = o.pad ?? 12;
    const { x = M, w = W, head, tone } = o;
    const inset = tone ? 5 : 0;
    const fixed = pad * 2 + (head?.h ?? 0);
    const sum = (r: Row[]) => r.reduce((t, row) => t + row.h, 0);
    let rest = rows;
    while (rest.length) {
      const room = BOTTOM - this.y - this.headingH;
      if (!this.atTop && room < (this.heading?.keep ?? 0)) {
        this.newPage();
        continue;
      }
      let take = rest.length;
      if (fixed + sum(rest) > room) {
        take = 0;
        let used = fixed;
        while (take < rest.length && used + rest[take].h <= room) used += rest[take++].h;
        // Start on a fresh page instead of leaving a row or two behind, or cutting a short
        // card in two. A table may go on: its heading row is repeated.
        const small = !head && fixed + sum(rest) <= 260;
        if (head && rest.length - take < 2) take = rest.length - 2;
        if (!this.atTop && (take < Math.min(head ? 3 : 2, rest.length) || small)) {
          this.newPage();
          continue;
        }
        take = Math.max(1, take);
      }
      this.placeHeading();
      const part = rest.slice(0, take);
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
      rest = rest.slice(take);
      if (rest.length) this.newPage();
    }
    this.y += o.gap ?? 8;
  }

  /** A record's fields as "LABEL / value" cells. Long values get more room, up to the full width. */
  fieldRows(fields: FieldRow[], w: number, cols = 4): Row[] {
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
                if (!from) this.label(c.f.label, cx, y, c.w);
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

  /** A heading row for a card: title on the left, something short on the right. */
  titleRow(title: string, right = '', s: Style = T.h2): Row {
    const side = fit(pdfSafe(right), 'semibold', 8.2, SIDE_MAX);
    const sideW = side ? textWidth(side, 'semibold', 8.2) + 12 : 0;
    const all = clip(title, s, W - 29 - sideW, ROW_LINES);
    return {
      h: 17 + (all.length - 1) * s.lead,
      draw: (x, y, w) =>
        this.pdf.in('H3', () => {
          this.put(all, x, y - 1, s);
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
  table(cols: { label: string; w: number; right?: boolean }[], rows: (string | { text: string; style?: Style; tone?: Tone })[][], gap = 8): void {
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
              const t = fit(pdfSafe(c.label).toUpperCase(), T.label.font, T.label.size * 1.05, spots[i].w);
              this.pdf.text(t, x + spots[i].x + (c.right ? spots[i].w : 0), y + 11.4, T.label, c.right ? 'right' : 'left');
            }),
          ),
        ),
    };
    const body = rows.flatMap((cells): Row[] => {
      const drawn = cells.map((c, i) => {
        const cell = typeof c === 'string' ? { text: c, style: i ? T.small : T.value, tone: undefined } : { style: i ? T.small : T.value, tone: undefined, ...c };
        const s = { ...cell.style, lead: 11.2 };
        return { s, tone: cell.tone, text: lines(cell.text, s, spots[i].w - (cell.tone ? 12 : 0)) };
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
                  if (d.tone && first) this.mark(d.tone, sx + 4, y + 10, 4);
                  const part = d.text.slice(from, from + count);
                  this.put(part, spots[i].right ? sx + spots[i].w : sx + (d.tone ? 12 : 0), y + (first ? 4.6 : 0), d.s, undefined, spots[i].right ? 'right' : 'left');
                }),
              ),
            ),
        });
      }
      return pieces;
    });
    this.pdf.in('Table', () => this.card(body, { pad: 0, head, rules: true, gap }));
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

  /** The car from above with the named areas in red. 200 x 92 units, drawn `w` wide. */
  carMap(x: number, y: number, w: number, zones: Zone[], alt: string): void {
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

  /** Mileage over time. Every point is a reading from the report; none are filled in. */
  mileageChart(x: number, y: number, w: number, h: number, points: { day: Day; miles: number; drop: boolean }[]): void {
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
    const said = points.map((p) => `${p.day.y}: ${thousands(p.miles)} miles`).join(', ');
    pdf.in('Figure', () => {
      for (let v = 0; v <= ceil + 0.01; v += step) {
        pdf.line(left, py(v), right, py(v), C.line, v ? 0.5 : 0.8);
        pdf.text(short(v), left - 7, py(v) + 2.3, T.tiny, 'right');
      }
      const span = Math.floor(t1) - Math.ceil(t0);
      const every = Math.max(1, Math.ceil((span + 1) / 7));
      for (let yr = Math.ceil(t0 - 0.02); yr <= t1 + 0.02; yr++) {
        if ((yr - Math.ceil(t0 - 0.02)) % every) continue;
        const tx = px(Math.min(Math.max(yr, t0), t1));
        pdf.line(tx, base, tx, base + 3, C.faint, 0.6);
        pdf.text(String(yr), tx, base + 11.5, T.tiny, 'center');
      }
      pdf.polyline([[at[0][0], base], ...at, [at[at.length - 1][0], base]], { fill: TONE.info.soft });
      pdf.line(left, base, right, base, C.faint, 0.8);
      pdf.polyline(at, { stroke: C.blue, line: 1.8 });
      const few = points.length <= 14;
      at.forEach(([ax, ay], i) => {
        if (!few && i && i < at.length - 1 && !points[i].drop) return;
        pdf.circle(ax, ay, 4.2, { fill: C.white });
        pdf.circle(ax, ay, 3, { fill: points[i].drop ? TONE.warn.solid : C.blue });
      });
      // Values on the points when there are few; else on the last one and on any drop. The last
      // one always shows; another that would touch a label already there is left out (the
      // readings are all in the table below the chart).
      const placed: { x: number; y: number; w: number }[] = [];
      for (let i = at.length - 1; i >= 0; i--) {
        const [ax, ay] = at[i];
        if (!(i === at.length - 1 || points[i].drop || points.length <= 6)) continue;
        const label = thousands(points[i].miles);
        const lw = textWidth(label, 'semibold', 7.4);
        const lx = Math.min(Math.max(ax, left + lw / 2 + 2), right + 24 - lw / 2);
        const ly = points[i].drop ? Math.min(ay + 12, base - 2) : ay - 7; // the line comes down to a drop
        if (placed.some((p) => Math.abs(lx - p.x) < (lw + p.w) / 2 + 4 && Math.abs(ly - p.y) < 9)) continue;
        placed.push({ x: lx, y: ly, w: lw });
        pdf.text(label, lx, ly, { font: 'semibold', size: 7.4, color: points[i].drop ? TONE.warn.text : C.ink }, 'center');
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
