import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { HOW_TO_GUIDES, type HowToGuide } from '@/lib/how-to';
import { SITE_URL, pageRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import JsonLd from '@/components/JsonLd';
import QuickAnswer from '@/components/QuickAnswer';
import { RelatedPosts } from '@/components/RelatedPosts';
import { ext } from '@/components/problems/Table';
import { breadcrumbLd } from '@/lib/structured-data';

export const runtime = 'edge';

export const metadata: Metadata = pageMetadata({
  title: 'How-To Guides: VIN Checks & Used-Car Buying',
  description:
    'Step-by-step guides to checking a VIN, reading a history report, spotting fraud, valuing a car, and negotiating, so you can buy a used car with confidence.',
  path: '/how-to',
});

const CATEGORY_ORDER: HowToGuide['category'][] = ['VIN basics', 'Reports & records', 'Fraud & red flags', 'Buying safely'];

export default function HowToHub() {
  const byCategory = CATEGORY_ORDER.map((cat) => ({
    cat,
    guides: HOW_TO_GUIDES.filter((g) => g.category === cat),
  })).filter((group) => group.guides.length > 0);

  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': `${SITE_URL}/how-to`,
      name: 'How-To Guides',
      url: `${SITE_URL}/how-to`,
      description: 'Step-by-step guides on VIN checks, vehicle history reports, used-car fraud, and buying safely.',
      isPartOf: { '@id': `${SITE_URL}/#website` },
      hasPart: HOW_TO_GUIDES.map((g) => ({
        '@type': 'HowTo',
        name: g.title,
        url: `${SITE_URL}/how-to/${g.slug}`,
      })),
    },
    breadcrumbLd([
      { name: 'Home', url: SITE_URL },
      { name: 'How-to guides', url: `${SITE_URL}/how-to` },
    ]),
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={schema} />

      <section className="bg-white border-b border-slate-100 py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-sm font-semibold text-blue-600 uppercase tracking-widest mb-3">How-To Guides</p>
          <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mb-4">
            Buy a used car the right way
          </h1>
          <p className="text-lg text-slate-500 max-w-2xl mx-auto">
            Clear, step-by-step guides to checking a VIN, reading a history report, spotting fraud, and negotiating a fair price.
          </p>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <QuickAnswer updated={pageRevised('/how-to')}>
          To buy a used car safely, work in this order: find out what the car is worth, run its VIN, compare the title with the
          seller&apos;s ID, look up open recalls, and have a mechanic inspect it. Then negotiate with what you found, and pay only when
          the title is in order. The guides below cover each step.
        </QuickAnswer>
      </div>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
        {byCategory.map(({ cat, guides }) => (
          <div key={cat}>
            <h2 className="text-xl font-extrabold text-slate-900 mb-6">{cat}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {guides.map((g) => (
                <Link
                  key={g.slug}
                  href={`/how-to/${g.slug}`}
                  className="block bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all p-6"
                >
                  <h3 className="text-lg font-bold text-slate-900 mb-2 leading-snug">{g.title}</h3>
                  <p className="text-slate-500 text-sm leading-relaxed mb-3">{g.description}</p>
                  <span className="text-sm font-bold text-blue-600 inline-flex items-center gap-1">
                    Read guide <span aria-hidden="true">→</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="bg-white border-t border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto prose-content [&>h2:first-child]:mt-0!">
          <h2>In which order should you check a used car?</h2>
          <p>The free checks and the VIN come first, because they can save you a trip. The inspection comes last, because you pay for it.</p>
          <ol>
            <li>
              <strong>Before you call, learn the price.</strong> See what cars of the same year, model and mileage sell for.{' '}
              <Link href="/how-to/value-used-car">How to value a used car</Link>
            </li>
            <li>
              <strong>Ask for the VIN and run it.</strong> Read the title brands, the mileage, the theft records and the liens before you
              drive anywhere. A seller who won&apos;t share the VIN is a warning sign.{' '}
              <Link href="/how-to/check-vin-number">How to check a VIN</Link> and{' '}
              <Link href="/how-to/read-vin-report">how to read the report</Link>
            </li>
            <li>
              <strong>Look up open recalls.</strong> <a href={SRC.nhtsaRecalls.href} {...ext}>NHTSA&apos;s search by VIN</a> is free and
              shows the recalls that weren&apos;t repaired yet.
            </li>
            <li>
              <strong>Check the seller.</strong> Some private sellers are unlicensed dealers.{' '}
              <Link href="/how-to/avoid-curbstoner">How to spot a curbstoner</Link>
            </li>
            <li>
              <strong>At the car, compare.</strong> The VIN on the dashboard, the driver&apos;s door and the title must be the same, and the
              seller&apos;s photo ID must match the name on the title.{' '}
              <Link href="/how-to/check-title-status">How to check the title</Link>
            </li>
            <li>
              <strong>Look for hidden damage.</strong> Mud under the seats, uneven paint or new carpet in an old car tells a story.{' '}
              <Link href="/worst-cars-to-buy">Nine red flags and how to check them</Link>, and a{' '}
              <Link href="/blog/used-car-inspection-checklist">checklist for the walk-around</Link>
            </li>
            <li>
              <strong>Have a mechanic you choose inspect it.</strong> The <a href={SRC.ftcDealer.href} {...ext}>FTC recommends</a> an
              independent inspection even when a dealer calls the car certified.{' '}
              <Link href="/blog/pre-purchase-inspection">What a pre-purchase inspection covers</Link>
            </li>
            <li>
              <strong>Negotiate, then pay.</strong> Use the market value, the report and the inspection as your reasons, and pay only when any
              loan is cleared and the title can be signed over to you.{' '}
              <Link href="/how-to/negotiate-used-car-price">How to negotiate the price</Link> and{' '}
              <Link href="/blog/safest-way-to-pay-for-a-used-car">the safest ways to pay</Link>
            </li>
            <li>
              <strong>Put the title in your name.</strong> If the car comes from another state, yours may want somebody to look at its VIN
              first. <Link href="/vin-inspection-by-state">Who does it, and what it costs, by state</Link>
            </li>
          </ol>
        </div>
        <RelatedPosts path="/how-to" title="More step-by-step articles" className="max-w-3xl mx-auto pt-10" />
      </section>
    </main>
  );
}
