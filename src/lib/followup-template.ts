// The texts of the follow-up emails: what somebody gets after a free preview, or after a payment
// page they left. What they look like comes from followup-layout.ts, when they go out from followups.ts.
//
// They may say only what the preview of that car really showed. A car without a finding gets no
// "problem": the mail then says what the preview can't show. Counts of 0 are never "none found".
// Recalls are for the model year, never "open" on this car, and nobody is told that a price or a
// report will be gone unless it is true. The law also wants our postal address, the word
// "advertisement" and a way out in every one of them.

import { easternDay, easternTime } from '@/lib/eastern-time';
import { getBrand } from '@/lib/brands';
import { FOLLOWUP_STYLES, carHead, logo, numbered, offerBox, picture, signed, tiles, type Picture, type Sign } from '@/lib/followup-layout';
import { COMPANY, esc, INK, line, link, mailPage, row, section, text, type } from '@/lib/mail-layout';
import { MODEL_NHTSA_RETRIEVED, MODEL_NHTSA_STATS, MODEL_NHTSA_YEARS } from '@/lib/model-nhtsa-stats';
import { countReports, formatPrice, getPlan, OFFER_PERCENT, planFor, planName, REFUND_DAYS, withOffer, type Plan } from '@/lib/pricing';
import { formatRevised, SITE_NAME, SUPPORT_EMAIL } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { STICKER_MAKES } from '@/lib/window-stickers';

export type FollowupKind = 'findings' | 'checkout' | 'risks' | 'last';

/** What the free preview showed, copied when the person agreed to the emails. */
export interface FollowupCar {
  year: string;
  make: string;
  model: string;
  /** Kinds of damage named in auction listings when `atAuction`, else damage records. */
  damage: number;
  atAuction: boolean;
  auctions: number;
  photos: number;
  recalls: number;
  titles: number;
  odometer: number;
}

export interface FollowupMail {
  kind: FollowupKind;
  vin: string;
  car: FollowupCar;
  /** The car's page on our site, with the id of this mail. */
  reportUrl: string;
  unsubscribeUrl: string;
  site: string;
  /** When they asked for the preview, and when this mail goes out (ms). */
  askedAt: number;
  now: number;
  /** End of the discount we promised (ms). */
  offerUntil?: number | null;
  /** What they chose at the checkout. */
  planId?: string | null;
  /** Sent by an admin to try it out. */
  test?: boolean;
}

const grouped = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const many = (n: number, one: string, more = `${one}s`): string => `${grouped(n)} ${n === 1 ? one : more}`;

/** "2019 Ford Mustang". */
export const carName = (c: Pick<FollowupCar, 'year' | 'make' | 'model'>): string => line([c.year, c.make, c.model].filter(Boolean).join(' '));

/** The strongest thing the preview showed. It decides what the mails talk about. */
export function findingOf(c: FollowupCar): 'damage' | 'auction' | 'recalls' | 'none' {
  return c.damage > 0 ? 'damage' : c.auctions > 0 ? 'auction' : c.recalls > 0 ? 'recalls' : 'none';
}

/** NHTSA's totals for this model. Only for a car of the years they cover, and only when the model's
 *  name is exactly one of ours: "Mustang Mach-E" is not a Mustang. */
export function modelRisk(c: FollowupCar): { name: string; campaigns: number; complaints: number; path: string } | null {
  const year = Number(c.year);
  if (!(year >= MODEL_NHTSA_YEARS.first && year <= MODEL_NHTSA_YEARS.last)) return null;
  const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const make = STICKER_MAKES.find((m) => plain(m.name) === plain(c.make) || plain(m.slug) === plain(c.make));
  const model = make?.models.find((m) => plain(m.name) === plain(c.model));
  const stats = make && model && MODEL_NHTSA_STATS[`${make.slug}/${model.slug}`];
  if (!stats || !(stats.campaigns || stats.complaints) || !getBrand(make.slug)) return null;
  return { name: `${make.name} ${model.name}`, campaigns: stats.campaigns, complaints: stats.complaints, path: `/vin-check/${make.slug}/${model.slug}` };
}

/** The plan whose price a mail names. The page its button opens has the same one chosen. */
export function planOf(kind: FollowupKind, chosen: string | null | undefined, offer: boolean): Plan {
  const plan = kind === 'checkout' ? getPlan(chosen) : undefined;
  return plan && !(offer && plan.monthly) ? plan : planFor(1, false); // the discount isn't for monthly plans
}

/** What to ask the seller, by what the preview showed. */
export function sellerQuestions(c: FollowupCar): string[] {
  const finding = findingOf(c);
  const first = {
    damage: [
      'What was damaged, and who repaired it? Ask for photos from before the repair and for the invoices.',
      'Did any airbags go off? If so, who replaced them, and with which parts?',
    ],
    auction: [
      'Why was this car at an auction, and what did it look like there? Ask for the photos.',
      'What has been repaired since? Ask for the invoices.',
    ],
    recalls: [
      'Which recall repairs were done? Ask for the dealer’s paperwork.',
      'Do you have the service records, with the mileage on them?',
    ],
    none: [
      'How long have you had this car, and why are you selling it?',
      'Do you have the service records, with the mileage on them?',
    ],
  }[finding];
  return [
    ...first,
    'Can I see the title? Look for a brand such as “salvage” or “rebuilt”, and check that the name on it is the seller’s.',
    'Is there still a loan on the car? If so, how will it be paid off before I get the title?',
    'May a mechanic I choose look at it before I pay?',
  ];
}

const REPORT_SHOWS: [Sign, string, string][] = [
  ['title', 'Title brands', 'Such as salvage, rebuilt or flood, when on record'],
  ['odometer', 'Odometer readings', 'By date, to compare with the dashboard'],
  ['theft', 'Theft and lien records', 'Whether one is on record for this VIN'],
  ['auction', 'Auction listings', 'With the damage they named, and photos when on file'],
];

/** What it says about this car: a heading, and one or two sentences that are true for these counts. */
function about(c: FollowupCar, name: string) {
  switch (findingOf(c)) {
    case 'damage':
      return {
        subject: c.atAuction ? `${name}: damage on record at auction` : `${name}: damage on record`,
        title: `This ${name} has damage on record`,
        lead: c.atAuction
          ? `The free preview counts ${many(c.damage, 'kind')} of damage named in auction listings for this car. It doesn’t show what was damaged or how badly.`
          : `The free preview counts ${many(c.damage, 'damage record')} for this car. It doesn’t show what was damaged or how badly.`,
        why: 'A repaired car can look fine and still have damage you can’t see. If its title was branded because of it, the car is worth less and can be harder to finance and to insure.',
      };
    case 'auction':
      return {
        subject: `${name}: auction records on file`,
        title: `This ${name} has been at auction`,
        lead: `The free preview counts ${many(c.auctions, 'auction record')} for this car. It doesn’t show why the car was there or in what condition.`,
        why: 'Many cars at auction are fine, others are there because of damage. The listing and its photos, when on file, tell you which kind this one is.',
      };
    case 'recalls':
      return {
        subject: `${name}: ${many(c.recalls, 'recall')} for this model year`,
        title: `${many(c.recalls, 'recall')} for the model year of this ${name}`,
        lead: `NHTSA lists ${many(c.recalls, 'recall campaign')} for this make, model and year. That doesn’t mean every one concerns this car, or that a repair is still open: ask the seller for the paperwork.`,
        why: 'The free preview doesn’t show title brands, mileage, theft or loan records. Those are the problems a seller is least likely to mention.',
      };
    default:
      return {
        subject: `${name}: what the free preview can’t show`,
        title: `What the free preview can’t show about this ${name}`,
        lead: 'You saw the car’s specs. The free preview doesn’t show title brands, mileage, theft or loan records, so it can’t tell you whether this car has a problem there.',
        why: 'Those are the problems you can’t see on a test drive, and the ones a seller is least likely to mention.',
      };
  }
}

/** The preview's counts, as a list. Only what is there: a 0 would read as "none found". */
function counts(c: FollowupCar): [string, string][] {
  return (
    [
      [c.atAuction ? 'Kinds of damage named at auction' : 'Damage records', c.damage],
      ['Auction records', c.auctions],
      ['Title records', c.titles],
      ['Odometer readings', c.odometer],
      ['Photos on file', c.photos],
      ['Recalls for this model year', c.recalls],
    ] as [string, number][]
  )
    .filter(([, n]) => n > 0)
    .map(([label, n]) => [label, String(n)]);
}

export function followupMail(o: FollowupMail): { subject: string; html: string; text: string } {
  const { car, kind, site, now } = o;
  const name = carName(car) || 'car';
  const vin = line(o.vin);
  const host = site.replace(/^https?:\/\//, '');
  const a = about(car, name);
  const list = counts(car);

  // ---------- The price, and the offer if they have one ----------
  const until = o.offerUntil && o.offerUntil > now ? o.offerUntil : null;
  const one = planFor(1, false);
  const [three, five] = [planFor(3, false), planFor(5, false)].map((p) => (until ? withOffer(p) : p));
  const plan = planOf(kind, o.planId, Boolean(until));
  const sold = until ? withOffer(plan) : plan;
  const alone = plan.id === one.id;
  const reports = alone ? 'one report' : countReports(plan.reports);
  const packs = !alone ? `One report alone is ${formatPrice((until ? withOffer(one) : one).cents)}, paid once.` : `Checking more cars? ${three.reports} reports are ${formatPrice(three.cents)}, ${five.reports} are ${formatPrice(five.cents)}.`;
  const refund = `Reports you haven’t used can be returned for ${REFUND_DAYS} days.`;
  const price = until
    ? [
        `${OFFER_PERCENT}% off for you: ${reports} for ${formatPrice(sold.cents)} instead of ${formatPrice(plan.cents)}, paid once.`,
        `${packs} The offer ends on ${easternTime(until)} and works for the address this email was sent to, on reports paid once.`,
      ]
    : [
        plan.monthly
          ? `${countReports(plan.reports)} a month for ${formatPrice(plan.cents)} a month. The plan renews every month until you cancel.`
          : `${alone ? 'One report is' : `${reports} are`} ${formatPrice(plan.cents)}, paid once. Nothing renews.`,
        `${packs} ${refund}`,
      ];
  const action = until ? `Get ${alone ? 'the full report' : reports} for ${formatPrice(sold.cents)}` : 'Get the full report';
  const lastDay = until && (easternDay(until) === easternDay(now) ? 'today' : easternDay(until) === easternDay(now + 86_400_000) ? 'tomorrow' : `on ${easternTime(until)}`);

  // ---------- What each mail says ----------
  const chosen = kind === 'checkout' ? getPlan(o.planId) : undefined;
  const risk = modelRisk(car);
  const questions = sellerQuestions(car);
  const shows = { title: 'What the full report shows', shows: REPORT_SHOWS };
  const seenHere = list.length > 0 && { title: 'What the free preview counted', facts: list };
  type Part = { title: string; facts?: [string, string][]; shows?: [Sign, string, string][]; items?: string[]; paragraphs?: string[]; more?: [string, string] };
  const finding = findingOf(car);
  const drawn: Picture = finding === 'damage' ? 'damage' : finding === 'auction' ? 'records' : finding === 'recalls' ? 'recalls' : 'locked';
  const mails: Record<FollowupKind, { picture: Picture; subject: string; title: string; lead: string[]; parts: (Part | false | null)[] }> = {
    findings: { picture: drawn, subject: a.subject, title: a.title, lead: [a.lead, a.why], parts: [seenHere, shows] },
    checkout: {
      picture: 'checkout',
      subject: `Your report for the ${name}: not finished yet`,
      title: `You didn’t finish your order for this ${name}`,
      lead: [
        `You opened the payment page for this car, but we got no payment, so you have no report yet.${chosen ? ` You had chosen ${planName(chosen)}${chosen.monthly ? '' : ', paid once'}.` : ''}`,
        a.lead,
      ],
      parts: [seenHere, shows],
    },
    risks: {
      picture: 'questions',
      subject: `Before you buy the ${name}: ${questions.length} questions for the seller`,
      title: `Before you buy this ${name}`,
      lead: ['Take these questions with you, and compare the answers with the car’s records.'],
      parts: [
        { title: 'Ask the seller', items: questions },
        risk && {
          title: `What owners and NHTSA say about the ${risk.name}`,
          facts: [
            ['Recall campaigns', risk.campaigns],
            ['Owner complaints', risk.complaints],
          ].flatMap(([label, n]): [string, string][] => (n ? [[String(label), grouped(Number(n))]] : [])),
          paragraphs: [
            `For model years ${MODEL_NHTSA_YEARS.first} to ${MODEL_NHTSA_YEARS.last}, NHTSA lists ${[risk.campaigns && many(risk.campaigns, 'recall campaign'), risk.complaints && many(risk.complaints, 'owner complaint')].filter(Boolean).join(' and ')} (looked up on ${formatRevised(MODEL_NHTSA_RETRIEVED)}).`,
            ...(risk.complaints ? ['Complaints are reports by owners that nobody has checked, and the number says nothing about how often a problem happens.'] : []),
          ],
          more: [`${site}${risk.path}`, `Recalls and complaints of the ${risk.name}`],
        },
      ],
    },
    last: {
      picture: until ? 'clock' : drawn,
      subject: until ? `${name}: your ${OFFER_PERCENT}% off ends ${lastDay}` : `Last email about the ${name}`,
      title: until ? `Your ${OFFER_PERCENT}% off ends ${lastDay}` : `Still thinking about this ${name}?`,
      lead: [a.lead, 'This is our last email about this car. If you’ve decided against it, there is nothing to do.'],
      parts: [shows],
    },
  };
  const mail = mails[kind];
  const parts = mail.parts.filter(Boolean) as Part[];
  const subject = `${o.test ? '[Test] ' : ''}${mail.subject}`;

  const nhtsa = 'Free: NHTSA’s search shows which recall repairs are still open on this car. It doesn’t cover title brands, salvage, mileage, theft, loans or auction photos.';
  const help = 'Questions? Reply to this email.';
  const why = `This is an advertisement from ${SITE_NAME}. You get it because this address was entered for a free vehicle preview on ${host} on ${easternTime(o.askedAt)}. If that wasn’t you, unsubscribe and we won’t write again.`;
  const test = 'This is a test from the admin panel.';
  const pages: [string, string][] = [
    ['Terms', `${site}/terms`],
    ['Privacy', `${site}/privacy`],
    ['NMVTIS disclaimer', `${site}/terms#nmvtis-disclaimer`],
  ];

  const plain = [
    o.test && test,
    mail.title,
    `${name}\nVIN: ${vin}`,
    ...mail.lead,
    ...parts.map((p) =>
      [p.title.toUpperCase(), ...(p.facts ?? []).map((f) => f.join(': ')), ...(p.shows ?? []).map(([, what, more]) => `- ${what}: ${more}`), ...(p.items ?? []).map((i) => `- ${i}`), ...(p.paragraphs ?? []), p.more && `${p.more[1]}: ${p.more[0]}`]
        .filter(Boolean)
        .join('\n'),
    ),
    `${price[0]}\n${price[1]}\n${action}: ${o.reportUrl}`,
    `${nhtsa}\n${SRC.nhtsaRecalls.href}`,
    `${help} ${SUPPORT_EMAIL}`,
    `Unsubscribe: ${o.unsubscribeUrl}`,
    pages.map((p) => p.join(': ')).join('\n'),
    `${why}\n${COMPANY}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const block = (p: Part) =>
    section(
      esc(p.title),
      (p.facts?.length ? tiles(p.facts, p === seenHere && finding === 'damage') : '') +
        (p.shows ? signed(site, p.shows) : '') +
        (p.items ? numbered(p.items) : '') +
        (p.paragraphs ?? []).map((s) => text(esc(s), { size: 14, top: 10 })).join('') +
        (p.more ? text(link(...p.more), { size: 14, top: 8 }) : ''),
    );
  const offer = row(
    '28px 32px 0',
    offerBox({
      tag: until ? `${OFFER_PERCENT}% off for you` : undefined,
      what: alone ? 'One full vehicle history report' : `${countReports(plan.reports)}${plan.monthly ? ' every month' : ''}`,
      old: until ? formatPrice(plan.cents) : undefined,
      price: formatPrice(sold.cents),
      per: plan.monthly ? 'a month' : undefined,
      note: plan.monthly ? 'Renews every month until you cancel.' : until ? `Paid once. Offer ends ${lastDay}.` : 'Paid once. Nothing renews.',
      href: o.reportUrl,
      action,
      small: until ? `${packs} The discount works for the address this email was sent to, on reports paid once.` : price[1],
    }),
  );
  // What we know about the car, or the questions, comes before the price. What the report adds comes after it.
  const first = parts.filter((p) => p === seenHere || p.items);
  const card = [
    o.test && row('12px 32px', test, `background-color:#fef3c7;${type(14, 20, '#78350f')}`),
    picture(site, mail.picture),
    row(
      '30px 32px 0',
      `<h1 class="ink title" style="margin:0 0 12px;${type(28, 35, INK, 800)}">${esc(mail.title)}</h1>` + mail.lead.map((p, i) => text(esc(p), { size: 16, top: i && 12 })).join(''),
    ),
    row('24px 32px 0', carHead(name, vin)),
    ...first.map(block),
    offer,
    ...parts.filter((p) => !first.includes(p)).map(block),
    row('26px 32px 32px', text(`${esc(nhtsa)} ${link(SRC.nhtsaRecalls.href, 'Open NHTSA’s recall search')}`, { size: 14 }) + text(esc(help), { size: 14, top: 10 })),
  ].filter(Boolean) as string[];
  const footer = [`${link(o.unsubscribeUrl, 'Unsubscribe')} &nbsp;&#183;&nbsp; ${pages.map(([label, url]) => link(url, label)).join(' &nbsp;&#183;&nbsp; ')}`, esc(why), esc(COMPANY)];

  return { subject, html: mailPage({ subject, inbox: mail.lead[0], card, footer, site, logo: logo(site), styles: FOLLOWUP_STYLES }), text: plain };
}
