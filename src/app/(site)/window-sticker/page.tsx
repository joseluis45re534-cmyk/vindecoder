import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { STICKER_MAKES } from '@/lib/window-stickers';
import { SITE_URL, pageRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import JsonLd from '@/components/JsonLd';
import QuickAnswer from '@/components/QuickAnswer';
import { RelatedPosts } from '@/components/RelatedPosts';
import { ext } from '@/components/problems/Table';
import { breadcrumbLd } from '@/lib/structured-data';
import SearchForm from '@/components/SearchForm';

export const runtime = 'edge';

// Window-sticker data isn't in the report yet — it arrives with the ClearVin
// integration. Until then this hub is an honest explainer + VIN-check funnel:
// never promise a sticker the product can't deliver.
export const metadata: Metadata = pageMetadata({
  title: 'Window Sticker Lookup by VIN',
  description:
    'What a window sticker (Monroney label) shows — MSRP, options, fuel economy, and equipment — and how to get one by VIN. Sticker lookup is launching soon.',
  path: '/window-sticker',
  ogAlt: 'Window sticker lookup by VIN',
});

const SOURCES = [SRC.stickerLaw, SRC.stickerPenalty, SRC.fuelLabelLaw, SRC.buyersGuide];

export default function WindowStickerHub() {
  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': `${SITE_URL}/window-sticker`,
      name: 'Window Sticker Lookup',
      url: `${SITE_URL}/window-sticker`,
      description: 'What a window sticker (Monroney label) shows and how to look one up by VIN, across all major makes.',
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
    breadcrumbLd([
      { name: 'Home', url: SITE_URL },
      { name: 'Window sticker', url: `${SITE_URL}/window-sticker` },
    ]),
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={schema} />

      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 pt-12 sm:pt-16 pb-16 px-4 sm:px-6 lg:px-8">
        <div aria-hidden="true" className="animate-float pointer-events-none absolute -top-40 left-1/2 w-[600px] h-[400px] rounded-full bg-blue-600/20 blur-3xl" />
        <div className="relative max-w-3xl mx-auto text-center">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-5 leading-tight">
            Window sticker lookup <span className="bg-gradient-to-r from-blue-400 to-sky-300 bg-clip-text text-transparent">by VIN</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-300 mb-8 max-w-2xl mx-auto">
            A window sticker (Monroney label) lists a car&apos;s original MSRP, factory options, fuel economy, and standard
            equipment. Our VIN-based window sticker lookup is launching soon — today, the free VIN preview already decodes
            the year, make, model, and engine.
          </p>
          <SearchForm />
          <p className="mt-5 text-sm text-slate-400">Window sticker lookup launching soon · Free VIN preview available now</p>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <QuickAnswer updated={pageRevised('/window-sticker')} from="federal law">
          A window sticker, or Monroney label, is the price label that federal law requires on every new car. It shows the VIN, the
          suggested price, the price of each factory option, the delivery charge and the total. Used cars don&apos;t need one. To get it
          for a used car, ask the seller or a dealer of that brand. Our own lookup by VIN is launching soon.
        </QuickAnswer>
      </div>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h2 className="text-xl font-extrabold text-slate-900 mb-6">Browse window stickers by make</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {STICKER_MAKES.map((m) => (
            <Link
              key={m.slug}
              href={`/window-sticker/${m.slug}`}
              className="bg-white rounded-xl border border-slate-100 shadow-sm hover:shadow-md hover:border-blue-200 px-5 py-4 transition-all"
            >
              <span className="font-semibold text-slate-800">{m.name}</span>
              <span className="block text-xs text-slate-500 mt-0.5">{m.models.length} models</span>
            </Link>
          ))}
        </div>
      </section>

      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 prose-content">
        <h2>What is a window sticker?</h2>
        <p>
          A window sticker, also called the <strong>Monroney label</strong>, is the price label on the window of a new car. A federal law
          from 1958, the Automobile Information Disclosure Act, requires it. It is the clearest record of how one car left the factory.
        </p>
        <h2>What must a window sticker show?</h2>
        <p>
          <a href={SRC.stickerLaw.href} {...ext}>The law</a> asks the maker for these details:
        </p>
        <ul>
          <li>the make, the model and the <strong>VIN</strong></li>
          <li>the place where the car was finally assembled, and the dealer it was sent to</li>
          <li>the <strong>suggested retail price</strong> (MSRP) and the price of each factory option that isn&apos;t included in it</li>
          <li>the <strong>delivery charge</strong> and the total</li>
          <li><strong>NHTSA&apos;s safety ratings</strong>, when the car has any</li>
        </ul>
        <p>
          The <strong>fuel economy label</strong> comes from <a href={SRC.fuelLabelLaw.href} {...ext}>another law</a>, and the two may
          share one sticker. Most stickers also list the standard equipment.
        </p>
        <h2>Does a used car need a window sticker?</h2>
        <p>
          No. The law is about new cars. Until the first buyer has the car, it is an offense to remove the label on purpose:{' '}
          <a href={SRC.stickerPenalty.href} {...ext}>the penalty</a> is a fine of up to $1,000, up to a year in prison, or both. After that
          the owner can throw it away, so many used cars no longer have it.
        </p>
        <p>
          Dealers in most states must put a different paper on each used car, the{' '}
          <a href={SRC.buyersGuide.href} {...ext}>Buyers Guide</a>. It says whether the car comes with a warranty or is sold as is. It
          doesn&apos;t list the factory options or the original price.
        </p>
        <h2>Why it matters on a used car</h2>
        <p>
          Some sellers list a lower trim as a higher one, or claim options a car never had. The window sticker shows
          exactly what the car came with, which helps you check the listing and price it fairly. Pair it with a{' '}
          <Link href="/vin-decoder">VIN decode</Link> and a full history check, because a perfect sticker says nothing about
          salvage, flood, or odometer problems.
        </p>
        <h2>How to get a window sticker by VIN</h2>
        <p>
          Ask the seller first, because some keep the original. A dealer for that brand can sometimes print the build sheet
          from the VIN. Our own VIN-based window sticker lookup is launching soon. Until then, enter the VIN above for a
          free vehicle preview, and see our <Link href="/how-to/check-vin-number">guide to checking a VIN</Link>.
        </p>
        <p>
          When a seller shows you a sticker, compare its VIN with the one on the dashboard. Every sticker has to show it, so a sticker
          with another VIN belongs to another car.
        </p>
        <h2>Sources</h2>
        <ul>
          {SOURCES.map((s) => (
            <li key={s.href}>
              <a href={s.href} {...ext}>{s.label}</a>
            </li>
          ))}
        </ul>
      </article>

      <RelatedPosts path="/window-sticker" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pb-14" />

      <section className="bg-gradient-to-br from-blue-700 to-blue-900 py-14 px-4 text-center">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">Check the VIN while you wait</h2>
        <p className="text-blue-100 mb-6">Free vehicle preview · full title, theft, lien &amp; odometer history.</p>
        <Link href="/#vin-search" className="inline-flex items-center gap-2 bg-white text-blue-700 font-bold px-7 py-3.5 rounded-full hover:scale-105 active:scale-100 transition-transform">
          <Search className="w-4 h-4" aria-hidden="true" /> Look up a VIN
        </Link>
      </section>
    </main>
  );
}
