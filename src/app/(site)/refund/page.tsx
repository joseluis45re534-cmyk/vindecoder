import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { formatPrice, perReport, planFor, REFUND_DAYS } from '@/lib/pricing';
import { TRIAL } from '@/lib/stripe-billing';
import { SUPPORT_EMAIL, formatRevised, pageRevised } from '@/lib/site';
import JsonLd from '@/components/JsonLd';
import { topLevelBreadcrumbLd } from '@/lib/structured-data';

export const runtime = 'edge';

export const metadata: Metadata = pageMetadata({
  title: 'Refund & Cancellation Policy',
  description: `How CarVinLookup billing works: packs you pay once, monthly plans you can cancel anytime, and refunds of unused reports within ${REFUND_DAYS} days.`,
  path: '/refund',
});

// Set by hand in lib/site.ts when this policy changes — never computed at render time.
const UPDATED = pageRevised('/refund');
const pack = planFor(3, false);
const plan = planFor(3, true);

export default function RefundPage() {
  return (
    <main className="min-h-screen bg-white">
      <JsonLd data={topLevelBreadcrumbLd('Refund & Cancellation Policy', '/refund')} />
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 prose-content">
        <h1 className="text-4xl font-extrabold text-slate-900 mb-6 tracking-tight">Refund &amp; Cancellation Policy</h1>
        <p>
          Last updated: <time dateTime={UPDATED}>{formatRevised(UPDATED)}</time>
        </p>
        <p>
          This policy explains exactly how billing works for a CarVinLookup report, how to cancel, and when refunds apply.
          We aim to be completely transparent so there are no surprises.
        </p>

        <h2>How billing works</h2>
        <ul>
          <li>You always see a free preview of the vehicle before any charge.</li>
          <li>
            <strong>One-time packs</strong> (1, 3 or 5 reports) are charged once. Nothing renews.
          </li>
          <li>
            <strong>Monthly plans</strong> (&quot;Subscribe &amp; Save&quot;) charge the price today and then the same price every
            month until you cancel. Each payment adds the plan&apos;s reports to your account. For example, {plan.reports} reports a
            month cost {formatPrice(plan.cents)} today and {formatPrice(plan.cents)} every month after that.
          </li>
          <li>One report covers one vehicle. Reports you don&apos;t use stay in your account and don&apos;t expire.</li>
        </ul>
        <p>All prices are on our <Link href="/pricing">pricing page</Link>.</p>

        <h2>How to cancel a monthly plan</h2>
        <p>
          You can cancel at any time, and there are no cancellation fees. Sign in to <Link href="/account">your account</Link> with
          the email you paid with (we email you a link, no password needed) and use{' '}
          <strong>&quot;Cancel subscription&quot;</strong> (it opens Stripe, our payment processor), or email{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from that address and we will cancel it for you. After that the
          plan doesn&apos;t renew again, and the reports you haven&apos;t used stay in your account.
        </p>

        <h2>Refunds</h2>
        <ul>
          <li>
            <strong>Unused reports:</strong> ask within {REFUND_DAYS} days of the payment and we refund them at the price you paid
            for each. For example, with 2 unused reports from a {formatPrice(pack.cents)} pack of {pack.reports} you get{' '}
            {formatPrice(Math.round((pack.cents / pack.reports) * 2))} back ({perReport(pack)} each).
          </li>
          <li>
            <strong>A renewal you didn&apos;t want:</strong> if you forgot to cancel and haven&apos;t used that month&apos;s reports,
            the same {REFUND_DAYS} days apply to that payment.
          </li>
          <li>
            <strong>A report we couldn&apos;t deliver</strong> doesn&apos;t count. It stays in your account for another vehicle, or
            we refund the price you paid for it if you ask.
          </li>
          <li>
            <strong>Our mistake:</strong> if you were charged twice or after cancelling, we refund that charge in full.
          </li>
          <li>A report you have opened can&apos;t be returned, because you already have the information in it.</li>
        </ul>
        <p>
          To ask for a refund, email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from the address you paid with. Refunds
          go back to the card you paid with. Refunded reports are removed from your account.
        </p>

        <h2>Subscriptions from before December 2026</h2>
        <p>
          Until December 2026 we sold a {formatPrice(TRIAL.feeCents)} trial that continues at {formatPrice(TRIAL.recurringCents)} a
          month for one vehicle. If you have one, nothing changes: it renews at that price until you cancel it, in your account under
          that vehicle or by email. Cancelling stops all future charges for it. If you were charged in error or after cancelling, or
          could not open your report, contact us within {REFUND_DAYS} days of the charge.
        </p>

        <h2>Failed payments</h2>
        <p>
          If a monthly payment fails, our payment processor (Stripe) automatically retries it over several days. If it cannot
          be collected, the subscription may be cancelled.
        </p>

        <h2>Questions</h2>
        <p>
          For any billing or cancellation question, reach us at <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> or
          through our <Link href="/contact">contact page</Link>. See also our <Link href="/terms">Terms of Service</Link>.
        </p>
      </article>
    </main>
  );
}
