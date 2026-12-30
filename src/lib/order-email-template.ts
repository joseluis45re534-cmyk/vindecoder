// The text and the look of our order confirmation, as HTML and as plain text. It is also the
// buyer's written copy of the renewal terms: what was paid, what comes next and how to cancel are
// always in it. What it looks like comes from mail-layout.ts.

import { easternTime } from '@/lib/eastern-time';
import { countReports, planName, type Plan } from '@/lib/pricing';
import { SITE_NAME, SUPPORT_EMAIL } from '@/lib/site';
import { button, carBox, COMPANY, esc, facts, INK, line, link, mailPage, row, section, text, type } from '@/lib/mail-layout';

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
    `${why}\n${COMPANY}`,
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
    row('20px 32px 0', carBox(vehicle, vin)),
    row('20px 32px 0', button(o.reportUrl, 'Open your report') + text(share, { size: 14, top: 14 })),
    section('Your payment', facts(payment) + text(receipt, { size: 14, top: 10 })),
    use && section('Your other reports', `<p class="ink" style="margin:0 0 6px;${type(16, 24, INK, 700)}">${esc(use[0])}</p>${text(linked(use[1]))}`),
    next && section('What happens next', `<p class="ink" style="margin:0 0 6px;${type(16, 24, INK, 700)}">${esc(next.first)}</p>${text(esc(next.then))}`),
    renews && section('How to cancel', text(linked(cancel[0])) + text(linked(cancel[1], cancelMail), { top: 8 })),
    row('24px 32px 32px', text(linked(help))),
  ].filter(Boolean);
  const footer = [pages.map(([label, url]) => link(url, label)).join(' &nbsp;&#183;&nbsp; '), esc(why), esc(COMPANY)];

  // What the inbox shows next to the subject.
  const preview = [`Paid: ${paid}.`, next && (renews ? `${next.first}, until you cancel.` : next.first), 'Open your report with the link inside.'];

  const html = mailPage({ subject, inbox: preview.filter(Boolean).join(' '), card: card as string[], footer, site });

  return { subject, html, text: plain };
}
