// Branded, edge-safe PDF of a full vehicle history report. Uses pdf-lib with
// StandardFonts (Helvetica) only — no font files, no native deps — so it runs on
// Cloudflare's edge runtime. A pure function of the mapped FullReport (plus photo
// bytes the route downloads), so it's testable in Node too. Renders only what the
// data contains (never invents records), and never shows a category the provider
// counted as "none found" (see missingDetailsNote).

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type PDFImage, type Color } from 'pdf-lib';
import type { FullReport } from '@/lib/goodcar';
import type { PdfPhoto } from '@/lib/report-build';
import { SITE_URL, SUPPORT_EMAIL } from '@/lib/site';
import { recordFields, specRows, countSummary, missingDetailsNote, humanizeKey, damageElsewhereNote, riskScoreNote, riskEstimates, type FieldRow } from '@/lib/report-format';

const BLUE = rgb(0.145, 0.388, 0.922); // #2563EB
const DARK = rgb(0.06, 0.09, 0.16);
const GRAY = rgb(0.42, 0.46, 0.52);
const HAIR = rgb(0.89, 0.91, 0.94);
const WHITE = rgb(1, 1, 1);
const BLUE_SOFT = rgb(0.78, 0.85, 1);
const PANEL = rgb(0.97, 0.98, 0.99);
const AMBER_BG = rgb(1, 0.97, 0.88);
const AMBER_LINE = rgb(0.96, 0.75, 0.3);
const AMBER_TEXT = rgb(0.47, 0.29, 0.02);
const ROSE = rgb(0.75, 0.11, 0.24);

/** For a section the test key never sends and doesn't count: no "none found" claim. */
const TEST_NO_SECTION = "Not in test data: the data provider's test mode doesn't send this section.";

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 50;
const CONTENT_W = PAGE_W - MARGIN * 2;
const BOTTOM = 72; // reserved footer band

const s = (v: unknown): string | undefined => (v === null || v === undefined || v === '' ? undefined : String(v));
const o = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const a = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** First non-empty string among the given object keys. */
const pick = (obj: Record<string, unknown>, keys: string[]): string | undefined => {
  for (const k of keys) {
    const val = s(obj[k]);
    if (val) return val;
  }
  return undefined;
};

// Helvetica (a StandardFont) can only draw WinAnsi characters; pdf-lib throws on
// anything else, which would fail the whole PDF over one character in a record.
// Keep WinAnsi as is, strip accents from the rest, and fall back to "?".
const WIN_ANSI_EXTRA = new Set([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x017d,
  0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178,
]);
export function pdfSafe(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFC')) {
    const c = ch.codePointAt(0) ?? 0x3f;
    if (c === 0x0a) out += '\n';
    else if (c === 0x09) out += ' ';
    else if ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || WIN_ANSI_EXTRA.has(c)) out += ch;
    else if (c < 0x20) continue; // other control characters
    else {
      const base = ch.normalize('NFKD').replace(/[̀-ͯ]/g, '');
      out += /^[\x20-\x7e]+$/.test(base) ? base : '?';
    }
  }
  return out;
}

export interface PdfOptions {
  /** The vehicle's photos as JPEG/PNG bytes (downloaded by the route, best-effort). */
  photos?: PdfPhoto[];
  /** How many photos the report has in total (the online report shows all). */
  photoTotal?: number;
}

export async function buildReportPdf(report: FullReport, generatedAtISO: string, opts: PdfOptions = {}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`CarVinLookup Vehicle History Report — ${report.vin}`);
  pdf.setAuthor('CarVinLookup');
  pdf.setProducer('CarVinLookup');

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let page = pdf.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H;
  let pageNo = 1;

  const specs = o(report.specs);
  const vehicleTitle = pdfSafe([s(specs.year), s(specs.make), s(specs.model), s(specs.trim)].filter(Boolean).join(' ')) || 'Vehicle report';
  const testMode = report.testMode === true;
  const rf = report.recordsFound ?? null;

  const drawFooter = (p: PDFPage, n: number) => {
    p.drawLine({ start: { x: MARGIN, y: 58 }, end: { x: PAGE_W - MARGIN, y: 58 }, thickness: 0.5, color: HAIR });
    p.drawText('Sources: NMVTIS (via an approved data provider) · insurers · salvage auctions · NHTSA.', { x: MARGIN, y: 44, size: 7, font, color: GRAY });
    p.drawText('Report data reflects records reported to these databases — not a substitute for a professional inspection.', {
      x: MARGIN,
      y: 34,
      size: 7,
      font,
      color: GRAY,
    });
    p.drawText(SITE_URL.replace(/^https?:\/\//, ''), { x: MARGIN, y: 22, size: 7, font: bold, color: BLUE });
    const pg = `Page ${n}`;
    p.drawText(pg, { x: PAGE_W - MARGIN - font.widthOfTextAtSize(pg, 7), y: 22, size: 7, font, color: GRAY });
  };

  const newPage = () => {
    drawFooter(page, pageNo);
    page = pdf.addPage([PAGE_W, PAGE_H]);
    pageNo += 1;
    y = PAGE_H - MARGIN;
  };

  const ensure = (needed: number) => {
    if (y - needed < BOTTOM) newPage();
  };

  // Word wrap; a single word wider than the line (a URL, a long code) is split.
  const wrap = (text: string, size: number, f: PDFFont, maxW: number): string[] => {
    const out: string[] = [];
    for (const rawLine of text.split('\n')) {
      const words = rawLine.split(/\s+/).filter(Boolean);
      let line = '';
      for (let w of words) {
        while (f.widthOfTextAtSize(w, size) > maxW && w.length > 1) {
          if (line) {
            out.push(line);
            line = '';
          }
          let cut = w.length - 1;
          while (cut > 1 && f.widthOfTextAtSize(w.slice(0, cut), size) > maxW) cut -= 1;
          out.push(w.slice(0, cut));
          w = w.slice(cut);
        }
        const test = line ? `${line} ${w}` : w;
        if (f.widthOfTextAtSize(test, size) > maxW && line) {
          out.push(line);
          line = w;
        } else {
          line = test;
        }
      }
      out.push(line);
    }
    return out;
  };

  const paragraph = (text: string, p: { size?: number; f?: PDFFont; color?: Color; indent?: number; gapAfter?: number } = {}) => {
    const size = p.size ?? 10;
    const f = p.f ?? font;
    const indent = p.indent ?? 0;
    const x = MARGIN + indent;
    const maxW = CONTENT_W - indent;
    for (const ln of wrap(pdfSafe(text), size, f, maxW)) {
      ensure(size + 4);
      page.drawText(ln, { x, y: y - size, size, font: f, color: p.color ?? DARK });
      y -= size + 3.5;
    }
    if (p.gapAfter) y -= p.gapAfter;
  };

  const heading = (label: string) => {
    ensure(72); // keep a heading together with its first lines
    y -= 10;
    page.drawText(pdfSafe(label), { x: MARGIN, y: y - 12, size: 12, font: bold, color: BLUE });
    y -= 17;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.5, color: HAIR });
    y -= 9;
  };

  const subheading = (label: string) => {
    ensure(30);
    y -= 3;
    page.drawText(pdfSafe(label).toUpperCase(), { x: MARGIN + 4, y: y - 7, size: 7, font: bold, color: GRAY });
    y -= 13;
  };

  // A record as a grid of LABEL / value cells (3 per row); long text full width.
  const fieldGrid = (fields: FieldRow[], indent = 4, cols = 3) => {
    const gap = 12;
    const x0 = MARGIN + indent;
    const cellW = (CONTENT_W - indent - gap * (cols - 1)) / cols;
    const shortFields = fields.filter((f) => !f.long);
    const longFields = fields.filter((f) => f.long);
    for (let i = 0; i < shortFields.length; i += cols) {
      const row = shortFields.slice(i, i + cols);
      const labels = row.map((f) => wrap(pdfSafe(f.label).toUpperCase(), 6.5, bold, cellW));
      const values = row.map((f) => wrap(pdfSafe(f.value), 9, font, cellW));
      const labelH = Math.max(...labels.map((l) => l.length)) * 8;
      const valueH = Math.max(...values.map((v) => v.length)) * 11;
      ensure(labelH + valueH + 6);
      row.forEach((_, j) => {
        const x = x0 + j * (cellW + gap);
        labels[j].forEach((ln, li) => page.drawText(ln, { x, y: y - 6.5 - li * 8, size: 6.5, font: bold, color: GRAY }));
        values[j].forEach((ln, li) => page.drawText(ln, { x, y: y - labelH - 9 - li * 11, size: 9, font, color: DARK }));
      });
      y -= labelH + valueH + 6;
    }
    for (const f of longFields) {
      ensure(24);
      page.drawText(pdfSafe(f.label).toUpperCase().slice(0, 120), { x: x0, y: y - 6.5, size: 6.5, font: bold, color: GRAY });
      y -= 9;
      paragraph(f.value, { size: 8.5, indent, gapAfter: 3 });
    }
  };

  // Flat records with few keys (title timeline, odometer readings) read best as a table.
  const asTable = (records: unknown[]): { headers: string[]; rows: string[][] } | null => {
    const objs = records.map(o);
    if (!objs.length || objs.some((r) => Object.values(r).some((v) => v !== null && typeof v === 'object'))) return null;
    const keys = [...new Set(objs.flatMap((r) => Object.keys(r).filter((k) => s(r[k]))))];
    if (!keys.length || keys.length > 4) return null;
    return { headers: keys.map(humanizeKey), rows: objs.map((r) => keys.map((k) => s(r[k]) ?? '')) };
  };

  const table = (t: { headers: string[]; rows: string[][] }, indent = 4) => {
    const x0 = MARGIN + indent;
    const colW = (CONTENT_W - indent) / t.headers.length;
    const drawRow = (cells: string[], f: PDFFont, size: number, color: Color) => {
      const lines = cells.map((c) => wrap(pdfSafe(c), size, f, colW - 8));
      const h = Math.max(...lines.map((l) => l.length)) * (size + 2.5) + 5;
      ensure(h);
      lines.forEach((ls, j) => ls.forEach((ln, li) => page.drawText(ln, { x: x0 + j * colW, y: y - size - 1 - li * (size + 2.5), size, font: f, color })));
      y -= h;
      page.drawLine({ start: { x: x0, y: y + 1.5 }, end: { x: PAGE_W - MARGIN, y: y + 1.5 }, thickness: 0.4, color: HAIR });
    };
    drawRow(t.headers.map((h) => h.toUpperCase()), bold, 6.5, GRAY);
    t.rows.forEach((r) => drawRow(r, font, 9, DARK));
    y -= 4;
  };

  // Records of one section: a table when they're simple, else one grid per record.
  const records = (list: unknown[], max: number) => {
    const shown = list.slice(0, max);
    const t = asTable(shown);
    if (t) table(t);
    else {
      if (shown.length === 1) y -= 5;
      shown.forEach((rec, i) => {
        if (shown.length > 1) subheading(`Record ${i + 1} of ${list.length}`);
        fieldGrid(recordFields(rec));
        y -= 2;
      });
    }
    if (list.length > max) paragraph(`${list.length - max} more in your online report.`, { size: 8.5, color: GRAY, indent: 4 });
  };

  // "None found", unless the provider counted records for this category.
  const empty = (count: number | undefined, one: string, many: string, fallback: string) => {
    if (count && count > 0) paragraph(missingDetailsNote(count, one, many, testMode, SUPPORT_EMAIL), { indent: 4, color: AMBER_TEXT });
    else paragraph(fallback, { color: GRAY, indent: 4 });
  };

  // ── Header band ──
  page.drawRectangle({ x: 0, y: PAGE_H - 96, width: PAGE_W, height: 96, color: DARK });
  page.drawText('CarVinLookup', { x: MARGIN, y: PAGE_H - 48, size: 22, font: bold, color: WHITE });
  page.drawText('Vehicle History Report', { x: MARGIN, y: PAGE_H - 70, size: 11, font, color: BLUE_SOFT });
  const gen = new Date(generatedAtISO);
  const genStr = `Generated ${gen.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`;
  page.drawText(genStr, { x: PAGE_W - MARGIN - font.widthOfTextAtSize(genStr, 9), y: PAGE_H - 48, size: 9, font, color: rgb(0.66, 0.72, 0.8) });

  // ── Vehicle summary ──
  y = PAGE_H - 96 - 30;
  for (const ln of wrap(vehicleTitle, 17, bold, CONTENT_W)) {
    page.drawText(ln, { x: MARGIN, y: y - 16, size: 17, font: bold, color: DARK });
    y -= 21;
  }
  y -= 5;
  page.drawText(`VIN  ${report.vin}`, { x: MARGIN, y: y - 10, size: 11, font, color: GRAY });
  y -= 22;

  // ── Test-key notice ──
  if (testMode) {
    const note =
      "Made with the data provider's test key, which sends sample data: the vehicle details and figures may not match this VIN, and records are counted but not listed. A report made with the live key lists the records themselves.";
    const lines = wrap(pdfSafe(note), 9, font, CONTENT_W - 24);
    const h = 14 + 13 + lines.length * 12.5;
    page.drawRectangle({ x: MARGIN, y: y - h, width: CONTENT_W, height: h, color: AMBER_BG, borderColor: AMBER_LINE, borderWidth: 0.8 });
    page.drawText('TEST REPORT', { x: MARGIN + 12, y: y - 17, size: 9.5, font: bold, color: AMBER_TEXT });
    lines.forEach((ln, i) => page.drawText(ln, { x: MARGIN + 12, y: y - 30 - i * 12.5, size: 9, font, color: AMBER_TEXT }));
    y -= h + 8;
  }

  // ── Vehicle details (decoded specs) ──
  const specFields: FieldRow[] = specRows(report.specs).map((r) => ({ label: r.label, value: r.value }));
  const counted = countSummary(rf);
  if (specFields.length || counted.length) {
    heading('Vehicle Details');
    if (specFields.length) fieldGrid(specFields, 4, 4);
    if (counted.length) paragraph(`Records counted for this VIN: ${counted.join('  ·  ')}`, { size: 9, color: GRAY, indent: 4 });
  }

  // ── Photos ──
  {
    const images: PDFImage[] = [];
    for (const p of opts.photos ?? []) {
      try {
        images.push(p.kind === 'png' ? await pdf.embedPng(p.bytes) : await pdf.embedJpg(p.bytes));
      } catch {
        /* a photo pdf-lib can't read is skipped */
      }
    }
    const total = Math.max(opts.photoTotal ?? 0, images.length);
    const countedPhotos = rf?.photos ?? 0;
    if (images.length) {
      heading('Photos');
      const cols = 3;
      const gap = 8;
      const cellW = (CONTENT_W - gap * (cols - 1)) / cols;
      const cellH = cellW * 0.75;
      for (let i = 0; i < images.length; i += cols) {
        ensure(cellH + gap);
        images.slice(i, i + cols).forEach((img, j) => {
          const x = MARGIN + j * (cellW + gap);
          page.drawRectangle({ x, y: y - cellH, width: cellW, height: cellH, color: PANEL });
          const scale = Math.min(cellW / img.width, cellH / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          page.drawImage(img, { x: x + (cellW - w) / 2, y: y - cellH + (cellH - h) / 2, width: w, height: h });
        });
        y -= cellH + gap;
      }
      paragraph(
        total > images.length
          ? `${total} photos on file for this VIN; ${images.length} shown here. All of them are in your online report.`
          : `${images.length === 1 ? '1 photo' : `${images.length} photos`} on file for this VIN.`,
        { size: 8.5, color: GRAY, indent: 4 },
      );
    } else if (total > 0 || countedPhotos > 0) {
      heading('Photos');
      if (testMode) empty(Math.max(countedPhotos, total), 'photo', 'photos', '');
      else if (total > 0) paragraph(`${total === 1 ? '1 photo is' : `${total} photos are`} on file for this VIN but could not be added to this PDF. View them in your online report.`, { indent: 4, color: GRAY });
      else empty(countedPhotos, 'photo', 'photos', '');
    }
  }

  // ── Risk assessment (VinCheck riskProfile) ──
  {
    const rp = o(report.riskProfile);
    if (Object.keys(rp).length) {
      heading('Risk Assessment');
      const headlineTxt = s(rp.headline);
      const tier = s(rp.tier);
      const score = s(rp.score);
      if (headlineTxt) paragraph(headlineTxt, { size: 11, f: bold, indent: 4 });
      if (tier || score) paragraph(`Risk tier: ${tier || '—'}${score ? `   ·   Score: ${score}/100` : ''}`, { indent: 4, color: GRAY });
      const summary = s(rp.summary);
      if (summary) paragraph(summary, { size: 9, indent: 4 });
      a(rp.factors).forEach((f) => {
        const ff = o(f);
        const label = s(ff.label);
        const detail = s(ff.detail);
        if (label) paragraph(`${ff.bad === true ? '!' : '•'} ${label}${detail ? ': ' + detail : ''}`, { size: 9, indent: 8, color: ff.bad === true ? ROSE : GRAY });
      });
      const est = riskEstimates(rp);
      if (est) {
        paragraph(`Estimated likelihood: ${est.rows.map((r) => `${r.label} ${r.value}`).join('   ·   ')}`, { size: 9, f: bold, indent: 4 });
        paragraph(est.note, { size: 8.5, indent: 4, color: GRAY });
      }
      const scoreNote = riskScoreNote(report.addedAuctionRecords);
      if (scoreNote) paragraph(scoreNote, { size: 8.5, indent: 4, color: GRAY });
    }
  }

  // ── Title & brand history ──
  heading('Title & Brand History');
  {
    const th = o(report.titleHistory);
    const brands = a(report.titleBrands).length ? a(report.titleBrands) : a(th.brands);
    const history = a(th.history);
    const issues = a(th.issues);
    if (brands.length) {
      brands.forEach((rec) => {
        const b = o(rec);
        const label = [s(b.brand), s(b.status) && `(${s(b.status)})`, s(b.appliedBy) && `by ${s(b.appliedBy)}`, s(b.applied) && `on ${s(b.applied)}`]
          .filter(Boolean)
          .join(' ');
        paragraph(`• ${label || recordFields(rec).map((f) => f.value).join(', ') || 'Branded title record'}`, { size: 10, f: bold, indent: 4, color: ROSE });
      });
    } else if (history.length) {
      paragraph('No title brands (salvage, junk, flood, rebuilt…) on record.', { color: GRAY, indent: 4 });
    } else {
      empty(rf?.titleRecords, 'title record', 'title records', 'No title brands or title records found.');
    }
    if (history.length) {
      subheading('Title timeline');
      records(history, 30);
    }
    if (issues.length) {
      subheading('What the brand means');
      issues.forEach((rec) => {
        const it = o(rec);
        const t = [s(it.title) || 'Title issue', s(it.state), s(it.date)].filter(Boolean).join(' · ');
        paragraph(t, { size: 9.5, f: bold, indent: 4 });
        const d = s(it.description);
        if (d) paragraph(d, { size: 8.5, indent: 4, color: GRAY, gapAfter: 3 });
      });
    }
  }

  heading('Salvage / Total Loss');
  {
    const salvage = a(report.salvageTotalLoss);
    if (salvage.length) {
      paragraph(`${salvage.length} junk / salvage / insurer total-loss record(s) on file.`, { indent: 4, f: bold, color: ROSE });
      records(salvage, 10);
    } else {
      paragraph(testMode ? TEST_NO_SECTION : 'No junk, salvage or insurer total-loss records found.', { color: GRAY, indent: 4 });
    }
  }

  heading('Accident History');
  {
    const acc = a(report.accidents);
    if (acc.length) {
      paragraph(`${acc.length} accident/damage record(s) reported.`, { indent: 4, f: bold, color: ROSE });
      records(acc, 10);
    } else {
      // Never "no damage" beside a salvage brand, salvage records or a damaged auction lot.
      const th = o(report.titleHistory);
      const damage = damageElsewhereNote({
        brands: a(report.titleBrands).length ? a(report.titleBrands) : a(th.brands),
        salvage: a(report.salvageTotalLoss),
        auctions: a(report.auctionSales),
      });
      if (rf?.accidentOrDamage) empty(rf.accidentOrDamage, 'accident/damage record', 'accident/damage records', '');
      if (damage) paragraph(damage, { indent: 4, color: AMBER_TEXT });
      else if (!rf?.accidentOrDamage) paragraph('No accident or damage records found.', { color: GRAY, indent: 4 });
    }
  }

  heading('Odometer');
  {
    const odo = a(report.odometer);
    if (odo.length) {
      const latest = odo.find((r) => /latest/i.test(s(o(r).date) || '')) || odo[0];
      const lm = s(o(latest).mileage);
      if (lm) paragraph(`Latest reported mileage: ${lm} mi`, { indent: 4, f: bold });
      paragraph(`${odo.length} odometer reading(s) on record:`, { color: GRAY, indent: 4, size: 9 });
      records(odo, 30);
    } else {
      empty(rf?.odometerReadings, 'odometer reading', 'odometer readings', 'No odometer records found.');
    }
  }

  heading('Theft Check');
  {
    const theft = o(report.theft);
    const status = s(theft.status);
    if (status) paragraph(status, { color: theft.flagged ? ROSE : GRAY, f: theft.flagged ? bold : font, indent: 4 });
    else paragraph('Theft check not available for this VIN. Run the free NICB VINCheck (nicb.org/vincheck) as an extra screen.', { color: GRAY, indent: 4 });
  }

  heading('Liens & Loans');
  {
    const liens = a(report.liensLoans);
    if (liens.length) {
      paragraph(`${liens.length} lien record(s) on file.`, { indent: 4, f: bold, color: ROSE });
      records(liens, 10);
    } else {
      paragraph(testMode ? TEST_NO_SECTION : 'No open lien records found in the checked databases.', { color: GRAY, indent: 4 });
    }
  }

  heading('Auction & Sale History');
  {
    const sales = a(report.auctionSales);
    if (sales.length) {
      paragraph(`${sales.length} sale/auction record(s) on file.`, { indent: 4, f: bold });
      records(sales, 10);
    } else {
      empty(rf?.auctionRecords, 'auction record', 'auction records', 'No auction or sale records found.');
    }
  }

  heading('Safety Recalls (NHTSA data)');
  {
    const recalls = a(report.recalls);
    if (recalls.length) {
      paragraph(`${recalls.length} recall record(s) reported by NHTSA.`, { indent: 4 });
      recalls.slice(0, 15).forEach((rec, i) => {
        const rr = o(rec);
        const label = pick(rr, ['component', 'Component', 'title', 'campaignNumber', 'nhtsaCampaignNumber', 'NHTSACampaignNumber', 'campNo']) || `Recall ${i + 1}`;
        paragraph(`• ${label}`, { size: 10, f: bold, indent: 6 });
        const used = new Set(['component', 'Component', 'title']);
        fieldGrid(recordFields(Object.fromEntries(Object.entries(rr).filter(([k]) => !used.has(k)))), 12);
      });
      if (recalls.length > 15) paragraph(`${recalls.length - 15} more in your online report.`, { size: 8.5, color: GRAY, indent: 4 });
      paragraph('Check whether a recall is still open for this VIN, free, at nhtsa.gov/recalls.', { size: 8.5, color: GRAY, indent: 4 });
    } else {
      empty(rf?.recalls, 'recall', 'recalls', 'No recall records found. Confirm open recalls free at nhtsa.gov/recalls.');
    }
  }

  {
    const mv = o(report.marketValue);
    if (report.marketValue && Object.keys(mv).length) {
      heading('Estimated Market Value');
      const cur = s(mv.currency) || 'USD';
      const fmt = (n: unknown) => {
        const v = Number(n);
        if (n === null || n === undefined || !Number.isFinite(v)) return undefined;
        try {
          return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(v);
        } catch {
          return `${v.toLocaleString('en-US')} ${cur}`;
        }
      };
      const avg = fmt(mv.average);
      const lo = fmt(mv.low);
      const hi = fmt(mv.high);
      if (avg) paragraph(`Average: ${avg}`, { indent: 4, f: bold });
      if (lo && hi) paragraph(`Range: ${lo} – ${hi}`, { color: GRAY, indent: 4 });
      if (!avg && !(lo && hi)) paragraph('Market value estimates are available for this vehicle.', { indent: 4 });
    }
  }

  // ── Everything else the provider sent (no dedicated section) ──
  for (const sec of a(report.otherSections)) {
    const so = o(sec);
    const list = a(so.records);
    if (!list.length) continue;
    heading(s(so.label) || 'Other records');
    records(list, 20);
  }

  // Summary of the official NMVTIS consumer disclaimer (not the verbatim text —
  // the full PDF is linked). Drawn BEFORE the final footer so a page break here
  // still leaves every page with its footer.
  heading('About NMVTIS Data (Summary)');
  paragraph(
    'NMVTIS holds title and brand information reported by state titling agencies, plus total-loss and salvage reports from insurers and junk and salvage yards. Some states do not yet provide complete data, so NMVTIS does not contain information on every vehicle, and it does not include detailed repair history. Significant past damage may not appear if the vehicle was never declared a total loss by an insurer or branded by a state, and states report on different schedules, so recent events may be missing. A vehicle history report is not a substitute for an independent vehicle inspection.',
    { color: GRAY, indent: 4, size: 9 },
  );
  paragraph('Full NMVTIS consumer disclaimer: https://vehiclehistory.bja.ojp.gov/sites/vehiclehist/files/media/document/CAPDisclaimer_1_0.pdf', { color: GRAY, indent: 4, size: 9 });

  // Final-page footer.
  drawFooter(page, pageNo);

  return pdf.save();
}
