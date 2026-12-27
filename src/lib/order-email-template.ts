// The text and the look of our order confirmation, as HTML and as plain text. It is also the
// buyer's written copy of the renewal terms: what was paid, what comes next and how to cancel are
// always in it.
//
// The HTML is what Outlook, Gmail and Apple Mail all understand: tables, 600 px, every style on
// its element. The <style> blocks only add phones and dark mode, and a mail program may drop them.
// There are no pictures, because many programs hide them until the reader allows it.

import { easternTime } from '@/lib/eastern-time';
import { countReports, planName, type Plan } from '@/lib/pricing';
import { SITE_ADDRESS, SITE_NAME, SUPPORT_EMAIL } from '@/lib/site';

/** Times are in ms, amounts in cents. */
export interface OrderMail {
  vin: string;
  /** "2022 Ford Mustang", or '' when we don't know the car's name. */
  vehicle: string;
  /** Opens the report for whoever has it. */
  reportUrl: string;
  /** What was bought. Without it, a trial of before December 2026, which covers one vehicle. */
  plan?: Plan;
  /** The address the buyer bought on, when it isn't `site`. */
  soldOn?: string;
  /** This site's address, for the account and the legal pages. */
  site: string;
  /** Without `at`, `card` or `order` that line is left out. `local` is what the card was charged when
   *  that wasn't in dollars. */
  paid: { cents: number; currency: string; at?: number; card?: string; order?: string; local?: { cents: number; currency: string } };
  /** The subscription that began with the purchase, and its next payment. `first: false` once the
   *  monthly payments have begun. */
  monthly?: { cents: number; currency: string; from: number; canceled?: boolean; first?: boolean };
  /** Sent by an admin to try it out. */
  test?: boolean;
}

// ---------- Values ----------

/** Currencies Stripe counts in whole units. Not UGX and ISK: it sends those with two zeros. */
const NO_CENTS = /^(bif|clp|djf|gnf|jpy|kmf|krw|mga|pyg|rwf|vnd|vuv|xaf|xof|xpf)$/i;

/** "$29.00". formatPrice() leaves out ".00", which belongs on a confirmation. */
function money(cents: number, currency: string): string {
  const amount = NO_CENTS.test(currency) ? String(cents) : /^(bhd|jod|kwd|omr|tnd)$/i.test(currency) ? (cents / 1000).toFixed(3) : (cents / 100).toFixed(2);
  return currency.toLowerCase() === 'usd' ? `$${amount}` : `${amount} ${currency.toUpperCase()}`;
}

/** One line without invisible characters, for names that come from elsewhere. */
const line = (s = ''): string => s.replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, 80);

/** Every value goes through this before it becomes HTML. */
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- Styles ----------

const SANS = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
const MONO = 'font-family:Consolas,Menlo,Monaco,monospace;';
const INK = '#0f172a';
const GRAY = '#475569';
const PALE = '#526077';
const BLUE = '#2563eb';

const type = (size: number, height: number, color: string, weight = 400): string =>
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

const table = (rows: string, attributes = 'width="100%"'): string =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${attributes}>${rows}</table>`;

/** One row of the page's single column. */
const row = (padding: string, content: string, style = ''): string =>
  `<tr><td class="side" style="padding:${padding};${style}">${content}</td></tr>`;

/** A paragraph. The space above it is a margin: Outlook ignores a paragraph's padding. */
const text = (html: string, { size = 15, top = 0, color = GRAY } = {}): string =>
  `<p class="gray" style="margin:${top}px 0 0;${type(size, Math.round(size * 1.5), color)}">${html}</p>`;

const link = (href: string, label: string): string =>
  `<a class="blue" href="${esc(href)}" style="color:${BLUE};text-decoration:underline;">${esc(label)}</a>`;

const section = (title: string, content: string): string =>
  row('24px 32px 0', `<h2 class="ink" style="margin:0 0 10px;${type(17, 24, INK, 700)}">${title}</h2>${content}`);

/** Label and value next to each other, on a phone below each other. */
const facts = (list: [string, string][]): string =>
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

// ---------- The mail ----------

export function orderMail(o: OrderMail): { subject: string; html: string; text: string } {
  const { site, monthly, plan } = o;
  const host = site.replace(/^https?:\/\//, '');
  const vin = line(o.vin);
  const vehicle = line(o.vehicle);
  const fee = money(o.paid.cents, o.paid.currency);
  const { local } = o.paid;
  const paid = local ? `${money(local.cents, local.currency)} (${fee})` : fee;
  const subject = `${o.test ? '[Test] ' : ''}Your vehicle history report: ${vehicle || vin}`;

  // What it says, once for both versions. {account} and {support} become links.
  const payment = [
    ['Order', plan ? planName(plan) : ''],
    ['Paid', paid],
    ['Date', o.paid.at ? easternTime(o.paid.at) : ''],
    ['Card', line(o.paid.card)],
    ['Order number', line(o.paid.order)],
  ].filter(([, value]) => value) as [string, string][];
  const renews = monthly && !monthly.canceled;
  // A pack: this vehicle used up the first report, the others wait in the buyer's account.
  const rest = plan ? plan.reports - 1 : 0;
  const use = rest > 0 && [
    `You have ${countReports(rest)} left. They don’t expire.`,
    'To use one, sign in at {account} with this email address. We email you a link, so you need no password. Then look up the next VIN and open its report.',
  ];
  const next = !monthly
    ? plan
      ? { first: 'Nothing more to pay.', then: 'This was a one-time payment. It does not renew.' }
      : null
    : renews
      ? {
          first:
            monthly.first === false
              ? `${money(monthly.cents, monthly.currency)} every month, next on ${easternTime(monthly.from)}`
              : `Then ${money(monthly.cents, monthly.currency)} every month from ${easternTime(monthly.from)}`,
          then: [
            local && `Your card is charged in ${local.currency.toUpperCase()}.`,
            plan
              ? `Each payment adds ${countReports(plan.reports)} to your account. It renews automatically until you cancel. Reports you haven’t used stay in your account.`
              : 'This covers this vehicle only and renews automatically until you cancel.',
            monthly.first !== false && `If you cancel before that time, you pay nothing more than the ${fee}.`,
          ]
            .filter(Boolean)
            .join(' '),
        }
      : { first: `Your subscription${plan ? '' : ' for this vehicle'} is canceled.`, then: 'Nothing more will be charged for it.' };
  const cancel = [
    'Sign in at {account} with this email address. We email you a link, so you need no password. Then choose “Cancel subscription”' + (plan ? '.' : ' under this vehicle.'),
    `Or write to {support} with the VIN ${vin}, and we will cancel it for you.`,
  ];
  const share = 'Anybody who has this link can open the report, so keep it to yourself. The report is for your own use (see our Terms).';
  const receipt = 'Stripe, the company that handles our payments, sends you its receipt in a separate email.';
  const help = 'Questions? Reply to this email or write to {support}.';
  const why = `You received this email because this address was used to buy a report on ${line(o.soldOn) || host}.`;
  const test = 'This is a test from the admin panel. Nobody ordered anything.';
  const a = SITE_ADDRESS;
  const company = [SITE_NAME, a.line1, a.line2, a.city, `${a.region} ${a.postalCode}`, a.country].filter(Boolean).join(', ');
  const pages = [
    ['Terms', `${site}/terms`],
    ['Privacy', `${site}/privacy`],
    ['Refunds and cancellation', `${site}/refund`],
    ['NMVTIS disclaimer', `${site}/terms#nmvtis-disclaimer`],
  ];

  const plain = [
    o.test && test,
    `${SITE_NAME}: your vehicle history report`,
    `${vehicle && `Vehicle: ${vehicle}\n`}VIN: ${vin}`,
    `Thank you for your order. Open your report here, now or later, on any device:\n${o.reportUrl}`,
    share,
    `YOUR PAYMENT\n${payment.map((f) => f.join(': ')).join('\n')}\n${receipt}`,
    use && `YOUR OTHER REPORTS\n${use.join('\n')}`,
    next && `WHAT HAPPENS NEXT\n${next.first}\n${next.then}`,
    renews && `HOW TO CANCEL\n${cancel.join('\n')}`,
    help,
    pages.map((p) => p.join(': ')).join('\n'),
    `${why}\n${company}`,
  ]
    .filter(Boolean)
    .join('\n\n')
    .replaceAll('{account}', `${site}/account`)
    .replaceAll('{support}', SUPPORT_EMAIL);

  const cancelMail = `?subject=${encodeURIComponent('Cancel my subscription')}&body=${encodeURIComponent(`Please cancel my subscription for VIN ${vin}.`)}`;
  const linked = (sentence: string, mail = ''): string =>
    esc(sentence)
      .replace('{account}', link(`${site}/account`, `${host}/account`))
      .replace('{support}', link(`mailto:${SUPPORT_EMAIL}${mail}`, SUPPORT_EMAIL));

  const card = [
    o.test && row('14px 32px', test, `background-color:#fef3c7;${type(14, 20, '#78350f')}`),
    row(
      '32px 32px 0',
      `<h1 class="ink" style="margin:0 0 10px;${type(26, 32, INK, 800)}">Your vehicle history report</h1>` +
        text('Thank you for your order. Your report opens with this button, now or later, on any device.'),
    ),
    row(
      '20px 32px 0',
      table(
        '<tr><td class="box" bgcolor="#f1f5f9" style="padding:18px 20px;background-color:#f1f5f9;border-radius:12px;">' +
          (vehicle && `<p class="ink" style="margin:0 0 4px;${type(19, 26, INK, 700)}">${esc(vehicle)}</p>`) +
          text(`VIN <span class="ink" style="${MONO}font-size:15px;color:${INK};">${esc(vin)}</span>`, { size: 14 }) +
          '</td></tr>',
      ),
    ),
    row(
      '20px 32px 0',
      // Outlook ignores the padding of a link, so there the cell brings it (mso-padding-alt).
      table(
        `<tr><td align="center" bgcolor="${BLUE}" style="background-color:${BLUE};border-radius:12px;mso-padding-alt:15px 34px;">` +
          `<a href="${esc(o.reportUrl)}" style="display:inline-block;padding:15px 34px;border-radius:12px;text-align:center;text-decoration:none;${type(17, 22, '#ffffff', 700)}">Open your report</a>` +
          '</td></tr>',
        'class="button"',
      ) + text(share, { size: 14, top: 14 }),
    ),
    section('Your payment', facts(payment) + text(receipt, { size: 14, top: 10 })),
    use && section('Your other reports', `<p class="ink" style="margin:0 0 6px;${type(16, 24, INK, 700)}">${esc(use[0])}</p>${text(linked(use[1]))}`),
    next && section('What happens next', `<p class="ink" style="margin:0 0 6px;${type(16, 24, INK, 700)}">${esc(next.first)}</p>${text(esc(next.then))}`),
    renews && section('How to cancel', text(linked(cancel[0])) + text(linked(cancel[1], cancelMail), { top: 8 })),
    row('24px 32px 32px', text(linked(help))),
  ].filter(Boolean);
  const footer = [pages.map(([label, url]) => link(url, label)).join(' &nbsp;&#183;&nbsp; '), esc(why), esc(company)];

  const page = [
    `<tr><td class="side" style="padding:4px 32px 18px;"><a class="ink" href="${esc(site)}" style="text-decoration:none;${type(22, 28, '#1e293b', 800)}">Car<span class="blue" style="color:${BLUE};">Vin</span>Lookup</a></td></tr>`,
    `<tr><td>${table(card.join('\n'), 'class="card edge" width="100%" bgcolor="#ffffff" style="background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;border-collapse:separate;overflow:hidden;"')}</td></tr>`,
    row('22px 32px 0', footer.map((s, i) => text(s, { size: 13, top: i && 10, color: PALE })).join('')),
  ];
  // What the inbox shows next to the subject. The blanks after it keep the first lines of the mail out of there.
  const preview = [`Paid: ${paid}.`, next && (renews ? `${next.first}, until you cancel.` : next.first), 'Open your report with the link inside.'];

  const html = `<!doctype html>
<html lang="en" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<title>${esc(subject)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><style>td,p,a,h1,h2{font-family:Arial,sans-serif!important}</style><![endif]-->
${STYLES}
</head>
<body class="page" style="margin:0;padding:0;background-color:#eef2f7;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#eef2f7;">${esc(preview.filter(Boolean).join(' '))}${'&#8199;&#847; '.repeat(60)}</div>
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

  return { subject, html, text: plain };
}
