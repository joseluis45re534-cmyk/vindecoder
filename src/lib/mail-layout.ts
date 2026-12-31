// The look of every email we send: the order confirmation (order-email-template.ts) and the
// follow-ups (followup-template.ts).
//
// The HTML is what Outlook, Gmail and Apple Mail all understand: tables, 600 px, every style on
// its element. The <style> blocks only add phones and dark mode, and a mail program may drop them.
// Many programs hide pictures until the reader allows them, so nothing may depend on one: the order
// email has none, and what the follow-ups' pictures show (followup-layout.ts) is also said in words.

import { SITE_ADDRESS, SITE_NAME } from '@/lib/site';

// ---------- Values ----------

/** One line without invisible characters, for names that come from elsewhere. */
export const line = (s = ''): string => s.replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, 80);

/** Every value goes through this before it becomes HTML. */
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- Styles ----------

const SANS = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
export const MONO = 'font-family:Consolas,Menlo,Monaco,monospace;';
export const INK = '#0f172a';
export const GRAY = '#475569';
export const PALE = '#526077';
export const BLUE = '#2563eb';

export const type = (size: number, height: number, color: string, weight = 400): string =>
  `${SANS}font-size:${size}px;line-height:${height}px;font-weight:${weight};color:${color};`;

// Dark mode, by class: once for programs that follow the reader's setting, once for Outlook on the web.
const DARK = [
  ['.page', 'background-color:#0b1220'],
  ['.card', 'background-color:#162032'],
  ['.box', 'background-color:#0f1829'],
  ['.edge', 'border-color:#2c3a52'],
  ['.ink', 'color:#f1f5f9'],
  ['.gray', 'color:#a9b6ca'],
  ['.blue', 'color:#93c0ff'],
];
const dark = (before = ''): string => DARK.map(([what, style]) => `${before}${what}{${style}!important}`).join('\n');

const STYLES = [
  `:root{color-scheme:light dark;supported-color-schemes:light dark}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}`,
  `@media (max-width:600px){
.around{padding:16px 0 24px!important}
.card{border-width:0!important;border-radius:0!important}
.side{padding-left:20px!important;padding-right:20px!important}
.button{width:100%!important}
.button a{display:block!important}
.label,.value{display:block!important;width:auto!important}
.label{padding-bottom:0!important;border-bottom-width:0!important}
.value{padding-top:2px!important}
}`,
  `@media (prefers-color-scheme:dark){\n${dark()}\n}`,
  `${dark('[data-ogsc] ')}\n${dark('[data-ogsb] ')}`,
]
  .map((css) => `<style>\n${css}\n</style>`)
  .join('\n');

// ---------- Building blocks ----------

export const table = (rows: string, attributes = 'width="100%"'): string =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${attributes}>${rows}</table>`;

/** One row of the page's single column. */
export const row = (padding: string, content: string, style = ''): string =>
  `<tr><td class="side" style="padding:${padding};${style}">${content}</td></tr>`;

/** A paragraph. The space above it is a margin: Outlook ignores a paragraph's padding. */
export const text = (html: string, { size = 15, top = 0, color = GRAY } = {}): string =>
  `<p class="gray" style="margin:${top}px 0 0;${type(size, Math.round(size * 1.5), color)}">${html}</p>`;

export const link = (href: string, label: string): string =>
  `<a class="blue" href="${esc(href)}" style="color:${BLUE};text-decoration:underline;">${esc(label)}</a>`;

export const section = (title: string, content: string): string =>
  row('24px 32px 0', `<h2 class="ink" style="margin:0 0 10px;${type(17, 24, INK, 700)}">${title}</h2>${content}`);

/** Label and value next to each other, on a phone below each other. */
export const facts = (list: [string, string][]): string =>
  table(
    list
      .map(([label, value], i) => {
        const line = `border-bottom:${i < list.length - 1 ? 1 : 0}px solid #e2e8f0;`;
        return (
          `<tr><td class="label gray edge" width="140" valign="top" style="padding:9px 12px 9px 0;${line}${type(15, 22, PALE)}">${label}</td>` +
          `<td class="value ink edge" valign="top" style="padding:9px 0;${line}${type(15, 22, INK, 600)}">${esc(value)}</td></tr>`
        );
      })
      .join(''),
  );

/** The big button. Outlook ignores the padding of a link, so there the cell brings it (mso-padding-alt). */
export const button = (href: string, label: string): string =>
  table(
    `<tr><td align="center" bgcolor="${BLUE}" style="background-color:${BLUE};border-radius:12px;mso-padding-alt:15px 34px;">` +
      `<a href="${esc(href)}" style="display:inline-block;padding:15px 34px;border-radius:12px;text-align:center;text-decoration:none;${type(17, 22, '#ffffff', 700)}">${esc(label)}</a>` +
      '</td></tr>',
    'class="button"',
  );

/** The gray box with the car. */
export const carBox = (vehicle: string, vin: string): string =>
  table(
    '<tr><td class="box" bgcolor="#f1f5f9" style="padding:18px 20px;background-color:#f1f5f9;border-radius:12px;">' +
      (vehicle && `<p class="ink" style="margin:0 0 4px;${type(19, 26, INK, 700)}">${esc(vehicle)}</p>`) +
      text(`VIN <span class="ink" style="${MONO}font-size:15px;color:${INK};">${esc(vin)}</span>`, { size: 14 }) +
      '</td></tr>',
  );

const a = SITE_ADDRESS;
/** Our name and postal address, which every email has to carry. */
export const COMPANY = [SITE_NAME, a.line1, a.line2, a.city, `${a.region} ${a.postalCode}`, a.country].filter(Boolean).join(', ');

/** The whole email around the rows of its white card. `inbox` is what a mailbox shows next to the subject. */
export function mailPage({ subject, inbox, card, footer, site, logo = '', styles = '' }: { subject: string; inbox: string; card: string[]; footer: string[]; site: string; logo?: string; styles?: string }): string {
  const page = [
    `<tr><td class="side" style="padding:4px 32px 18px;"><a class="ink" href="${esc(site)}" style="text-decoration:none;${type(22, 28, '#1e293b', 800)}">${logo}Car<span class="blue" style="color:${BLUE};">Vin</span>Lookup</a></td></tr>`,
    `<tr><td>${table(card.join('\n'), 'class="card edge" width="100%" bgcolor="#ffffff" style="background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;border-collapse:separate;overflow:hidden;"')}</td></tr>`,
    row('22px 32px 0', footer.map((s, i) => text(s, { size: 13, top: i && 10, color: PALE })).join('')),
  ];
  // The blanks after `inbox` keep the first lines of the mail out of the mailbox's list.
  return `<!doctype html>
<html lang="en" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<title>${esc(subject)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><style>td,p,a,h1,h2{font-family:Arial,sans-serif!important}</style><![endif]-->
${STYLES}${styles}
</head>
<body class="page" style="margin:0;padding:0;background-color:#eef2f7;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#eef2f7;">${esc(inbox)}${'&#8199;&#847; '.repeat(60)}</div>
<div role="article" aria-roledescription="email" aria-label="${esc(subject)}" lang="en">
${table(
  `<tr><td class="around" align="center" style="padding:28px 12px 36px;">
<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
${table(page.join('\n'), 'width="100%" align="center" style="max-width:600px;margin:0 auto;"')}
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>`,
  'class="page" width="100%" bgcolor="#eef2f7" style="background-color:#eef2f7;"',
)}
</div>
</body>
</html>`;
}
