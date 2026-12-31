// Other VIN check sites: drives the /compare hub, the /compare/[slug] pages and the
// /[x]-alternative pages. Same source-of-truth pattern as BRANDS.
//
// GUARDRAIL: nothing here comes from memory. Every price and term was checked on the pages named in
// `sources` on PROVIDERS_CHECKED, and our pages print that date and those links. Where a site
// doesn't say something, the text says so. (carfax.com turns automated readers away, so its
// prices are Capital One's and say it.) Every few months: read all sources again, correct
// the facts AND the texts that repeat a number (answer, verdict, chooseUs, chooseThem,
// switchAngle, bestFor, packs, HUB_QUESTIONS), then move the date. Our own prices come from pricing.ts, so write both
// numbers instead of "cheaper": that word would turn wrong with the next price change.
// ClearVin is our data partner and never appears here.

import { formatPrice, planFor, singlePrice } from '@/lib/pricing';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';

/** The day every fact below was checked on the pages in `sources`. */
export const PROVIDERS_CHECKED = '2026-12-31';

export interface ProviderFacts {
  /** One report, in cents, as printed on the provider's page. Missing when it sells none. */
  oneCents?: number;
  /** Words shown instead of the bare price. */
  one?: string;
  /** Packs, plans and trials. */
  more: string;
  /** Can an ordinary buyer get NMVTIS title data here? In a few words, for the table. */
  nmvtis: string;
  /** How long bought or unused reports last. */
  unused: string;
  /** What a visitor sees before paying. */
  free: string;
  /** Where the prices come from, when that isn't the provider's own page. */
  priceSource?: string;
  sources: { label: string; href: string }[];
}

export interface Provider {
  slug: string; // 'carfax'
  name: string; // 'Carfax'
  facts: ProviderFacts;
}

export interface Competitor extends Provider {
  /** One line about what the site is. */
  known: string;
  /** /[x]-alternative: the quick answer, 40–70 words. */
  answer: string;
  /** /compare/[slug]: the short answer, 40–70 words. */
  verdict: string;
  /** /compare/[slug]: when to pick us, when to pick them. */
  chooseUs: string[];
  chooseThem: string[];
  /** /[x]-alternative: what changes when you switch, and where they still fit. */
  switchAngle: string;
  bestFor: string;
  /** Full sentences for the questions: packs and plans, "Can I get NMVTIS title data from …?", "What does … show that we don't?". */
  packs: string;
  nmvtisText: string;
  extra: string;
  /** After "CarVinLookup is a good alternative, unless …". */
  unless: string;
  /** For the table. */
  plate: string;
  accidents: string;
  /** Our guide to reading their report, if there is one. */
  readGuide?: string;
}

const ONE = singlePrice();
const THREE = formatPrice(planFor(3, false).cents);
const FIVE = formatPrice(planFor(5, false).cents);

/** Our own column, in the same terms as theirs. */
export const OUR_FACTS = {
  one: `${ONE}, paid once`,
  more: `3 for ${THREE}, 5 for ${FIVE}, or a monthly plan from ${formatPrice(planFor(1, true).cents)}`,
  nmvtis: 'Yes, through an approved provider',
  unused: "Don't expire",
  free: "The car's details and which kinds of records are on file, after you enter your email",
  plate: 'Not yet',
  accidents:
    'No accident reports or service visits. Damage comes from insurers, salvage yards and salvage auctions, with photos when on file.',
} as const;

const ON_LIST = "Yes, it is on the Justice Department's list";
const DEALERS_ONLY = 'Not for consumers, only for commercial customers';

export const COMPETITORS: Competitor[] = [
  {
    slug: 'carfax',
    name: 'Carfax',
    known: 'Carfax is one of the best-known vehicle history brands in the United States, and many dealers show its report with the cars they sell.',
    facts: {
      oneCents: 4999,
      more: '2 for $69.99, 4 for $119.99',
      nmvtis: DEALERS_ONLY,
      unused: 'A bought report stays open for 60 days',
      free: 'The full report of cars listed for sale on carfax.com',
      priceSource: 'The Carfax prices are the ones Capital One listed in November 2026.',
      sources: [
        {
          label: 'Capital One: Carfax and AutoCheck prices (November 2026)',
          href: 'https://www.capitalone.com/cars/learn/managing-your-money-wisely/carfax-vs-autocheck-vehicle-history-reports-compared/1621',
        },
        { label: "Carfax: what's on a report", href: 'https://support.carfax.com/article/what-s-on-a-carfax-report-and-how-can-it-help-me/' },
        { label: 'Carfax: used cars with a free report', href: 'https://www.carfax.com/cars-for-sale' },
      ],
    },
    answer: `One Carfax report costs $49.99. CarVinLookup charges ${ONE} and shows NMVTIS title brands, insurance and salvage records, damage listed at salvage auctions, theft, liens and odometer readings. It has no accident reports and no service history, so Carfax stays the better choice when those matter most. Cars listed on carfax.com come with a free report, so look there first.`,
    verdict: `Carfax shows more of a car's daily life: reported accidents and service visits. One report costs $49.99 and stays open for 60 days. CarVinLookup costs ${ONE} and starts from the federal title database, NMVTIS, which consumers can't get from Carfax. Our report also has insurance, salvage-auction, theft, lien and odometer records, and unused reports don't expire.`,
    chooseUs: [
      'You want the title records of NMVTIS, the federal database. Carfax offers them to commercial customers only.',
      `You're comparing several cars: three reports cost ${THREE} here, two cost $69.99 at Carfax.`,
      'You want to see whether the car was sold at a salvage auction, with the listed damage and photos when on file.',
    ],
    chooseThem: [
      'You want reported accidents and service visits. Our report has neither.',
      'The car is listed on carfax.com, where its report is free.',
    ],
    switchAngle: `You give up accident reports and service visits. You get the federal title records, the damage and photos from salvage auctions when they are on file, and theft and lien records, for ${ONE} instead of $49.99.`,
    bestFor: "When a car has a long list of regular services or a reported accident, a Carfax report can show it. If a dealer hands you one, read it, and check the title records separately: each source can hold something the other doesn't.",
    packs: 'Two Carfax reports cost $69.99 and four cost $119.99.',
    nmvtisText:
      "No. The Justice Department lists Carfax as a provider for commercial customers only and says consumers can't get an NMVTIS vehicle history report from Carfax.",
    extra: 'Accidents and service visits that were reported to Carfax, such as oil changes and inspections.',
    unless: 'you need reported accidents or service visits',
    plate: "We couldn't confirm it for consumers",
    accidents: 'Yes, both, when they were reported to Carfax',
    readGuide: '/how-to/read-carfax-report',
  },
  {
    slug: 'autocheck',
    name: 'AutoCheck',
    known: 'AutoCheck is the vehicle history report of Experian, known for the AutoCheck Score, one number that sums up the history of a car.',
    facts: {
      oneCents: 2999,
      more: '5 for $59.99, to use within 21 days',
      nmvtis: DEALERS_ONLY,
      unused: 'The 5 reports end after 21 days',
      free: 'The AutoCheck Score, by VIN or plate',
      sources: [
        { label: 'AutoCheck: report prices', href: 'https://www.autocheck.com/vehiclehistory/vehicle-history-reports' },
        { label: 'AutoCheck: free score', href: 'https://www.autocheck.com/vehiclehistory/free-score' },
        { label: 'AutoCheck: what a report shows', href: 'https://www.autocheck.com/vehiclehistory/autocheck-vs-bargain' },
      ],
    },
    answer: `AutoCheck, the report from Experian, costs $29.99 for one car or $59.99 for five within 21 days. CarVinLookup costs ${ONE} for one and ${FIVE} for five, and unused reports don't expire. You get NMVTIS title records, which consumers can't get from Experian, but no AutoCheck Score, no accident reports and no service records.`,
    verdict: `AutoCheck sums up a car's history in one score, which you can look up for free, and its reports name accidents and auction announcements. CarVinLookup has no score. It lists the title brands, salvage auctions, theft, liens and odometer readings on record, so you see what is behind a number. One report costs $29.99 at AutoCheck and ${ONE} here.`,
    chooseUs: [
      'You want NMVTIS title records. The Justice Department lists Experian for commercial customers only.',
      "You're taking your time: AutoCheck's five reports end after 21 days, ours don't expire.",
      `You want a pack: five reports cost ${FIVE} here and $59.99 at AutoCheck.`,
    ],
    chooseThem: [
      'You want one number to compare similar cars. Looking up the score is free.',
      "You only have the license plate. We can't search by plate yet.",
      'You want reported accidents and service records.',
    ],
    switchAngle: `Instead of a score you read the records themselves: title brands, total losses, salvage auctions, theft, liens and mileage. One report costs ${ONE} instead of $29.99, and a pack has no 21-day limit.`,
    bestFor: 'AutoCheck is useful for a car that went through a dealer auction, because its reports carry the announcements made there, such as frame damage. Its free score is a quick first look at any car.',
    packs: 'Five AutoCheck reports cost $59.99 and have to be used within 21 days.',
    nmvtisText:
      "No. The Justice Department lists Experian, the company behind AutoCheck, as a provider for commercial customers only and says consumers can't get an NMVTIS vehicle history report from it.",
    extra: 'The AutoCheck Score, reported accidents, and service and maintenance records. It also finds a car by its license plate.',
    unless: 'you want the AutoCheck Score, reported accidents or a search by license plate',
    plate: 'Yes',
    accidents: 'Yes, reported accidents and service and maintenance records',
  },
  {
    slug: 'bumper',
    name: 'Bumper',
    known: 'Bumper is a U.S. vehicle history service sold mainly as a monthly membership with up to 50 reports.',
    facts: {
      oneCents: 3199,
      more: '$27.99 a month for up to 50 reports, or $54.58 for 3 months. Both renew until you cancel',
      nmvtis: ON_LIST,
      unused: "Don't carry over to the next period",
      free: 'A basic VIN check',
      sources: [
        { label: 'Bumper: one report', href: 'https://www.bumper.com/lp/114010/6/one-report' },
        { label: 'Bumper: membership', href: 'https://www.bumper.com/lp/114010/4/subscribe' },
        { label: 'Bumper: common questions', href: 'https://www.bumper.com/common-questions/' },
      ],
    },
    answer: `Bumper is mainly a membership: $27.99 a month for up to 50 reports, renewing until you cancel. A single report costs $31.99. CarVinLookup suits buyers with one to three cars in mind: ${ONE} for one report or ${THREE} for three, paid once, and what you don't use doesn't expire. Both sites include NMVTIS title data.`,
    verdict: `The question is how many cars you will check. Bumper's $27.99 a month covers up to 50 reports, which is good value for ten cars and a lot for one, and unused reports don't carry over. CarVinLookup sells one report for ${ONE}, three for ${THREE} or five for ${FIVE} without a subscription, and you keep what you don't use.`,
    chooseUs: [
      "You're checking one to three cars and don't want a plan that renews.",
      'You want to keep unused reports for the next car.',
      `You need a single report: it costs ${ONE} here and $31.99 at Bumper.`,
    ],
    chooseThem: [
      'You will check more than five cars within a month.',
      'You want to search by license plate, or by year, make and model.',
    ],
    switchAngle: `There is no membership you have to remember to cancel. Buy one report, or three while you're still comparing cars, and use them whenever you like. If you do want a monthly plan, there is one, and its unused reports stay in your account.`,
    bestFor: 'A Bumper membership makes sense when you look at many cars in a short time. Set a reminder for the renewal date if you need it for one month only.',
    packs: 'The Bumper membership costs $27.99 a month for up to 50 reports, or $54.58 for three months, and renews until you cancel.',
    nmvtisText: "Yes. Bumper is on the Justice Department's list of approved NMVTIS data providers for consumers.",
    extra: 'Accident records from the state agencies that supply them. It also finds a car by license plate, or by year, make and model.',
    unless: 'you check more than five cars a month',
    plate: 'Yes, and by year, make and model',
    accidents: 'Accident records where a state agency supplies them. Its pages differ on service records.',
  },
  {
    slug: 'epicvin',
    name: 'EpicVIN',
    known: 'EpicVIN sells single vehicle history reports, packs and an unlimited monthly plan, and is an approved provider of NMVTIS title data.',
    facts: {
      oneCents: 2499,
      more: '4 for $29.99, 16 for $86.34, or a $1 trial that becomes a monthly subscription after 3 days',
      nmvtis: ON_LIST,
      unused: "Prepaid reports don't expire. An opened one stays in the account for 60 days",
      free: "The car's details, a theft check, and how many accident, sale and owner records exist",
      sources: [
        { label: 'EpicVIN: prices', href: 'https://epicvin.com/price' },
        { label: 'EpicVIN: questions and answers', href: 'https://epicvin.com/faq' },
        { label: 'EpicVIN: what the free check shows', href: 'https://epicvin.com/' },
      ],
    },
    answer: `EpicVIN charges $24.99 for one report and $29.99 for four. CarVinLookup charges ${ONE} for one and ${THREE} for three. The contents are close: both include NMVTIS title data, salvage auctions, theft, liens and photos when on file. Read the terms of EpicVIN's $1 trial before you take it: after three days it becomes a monthly subscription.`,
    verdict: `Both sites include NMVTIS title records, and prepaid reports don't expire at either. One report costs $24.99 at EpicVIN and ${ONE} here. EpicVIN has the edge when you need four reports or only know the license plate. CarVinLookup has no trial that turns into a subscription: you pay once, or choose a monthly plan if you want one.`,
    chooseUs: [
      `You need one report: it costs ${ONE} here and $24.99 at EpicVIN.`,
      "You don't want to watch the end of a trial. We don't sell one.",
      `You want a pack of three or five: they cost ${THREE} and ${FIVE} here. EpicVIN's packs hold 4 or 16 reports.`,
    ],
    chooseThem: [
      'You need four reports: they cost $29.99 at EpicVIN.',
      "You only have the license plate. We can't search by plate yet.",
    ],
    switchAngle: `There is no trial to keep an eye on: one report costs ${ONE}, three cost ${THREE}, five cost ${FIVE}, each paid once. What you don't use stays in your account, as it does at EpicVIN.`,
    bestFor: 'EpicVIN is a fair choice for a pack of four or sixteen reports, and it counts the records of a car before you pay. Its own FAQ says service history is still in the works.',
    packs: 'Four EpicVIN reports cost $29.99 and 16 cost $86.34.',
    nmvtisText: "Yes. EpicVIN is on the Justice Department's list of approved NMVTIS data providers for consumers.",
    extra: 'It finds a car by its license plate, and its free check counts the accident, sale and owner records.',
    unless: 'you only have a license plate to go on',
    plate: 'Yes',
    accidents: 'Damage from auctions and insurers. Its FAQ says service history is still in the works.',
  },
  {
    slug: 'faxvin',
    name: 'FaxVIN',
    known: 'FaxVIN is an online VIN and license plate lookup that sells vehicle history reports one by one or in packs, without a subscription.',
    facts: {
      oneCents: 1295,
      more: '3 for $23.85, 5 for $34.75, paid once',
      nmvtis: 'Yes, through approved providers, by its own account',
      unused: 'Valid for 1 year',
      free: "The car's basic details and whether records exist",
      sources: [
        { label: 'FaxVIN: prices', href: 'https://www.faxvin.com/pricing' },
        { label: 'FaxVIN: questions and answers', href: 'https://www.faxvin.com/help/faq' },
        { label: 'FaxVIN: free VIN lookup', href: 'https://www.faxvin.com/vin-check' },
      ],
    },
    answer: `FaxVIN is a low-cost option without a subscription: $12.95 for one report, $34.75 for five. CarVinLookup costs ${ONE} for one and ${FIVE} for five. Both take NMVTIS title data from approved providers. Unused FaxVIN credits end after a year; ours don't expire. Our report also shows the damage and photos from salvage auctions when they are on file.`,
    verdict: `One report costs $12.95 at FaxVIN and ${ONE} here; five cost $34.75 and ${FIVE}. Neither needs a subscription, and both take NMVTIS title data from approved providers. FaxVIN also searches by license plate and lists accident and service records among its contents. CarVinLookup keeps unused reports without a deadline, while FaxVIN's credits end after a year.`,
    chooseUs: [
      "You're buying a pack to use over time: our unused reports have no deadline.",
      'You want to see the photos and the listed damage from salvage auctions when they are on file.',
    ],
    chooseThem: [
      'You need a single report and the price decides.',
      "You only have the license plate. We can't search by plate yet.",
    ],
    switchAngle: `The two work alike: you enter a VIN, see the car's details for free and pay per report. What changes is the time you have for a pack: a FaxVIN credit is valid for one year, ours has no deadline.`,
    bestFor: 'FaxVIN is worth a look when you want one report at a low price or have only a license plate to go on.',
    packs: 'Three FaxVIN reports cost $23.85 and five cost $34.75, each paid once.',
    nmvtisText:
      "Yes, by its own account: its FAQ says the reports include NMVTIS data from approved providers. FaxVIN itself isn't on the Justice Department's list.",
    extra: 'Its price page lists accident and damage history and service records, and it finds a car by its license plate.',
    unless: 'you only have a license plate, or the price of a single report decides',
    plate: 'Yes',
    accidents: 'Yes, its price page lists accident and damage history and service records',
  },
  {
    slug: 'vinaudit',
    name: 'VinAudit',
    known: 'VinAudit is an approved provider of NMVTIS title data that sells low-priced vehicle history reports.',
    facts: {
      oneCents: 999,
      more: '5 for $19.99, 10 for $29.99',
      nmvtis: ON_LIST,
      unused: 'Not stated',
      free: 'A summary of the records found',
      sources: [
        { label: 'VinAudit: prices and contents', href: 'https://www.vinaudit.com/' },
        { label: 'VinAudit: one-time VIN check', href: 'https://www.vinaudit.com/one-time-vin-check' },
      ],
    },
    answer: `VinAudit is one of the low-priced options: $9.99 for one report, $19.99 for five, with NMVTIS title data. CarVinLookup costs ${ONE} for one report and ${THREE} for three. For that you also see the photos and the damage listed at salvage auctions when they are on file, next to title brands, theft, liens and odometer readings, and unused reports don't expire.`,
    verdict: `VinAudit gives you the federal title records at a low price: $9.99 for one report, $19.99 for five. Both sites also list theft, liens and odometer readings. CarVinLookup costs ${ONE} for one. What it adds are the photos and the listed damage from salvage auctions, when they are on file. VinAudit's home page doesn't mention photos.`,
    chooseUs: [
      'You want to see what a wreck looked like: photos and listed damage from salvage auctions, when on file.',
      "You're buying ahead: our unused reports don't expire. VinAudit's home page doesn't say how long its packs last.",
    ],
    chooseThem: [
      'You only need the basic records and want to pay as little as possible.',
      'You check many cars: ten reports cost $29.99.',
      "You only have the license plate. We can't search by plate yet.",
    ],
    switchAngle: `Both reports start from the same federal title records. What you gain is the auction part: when a car went through a salvage auction, you see the listed damage and the photos on file, which often say more than the word "salvage".`,
    bestFor: 'VinAudit fits buyers who want the plain records at a low price, and people who check many cars.',
    packs: 'Five VinAudit reports cost $19.99 and ten cost $29.99.',
    nmvtisText: "Yes. VinAudit is on the Justice Department's list of approved NMVTIS data providers for consumers.",
    extra: 'Its home page lists accident history, and it finds a car by its license plate.',
    unless: 'you only need the basic records at a low price',
    plate: 'Yes',
    accidents: "Accident history, yes. Its home page doesn't mention service records.",
  },
  {
    slug: 'carvertical',
    name: 'carVertical',
    known: 'carVertical is a vehicle history provider that works in many countries. In the United States it is an approved provider of NMVTIS title data.',
    facts: {
      oneCents: 3499,
      more: '2 for $49.98, 3 for $59.97',
      nmvtis: ON_LIST,
      unused: 'Valid for 6 months. A report stays open for 30 days',
      free: 'A sample report',
      sources: [
        { label: 'carVertical: U.S. prices', href: 'https://www.carvertical.com/us/pricing' },
        {
          label: 'carVertical: how long unused reports last',
          href: 'https://www.carvertical.com/help/about-the-service/how-long-do-i-have-before-my-report-credits-expire',
        },
        {
          label: 'carVertical: how long a report stays open',
          href: 'https://www.carvertical.com/help/about-the-service/how-long-will-the-report-be-available-on-my-account1',
        },
      ],
    },
    answer: `carVertical checks databases in many countries and costs $34.99 for one report or $59.97 for three. For a car that has always been in the United States, CarVinLookup costs ${ONE} for one or ${THREE} for three, with NMVTIS title brands, insurance and salvage records, auctions, theft, liens and odometer readings. For an imported car, carVertical can know more.`,
    verdict: `Where has the car been? carVertical says it searches more than 1,000 databases of registries, insurers and police worldwide, which helps with imports. One report costs $34.99, three cost $59.97, and unused ones end after six months. CarVinLookup covers cars titled in the U.S. for ${ONE}, starts from NMVTIS title records, and unused reports don't expire.`,
    chooseUs: [
      `The car has always been titled in the United States: one report costs ${ONE} here and $34.99 at carVertical.`,
      "You're still looking: our unused reports have no six-month limit.",
      "You want to see your car's details for free first. The only free thing carVertical's pages mention is a sample report.",
    ],
    chooseThem: ['The car was imported, or spent years outside the United States.'],
    switchAngle: `The report is built on U.S. sources: title brands, total losses, salvage auctions, theft and lien records. Before you pay, you see your own car's details and which kinds of records are on file.`,
    bestFor: 'For an imported car, records from the country it came from matter more than U.S. title records. carVertical says it searches registries, insurers and police databases in many countries.',
    packs: 'Two carVertical reports cost $49.98 and three cost $59.97.',
    nmvtisText: "Yes. carVertical is on the Justice Department's list of approved NMVTIS data providers for consumers.",
    extra: 'Records from other countries: it says it searches more than 1,000 databases of registries, insurers and police worldwide.',
    unless: 'the car was imported or spent years abroad',
    plate: 'Not stated. Its U.S. page asks for the VIN',
    accidents: 'Damage and mileage records from insurers, registries and police in many countries',
  },
];

/** Sites people also look for. They stand in the table on /compare and have no pages of their own. */
export const MORE_PROVIDERS: Provider[] = [
  {
    slug: 'vincheckup',
    name: 'VinCheckUp',
    facts: {
      oneCents: 1995,
      more: '3 for $29.95, 10 for $49.95, paid once',
      nmvtis: 'Yes, by its own account',
      unused: '30 days of access',
      free: 'A first look at the results',
      sources: [
        { label: 'VinCheckUp: prices', href: 'https://www.vincheckup.com/pricing' },
        { label: 'VinCheckUp: questions and answers', href: 'https://www.vincheckup.com/faq' },
      ],
    },
  },
  {
    slug: 'vindecoded',
    name: 'VINDecoded',
    facts: {
      oneCents: 799,
      one: '$7.99 for a VinAudit report',
      more: 'Resells VinAudit and Carfax reports, paid once',
      nmvtis: 'Through VinAudit, which is on the list',
      unused: 'Not stated',
      free: 'Specs, recalls and crash-test ratings. Some parts need a free account',
      sources: [
        { label: 'VINDecoded: vehicle history', href: 'https://www.vindecoded.com/buy-history' },
        { label: 'VINDecoded: free VIN check', href: 'https://www.vindecoded.com/' },
      ],
    },
  },
  {
    slug: 'vininspect',
    name: 'VinInspect',
    facts: {
      oneCents: 1499,
      more: '4 for $29.99, 16 for $84.99, or a $1 trial, then $99.99 a month after 3 days',
      nmvtis: 'Yes, listed as a partner site of EpicVIN',
      unused: "Credits don't expire. A report stays open for 60 days",
      free: 'A pre-check report',
      sources: [
        { label: 'VinInspect: prices', href: 'https://vininspect.com/price' },
        { label: 'VinInspect: questions and answers', href: 'https://vininspect.com/faq' },
      ],
    },
  },
  {
    slug: 'vinfreecheck',
    name: 'VinFreeCheck',
    facts: {
      one: 'Sells no reports to consumers',
      more: 'A paid service for developers',
      nmvtis: 'Not stated',
      unused: 'Not applicable',
      free: 'A VIN decoder, a salvage check and a plate lookup',
      sources: [
        { label: 'VinFreeCheck: free VIN check', href: 'https://vinfreecheck.com/' },
        { label: 'VinFreeCheck: prices', href: 'https://vinfreecheck.com/pricing' },
      ],
    },
  },
];

/** Every site we compared except us, from the lowest price of one report to the highest. Sites that sell none come last. */
export const PROVIDERS_BY_PRICE: Provider[] = [...COMPETITORS, ...MORE_PROVIDERS].sort(
  (a, b) => (a.facts.oneCents ?? Infinity) - (b.facts.oneCents ?? Infinity),
);
const SOLD = PROVIDERS_BY_PRICE.filter((p) => p.facts.oneCents !== undefined);
const US = { name: 'CarVinLookup', facts: { oneCents: planFor(1, false).cents } };
const priceTag = (p: { name: string; facts: { oneCents?: number } }) => `${p.name} ${formatPrice(p.facts.oneCents ?? 0)}`;
const PRICE_LIST = [...SOLD, US].sort((a, b) => (a.facts.oneCents ?? 0) - (b.facts.oneCents ?? 0)).map(priceTag);

/** /compare: how many sites its table holds, ourselves included, and the text above it (40–70 words). */
export const SITES_COMPARED = PROVIDERS_BY_PRICE.length + 1;
export const HUB_ANSWER = `We compared ${SITES_COMPARED} VIN check sites. One report costs from ${formatPrice(SOLD[0].facts.oneCents!)} (${SOLD[0].name}) to ${formatPrice(SOLD[SOLD.length - 1].facts.oneCents!)} (${SOLD[SOLD.length - 1].name}); CarVinLookup charges ${ONE}. If title records matter most, pick a site with federal NMVTIS data. If you want reported accidents and service visits, pick Carfax or AutoCheck. A recall check and a theft check cost nothing at NHTSA and NICB.`;

/** /compare: the questions under the table. They repeat facts from above, so check them with the rest. */
export const HUB_QUESTIONS: { q: string; a: string; links?: { label: string; href: string }[] }[] = [
  {
    q: 'Which VIN check site costs the least for one report?',
    a: `${SOLD[0].name}: ${onePrice(SOLD[0].facts)}. From the lowest price to the highest: ${PRICE_LIST.slice(0, -1).join(', ')} and ${PRICE_LIST[PRICE_LIST.length - 1]}. That is the price of a single report before tax. A pack costs less per report at every site that sells one.`,
  },
  {
    q: 'Which VIN checks are free?',
    a: "NHTSA shows open safety recalls and decodes any VIN for free. NICB's VINCheck says whether an insurer that takes part has reported the car stolen or as salvage, for up to five searches a day. AutoCheck shows its score for free, and cars listed on carfax.com come with a free Carfax report. A full history report costs money at every site that sells one.",
    links: [SRC.nhtsaRecalls, SRC.vpic, SRC.nicb],
  },
  {
    q: 'Which sites include federal title data (NMVTIS)?',
    a: "Of the sites in this table, Bumper, carVertical, EpicVIN and VinAudit are on the Justice Department's list of providers for consumers, and VinInspect is listed as a partner site of EpicVIN. CarVinLookup and FaxVIN get the data through an approved provider. VinCheckUp says its data comes from NMVTIS, and VINDecoded resells VinAudit's report. The department says that consumers can't get an NMVTIS report from Carfax, or from Experian, the company behind AutoCheck.",
    links: [SRC.nmvtisProviders],
  },
  {
    q: 'Does a $1 trial turn into a subscription?',
    a: "At EpicVIN and VinInspect it does: after three days, the $1 trial becomes a monthly subscription. At VinInspect that is $99.99 a month plus tax. A Bumper membership also renews until you cancel it. CarVinLookup has no trial: you pay once for one, three or five reports. Its monthly plan is a separate choice, and it renews until you cancel it too.",
  },
  {
    q: 'Do I still need a Carfax or AutoCheck report?',
    a: "If you want reported accidents and service visits, yes, because CarVinLookup doesn't have them. Some dealers show one for free, so ask before you pay. Either way, compare it with the title records, and let a mechanic look at the car: no report knows everything that happened to it.",
  },
];

/** "$49.99", or the words that stand in place of the bare price. */
export function onePrice({ oneCents, one }: ProviderFacts): string {
  return one ?? (oneCents === undefined ? 'Not stated' : formatPrice(oneCents));
}

/** When the prices of a site were checked, or whose they are. */
export function pricesAsOf(facts: ProviderFacts): string {
  return facts.priceSource ?? `We checked these prices on ${formatRevised(PROVIDERS_CHECKED)}.`;
}

export function getCompetitor(slug: string): Competitor | undefined {
  return COMPETITORS.find((c) => c.slug === slug);
}

/** The us-vs-them comparison slug used under /compare. */
export function comparisonSlug(competitorSlug: string): string {
  return `carvinlookup-vs-${competitorSlug}`;
}

/** Resolve a /compare/[slug] param back to a competitor. */
export function getComparisonBySlug(slug: string): Competitor | undefined {
  const prefix = 'carvinlookup-vs-';
  if (!slug.startsWith(prefix)) return undefined;
  return getCompetitor(slug.slice(prefix.length));
}

/**
 * CarVinLookup's own advantages — verifiable from the product/pricing, reused
 * across every comparison page. `{price}` is filled in at render from pricing.ts.
 */
export const OUR_ADVANTAGES: { label: string; detail: string }[] = [
  { label: 'Free preview before you pay', detail: 'Confirm the year, make, model, and VIN at no cost before unlocking anything.' },
  { label: 'Pay once or monthly', detail: 'A full report costs {price}.' },
  { label: 'U.S. title data', detail: 'Title brands from NMVTIS via an approved data provider, plus theft, lien, and odometer records.' },
  { label: 'Any U.S. VIN', detail: 'Search any 17-character VIN for cars titled in all 50 states. License-plate search is launching soon.' },
  { label: 'Online report + PDF', detail: 'The full history appears online right after checkout, with a PDF download.' },
  { label: 'Nothing gets lost', detail: 'Unused reports stay in your account and don’t expire. A monthly plan can be cancelled anytime.' },
];
