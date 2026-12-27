// A small PDF writer for the report PDF (src/lib/report-pdf.ts). It writes the file
// itself instead of using a PDF library: the report is made on Cloudflare's edge, where
// computing time is short, and this costs a fraction of what pdf-lib did while adding our
// own fonts, links, bookmarks, cropped photos and tags for screen readers.
//
// Coordinates are points (1/72 inch) from the top left corner, y pointing down. Text is
// placed by its baseline. Colors are PDF strings, "r g b" from 0 to 1: see color().

import { FONTS, type FontName, type PdfFontData } from '@/lib/pdf/assets';

export type { FontName } from '@/lib/pdf/assets';
export type Color = string;

export const PAGE_W = 612; // US Letter
export const PAGE_H = 792;

/** "#2563EB" → "0.145 0.388 0.922" */
export function color(hex: string): Color {
  const v = parseInt(hex.slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255].map((c) => +(c / 255).toFixed(3)).join(' ');
}

const n = (v: number) => String(Math.round(v * 100) / 100);

// ---------- Text: the WinAnsi character set, widths and kerning ----------

// The codes 0x80-0x9F of WinAnsi (Windows-1252) that our fonts have; every other code is the
// character itself. Not in the fonts: ƒ † ‡ ‰ Š Ž š ž Ÿ (the build script checks this list).
const HIGH: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x201e: 0x84, 0x2026: 0x85, 0x02c6: 0x88, 0x2039: 0x8b, 0x0152: 0x8c, 0x2018: 0x91,
  0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99,
  0x203a: 0x9b, 0x0153: 0x9c,
};

/** Text as the PDF's fonts can show it. Any other character loses its accent ("Š" → "S") or
 *  becomes "?", so one odd character in a record can never break the file. */
export function pdfSafe(text: string): string {
  if (/^[\n\x20-\x7e]*$/.test(text)) return curly(text); // nearly every text
  let out = '';
  for (const ch of text.normalize('NFC')) {
    const c = ch.codePointAt(0) ?? 0x3f;
    if (c === 0x0a) out += '\n';
    else if (c === 0x09) out += ' ';
    else if (c === 0xad) continue; // soft hyphen: marks where a word may break, isn't shown
    else if ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || HIGH[c]) out += ch;
    else if (c < 0xa0) continue; // other control characters
    else if (/\p{Z}/u.test(ch)) out += ' ';
    else if (/\p{Cf}|\p{M}/u.test(ch)) continue; // zero-width marks
    else {
      const base = PLAIN[ch] ?? ch.normalize('NFKD').replace(/\p{M}/gu, '');
      out += /^[\x20-\x7e]+$/.test(base) ? base : '?';
    }
  }
  return curly(out);
}
/** Letters that are not a plain letter with an accent. */
const PLAIN: Record<string, string> = { Ł: 'L', ł: 'l', Đ: 'D', đ: 'd', Ħ: 'H', ħ: 'h', Ŧ: 'T', ŧ: 't', ı: 'i' };
/** seller's → seller’s */
const curly = (text: string) => (text.includes("'") ? text.replace(/([a-z])'(?=[a-z])/gi, '$1’') : text);

interface Font extends PdfFontData {
  kern?: Int8Array;
}
const font = (name: FontName) => FONTS[name] as Font;

function bytesOf(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Space to add between two neighbouring characters, per 1000 of the font size. */
function kernOf(f: Font, a: number, b: number): number {
  if (!f.kn || a > 126 || b > 126 || a < 32 || b < 32) return 0;
  f.kern ??= new Int8Array(bytesOf(f.kt).buffer);
  return f.kern[(f.kl.charCodeAt(a - 32) - 48) * f.kn + f.kr.charCodeAt(b - 32) - 48];
}

const codeOf = (text: string, i: number) => {
  const c = text.charCodeAt(i);
  return c < 256 ? c : (HIGH[c] ?? 0x3f);
};

/** Width per 1000 of the font size. These are whole numbers, so sums of them are exact. */
function units(text: string, f: Font): number {
  let w = 0;
  let prev = 0;
  for (let i = 0; i < text.length; i++) {
    const c = codeOf(text, i);
    if (c < 32) continue;
    w += f.widths[c - 32] + (prev ? kernOf(f, prev, c) : 0);
    prev = c;
  }
  return w;
}

/** Width of `text` (already pdfSafe) in points. */
export const textWidth = (text: string, name: FontName, size: number, track = 0): number =>
  (units(text, font(name)) * size) / 1000 + track * Math.max(0, text.length - 1);

/** Word wrap. A word wider than the line (a link, a long code) is split. */
export function wrap(text: string, name: FontName, size: number, maxW: number): string[] {
  const f = font(name);
  const out: string[] = [];
  const width = (w: number) => (w * size) / 1000;
  for (const raw of text.split('\n')) {
    let line = '';
    let sum = 0; // the line's width: adding up is much quicker than measuring it again for every word
    for (let word of raw.split(/ +/)) {
      if (!word) continue;
      let w = units(word, f);
      if (width(w) > maxW) {
        if (line) out.push(line);
        line = '';
        while (word.length > 1 && width(w) > maxW) {
          let cut = Math.max(1, Math.floor((word.length * maxW) / width(w)));
          while (cut > 1 && width(units(word.slice(0, cut), f)) > maxW) cut -= 1;
          out.push(word.slice(0, cut));
          word = word.slice(cut);
          w = units(word, f);
        }
      }
      const next = line ? sum + f.widths[0] + kernOf(f, codeOf(line, line.length - 1), 32) + kernOf(f, 32, codeOf(word, 0)) + w : w;
      if (line && width(next) > maxW) {
        out.push(line);
        line = word;
        sum = w;
      } else {
        line = line ? `${line} ${word}` : word;
        sum = next;
      }
    }
    out.push(line);
  }
  return out;
}

/** One line of text, cut with "…" when it doesn't fit. */
export function fit(text: string, name: FontName, size: number, maxW: number): string {
  if (textWidth(text, name, size) <= maxW) return text;
  const f = font(name);
  const room = ((maxW - textWidth('…', name, size)) * 1000) / size;
  let w = 0;
  let prev = 0;
  let cut = 0;
  for (; cut < text.length; cut++) {
    const c = codeOf(text, cut);
    if (c < 32) continue;
    w += f.widths[c - 32] + (prev ? kernOf(f, prev, c) : 0);
    if (w > room) break;
    prev = c;
  }
  return `${text.slice(0, Math.max(1, cut)).trimEnd()}…`;
}

// ---------- Objects and images ----------

function join(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((t, p) => t + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const latin1 = (s: string): Uint8Array<ArrayBuffer> => {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};

/** A PDF text string: plain when it is ASCII, else UTF-16. */
function pdfString(s: string): string {
  if (/^[\x20-\x7e]*$/.test(s)) return `(${s.replace(/[\\()]/g, '\\$&')})`;
  let hex = 'FEFF';
  for (let i = 0; i < s.length; i++) hex += s.charCodeAt(i).toString(16).padStart(4, '0');
  return `<${hex}>`;
}

const pdfDate = (d: Date) => `(D:${d.toISOString().replace(/\D/g, '').slice(0, 14)}Z)`;

export interface PdfImage {
  id: number;
  width: number;
  height: number;
}

interface ImageData {
  width: number;
  height: number;
  dict: string;
  data: Uint8Array;
}

/** Size and colors of a JPEG, which goes into the PDF as it is. null = can't be embedded
 *  (an unusual kind, or a file that was cut off). */
function readJpeg(b: Uint8Array): ImageData | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  let adobe = false;
  let found: ImageData | null = null;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (marker === 0xff) {
      i += 1;
      continue;
    }
    if ((marker >= 0xd0 && marker <= 0xd8) || marker === 0x01) {
      i += 2;
      continue;
    }
    const len = (b[i + 2] << 8) | b[i + 3];
    if (marker === 0xee && b[i + 4] === 0x41 && b[i + 5] === 0x64) adobe = true; // "Adobe"
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = (b[i + 5] << 8) | b[i + 6];
      const width = (b[i + 7] << 8) | b[i + 8];
      const parts = b[i + 9];
      const space = { 1: 'DeviceGray', 3: 'DeviceRGB', 4: 'DeviceCMYK' }[parts];
      if (marker > 0xc2 || b[i + 4] !== 8 || !width || !height || !space) return null;
      const invert = parts === 4 && adobe ? '/Decode[1 0 1 0 1 0 1 0]' : '';
      found = { width, height, dict: `/ColorSpace/${space}/BitsPerComponent 8${invert}/Filter/DCTDecode`, data: b };
    }
    if (marker === 0xda) {
      // The image data starts here and must end with FF D9.
      let end = b.length;
      do end = b.lastIndexOf(0xd9, end - 1);
      while (end > i && b[end - 1] !== 0xff);
      return end > i ? found : null;
    }
    if (len < 2) return null;
    i += 2 + len;
  }
  return null;
}

/** A plain PNG (no transparency, not interlaced) also goes in as it is. */
function readPng(b: Uint8Array): ImageData | null {
  const u32 = (i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  if (b.length < 57 || u32(0) !== 0x89504e47) return null;
  const [width, height, bits, type, interlaced] = [u32(16), u32(20), b[24], b[25], b[28]];
  const parts = { 0: 1, 2: 3, 3: 1 }[type];
  if (!parts || interlaced || !width || !height) return null;
  let palette = '';
  const data: Uint8Array[] = [];
  for (let i = 8; i + 12 <= b.length; ) {
    const len = u32(i);
    const name = String.fromCharCode(...b.subarray(i + 4, i + 8));
    if (i + 12 + len > b.length) return null;
    const body = b.subarray(i + 8, i + 8 + len);
    if (name === 'PLTE') for (const v of body) palette += v.toString(16).padStart(2, '0');
    if (name === 'IDAT') data.push(body);
    i += 12 + len;
  }
  if (!data.length || (type === 3 && !palette)) return null;
  const space = type === 3 ? `[/Indexed/DeviceRGB ${palette.length / 6 - 1}<${palette}>]` : type === 0 ? '/DeviceGray' : '/DeviceRGB';
  return {
    width,
    height,
    dict: `/ColorSpace${space}/BitsPerComponent ${bits}/Filter/FlateDecode/DecodeParms<</Predictor 15/Colors ${parts}/BitsPerComponent ${bits}/Columns ${width}>>`,
    data: join(data),
  };
}

/** Compresses with the platform's own code (null when it has none: the text stays as it is). */
async function deflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array | null> {
  if (typeof CompressionStream !== 'function') return null;
  try {
    const { writable, readable } = new CompressionStream('deflate');
    const input = writable.getWriter();
    input.write(data).then(() => input.close()).catch(() => {}); // a failure shows up in read() too
    const parts: Uint8Array[] = [];
    const output = readable.getReader();
    for (let r = await output.read(); !r.done; r = await output.read()) parts.push(r.value);
    return join(parts);
  } catch {
    return null;
  }
}

// ---------- The document ----------

/** An element of the document's structure, for screen readers. */
export interface Tag {
  type: string;
  alt?: string;
  id: number;
  parent: Tag | null;
  kids: (Tag | { page: number; mcid: number } | { page: number; annot: number })[];
}

interface Page {
  id: number;
  ops: string[];
  annots: number[];
  /** The tag of each marked piece of content, in order. */
  marks: Tag[];
}

export interface TextStyle {
  font: FontName;
  size: number;
  color: Color;
  /** Extra space between letters. */
  track?: number;
}

export interface Shape {
  fill?: Color;
  stroke?: Color;
  /** Line width. */
  line?: number;
  dash?: string;
}

const K = 0.5523; // control points of a quarter circle

/** Path of a rectangle with rounded corners (one radius, or top left, top right, bottom right, bottom left). */
export function roundRect(x: number, y: number, w: number, h: number, r: number | [number, number, number, number]): string {
  const [tl, tr, br, bl] = (Array.isArray(r) ? r : [r, r, r, r]).map((v) => Math.min(v, w / 2, h / 2));
  const p = (px: number, py: number) => `${n(px)} ${n(PAGE_H - py)}`;
  const c = 1 - K;
  return [
    `${p(x + tl, y)} m ${p(x + w - tr, y)} l`,
    tr ? `${p(x + w - tr * c, y)} ${p(x + w, y + tr * c)} ${p(x + w, y + tr)} c` : '',
    `${p(x + w, y + h - br)} l`,
    br ? `${p(x + w, y + h - br * c)} ${p(x + w - br * c, y + h)} ${p(x + w - br, y + h)} c` : '',
    `${p(x + bl, y + h)} l`,
    bl ? `${p(x + bl * c, y + h)} ${p(x, y + h - bl * c)} ${p(x, y + h - bl)} c` : '',
    `${p(x, y + tl)} l`,
    tl ? `${p(x, y + tl * c)} ${p(x + tl * c, y)} ${p(x + tl, y)} c` : '',
    'h',
  ]
    .filter(Boolean)
    .join(' ');
}

const paint = (s: Shape) =>
  [
    s.fill ? `${s.fill} rg` : '',
    s.stroke ? `${s.stroke} RG ${n(s.line ?? 0.75)} w 1 J 1 j` : '',
    s.dash ? `[${s.dash}] 0 d` : '',
  ]
    .filter(Boolean)
    .join(' ');
const finish = (s: Shape) => (s.fill && s.stroke ? 'B' : s.fill ? 'f' : 'S');

export class Pdf {
  private objects: (string | { dict: string; data: Uint8Array } | null)[] = [null];
  private pages: Page[] = [];
  private page!: Page;
  private fonts = new Map<FontName, number>();
  private images: PdfImage[] = [];
  private shadings: number[] = [];
  private bookmarks: { title: string; page: number; y: number }[] = [];
  private root: Tag = { type: 'Document', id: 0, parent: null, kids: [] };
  private tag: Tag | null = null;
  /** What the open marked-content piece belongs to: a tag, plain decoration, or nothing open. */
  private open: Tag | 'artifact' | null = null;
  private linkTags: { annot: number; tag: Tag }[] = [];

  constructor(private info: { title: string; subject: string; author: string; created: Date }) {}

  private reserve(): number {
    this.objects.push(null);
    return this.objects.length - 1;
  }
  private put(body: string | { dict: string; data: Uint8Array }, id = this.reserve()): number {
    this.objects[id] = body;
    return id;
  }

  // ---------- Pages and structure ----------

  addPage(): number {
    this.closeMark();
    this.page = { id: this.reserve(), ops: [], annots: [], marks: [] };
    return this.pages.push(this.page) - 1;
  }
  get pageIndex(): number {
    return this.pages.indexOf(this.page);
  }
  get pageCount(): number {
    return this.pages.length;
  }
  /** Goes back to an earlier page, e.g. to add the footers once the page count is known. */
  onPage(index: number, draw: () => void): void {
    const back = this.page;
    this.closeMark();
    this.page = this.pages[index];
    draw();
    this.closeMark();
    this.page = back;
  }

  /** Everything drawn inside belongs to one element: 'H1', 'P', 'Table', 'TR', 'Figure'…
   *  What is drawn outside any element is decoration, skipped by screen readers. */
  in<T>(type: string, draw: () => T, alt?: string): T {
    const parent = this.tag ?? this.root;
    const tag: Tag = { type, alt, id: 0, parent, kids: [] };
    parent.kids.push(tag);
    const before = this.tag;
    this.tag = tag;
    try {
      return draw();
    } finally {
      this.tag = before;
    }
  }
  /** Decoration inside an element. */
  decor(draw: () => void): void {
    this.resume(null, draw);
  }
  /** The element being drawn, to add to it later with resume(). */
  get element(): Tag | null {
    return this.tag;
  }
  resume(element: Tag | null, draw: () => void): void {
    const before = this.tag;
    this.tag = element;
    try {
      draw();
    } finally {
      this.tag = before;
    }
  }

  private closeMark() {
    if (this.open) this.page.ops.push('EMC');
    this.open = null;
  }
  private op(s: string) {
    const want = this.tag ?? 'artifact';
    if (this.open !== want) {
      this.closeMark();
      if (want === 'artifact') this.page.ops.push('/Artifact BMC');
      else {
        const mcid = this.page.marks.push(want) - 1;
        want.kids.push({ page: this.pageIndex, mcid });
        this.page.ops.push(`/${want.type}<</MCID ${mcid}>>BDC`);
      }
      this.open = want;
    }
    this.page.ops.push(s);
  }

  bookmark(title: string, y: number): void {
    this.bookmarks.push({ title, page: this.pageIndex, y });
  }

  // ---------- Drawing ----------

  text(text: string, x: number, y: number, style: TextStyle, align: 'left' | 'right' | 'center' = 'left'): number {
    const f = font(style.font);
    if (!this.fonts.has(style.font)) this.fonts.set(style.font, this.reserve());
    const track = style.track ?? 0;
    let s = '(';
    let sum = 0;
    let prev = 0;
    for (let i = 0; i < text.length; i++) {
      const c = codeOf(text, i);
      if (c < 32) continue;
      const k = prev ? kernOf(f, prev, c) : 0;
      sum += f.widths[c - 32] + k;
      if (k) s += `)${-k}(`;
      s += c === 0x28 || c === 0x29 || c === 0x5c ? `\\${String.fromCharCode(c)}` : String.fromCharCode(c);
      prev = c;
    }
    const w = (sum * style.size) / 1000 + track * Math.max(0, text.length - 1);
    const left = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    this.op(
      `BT /${style.font} ${n(style.size)} Tf ${style.color} rg ${track ? `${n(track)} Tc ` : ''}${n(left)} ${n(PAGE_H - y)} Td [${s})] TJ${track ? ' 0 Tc' : ''} ET`,
    );
    return w;
  }

  rect(x: number, y: number, w: number, h: number, s: Shape & { r?: number | [number, number, number, number] }): void {
    const path = s.r ? roundRect(x, y, w, h, s.r) : `${n(x)} ${n(PAGE_H - y - h)} ${n(w)} ${n(h)} re`;
    this.op(`q ${paint(s)} ${path} ${finish(s)} Q`);
  }

  line(x1: number, y1: number, x2: number, y2: number, stroke: Color, line = 0.6, dash?: string): void {
    this.op(`q ${paint({ stroke, line, dash })} ${n(x1)} ${n(PAGE_H - y1)} m ${n(x2)} ${n(PAGE_H - y2)} l S Q`);
  }

  polyline(points: [number, number][], s: Shape): void {
    const path = points.map(([x, y], i) => `${n(x)} ${n(PAGE_H - y)} ${i ? 'l' : 'm'}`).join(' ');
    this.op(`q ${paint(s)} ${path} ${s.fill ? 'h ' : ''}${finish(s)} Q`);
  }

  circle(cx: number, cy: number, r: number, s: Shape): void {
    this.op(`q ${paint(s)} ${roundRect(cx - r, cy - r, r * 2, r * 2, r)} ${finish(s)} Q`);
  }

  /** Part of a circle, as a line. Angles in degrees, clockwise from the left (0 = nine o'clock). */
  arc(cx: number, cy: number, r: number, from: number, to: number, stroke: Color, line: number): void {
    const steps = Math.max(1, Math.ceil(Math.abs(to - from) / 45));
    const step = ((to - from) / steps) * (Math.PI / 180);
    const k = (4 / 3) * Math.tan(step / 4);
    const at = (a: number) => [cx - r * Math.cos(a), PAGE_H - cy + r * Math.sin(a)];
    let a = from * (Math.PI / 180);
    let [x, y] = at(a);
    let path = `${n(x)} ${n(y)} m`;
    for (let i = 0; i < steps; i++) {
      const b = a + step;
      const [x2, y2] = at(b);
      const c1 = [x + k * r * Math.sin(a), y + k * r * Math.cos(a)];
      const c2 = [x2 - k * r * Math.sin(b), y2 - k * r * Math.cos(b)];
      path += ` ${[...c1, ...c2, x2, y2].map(n).join(' ')} c`;
      [a, x, y] = [b, x2, y2];
    }
    this.op(`q ${paint({ stroke, line })} ${path} S Q`);
  }

  /** A ready-made path (ICONS, CAR, LOGO) drawn at x, y with the given scale. */
  path(d: string, x: number, y: number, scale: number, s: Shape): void {
    this.op(`q ${scale.toFixed(4)} 0 0 ${(-scale).toFixed(4)} ${n(x)} ${n(PAGE_H - y)} cm ${paint(s)} ${d} ${finish(s)} Q`);
  }

  /** Fills `area` (a box in the drawing's own units) but only inside the ready-made path. */
  fillInside(d: string, x: number, y: number, scale: number, areas: [number, number, number, number][], fill: Color): void {
    const boxes = areas.map(([ax, ay, aw, ah]) => `${n(ax)} ${n(ay)} ${n(aw)} ${n(ah)} re`).join(' ');
    this.op(`q ${scale.toFixed(4)} 0 0 ${(-scale).toFixed(4)} ${n(x)} ${n(PAGE_H - y)} cm ${d} W n ${fill} rg ${boxes} f Q`);
  }

  /** A left-to-right color change inside a rounded box. */
  gradient(x: number, y: number, w: number, h: number, r: number | [number, number, number, number], from: Color, to: Color): void {
    const id = this.put(
      `<</ShadingType 2/ColorSpace/DeviceRGB/Coords[${n(x)} 0 ${n(x + w)} 0]/Function<</FunctionType 2/Domain[0 1]/C0[${from}]/C1[${to}]/N 1>>/Extend[true true]>>`,
    );
    this.shadings.push(id);
    this.op(`q ${roundRect(x, y, w, h, r)} W n /S${id} sh Q`);
  }

  /** Registers a JPEG or PNG. null = a file we can't embed: leave that photo out. */
  image(bytes: Uint8Array): PdfImage | null {
    const img = readJpeg(bytes) ?? readPng(bytes);
    if (!img) return null;
    const id = this.put({ dict: `/Type/XObject/Subtype/Image/Width ${img.width}/Height ${img.height}${img.dict}`, data: img.data });
    const ref = { id, width: img.width, height: img.height };
    this.images.push(ref);
    return ref;
  }

  /** Fills the box with the picture, cropped around its middle. */
  picture(img: PdfImage, x: number, y: number, w: number, h: number, r: number | [number, number, number, number] = 0): void {
    const scale = Math.max(w / img.width, h / img.height);
    const [iw, ih] = [img.width * scale, img.height * scale];
    this.op(
      `q ${roundRect(x, y, w, h, r)} W n ${n(iw)} 0 0 ${n(ih)} ${n(x - (iw - w) / 2)} ${n(PAGE_H - y - h - (ih - h) / 2)} cm /I${img.id} Do Q`,
    );
  }

  /** Makes a box clickable: a web address, or a place in this document. */
  link(x: number, y: number, w: number, h: number, to: string | { page: number; y: number }, label: string): void {
    const action =
      typeof to === 'string'
        ? `/A<</S/URI/URI${pdfString(to.replace(/[^\x21-\x7e]/g, encodeURIComponent))}>>`
        : `/Dest[${this.pages[to.page].id} 0 R/XYZ null ${n(PAGE_H - to.y)} null]`;
    const parent = this.tag ? `/StructParent ${1000 + this.linkTags.length}` : '';
    const id = this.put(
      `<</Type/Annot/Subtype/Link/Rect[${n(x)} ${n(PAGE_H - y - h)} ${n(x + w)} ${n(PAGE_H - y)}]/Border[0 0 0]/F 4/Contents${pdfString(label)}${action}${parent}>>`,
    );
    this.page.annots.push(id);
    if (this.tag) {
      const tag: Tag = { type: 'Link', alt: label, id: 0, parent: this.tag, kids: [{ page: this.pageIndex, annot: id }] };
      this.tag.kids.push(tag);
      this.linkTags.push({ annot: id, tag });
    }
  }

  // ---------- The file ----------

  async save(): Promise<Uint8Array> {
    this.closeMark();
    const ref = (id: number) => `${id} 0 R`;

    for (const [name, id] of this.fonts) {
      const f = font(name);
      const full = `CVLRPT+${f.name}`;
      const file = this.put({ dict: `/Length1 ${f.size}/Filter/FlateDecode`, data: bytesOf(f.data) });
      const about = this.put(
        `<</Type/FontDescriptor/FontName/${full}/Flags 32/FontBBox[${f.bbox.join(' ')}]/ItalicAngle 0/Ascent ${f.asc}/Descent ${f.desc}/CapHeight ${f.cap}/StemV ${f.stem}/FontFile2 ${ref(file)}>>`,
      );
      this.put(
        `<</Type/Font/Subtype/TrueType/BaseFont/${full}/FirstChar 32/LastChar 255/Widths[${f.widths.join(' ')}]/FontDescriptor ${ref(about)}/Encoding/WinAnsiEncoding>>`,
        id,
      );
    }
    const named = (prefix: string, ids: number[]) => ids.map((id) => `/${prefix}${id} ${ref(id)}`).join('');
    const resources = this.put(
      `<</Font<<${[...this.fonts].map(([name, id]) => `/${name} ${ref(id)}`).join('')}>>/XObject<<${named('I', this.images.map((i) => i.id))}>>/Shading<<${named('S', this.shadings)}>>>>`,
    );

    // Pages, with their text compressed.
    const tree = this.reserve();
    const streams = await Promise.all(
      this.pages.map(async (p) => {
        const plain = latin1(p.ops.join('\n'));
        const packed = await deflate(plain);
        return packed ? { dict: '/Filter/FlateDecode', data: packed } : { dict: '', data: plain };
      }),
    );
    this.pages.forEach((p, i) => {
      const annots = p.annots.length ? `/Annots[${p.annots.map(ref).join(' ')}]/Tabs/S` : '';
      this.put(
        `<</Type/Page/Parent ${ref(tree)}/MediaBox[0 0 ${PAGE_W} ${PAGE_H}]/Resources ${ref(resources)}/Contents ${ref(this.put(streams[i]))}/StructParents ${i}${annots}>>`,
        p.id,
      );
    });
    this.put(`<</Type/Pages/Count ${this.pages.length}/Kids[${this.pages.map((p) => ref(p.id)).join(' ')}]>>`, tree);

    const catalog = [
      `<</Type/Catalog/Pages ${ref(tree)}/Lang(en-US)/MarkInfo<</Marked true>>/ViewerPreferences<</DisplayDocTitle true>>`,
      `/StructTreeRoot ${ref(this.structure())}`,
      this.bookmarks.length ? `/Outlines ${ref(this.outline())}` : '',
      '>>',
    ].join('');
    const root = this.put(catalog);
    const { title, subject, author, created } = this.info;
    const info = this.put(
      `<</Title${pdfString(title)}/Subject${pdfString(subject)}/Author${pdfString(author)}/Creator${pdfString(author)}/Producer${pdfString(author)}/CreationDate${pdfDate(created)}/ModDate${pdfDate(created)}>>`,
    );
    return this.file(root, info);
  }

  /** The document's structure tree: what screen readers read, in order. */
  private structure(): number {
    const ref = (id: number) => `${id} 0 R`;
    const top = this.reserve();
    const used = (t: Tag): boolean => t.kids.some((k) => ('type' in k ? used(k) : true));
    const assign = (t: Tag) => {
      t.id = this.reserve();
      for (const k of t.kids) if ('type' in k && used(k)) assign(k);
    };
    const write = (t: Tag, parent: number) => {
      const kids = t.kids
        .filter((k) => !('type' in k) || used(k))
        .map((k) => {
          if ('type' in k) {
            write(k, t.id);
            return ref(k.id);
          }
          const pg = `/Pg ${ref(this.pages[k.page].id)}`;
          return 'mcid' in k ? `<</Type/MCR${pg}/MCID ${k.mcid}>>` : `<</Type/OBJR${pg}/Obj ${ref(k.annot)}>>`;
        });
      const scope = t.type === 'TH' ? '/A<</O/Table/Scope/Column>>' : '';
      this.put(`<</Type/StructElem/S/${t.type}/P ${ref(parent)}${t.alt ? `/Alt${pdfString(t.alt)}` : ''}${scope}/K[${kids.join(' ')}]>>`, t.id);
    };
    assign(this.root);
    write(this.root, top);
    const nums = [
      ...this.pages.map((p, i) => `${i}[${p.marks.map((t) => ref(t.id)).join(' ')}]`),
      ...this.linkTags.map((l, i) => `${1000 + i} ${ref(l.tag.id)}`),
    ];
    const parents = this.put(`<</Nums[${nums.join(' ')}]>>`);
    return this.put(
      `<</Type/StructTreeRoot/K ${ref(this.root.id)}/ParentTree ${ref(parents)}/ParentTreeNextKey ${1000 + this.linkTags.length}>>`,
      top,
    );
  }

  private outline(): number {
    const top = this.reserve();
    const ids = this.bookmarks.map(() => this.reserve());
    this.bookmarks.forEach((b, i) => {
      const prev = i ? `/Prev ${ids[i - 1]} 0 R` : '';
      const next = i < ids.length - 1 ? `/Next ${ids[i + 1]} 0 R` : '';
      this.put(`<</Title${pdfString(b.title)}/Parent ${top} 0 R${prev}${next}/Dest[${this.pages[b.page].id} 0 R/XYZ null ${n(PAGE_H - b.y)} null]>>`, ids[i]);
    });
    return this.put(`<</Type/Outlines/First ${ids[0]} 0 R/Last ${ids[ids.length - 1]} 0 R/Count ${ids.length}>>`, top);
  }

  private file(root: number, info: number): Uint8Array {
    const chunks: Uint8Array[] = [];
    let size = 0;
    const add = (c: Uint8Array | string) => {
      const bytes = typeof c === 'string' ? latin1(c) : c;
      chunks.push(bytes);
      size += bytes.length;
    };
    add('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n');
    const offsets: number[] = [];
    for (let id = 1; id < this.objects.length; id++) {
      const o = this.objects[id];
      offsets.push(size);
      if (o && typeof o === 'object') {
        add(`${id} 0 obj\n<<${o.dict}/Length ${o.data.length}>>\nstream\n`);
        add(o.data);
        add('\nendstream\nendobj\n');
      } else add(`${id} 0 obj\n${o ?? 'null'}\nendobj\n`);
    }
    const start = size;
    const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) => v.toString(16).padStart(2, '0')).join('');
    add(
      `xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}` +
        `trailer\n<</Size ${offsets.length + 1}/Root ${root} 0 R/Info ${info} 0 R/ID[<${key}><${key}>]>>\nstartxref\n${start}\n%%EOF\n`,
    );
    return join(chunks);
  }
}
