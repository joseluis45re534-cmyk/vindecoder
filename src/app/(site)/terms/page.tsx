import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMetadata } from '@/lib/seo';
import {
  formatRevised,
  pageRevised,
  SUPPORT_EMAIL,
  NMVTIS_DISCLAIMER_URL,
  NMVTIS_DISCLAIMER_SUMMARY_URL,
} from '@/lib/site';
import { formatPrice, OFFER_PERCENT, PACK_NOTE, REFUND_DAYS, reportPriceLine } from '@/lib/pricing';
import { FOLLOWUP } from '@/lib/followup-terms';
import { TRIAL } from '@/lib/stripe-billing';
import NmvtisDisclaimer from '@/components/legal/NmvtisDisclaimer';
import JsonLd from '@/components/JsonLd';
import { topLevelBreadcrumbLd } from '@/lib/structured-data';

export const runtime = 'edge';

// Set by hand in lib/site.ts when these terms change — never computed at render time.
const UPDATED = pageRevised('/terms');

export const metadata: Metadata = pageMetadata({
  title: 'Terms of Service',
  description:
    'The terms for CarVinLookup vehicle history reports: internal use only, data ownership, payments, the liability waiver and the NMVTIS disclaimer.',
  path: '/terms',
});

// ClearVin, LLC requires four things on this page (Dec 2026): reports are for
// internal use only, a liability waiver, ClearVin's intellectual property and
// copyright, and the NMVTIS disclaimer word for word. Checkout links here, to
// #internal-use and to #nmvtis-disclaimer: keep those ids.
export default function TermsPage() {
  return (
    <main className="min-h-screen bg-white">
      <JsonLd data={topLevelBreadcrumbLd('Terms of Service', '/terms')} />
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 prose-content">
        <h1 className="text-4xl font-extrabold text-slate-900 mb-6 tracking-tight">Terms of Service</h1>
        <p>
          Last updated: <time dateTime={UPDATED}>{formatRevised(UPDATED)}</time>
        </p>
        <p>
          By using CarVinLookup or ordering a report, you agree to these terms and to the{' '}
          <a href="#nmvtis-disclaimer">NMVTIS disclaimer</a> at the end of this page. If you don&apos;t agree, please
          don&apos;t order a report.
        </p>

        <h2>Use of the service</h2>
        <p>
          CarVinLookup provides vehicle history information for lawful use only. You agree not to scrape or misuse the
          site or its reports, and to comply with the Driver&apos;s Privacy Protection Act (DPPA) and all applicable
          laws.
        </p>

        <h2 id="internal-use" className="scroll-mt-24">Reports are for internal use only</h2>
        <p>
          A report is provided only to the customer who ordered it, for that customer&apos;s own internal use in deciding
          about the vehicle it describes. You may view, download and print it for your own records. Without prior written
          permission, you may not:
        </p>
        <ul>
          <li>sell, resell, rent, license or redistribute a report or any data in it;</li>
          <li>publish a report or its data, for example on a website, in a vehicle listing or on social media;</li>
          <li>change a report, or remove its notices, logos or report number;</li>
          <li>copy data from reports into a database, or use it to build another product or service.</li>
        </ul>

        <h2 id="clearvin" className="scroll-mt-24">ClearVin data, copyright and intellectual property</h2>
        <p>
          Our vehicle history reports include data and content supplied by ClearVin, LLC (&ldquo;ClearVin&rdquo;), an
          approved NMVTIS data provider, and by its data sources. You acknowledge and agree that:
        </p>
        <ul>
          <li>
            ClearVin and its licensors own all rights, title and interest in that data and content, including the
            copyrights, the trademarks, the design of ClearVin reports and the compilation of the data in them;
          </li>
          <li>those rights are protected by United States and international intellectual property laws;</li>
          <li>
            ordering a report gives you the right to use that one report as described above, and transfers no ownership
            of the report, its data or any intellectual property to you.
          </li>
        </ul>
        <p>ClearVin data and reports: &copy; ClearVin, LLC. All rights reserved.</p>

        <h2>Accuracy &amp; data sources</h2>
        <p>
          Reports are compiled from NMVTIS title data and the other record sources listed on our{' '}
          <Link href="/data-sources">Data Sources</Link> page. Records depend on what third parties report, so a report may
          be incomplete, late or wrong. Reports are provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without
          warranties of any kind, express or implied, including any warranty of accuracy, merchantability or fitness for a
          particular purpose. A report is not a substitute for an independent vehicle inspection.
        </p>
        <p>
          Lien information supplied through ClearVin comes from the National Vehicle Service (NVS). Some lenders and
          jurisdictions do not report to NVS, so those records may be incomplete and are also provided &ldquo;as
          is&rdquo;.
        </p>

        <h2>Payments, renewals &amp; refunds</h2>
        <p>
          A full report costs {reportPriceLine('long')}. {PACK_NOTE} A pack is a one-time payment and never renews.
        </p>
        <p>
          A monthly plan charges its price today and then every month on about the same date, until you cancel. Each payment adds the
          plan&apos;s reports to your account. You can cancel at any time in your account or by email: the plan then doesn&apos;t
          renew again, and the reports you haven&apos;t used stay in your account.
        </p>
        <p>
          You can ask for a refund of unused reports within {REFUND_DAYS} days of the payment. The details are in our{' '}
          <Link href="/refund">refund &amp; cancellation policy</Link>. Contact{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> if a report failed to generate.
        </p>
        <p>
          Subscriptions that began with a {formatPrice(TRIAL.feeCents)} trial, which we sold until December 2026, keep their terms:{' '}
          {formatPrice(TRIAL.recurringCents)} a month for the one vehicle they were bought for, until you cancel.
        </p>

        <h2 id="emails" className="scroll-mt-24">Emails about a vehicle you looked up</h2>
        <p>
          If the free preview form says that you also agree to our emails, we may send up to {FOLLOWUP.emails} emails in{' '}
          {FOLLOWUP.roundDays} days to the address you enter there: about the vehicle you looked up, what to check before you buy it,
          and offers for our reports. Every one of these emails has an unsubscribe link, which stops them for
          good. You can still see previews and buy reports afterwards. You can also ask us to stop at{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Please enter only your own address.
        </p>
        <p>
          A discount of {OFFER_PERCENT}% in such an email is for reports paid once, not for monthly plans. It works only for the
          address we sent it to, until the date in the email or until you buy, and can&apos;t be exchanged for money.
        </p>

        <h2 id="liability" className="scroll-mt-24">Liability waiver and limitation of liability</h2>
        <p>You use this site and its reports at your own risk. To the maximum extent permitted by law:</p>
        <ul>
          <li>
            you waive and release all claims against CarVinLookup, ClearVin, their data sources, licensors and suppliers,
            and the officers, employees and agents of each of them, that arise from your use of, or reliance on, a report,
            including claims about information that is missing, late or wrong;
          </li>
          <li>
            none of them is liable for a decision you make based on a report, or for any direct, indirect, incidental,
            special, consequential or punitive damages, including lost profits, repair costs or a loss in a vehicle&apos;s
            value;
          </li>
          <li>
            if any of them is found liable even so, their total liability is limited to the amount you paid us for the
            report concerned.
          </li>
        </ul>
        <p>
          Nothing in these terms limits a right or a liability that the law does not allow to be limited. Always verify
          critical details independently before you buy a vehicle.
        </p>

        <h2 id="nmvtis-disclaimer" className="scroll-mt-24">NMVTIS Consumer Access Product Disclaimer</h2>
        <NmvtisDisclaimer />
        <p>
          The U.S. Department of Justice also publishes this disclaimer as a{' '}
          <a href={NMVTIS_DISCLAIMER_URL} target="_blank" rel="noopener noreferrer nofollow">full notice (PDF)</a> and a{' '}
          <a href={NMVTIS_DISCLAIMER_SUMMARY_URL} target="_blank" rel="noopener noreferrer nofollow">summary (PDF)</a>.
        </p>

        <h2>Questions</h2>
        <p>
          Write to <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> or use our{' '}
          <Link href="/contact">contact page</Link>.
        </p>
      </article>
    </main>
  );
}
