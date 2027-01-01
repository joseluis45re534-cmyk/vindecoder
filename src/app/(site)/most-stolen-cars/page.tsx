import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { SITE_URL, SITE_NAME, formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { FREE_THEFT_PLACES } from '@/lib/theft-lookups';
import { MOST_STOLEN_REVIEWED } from '@/lib/problem-pages';
import { MODEL_MAKES } from '@/lib/model-catalogue';
import JsonLd from '@/components/JsonLd';
import SearchForm from '@/components/SearchForm';
import VinBox from '@/components/VinBox';
import { RelatedPosts } from '@/components/RelatedPosts';
import { MoreLists } from '@/components/problems/MoreLists';
import { breadcrumbLd, faqPageLd } from '@/lib/structured-data';

export const runtime = 'edge';

export const metadata: Metadata = pageMetadata({
  title: 'Most Stolen Cars in the U.S. (NICB Data)',
  description:
    'The vehicles that consistently top the NICB most-stolen rankings, why they are targeted, and how to check if a used car was ever reported stolen.',
  path: '/most-stolen-cars',
  type: 'article',
});

// Models that have consistently appeared in recent NICB most-stolen top-ten
// reporting (checked against NICB's 2025 list, released March 2026). Presented
// as a list, not with per-model theft counts, which shift yearly; the live NICB
// link has the current figures. Nine state/city blog posts were folded into this
// page in Dec 2026 (src/lib/retired-blog-slugs.ts), so it also answers "is there
// a list for my state?" honestly.
const MOST_STOLEN: [make: string, model: string][] = [
  ['Hyundai', 'Elantra'],
  ['Hyundai', 'Sonata'],
  ['Honda', 'Accord'],
  ['Chevrolet', 'Silverado 1500'],
  ['Honda', 'Civic'],
  ['Kia', 'Optima'],
  ['Ford', 'F-150'],
  ['Toyota', 'Camry'],
  ['Honda', 'CR-V'],
  ['Nissan', 'Altima'],
];

/** The model's page when we have one (recalls, complaints, crash tests), else the brand's. */
function modelHref(make: string, model: string): string | null {
  const m = MODEL_MAKES.find((x) => x.name === make);
  if (!m) return null;
  const mm = m.models.find((x) => x.name === model);
  return mm ? `/vin-check/${m.slug}/${mm.slug}` : `/vin-check/${m.slug}`;
}

const NICB_RELEASE = 'https://www.nicb.org/news/news-releases/us-vehicle-thefts-experience-historic-decline';

const SOURCES = [
  { label: 'NICB — 2025 vehicle theft release and most-stolen list (March 2026)', href: NICB_RELEASE },
  SRC.nicbTheft,
  SRC.nicb,
  SRC.nicbTerms,
  SRC.nicbBuying,
  SRC.vinPlacement,
];

const faq = [
  { q: 'What is the most stolen car in the U.S.?', a: 'In NICB data for 2025 thefts (released March 2026), the Hyundai Elantra was the most stolen model, followed by the Honda Accord and Hyundai Sonata. Rankings change each year, so check NICB for the latest release.' },
  { q: 'Is there a most-stolen list for my state or city?', a: "This page covers NICB's national list. Theft patterns differ from place to place, and we only publish rankings we can cite, so we don't list state or city rankings. Wherever you buy, check the car itself: run its VIN through a theft check and the free NICB VINCheck, and match the VIN on the car to the title." },
  { q: 'Does being on the list mean a car was stolen?', a: "No. The list counts thefts of each model nationwide; it says nothing about any one car. Only that car's VIN can show a theft record." },
  { q: 'Why are Hyundai and Kia models targeted?', a: 'A widely reported security vulnerability made certain Hyundai and Kia models easier to steal. The manufacturers have since issued software updates, and NICB has reported thefts of these models declining as a result.' },
  { q: 'How do I check if a used car was stolen?', a: `Run the VIN through the free NICB VINCheck, which screens for unrecovered theft reports from participating insurers, and through a history report. ${FREE_THEFT_PLACES} also have free lookups of police reports for cars stolen there. Then confirm that the VIN on the dashboard and the door jamb matches the title. Our stolen vehicle check links all of them.` },
];

export default function MostStolenCarsPage() {
  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: 'Most Stolen Cars in the U.S.',
      description: 'The vehicles that consistently rank among the most stolen per NICB, how to read the list, and how to check a VIN for theft.',
      dateModified: MOST_STOLEN_REVIEWED,
      author: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      publisher: { '@type': 'Organization', name: SITE_NAME, logo: { '@type': 'ImageObject', url: `${SITE_URL}/icon-512.png` } },
      mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE_URL}/most-stolen-cars` },
      citation: SOURCES.map((s) => s.href),
    },
    breadcrumbLd([
      { name: 'Home', url: SITE_URL },
      { name: 'Problems', url: `${SITE_URL}/problems` },
      { name: 'Most stolen cars', url: `${SITE_URL}/most-stolen-cars` },
    ]),
    faqPageLd(faq),
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={schema} />

      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 pt-12 sm:pt-16 pb-16 px-4 sm:px-6 lg:px-8">
        <div aria-hidden="true" className="animate-float pointer-events-none absolute -top-40 left-1/2 w-[600px] h-[400px] rounded-full bg-blue-600/20 blur-3xl" />
        <div className="relative max-w-3xl mx-auto text-center">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center justify-center gap-1.5 text-xs sm:text-sm text-blue-200/70">
              <li><Link href="/" className="hover:text-white">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href="/problems" className="hover:text-white">Problems</Link></li>
              <li aria-hidden="true">/</li>
              <li className="text-blue-100 font-medium">Most stolen cars</li>
            </ol>
          </nav>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-5 leading-tight">Most stolen cars in the U.S.</h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto">
            The vehicles that consistently top the NICB most-stolen rankings — and how to check whether a specific car was ever reported stolen.
          </p>
        </div>
      </section>

      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="prose-content">
          <p>
            Each year the National Insurance Crime Bureau (NICB) publishes national vehicle-theft data that includes the most
            stolen models in the United States. The following models have consistently appeared among the ten most stolen in recent
            reporting. Rankings and theft counts shift year to year, so treat this as the pattern of high-risk models rather than
            a fixed order — the{' '}
            <a href={NICB_RELEASE} rel="noopener" target="_blank">
              NICB&apos;s 2025 most-stolen list (released March 2026)
            </a>{' '}
            has the current figures.
          </p>
          <p className="text-xs text-slate-500">
            Last reviewed <time dateTime={MOST_STOLEN_REVIEWED}>{formatRevised(MOST_STOLEN_REVIEWED)}</time> by the{' '}
            <Link href="/about" className="underline hover:text-slate-600">CarVinLookup team</Link>
          </p>

          <h2>Frequently among the most stolen (per NICB)</h2>
          <ul>
            {MOST_STOLEN.map(([make, model]) => {
              const href = modelHref(make, model);
              const name = `${make} ${model}`;
              return <li key={name}>{href ? <Link href={href} prefetch={false}>{name}</Link> : name}</li>;
            })}
          </ul>
          <p>
            Each model links to its page with NHTSA recall and owner-complaint data and how to check one by VIN.
          </p>
        </div>

        <VinBox className="my-8" title="Check a VIN for theft records" />

        <div className="prose-content">

          <h2>Why these vehicles?</h2>
          <p>
            Two patterns dominate the list. First, high-volume, long-running models like the Honda Accord and Civic are simply
            everywhere, and their parts are in constant demand. Second, certain Hyundai and Kia models were affected by a widely
            reported security vulnerability that made them easier to steal; the manufacturers have since issued software updates,
            and NICB has reported thefts of those models declining. Full-size pickups such as the Chevrolet Silverado 1500 and
            Ford F-150 remain perennial targets for their value and resale demand.
          </p>
          <p>
            Overall, thefts are falling: NICB reports that U.S. vehicle thefts fell 23.2% from 2024 to 2025 — still about one
            every 48 seconds.
          </p>

          <h2>How to read a most-stolen list</h2>
          <ul>
            <li>
              <strong>It counts thefts, not risk.</strong> The ranking is the number of each model reported stolen, so a model with
              millions of cars on the road can top it even if a smaller share of those cars is stolen. It can&apos;t tell you how
              likely one particular car is to be taken.
            </li>
            <li>
              <strong>It is national.</strong> Theft patterns differ from place to place, and we only publish rankings we can cite,
              so we don&apos;t list state or city rankings. Where a model ranks matters less than the checks below, wherever you buy.
            </li>
            <li>
              <strong>It says nothing about a specific car.</strong> A car on the list isn&apos;t stolen, and a car off the list isn&apos;t
              safe. Only that car&apos;s VIN can show a theft record.
            </li>
          </ul>

          <h2>How to protect yourself when buying used</h2>
          <p>
            If you are buying a used car — especially one of these models — confirm it was never reported stolen and that its VIN
            has not been cloned:
          </p>
          <ol>
            <li>
              Run a <Link href="/stolen-vehicle-check">stolen vehicle check</Link> on the VIN. {FREE_THEFT_PLACES} have{' '}
              <Link href="/stolen-vehicle-check#lookups">free lookups of police reports</Link> for cars stolen there.
            </li>
            <li>
              Run the free{' '}
              <a href={SRC.nicb.href} rel="nofollow noopener" target="_blank">NICB VINCheck</a>. It covers vehicles participating
              insurers reported stolen in the past five years and not recovered, plus vehicles they reported as salvage. NICB says it
              is not complete and that it doesn&apos;t verify the data, so a clean result isn&apos;t proof. Our report doesn&apos;t
              include NICB data, so use both.
            </li>
            <li>
              Match the VIN on the dashboard, the driver-side door jamb, and the title. Federal rules bar two vehicles from sharing a
              VIN for 60 years starting with model year 1980, so two cars showing the same VIN means an error or a clone.
            </li>
            <li>
              Check that the seller&apos;s photo ID matches the name on the title. NICB warns that a cloned car, once discovered, is
              confiscated and returned to its owner or the insurer that paid the claim, so the buyer loses it.
            </li>
          </ol>
          <p>
            If anything doesn&apos;t line up, walk away and report a suspected stolen vehicle to local police.
          </p>

          <h2>If you own one of these models</h2>
          <p>
            NICB&apos;s basic advice: lock the doors, take the keys, never leave the car running unattended, close the windows, park in
            well-lit places, and consider a steering-wheel lock, an alarm, or a GPS tracker. If the car is stolen, file a police report
            at once — have the make, model, color, plate, and VIN ready — and then tell your insurer. If you own an affected Hyundai or
            Kia, ask a dealer about the manufacturer&apos;s anti-theft software update.
          </p>

          <h2>Sources</h2>
          <ul>
            {SOURCES.map((s) => (
              <li key={s.href}>
                <a href={s.href} rel="noopener" target="_blank">{s.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </article>

      <RelatedPosts path="/most-stolen-cars" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pb-14" />
      <MoreLists current="/most-stolen-cars" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pb-14" />

      <section className="bg-white border-y border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-extrabold text-slate-900 mb-8">Most stolen cars — FAQ</h2>
          <div className="space-y-3">
            {faq.map(({ q, a }) => (
              <details key={q} className="group bg-slate-50 rounded-2xl border border-slate-100 open:bg-white open:shadow-md transition-all">
                <summary className="flex items-center justify-between cursor-pointer list-none px-6 py-4 font-bold text-slate-900">
                  {q}
                  <span className="ml-4 text-blue-600 transition-transform group-open:rotate-45 text-xl leading-none" aria-hidden="true">+</span>
                </summary>
                <p className="px-6 pb-5 text-slate-500 leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-gradient-to-br from-blue-700 to-blue-900 py-14 px-4 text-center">
        <ShieldAlert className="w-8 h-8 text-blue-200 mx-auto mb-3" aria-hidden="true" />
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">Check a VIN for theft records</h2>
        <p className="text-blue-100 mb-6">Free preview · theft, title, lien &amp; odometer history.</p>
        <SearchForm />
      </section>
    </main>
  );
}
