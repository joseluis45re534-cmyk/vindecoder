// What only the follow-up emails look like (their texts: followup-template.ts; what they share with
// the order email: mail-layout.ts).
//
// The moving pictures are GIFs, drawn by scripts/build-mail-pictures.mjs: Gmail and Outlook remove
// every other kind of movement. They play three times and stop. One file is the same for everybody, so
// it can't tell us who opened an email: never add an id to its address. Without pictures an email
// still says everything, and `alt` stands in the dark band.

import { BLUE, esc, GRAY, INK, MONO, PALE, table, text, type } from '@/lib/mail-layout';

export type Picture = 'damage' | 'records' | 'recalls' | 'locked' | 'checkout' | 'questions' | 'clock';
export type Sign = 'title' | 'odometer' | 'theft' | 'auction';

const ALT: Record<Picture, string> = {
  damage: 'Damage on record',
  records: 'Records on file',
  recalls: 'Recalls for this model year',
  locked: 'Not in the free preview',
  checkout: 'Preview done, payment open',
  questions: 'Questions for the seller',
  clock: 'Your discount ends soon',
};

// The dark colors have the same order of rules as in mail-layout.ts. The button's glow is only for
// Apple Mail and a few others, and has its own block: Gmail drops a block it doesn't understand.
const DARK = [
  ['.tile', 'background-color:#0f1829'],
  ['.hot', 'background-color:#3a2410'],
  ['.hot .ink', 'color:#fdba74'],
  ['.offer', 'background-color:#0c2a24'],
  ['.offer', 'border-color:#10b981'],
];
const dark = (before = ''): string => DARK.map(([what, style]) => `${before}${what}{${style}!important}`).join('\n');
export const FOLLOWUP_STYLES = [
  '@media (max-width:600px){\n.cell{width:50%!important}\n.title{font-size:24px!important;line-height:30px!important}\n}',
  `@media (prefers-color-scheme:dark){\n${dark()}\n}`,
  `${dark('[data-ogsc] ')}\n${dark('[data-ogsb] ')}`,
  '@media (prefers-reduced-motion:no-preference){\n@keyframes glow{0%{box-shadow:0 0 0 0 rgba(37,99,235,.45)}70%,100%{box-shadow:0 0 0 14px rgba(37,99,235,0)}}\n.glow{animation:glow 1.8s ease-out 6}\n}',
]
  .map((css) => `\n<style>\n${css}\n</style>`)
  .join('');

/** The shield in front of our name. */
export const logo = (site: string): string =>
  `<img src="${esc(site)}/mail/logo.png" width="28" height="31" alt="" style="width:28px;height:31px;border:0;vertical-align:middle;margin-right:7px;">`;

/** The moving picture across the top of the card. Readers who switched movement off get it standing still. */
export const picture = (site: string, name: Picture): string => {
  const src = `${esc(site)}/mail/${name}`;
  return (
    `<tr><td align="center" bgcolor="#0b1437" style="background-color:#0b1437;padding:0;font-size:0;line-height:0;">` +
    `<picture><source media="(prefers-reduced-motion:reduce)" srcset="${src}.png">` +
    `<img src="${src}.gif" width="598" alt="${ALT[name]}" style="display:block;width:100%;max-width:600px;height:auto;border:0;${type(20, 60, '#ffffff', 700)}"></picture></td></tr>`
  );
};

/** The car's name and VIN, above its numbers. */
export const carHead = (vehicle: string, vin: string): string =>
  table(
    `<tr><td class="box" bgcolor="#eff6ff" style="padding:16px 20px;background-color:#eff6ff;border-radius:14px;border-left:5px solid ${BLUE};">` +
      `<p class="ink" style="margin:0 0 2px;${type(19, 26, INK, 800)}">${esc(vehicle)}</p>` +
      text(`VIN <span class="ink" style="${MONO}font-size:15px;color:${INK};letter-spacing:.5px;">${esc(vin)}</span>`, { size: 14 }) +
      '</td></tr>',
  );

/** Big numbers, three in a row, two on a phone. One or two fill the row. `hot`: the first one is the finding. */
export const tiles = (list: [string, string][], hot = false): string => {
  const inRow = list.length < 3 ? list.length : 3;
  const cells = list.map(([label, value], i) => {
    const warm = hot && i === 0;
    const [back, edge, ink] = warm ? ['#fff7ed', '#fdba74', '#c2410c'] : ['#f8fafc', '#e2e8f0', INK];
    return (
      `<div class="${list.length > 1 ? 'cell' : ''}" style="display:inline-block;width:${['', '100%', '50%', '33.33%'][inRow]};vertical-align:top;">` +
      table(
        '<tr><td style="padding:4px;">' +
          table(
            `<tr><td class="${warm ? 'hot' : 'tile'} edge" align="center" bgcolor="${back}" style="padding:14px 8px 12px;background-color:${back};border:1px solid ${edge};border-radius:14px;">` +
              `<p class="ink" style="margin:0;${type(30, 36, ink, 800)}">${esc(value)}</p>` +
              `<p class="gray" style="margin:3px 0 0;${inRow > 2 ? 'min-height:36px;' : ''}${type(13, 18, GRAY)}">${label}</p></td></tr>`,
            'width="100%" style="border-collapse:separate;"',
          ) +
          '</td></tr>',
      ) +
      '</div>'
    );
  });
  // Outlook on Windows doesn't know inline-block: there the same cells stand in a table.
  const rows = cells.map((c, i) => `<!--[if mso]>${i && i % inRow === 0 ? '</tr><tr>' : ''}<td width="${Math.floor(536 / inRow)}" valign="top"><![endif]-->${c}<!--[if mso]></td><![endif]-->`);
  return `<div style="margin:0 -4px;font-size:0;"><!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><![endif]-->${rows.join('')}<!--[if mso]></tr></table><![endif]--></div>`;
};

const lines = (list: { left: string; width: number; strong: string; more: string }[]): string =>
  table(
    list
      .map(({ left, width, strong, more }, i) => {
        const under = i < list.length - 1 ? 16 : 0;
        return (
          `<tr><td width="${width}" valign="top" style="padding:0 14px ${under}px 0;">${left}</td>` +
          `<td valign="middle" style="padding:0 0 ${under}px;"><p class="ink" style="margin:0;${type(16, 23, INK, 700)}">${esc(strong)}</p>${more && text(esc(more), { size: 14, top: 1 })}</td></tr>`
        );
      })
      .join(''),
  );

/** What the report shows: a round sign, what it is, and a few words. */
export const signed = (site: string, list: [Sign, string, string][]): string =>
  lines(
    list.map(([sign, strong, more]) => ({
      left: `<img src="${esc(site)}/mail/${sign}.png" width="44" height="44" alt="" style="display:block;width:44px;height:44px;border:0;">`,
      width: 44,
      strong,
      more,
    })),
  );

/** Questions with a number. The question itself stands out, what to do with the answer follows. */
export const numbered = (list: string[]): string =>
  lines(
    list.map((q, i) => {
      const end = q.indexOf('?') + 1;
      return {
        left: table(`<tr><td align="center" width="30" height="30" bgcolor="${BLUE}" style="width:30px;height:30px;background-color:${BLUE};border-radius:15px;${type(15, 30, '#ffffff', 700)}">${i + 1}</td></tr>`, ''),
        width: 30,
        strong: q.slice(0, end),
        more: q.slice(end).trim(),
      };
    }),
  );

/** The price and the button. With a discount it looks like a coupon and shows the old price too. */
export const offerBox = (o: { tag?: string; what: string; old?: string; price: string; per?: string; note: string; href: string; action: string; small: string }): string => {
  const [back, edge] = o.tag ? ['#ecfdf5', '2px dashed #34d399'] : ['#f8fafc', '1px solid #e2e8f0'];
  return table(
    `<tr><td class="${o.tag ? 'offer' : 'box'} edge" align="center" bgcolor="${back}" style="padding:24px 22px 22px;background-color:${back};border:${edge};border-radius:18px;">` +
      (o.tag ? table(`<tr><td bgcolor="#047857" style="padding:5px 14px;background-color:#047857;border-radius:14px;${type(14, 18, '#ffffff', 800)}">${o.tag}</td></tr>`, 'align="center"') : '') +
      `<p class="gray" style="margin:${o.tag ? 12 : 0}px 0 0;${type(15, 22, GRAY, 600)}">${esc(o.what)}</p>` +
      `<p class="ink" style="margin:2px 0 0;${type(40, 48, INK, 800)}">${o.old ? `<s class="gray" style="${type(20, 48, PALE, 400)}text-decoration:line-through;">${o.old}</s>&nbsp; ` : ''}${o.price}${o.per ? `<span class="gray" style="${type(16, 48, GRAY, 600)}"> ${o.per}</span>` : ''}</p>` +
      `<p class="ink" style="margin:2px 0 18px;${type(15, 22, INK, 600)}">${esc(o.note)}</p>` +
      table(
        `<tr><td class="glow" align="center" bgcolor="${BLUE}" style="background-color:${BLUE};border-radius:14px;mso-padding-alt:17px 20px;">` +
          `<a href="${esc(o.href)}" style="display:block;padding:17px 20px;border-radius:14px;text-align:center;text-decoration:none;${type(18, 24, '#ffffff', 700)}">${esc(o.action)}&nbsp;&#8594;</a></td></tr>`,
      ) +
      text(esc(o.small), { size: 13, top: 14 }) +
      '</td></tr>',
    'width="100%" style="border-collapse:separate;"',
  );
};
