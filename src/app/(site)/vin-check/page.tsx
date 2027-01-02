import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { Car } from 'lucide-react';
import { BRANDS } from '@/lib/brands';
import { BRAND_WMIS_RETRIEVED } from '@/lib/brand-wmis';
import { MOTORCYCLE_MAKERS, TRUCK_MAKERS } from '@/lib/maker-wmis';
import { vinStarts } from '@/lib/vin-starts';
import { SITE_URL, formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import JsonLd from '@/components/JsonLd';
import { RelatedPosts } from '@/components/RelatedPosts';
import VinBox from '@/components/VinBox';
import { topLevelBreadcrumbLd } from '@/lib/structured-data';

export const runtime = 'edge';

export const metadata: Metadata = pageMetadata({
  title: 'VIN Check by Car Brand — All Makes',
  description:
    'Run a VIN check by car brand. Decode any Ford, Toyota, Honda, Chevrolet, BMW, or 30+ other makes and check title brands, salvage, theft, liens, and odometer.',
  path: '/vin-check',
});

/** "1F, 2F, 3F": the brand's most common VIN starts, or three of its codes. */
function starts(slug: string): string {
  const { own, commonStarts } = vinStarts(slug);
  return (commonStarts.length ? commonStarts : own.slice(0, 3).map((w) => w.wmi)).join(', ');
}

export default function VinCheckHub() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'VIN Check by Car Brand',
    url: `${SITE_URL}/vin-check`,
    isPartOf: { '@id': `${SITE_URL}/#website` },
    hasPart: BRANDS.map((b) => ({
      '@type': 'WebPage',
      name: `${b.name} VIN Check`,
      url: `${SITE_URL}/vin-check/${b.slug}`,
    })),
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={[jsonLd, topLevelBreadcrumbLd('VIN Check by Brand', '/vin-check')]} />

      <section className="bg-white border-b border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-sm font-semibold text-blue-600 uppercase tracking-widest mb-3">VIN check by brand</p>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mb-4">
            Check any car brand by VIN
          </h1>
          <p className="text-lg text-slate-500 max-w-2xl mx-auto">
            Pick a make for a brand-specific VIN check — title brands, salvage &amp; flood history, theft records, liens, and
            odometer readings, built on{' '}
            <a href={SRC.nmvtis.href} target="_blank" rel="noopener noreferrer" className="text-blue-600 font-semibold hover:underline">NMVTIS</a>{' '}
            title data.
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {BRANDS.map((b) => (
            <Link
              key={b.slug}
              href={`/vin-check/${b.slug}`}
              prefetch={false}
              className="group bg-white rounded-2xl border border-slate-100 hover:border-blue-200 hover:shadow-lg card-lift px-3 py-4 sm:p-5 flex items-center gap-3"
            >
              {/* On a phone the icon would cut off names such as Mercedes-Benz. */}
              <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 hidden sm:flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0">
                <Car className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block font-bold text-slate-900">{b.name}</span>
                <span className="block text-xs text-slate-500">VINs: {starts(b.slug)}</span>
              </span>
            </Link>
          ))}
        </div>
        <p className="mt-6 text-sm text-slate-500 max-w-3xl">
          Under each brand: the most common first two characters among its maker&apos;s own codes in{' '}
          <a href={SRC.vpic.href} target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-700">NHTSA&apos;s vPIC database</a>,
          or three of the codes where no start stands out (retrieved {formatRevised(BRAND_WMIS_RETRIEVED)}). Other starts exist, and
          sister brands can share one: each brand&apos;s page lists all the codes.
        </p>
        <div className="mt-10 max-w-3xl mx-auto">
          <VinBox title="Have the VIN? Check it here, whatever the brand" />
        </div>
      </section>

      {/* Answer-first explainer — gives the hub real, crawlable substance */}
      <section className="bg-white border-t border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto prose-content">
          <h2>How can I tell a car&apos;s brand from its VIN?</h2>
          <p>
            By the first three characters, the <Link href="/how-to/decode-wmi">World Manufacturer Identifier</Link>. They stand for the company that made the car: Ford&apos;s
            own codes most often start with {starts('ford')}, Toyota&apos;s with {starts('toyota')}, and BMW&apos;s with {starts('bmw')}.
            The very first character stands for the region where the code is registered. Codes starting with 1, 4, or 5 belong to the
            United States, 2 to Canada, J to Japan, and W to Germany. The car itself may have been built elsewhere: position 11 of the
            VIN names the plant.
          </p>
          <p>
            A start that doesn&apos;t fit the brand on the car is no proof of a fake: makers use many codes, and sister brands share
            them. Run the whole VIN. If it returns another make or model than the car in front of you, walk away.
          </p>
          <p>
            Motorcycles and heavy trucks have codes of their own. We list them for{' '}
            <Link href="/how-to/find-motorcycle-vin#motorcycle-codes">{Object.keys(MOTORCYCLE_MAKERS).length} motorcycle brands</Link> and{' '}
            <Link href="/how-to/semi-truck-vin#truck-codes">{Object.keys(TRUCK_MAKERS).length} truck makers</Link>. For trucks, buses, and
            trailers, there is also a <Link href="/semi-truck-vin-check">free lookup of crashes and roadside inspections</Link>.
          </p>
          <h2>Why check by brand?</h2>
          <p>
            Every make uses the same 17-character VIN format, so <Link href="/#what-is-a-vin-check">a VIN check</Link> works the same
            way for a Ford or a Toyota. Our brand pages add what&apos;s specific to each make: all the manufacturer codes, the models
            with the most recalls, and what to watch for on a used one. From there, a page for each model lists its recalls, owner
            complaints, and NHTSA&apos;s <Link href="/glossary#5-star-safety-ratings">star ratings</Link> by model year. To compare
            model years, see the <Link href="/years-to-avoid">car years to avoid</Link>, by model. To judge the number on an odometer,
            see the <Link href="/average-car-mileage">average mileage by model and year</Link>.
          </p>
          <h2>How to run a VIN check</h2>
          <ol>
            <li>Find the VIN on the lower-left of the windshield, the driver-side door jamb, or the title or registration.</li>
            <li>Enter it in the box above. The vehicle preview is free.</li>
            <li>Unlock the full report and compare it with what the seller told you.</li>
          </ol>
          <p>
            Looking for one specific problem? Try a <Link href="/salvage-check">salvage title check</Link>,{' '}
            <Link href="/flood-damage-check">flood damage check</Link>, <Link href="/odometer-check">odometer check</Link>,{' '}
            <Link href="/lien-check">lien check</Link>, or our <Link href="/vin-decoder">free VIN decoder</Link>.
          </p>
        </div>
        <RelatedPosts path="/vin-check" title="More about the VIN" className="max-w-3xl mx-auto pt-10" />
      </section>
    </main>
  );
}
