"""Builds src/lib/pdf/assets.ts: the fonts, icons and drawings embedded in the report PDF.

The PDF is made on Cloudflare's edge, where computing time is short, so everything heavy
happens here once instead of on every download: each font is cut down to the characters a
PDF "WinAnsi" font can show, fixed at one weight, stripped of hinting and compressed; its
widths and kerning are measured; the icons are turned into PDF drawing commands.

Run it only to change a font, weight, icon or drawing:

    pip install fonttools brotli
    python scripts/build-pdf-assets.py JAKARTA GROTESK GEISTMONO

The three arguments are the variable Latin fonts the site itself uses, from src/app/fonts:
plus-jakarta-sans-latin.woff2, space-grotesk-latin.woff2 and geist-mono-latin.woff2, all
under the SIL Open Font License 1.1 (OFL.txt in that folder).
Icons come from lucide-react in node_modules (ISC license).
"""

import base64
import io
import re
import sys
import zlib
from pathlib import Path

from fontTools import subset
from fontTools.pens.recordingPen import RecordingPen
from fontTools.svgLib.path.parser import parse_path
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "lib" / "pdf" / "assets.ts"
LUCIDE = ROOT / "node_modules" / "lucide-react" / "dist" / "esm" / "icons"

# WinAnsi characters the site's Latin fonts don't have: pdfSafe() in src/lib/pdf/writer.ts
# writes them without their accent, so a change here needs the same change in its HIGH list.
NOT_IN_FONTS = "ƒ†‡‰ŠŽšžŸ"

# name in the code -> (file index, weight, PostScript name, characters, use as text font)
WIN_ANSI = [b for b in range(0x20, 0x100)]
VIN_CHARS = " -/0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
FONTS = {
    "regular": (0, 400, "PlusJakartaSans-Regular", None, True),
    "semibold": (0, 600, "PlusJakartaSans-SemiBold", None, True),
    "bold": (0, 700, "PlusJakartaSans-Bold", None, True),
    "display": (1, 700, "SpaceGrotesk-Bold", None, False),
    "mono": (2, 500, "GeistMono-Medium", VIN_CHARS, False),
}

# Jakarta's own word space (0.17 of the size) suits large screen text; small print needs more.
TEXT_SPACE = 220

ICONS = [
    "activity", "award", "badge-check", "badge-dollar-sign", "bell", "book-open", "camera", "car",
    "clipboard-check", "database", "file-text", "gauge", "gavel", "history", "info", "list-checks",
    "list-plus", "shield-alert", "shield-check", "tag", "triangle-alert", "users", "wrench",
]

# Our own drawing: a car seen from above, facing right, in a 200 x 92 box.
CAR = {
    "body": "M17 15 C8 18 4 28 4 46 C4 64 8 74 17 77 C32 82 62 83 97 83 C131 83 160 82 175 78.5 "
            "C190 74 196 62 196 46 C196 30 190 18 175 13.5 C160 10 131 9 97 9 C62 9 32 10 17 15 Z",
    "glass": "M117 25.5 C122 38 122 54 117 66.5 L139 74.5 C148 57 148 35 139 17.5 Z "
             "M57 27 C53.5 39 53.5 53 57 65 L40 71.5 C33 55 33 37 40 20.5 Z "
             "M47 16.5 L61 22.5 L113 21.5 L133 15.2 C110 12.6 72 12.6 47 16.5 Z "
             "M47 75.5 L61 69.5 L113 70.5 L133 76.8 C110 79.4 72 79.4 47 75.5 Z",
    "lines": "M146 21 C164 22 178 26 187 33 M146 71 C164 70 178 66 187 59 M87 12.8 L87 22 M87 79.2 L87 70 "
             "M30 22 C25 36 25 56 30 70",
    "lights": "M178.5 17.5 C187 20.5 191.5 27 193 33.5 L187.5 31 C185 26.5 182 23 177 20.5 Z "
              "M178.5 74.5 C187 71.5 191.5 65 193 58.5 L187.5 61 C185 65.5 182 69 177 71.5 Z "
              "M13 19.5 C9.5 22.5 7.6 27 6.8 32 L10.6 32 C11.6 27.5 13.4 24.4 16.4 22 Z "
              "M13 72.5 C9.5 69.5 7.6 65 6.8 60 L10.6 60 C11.6 64.5 13.4 67.6 16.4 70 Z",
    "mirrors": "M127 10 C126 5 130 2.6 134.5 3.4 C136 6 135.4 8.8 133.6 10.4 Z "
               "M127 82 C126 87 130 89.4 134.5 88.6 C136 86 135.4 83.2 133.6 81.6 Z",
}

# The logo's shield and check mark (public/logo-lockup.svg), in its 64 x 64 box.
LOGO = {
    "shield": "M16 10 H48 Q52 10 52 14 V32 Q52 46 32 57 Q12 46 12 32 V14 Q12 10 16 10 Z",
    "check": "M22 32 L30 39 L43 24",
}


def num(v):
    s = f"{round(v, 2):.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def pdf_path(d):
    """SVG path data -> PDF path operators (arcs and quadratics become cubic curves)."""
    pen = RecordingPen()
    parse_path(d, pen)
    out, cur = [], (0, 0)
    for op, args in pen.value:
        if op == "moveTo":
            cur = args[0]
            out.append(f"{num(cur[0])} {num(cur[1])} m")
        elif op == "lineTo":
            cur = args[0]
            out.append(f"{num(cur[0])} {num(cur[1])} l")
        elif op == "curveTo":
            assert len(args) == 3
            out.append(" ".join(num(c) for p in args for c in p) + " c")
            cur = args[2]
        elif op == "qCurveTo":
            assert len(args) == 2
            q, end = args
            c1 = tuple(a + (b - a) * 2 / 3 for a, b in zip(cur, q))
            c2 = tuple(a + (b - a) * 2 / 3 for a, b in zip(end, q))
            out.append(" ".join(num(c) for p in (c1, c2, end) for c in p) + " c")
            cur = end
        elif op == "closePath":
            out.append("h")
    return " ".join(out)


def icon_path(name):
    """One lucide icon (24 x 24 box, 2-wide strokes) as PDF path operators."""
    src = (LUCIDE / f"{name}.js").read_text(encoding="utf-8")
    nodes = re.search(r"__iconNode = (\[.*?\]);\nconst ", src, re.S).group(1)
    out = []
    for tag, attrs in re.findall(r'\[\s*"(\w+)",\s*\{(.*?)\}\s*\]', nodes, re.S):
        a = dict(re.findall(r'(\w+):\s*"([^"]*)"', attrs))
        f = {k: float(v) for k, v in a.items() if re.fullmatch(r"-?[\d.]+", v)}
        if tag == "path":
            d = a["d"]
        elif tag in ("circle", "ellipse"):
            rx, ry = f.get("rx", f.get("r")), f.get("ry", f.get("r"))
            cx, cy = f["cx"], f["cy"]
            d = f"M{cx - rx} {cy} A{rx} {ry} 0 1 1 {cx + rx} {cy} A{rx} {ry} 0 1 1 {cx - rx} {cy} Z"
        elif tag == "line":
            d = f"M{f['x1']} {f['y1']} L{f['x2']} {f['y2']}"
        elif tag == "rect":
            x, y, w, h = f.get("x", 0), f.get("y", 0), f["width"], f["height"]
            r = f.get("rx", f.get("ry", 0))
            d = (f"M{x + r} {y} H{x + w - r} A{r} {r} 0 0 1 {x + w} {y + r} V{y + h - r} A{r} {r} 0 0 1 {x + w - r} {y + h} "
                 f"H{x + r} A{r} {r} 0 0 1 {x} {y + h - r} V{y + r} A{r} {r} 0 0 1 {x + r} {y} Z")
        else:
            raise SystemExit(f"{name}: no rule for <{tag}>")
        out.append(pdf_path(d))
    assert out, name
    return " ".join(out)


def kerning_of(font, chars):
    """Pair adjustments between `chars`, read from the font's own GPOS table."""
    cmap = font.getBestCmap()
    glyph = {c: cmap[ord(c)] for c in chars}
    pairs = {}
    gpos = font["GPOS"].table
    wanted = {i for r in gpos.FeatureList.FeatureRecord if r.FeatureTag == "kern" for i in r.Feature.LookupListIndex}
    for i in sorted(wanted):
        lookup = gpos.LookupList.Lookup[i]
        done = set()  # within one lookup only the first matching subtable counts
        for st in lookup.SubTable:
            if isinstance(st, otTables.ExtensionPos):
                st = st.ExtSubTable
            if not isinstance(st, otTables.PairPos):
                continue
            cover = set(st.Coverage.glyphs)
            for a, ga in glyph.items():
                if ga not in cover:
                    continue
                if st.Format == 1:
                    recs = {p.SecondGlyph: p for p in st.PairSet[st.Coverage.glyphs.index(ga)].PairValueRecord}
                for b, gb in glyph.items():
                    if (a, b) in done:
                        continue
                    if st.Format == 1:
                        if gb not in recs:
                            continue
                        v = recs[gb].Value1
                    else:
                        c1, c2 = st.ClassDef1.classDefs.get(ga, 0), st.ClassDef2.classDefs.get(gb, 0)
                        v = st.Class1Record[c1].Class2Record[c2].Value1
                    done.add((a, b))
                    adj = getattr(v, "XAdvance", 0) if v else 0
                    if adj:
                        pairs[a, b] = pairs.get((a, b), 0) + adj
    return pairs


def pack_kerning(pairs, chars):
    """Letters that kern alike share a class: two class strings and one small table."""
    val = lambda a, b: max(-127, min(127, round(pairs.get((a, b), 0))))
    rows, cols, left, right = [], [], "", ""
    for a in chars:
        row = tuple(val(a, b) for b in chars)
        if row not in rows:
            rows.append(row)
        left += chr(48 + rows.index(row))
    for j, _ in enumerate(chars):
        col = tuple(r[j] for r in rows)
        if col not in cols:
            cols.append(col)
        right += chr(48 + cols.index(col))
    table = bytes((cols[j][i] + 256) % 256 for i in range(len(rows)) for j in range(len(cols)))
    return left, right, len(cols), base64.b64encode(table).decode()


def build_font(path, weight, ps_name, only, text):
    # recalcTimestamp=False: the same fonts give the same file, whenever this runs.
    font = instancer.instantiateVariableFont(TTFont(path, recalcTimestamp=False), {"wght": weight})
    cmap = font.getBestCmap()
    if text:
        # Digits of one width line up in the report's tables.
        gsub = font["GSUB"].table
        swap = {}
        for r in gsub.FeatureList.FeatureRecord:
            if r.FeatureTag == "tnum":
                for i in r.Feature.LookupListIndex:
                    for st in gsub.LookupList.Lookup[i].SubTable:
                        swap.update(getattr(getattr(st, "ExtSubTable", st), "mapping", {}))
        for t in font["cmap"].tables:
            for c in range(0x30, 0x3A):
                if c in t.cmap:
                    t.cmap[c] = swap.get(t.cmap[c], t.cmap[c])
        cmap = font.getBestCmap()

    codes = {}
    for b in WIN_ANSI:
        ch = bytes([b]).decode("cp1252", errors="ignore") or None
        if b == 0xAD:
            ch = "-"
        if ch and (only is None or ch in only) and ord(ch) in cmap:
            codes[b] = ord(ch)
    if only is None:
        shown = {chr(u) for u in codes.values()}
        lacking = {c for b in range(0x80, 0x100) for c in bytes([b]).decode("cp1252", errors="ignore") if c not in shown and c != "\xad"}
        assert lacking == set(NOT_IN_FONTS), f"{ps_name} lacks {sorted(lacking)}: update NOT_IN_FONTS and HIGH"
    kern_chars = [chr(c) for c in range(0x20, 0x7F) if (only is None or chr(c) in only) and c in cmap]
    left, right, ncols, table = pack_kerning(kerning_of(font, kern_chars), kern_chars) if only is None else ("", "", 0, "")

    opt = subset.Options()
    opt.layout_features = []
    opt.hinting = False
    opt.notdef_outline = True
    opt.glyph_names = False
    opt.drop_tables += ["OS/2", "name", "post", "gasp", "STAT", "GDEF", "GPOS", "GSUB"]
    sub = subset.Subsetter(opt)
    sub.populate(unicodes=set(codes.values()))
    sub.subset(font)
    font["cmap"].tables = [t for t in font["cmap"].tables if (t.platformID, t.platEncID) == (3, 1)]
    assert font["cmap"].tables, "no Windows Unicode character map"

    upm = font["head"].unitsPerEm
    assert upm == 1000
    best = font.getBestCmap()
    hmtx = font["hmtx"]
    missing = hmtx[".notdef"][0]
    if text:
        hmtx[best[0x20]] = (TEXT_SPACE, 0)
    widths = [hmtx[best[codes[b]]][0] if b in codes else missing for b in WIN_ANSI]
    head, hhea = font["head"], font["hhea"]
    meta = dict(asc=hhea.ascent, desc=hhea.descent, bbox=[head.xMin, head.yMin, head.xMax, head.yMax])
    font.flavor = None  # a plain TrueType file, not the .woff2 it was read from
    buf = io.BytesIO()
    font.save(buf)
    raw = buf.getvalue()
    packed = zlib.compress(raw, 9)
    print(f"  {ps_name}: {len(codes)} characters, {len(raw)} bytes, {len(packed)} compressed, kerning {len(left) and len(set(left))}x{ncols}")
    return dict(name=ps_name, widths=widths, size=len(raw), data=base64.b64encode(packed).decode(), kl=left, kr=right, kn=ncols, kt=table, **meta)


def cap_height(path, weight):
    font = instancer.instantiateVariableFont(TTFont(path), {"wght": weight})
    return font["OS/2"].sCapHeight


def main(files):
    lines = [
        "// Generated by scripts/build-pdf-assets.py. Don't edit by hand: change the script and run it.",
        "//",
        "// Fonts: cut-down, single-weight copies of Plus Jakarta Sans (Copyright 2020 The Plus Jakarta",
        "// Sans Project Authors), Space Grotesk (Copyright 2020 The Space Grotesk Project Authors) and",
        "// Geist Mono (Copyright 2024 The Geist Project Authors), under the SIL Open Font License 1.1",
        "// (https://openfontlicense.org). Icons: lucide (https://lucide.dev), ISC License.",
        "",
        "export interface PdfFontData {",
        "  /** PostScript name. */ name: string;",
        "  /** Advance widths of the WinAnsi codes 32-255, per 1000. */ widths: number[];",
        "  asc: number; desc: number; cap: number; bbox: number[]; stem: number;",
        "  /** Size of the unpacked font file. */ size: number;",
        "  /** The TrueType file, zlib-compressed, base64. */ data: string;",
        "  /** Kerning: class of each character from space on (left, right side), columns, signed bytes. */",
        "  kl: string; kr: string; kn: number; kt: string;",
        "}",
        "",
        "export const FONTS = {",
    ]
    for key, (idx, weight, ps, only, text) in FONTS.items():
        f = build_font(files[idx], weight, ps, only, text)
        cap = cap_height(files[idx], weight)
        stem = {400: 80, 500: 95, 600: 120, 700: 140}[weight]
        esc = lambda s: s.replace("\\", "\\\\").replace("'", "\\'")
        lines.append(f"  {key}: {{")
        lines.append(f"    name: '{f['name']}', asc: {f['asc']}, desc: {f['desc']}, cap: {cap}, stem: {stem}, bbox: {f['bbox']}, size: {f['size']},")
        lines.append(f"    widths: [{','.join(map(str, f['widths']))}],")
        lines.append(f"    kl: '{esc(f['kl'])}',")
        lines.append(f"    kr: '{esc(f['kr'])}', kn: {f['kn']},")
        lines.append(f"    kt: '{f['kt']}',")
        lines.append(f"    data: '{f['data']}',")
        lines.append("  },")
    lines += ["} satisfies Record<string, PdfFontData>;", "", "export type FontName = keyof typeof FONTS;", ""]

    lines += ["/** Icon outlines as PDF path commands, in a 24 x 24 box with y pointing down. */", "export const ICONS = {"]
    lines += [f"  '{n}': '{icon_path(n)}'," for n in ICONS]
    lines += ["} as const;", "", "export type IconName = keyof typeof ICONS;", ""]

    lines += ["/** A car seen from above, facing right, in a 200 x 92 box (same path format). */", "export const CAR = {"]
    lines += [f"  {k}: '{pdf_path(d)}'," for k, d in CAR.items()]
    lines += ["} as const;", "", "/** The logo's shield and check mark, in a 64 x 64 box (same path format). */", "export const LOGO = {"]
    lines += [f"  {k}: '{pdf_path(d)}'," for k, d in LOGO.items()]
    lines += ["} as const;", ""]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(lines), encoding="utf-8", newline="\n")
    print(f"{OUT.relative_to(ROOT)}: {OUT.stat().st_size} bytes")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    main(sys.argv[1:])
