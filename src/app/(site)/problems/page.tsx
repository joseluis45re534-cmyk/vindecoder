import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SITE_URL } from '@/lib/site';
import JsonLd from '@/components/JsonLd';
import { RelatedPosts } from '@/components/RelatedPosts';
import { breadcrumbLd } from '@/lib/structured-data';
import { PROBLEM_FACTS, PROBLEM_LISTS } from '@/lib/problem-pages';
import { RECALL_RANKING_PATH, RECALL_YEARS, recallModelName } from '@/lib/recall-facts';
import { MOST_RECALLED } from '@/lib/recall-ranking';
import { SRC } from '@/lib/sources';
import { Table, cell, ext, head } from '@/components/problems/Table';

export const runtime = 'edge';

export const metadata: Metadata = pageMetadata({
  title: 'Used-Car Problems: Theft, Total Loss & Flood',
  description:
    'The used-car problems that cost buyers the most — theft, total losses, flood damage, and hidden red flags — and how to check any VIN before you buy.',
  path: '/problems',
});

const [recalled] = MOST_RECALLED;
/** One figure per list, with its source; the recall figure is generated. */
const FACTS: Record<string, string> = {
  ...PROBLEM_FACTS,
  [RECALL_RANKING_PATH]: `Recalled most: the ${recallModelName(recalled)}, ${recalled.recalls} times for ${RECALL_YEARS} models (NHTSA)`,
};

/** What the records behind a VIN check show about each problem, and what can be missing from them. */
const COVERAGE: { problem: string; href: string; shows: string; misses: string }[] = [
  { problem: 'Theft', href: '/stolen-vehicle-check', shows: 'Theft and impound records', misses: "A theft that wasn't reported yet, or a VIN copied from another car" },
  { problem: 'Total loss', href: '/salvage-check', shows: "Salvage, rebuilt and junk brands, insurers' total-loss reports and salvage auctions", misses: 'Damage the owner paid for, and some older cars' },
  { problem: 'Flood damage', href: '/flood-damage-check', shows: 'Flood brands, and auction listings that name water as the damage', misses: 'A flood that nobody reported' },
  { problem: 'Odometer fraud', href: '/odometer-check', shows: 'Mileage readings over time', misses: 'A rollback on a car with few readings on record' },
  { problem: 'Unpaid loan', href: '/lien-check', shows: 'Lien records, with the lender and date when available', misses: 'Whether the loan was paid off since' },
  { problem: 'Open recall', href: '/recalls', shows: 'The recalls for the make, model and year', misses: 'Which of them are still open: the free lookups of NHTSA and the car makers show that' },
  { problem: 'Replaced air bag', href: '/worst-cars-to-buy#air-bags', shows: 'Nothing', misses: 'Everything: only an inspection finds a banned part' },
];

export default function ProblemsHub() {
  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': `${SITE_URL}/problems`,
      name: 'Used-Car Problems',
      url: `${SITE_URL}/problems`,
      description: 'Guides to the biggest used-car problems and how to check a VIN before buying.',
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
    breadcrumbLd([
      { name: 'Home', url: SITE_URL },
      { name: 'Problems', url: `${SITE_URL}/problems` },
    ]),
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={schema} />

      <section className="bg-white border-b border-slate-100 py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-sm font-semibold text-blue-600 uppercase tracking-widest mb-3">Problems</p>
          <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mb-4">Used-car problems to watch for</h1>
          <p className="text-lg text-slate-500 max-w-2xl mx-auto">
            Theft, total losses, flood damage, and hidden red flags cost used-car buyers the most. Learn the risks — then check any VIN before you buy.
          </p>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {PROBLEM_LISTS.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="group flex items-start justify-between bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all p-6"
            >
              <div>
                <h2 className="text-lg font-bold text-slate-900 mb-1">{c.title}</h2>
                <p className="text-sm text-slate-500">{c.desc}</p>
                <p className="mt-2 text-sm font-semibold text-slate-700">{FACTS[c.href]}</p>
              </div>
              <ArrowRight className="w-5 h-5 text-blue-600 shrink-0 mt-1 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-white border-t border-slate-100 py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto">
          <div className="prose-content">
            <h2>What can a VIN check find, and what can it miss?</h2>
            <p>
              A car that was stolen, totaled or flooded, or had its odometer rolled back, can look and drive fine. The evidence is in title,
              insurance and auction records. But no record is complete, so here are both sides:
            </p>
          </div>
          <Table
            caption="What the records behind a VIN check show about each problem, and what they can miss"
            columns={
              <>
                <th scope="col" className={head}>Problem</th>
                <th scope="col" className={head}>What our report shows</th>
                <th scope="col" className={head}>What can be missing</th>
              </>
            }
          >
            {COVERAGE.map((c) => (
              <tr key={c.problem} className="border-t border-slate-100">
                <th scope="row" className={`${cell} text-left font-normal`}>
                  <Link href={c.href} className="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900">{c.problem}</Link>
                </th>
                <td className={cell}>{c.shows}</td>
                <td className={cell}>{c.misses}</td>
              </tr>
            ))}
          </Table>
          <div className="prose-content">
            <p>
              Two free checks fill some of the gaps. <a href={SRC.nhtsaRecalls.href} {...ext}>NHTSA&apos;s recall search</a> shows the recalls
              that are still open on one car, and <a href={SRC.nicb.href} {...ext}>NICB&apos;s VINCheck</a> the thefts and salvage cars that
              member insurers reported. For everything else, have{' '}
              <Link href="/blog/pre-purchase-inspection">a mechanic you choose inspect the car</Link> before you pay. Our{' '}
              <Link href="/how-to">how-to guides</Link> walk through each step.
            </p>
          </div>
          <RelatedPosts path="/problems" className="mt-12" />
        </div>
      </section>
    </main>
  );
}
