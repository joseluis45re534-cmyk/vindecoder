// Small, safe Markdown -> HTML renderer for our own blog posts (the content
// pipeline writes GitHub-flavored Markdown into posts.body).
//
// Safety: post bodies are AI-drafted, so nothing is trusted. All text is
// HTML-escaped (raw HTML in the Markdown is shown as text, never rendered), and
// links are kept only for http(s), mailto, site-relative ("/…") and in-page
// ("#…") targets. Images render only when a line holds just one of our own
// stored illustrations (/blog-img/…, see blog-images.ts) — as a <figure>;
// any other image keeps its alt text only. A drawing is captioned as AI-made
// unless the line carries its own caption, for the charts and diagrams we make
// by hand: ![alt](/blog-img/x.webp "Chart: … Source: …").
//
// Supports what the pipeline produces: ## / ### headings (with ids for the table
// of contents), paragraphs, bold / italic / inline code, links, nested - / * / +
// and 1. lists, "- [ ]" checklists (real checkboxes), > quotes, callouts (a quote
// that opens with a bold label: "> **Tip:** …"), --- rules, ``` code fences and
// GFM pipe tables.

import { IMAGE_HEIGHT, IMAGE_WIDTH, isBlogImageUrl } from '@/lib/blog-images';

export interface Heading {
  id: string;
  text: string;
  level: number;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function safeHref(url: string): string | null {
  const u = url.trim();
  if (/^https?:\/\//i.test(u) || /^mailto:/i.test(u)) return u;
  if (u.startsWith('/') && !u.startsWith('//')) return u;
  if (u.startsWith('#')) return u;
  return null;
}

/** Inline Markdown on one line of text. Escapes first, then applies a small set of patterns. */
function inline(src: string): string {
  // Pull out code spans first so their contents are never formatted.
  const codes: string[] = [];
  let s = src.replace(/`([^`]+)`/g, (_, c: string) => `\u0000${codes.push(c) - 1}\u0000`);
  // Links and images need the raw URL, so handle them before escaping the rest.
  const links: string[] = [];
  s = s.replace(/(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, bang: string, text: string, url: string) => {
    if (bang) return text; // images: keep the alt text only
    const href = safeHref(url);
    if (!href) return text;
    const external = /^https?:\/\//i.test(href) && !/^https?:\/\/(www\.)?carvinlookup\.us/i.test(href);
    const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `\u0001${links.push(`<a href="${esc(href)}"${attrs}>${inlineText(text)}</a>`) - 1}\u0001`;
  });
  s = inlineText(s);
  s = s.replace(/\u0001(\d+)\u0001/g, (_, i: string) => links[Number(i)]);
  return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => `<code>${esc(codes[Number(i)])}</code>`);
}

/** Escape + emphasis (no links). */
function inlineText(src: string): string {
  return esc(src)
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
    .replace(/__(?=\S)([\s\S]*?\S)__/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*(?=\S)([^*]*?\S)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/(^|[^_\w])_(?=\S)([^_]*?\S)_(?!\w)/g, '$1<em>$2</em>');
}

const IMAGE_MD = /!\[([^\]]*)\]\([^)\s]+(?:\s+"[^"]*")?\)/g;
const plain = (s: string) =>
  s.replace(IMAGE_MD, '').replace(/[*_`]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim();

/** A line that is exactly one of our illustrations → its figure HTML; otherwise null. */
function figure(line: string): string | null {
  const m = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/.exec(line);
  if (!m || !isBlogImageUrl(m[2])) return null;
  const caption = m[3]?.trim() || 'AI-generated illustration';
  return `<figure class="post-figure"><img src="${esc(m[2])}" alt="${esc(m[1])}" width="${IMAGE_WIDTH}" height="${IMAGE_HEIGHT}" loading="lazy" decoding="async" /><figcaption>${esc(caption)}</figcaption></figure>`;
}

function slugify(s: string): string {
  return (
    plain(s)
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'section'
  );
}

const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/(?<!\\)\|$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.replace(/\\\|/g, '|').trim());

// "> **Watch out:** …" -> a colored box. Unknown labels get the neutral one.
const CALLOUTS: [RegExp, string][] = [
  [/^quick answer/i, 'answer'],
  [/^(?:watch out|warning|caution|careful|stop|red flag)/i, 'warn'],
  [/^(?:tip|good to know|shortcut)/i, 'tip'],
  [/^ask/i, 'ask'],
  [/^example/i, 'example'],
];

/** One list item: marker at the start of the line, after optional indentation. */
const ITEM = /^(\s*)(?:[-*+]|(\d{1,3})[.)])(\s+)(.*)$/;
const indentOf = (line: string) => /^\s*/.exec(line)![0].length;

interface Context {
  headings: Heading[];
  used: Map<string, number>;
}

/** Markdown lines -> one HTML string per block. `ctx` is null inside lists and quotes (no headings there). */
function blocks(lines: string[], ctx: Context | null): string[] {
  const out: string[] = [];
  let para: string[] = [];

  const flushPara = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`);
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();

    if (!t) {
      flushPara();
      continue;
    }

    // Fenced code block.
    if (t.startsWith('```')) {
      flushPara();
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith('```'); i++) code.push(lines[i]);
      out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
      continue;
    }

    // Heading. The page renders the title as the only H1, so "#" becomes H2.
    const h = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(t);
    if (h) {
      flushPara();
      if (!ctx) {
        out.push(`<p><strong>${inline(h[2])}</strong></p>`);
        continue;
      }
      const level = Math.min(6, Math.max(2, h[1].length));
      const base = slugify(h[2]);
      const n = ctx.used.get(base) ?? 0;
      ctx.used.set(base, n + 1);
      const id = n ? `${base}-${n + 1}` : base;
      if (level <= 3) ctx.headings.push({ id, text: plain(h[2]), level });
      out.push(`<h${level} id="${id}">${inline(h[2])}</h${level}>`);
      continue;
    }

    // One of our illustrations on its own line.
    const fig = figure(t);
    if (fig) {
      flushPara();
      out.push(fig);
      continue;
    }

    // Horizontal rule.
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) {
      flushPara();
      out.push('<hr />');
      continue;
    }

    // GFM table: a header row followed by a |---|---| separator row.
    if (t.includes('|') && i + 1 < lines.length && /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1].trim())) {
      flushPara();
      const head = splitRow(t);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i].trim().includes('|'); i++) rows.push(splitRow(lines[i]));
      i--;
      out.push(
        `<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows
          .map((r) => `<tr>${head.map((_, k) => `<td>${inline(r[k] ?? '')}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`,
      );
      continue;
    }

    // Blockquote or callout (consecutive "> " lines).
    if (t.startsWith('>')) {
      flushPara();
      const q: string[] = [];
      for (; i < lines.length && lines[i].trim().startsWith('>'); i++) q.push(lines[i].trim().replace(/^>\s?/, ''));
      i--;
      const label = /^\*\*([^*]{2,60}?):?\*\*/.exec(q.find((l) => l.trim()) || '')?.[1];
      const kind = label && (CALLOUTS.find(([re]) => re.test(label))?.[1] || 'note');
      const inner = blocks(q, null).join('');
      out.push(kind ? `<aside class="callout callout-${kind}">${inner}</aside>` : `<blockquote>${inner}</blockquote>`);
      continue;
    }

    // List: indented lines belong to the item above them; blank lines may separate items.
    const first = ITEM.exec(line);
    if (first) {
      flushPara();
      const base = first[1].length;
      const ordered = first[2] !== undefined;
      const items: string[][] = [];
      let content = 0; // where the current item's own text starts
      for (; i < lines.length; i++) {
        const l = lines[i];
        if (!l.trim()) {
          const next = lines.slice(i + 1).find((x) => x.trim());
          const m = next === undefined ? null : ITEM.exec(next);
          const goesOn = next !== undefined && (indentOf(next) > base + 1 || (m && m[1].length >= base && (m[2] !== undefined) === ordered));
          if (!goesOn) break;
          items[items.length - 1].push('');
          continue;
        }
        const m = ITEM.exec(l);
        if (m && m[1].length <= base + 1) {
          if ((m[2] !== undefined) !== ordered || m[1].length < base) break;
          content = l.length - m[4].length;
          items.push([m[4]]);
        } else if (indentOf(l) > base) {
          items[items.length - 1].push(l.slice(Math.min(content, indentOf(l))));
        } else break;
      }
      i--;
      const tasks = !ordered && items.every((it) => /^\[[ xX]\]\s/.test(it[0]));
      const html = items.map((it) => {
        if (tasks) it[0] = it[0].replace(/^\[[ xX]\]\s+/, '');
        const inner = blocks(it, null);
        // A single paragraph needs no <p>; a nested list follows the text directly.
        if (inner.filter((b) => b.startsWith('<p>')).length === 1) inner[0] = inner[0].replace(/^<p>([\s\S]*)<\/p>$/, '$1');
        return tasks ? `<li><label><input type="checkbox" /><span>${inner.join('')}</span></label></li>` : `<li>${inner.join('')}</li>`;
      });
      const start = ordered && Number(first[2]) !== 1 ? ` start="${Number(first[2])}"` : '';
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}${tasks ? ' class="task-list"' : ''}${start}>${html.join('')}</${tag}>`);
      continue;
    }

    para.push(t);
  }
  flushPara();
  return out;
}

/**
 * Links to our own posts that are not live yet become plain text. A scheduled
 * post is a 404 until its time, so an overview article can link its whole group
 * from the start and each link appears on the day that post goes live.
 */
export function linkLivePosts(md: string, isLive: (slug: string) => boolean): string {
  return md.replace(/(?<!!)\[([^\]]*)\]\(\/blog\/([^)\s#?/]+)[^)\s]*\)/g, (link, text: string, slug: string) => (isLive(slug) ? link : text));
}

/** `parts` holds one string per block, for pages that put something of their own between two of them. */
export function renderMarkdown(md: string): { html: string; parts: string[]; headings: Heading[] } {
  const ctx: Context = { headings: [], used: new Map() };
  const parts = blocks(md.replace(/\r\n?/g, '\n').split('\n'), ctx);
  return { html: parts.join('\n'), parts, headings: ctx.headings };
}

/** The questions and plain-text answers (### under the given ## heading) of an article, for FAQPage data. */
export function faqItems(md: string, faqHeading: string): { q: string; a: string }[] {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const from = lines.findIndex((l) => l.trim().toLowerCase() === `## ${faqHeading}`.toLowerCase());
  if (from < 0) return [];
  const out: { q: string; a: string }[] = [];
  for (const l of lines.slice(from + 1)) {
    const t = l.trim();
    if (/^#{1,2}\s/.test(t)) break;
    if (/^###\s/.test(t)) out.push({ q: plain(t.replace(/^#+\s+/, '')), a: '' });
    else if (t && out.length && !/^!\[/.test(t)) out[out.length - 1].a += ` ${plain(t.replace(/^(?:>\s?|[-*+]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+)/, ''))}`;
  }
  return out.map((x) => ({ q: x.q, a: x.a.trim() })).filter((x) => x.q && x.a);
}

/** Reading time from the number of spaces in the Markdown (D1 can count those), at ~220 words per minute. */
export function minutesToRead(spaces: number): number {
  return Math.max(1, Math.round(spaces / 220));
}

/** Plain-text excerpt of the first paragraph, for cards and fallbacks. */
export function excerpt(md: string, max = 180): string {
  const firstPara =
    md
      .replace(/\r\n?/g, '\n')
      .split(/\n\s*\n/)
      .map((b) => b.trim())
      .find((b) => b && !/^(#|```|\||>|[-*+]\s|\d+[.)]\s|!\[)/.test(b)) || '';
  const text = plain(firstPara).replace(/\s+/g, ' ');
  return text.length > max ? `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : text;
}
