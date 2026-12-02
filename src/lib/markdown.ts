// Small, safe Markdown -> HTML renderer for our own blog posts (the content
// pipeline writes GitHub-flavored Markdown into posts.body).
//
// Safety: post bodies are AI-drafted, so nothing is trusted. All text is
// HTML-escaped (raw HTML in the Markdown is shown as text, never rendered), and
// links are kept only for http(s), mailto, site-relative ("/…") and in-page
// ("#…") targets. Images render only when a line holds just one of our own
// stored illustrations (/blog-img/…, see blog-images.ts) — as a <figure>;
// any other image keeps its alt text only.
//
// Supports what the pipeline produces: ## / ### headings (with ids for the table
// of contents), paragraphs, bold / italic / inline code, links, - / * / + and
// 1. lists, > quotes, --- rules, ``` code fences and GFM pipe tables.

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

const IMAGE_MD = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
const plain = (s: string) =>
  s.replace(IMAGE_MD, '').replace(/[*_`]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim();

/** A line that is exactly one of our illustrations → its figure HTML; otherwise null. */
function figure(line: string): string | null {
  const m = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(line);
  if (!m || !isBlogImageUrl(m[2])) return null;
  return `<figure class="post-figure"><img src="${esc(m[2])}" alt="${esc(m[1])}" width="${IMAGE_WIDTH}" height="${IMAGE_HEIGHT}" loading="lazy" decoding="async" /><figcaption>AI-generated illustration</figcaption></figure>`;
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
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

export function renderMarkdown(md: string): { html: string; headings: Heading[] } {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  const headings: Heading[] = [];
  const used = new Map<string, number>();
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
      const level = Math.min(6, Math.max(2, h[1].length));
      const base = slugify(h[2]);
      const n = used.get(base) ?? 0;
      used.set(base, n + 1);
      const id = n ? `${base}-${n + 1}` : base;
      if (level <= 3) headings.push({ id, text: plain(h[2]), level });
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
        `<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows
          .map((r) => `<tr>${head.map((_, k) => `<td>${inline(r[k] ?? '')}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`,
      );
      continue;
    }

    // Blockquote (consecutive "> " lines).
    if (t.startsWith('>')) {
      flushPara();
      const q: string[] = [];
      for (; i < lines.length && lines[i].trim().startsWith('>'); i++) q.push(lines[i].trim().replace(/^>\s?/, ''));
      i--;
      out.push(`<blockquote><p>${inline(q.join(' '))}</p></blockquote>`);
      continue;
    }

    // Lists (one level; continuation lines join the previous item).
    const ul = /^[-*+]\s+(.*)$/.exec(t);
    const ol = /^\d+[.)]\s+(.*)$/.exec(t);
    if (ul || ol) {
      flushPara();
      const ordered = !!ol;
      const items: string[] = [];
      for (; i < lines.length; i++) {
        const lt = lines[i].trim();
        const m = ordered ? /^\d+[.)]\s+(.*)$/.exec(lt) : /^[-*+]\s+(.*)$/.exec(lt);
        if (m) items.push(m[1]);
        else if (lt && items.length && /^\s+/.test(lines[i])) items[items.length - 1] += ` ${lt}`;
        else break;
      }
      i--;
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>${items.map((it) => `<li>${inline(it)}</li>`).join('')}</${tag}>`);
      continue;
    }

    para.push(t);
  }
  flushPara();
  return { html: out.join('\n'), headings };
}

/** Rough reading time at ~220 words per minute (minimum 1). */
export function readingMinutes(md: string): number {
  return Math.max(1, Math.round(md.replace(IMAGE_MD, '').trim().split(/\s+/).filter(Boolean).length / 220));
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
