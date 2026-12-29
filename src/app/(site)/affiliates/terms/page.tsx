import type { Metadata } from 'next';
import Link from 'next/link';
import { AFFILIATE, PAYOUT_WAYS } from '@/lib/affiliate-terms';
import { formatPrice, REFUND_DAYS } from '@/lib/pricing';
import { NOINDEX_FOLLOW, pageMetadata } from '@/lib/seo';
import { formatRevised, SUPPORT_EMAIL } from '@/lib/site';
import { SRC } from '@/lib/sources';

export const runtime = 'edge';

const { oncePercent, monthlyPercent, monthlyPayments, cookieDays, holdDays, payoutHoldDays, terms } = AFFILIATE;
const least = formatPrice(AFFILIATE.minPayoutCents);

export const metadata: Metadata = pageMetadata({
  title: 'Affiliate Terms',
  description: 'The rules of the CarVinLookup affiliate program: what counts as a sale, commissions, refunds, payouts, disclosure, and what is not allowed.',
  path: '/affiliates/terms',
  robots: NOINDEX_FOLLOW,
});

// What people agree to when they apply. After a change of the rules, set AFFILIATE.terms to that day.
// Everything here must be what the code does: src/lib/affiliates.ts, packs.ts, affiliate-program.ts.
export default function AffiliateTermsPage() {
  return (
    <main className="min-h-screen bg-white">
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 prose-content">
        <h1 className="text-4xl font-extrabold text-slate-900 mb-6 tracking-tight">Affiliate Terms</h1>
        <p>Last updated: <time dateTime={terms}>{formatRevised(terms)}</time></p>
        <p>
          These terms are between you and CarVinLookup and apply when you take part in our{' '}
          <Link href="/affiliates">affiliate program</Link>. Our <Link href="/terms">Terms of Service</Link> apply too.
        </p>

        <h2>Joining</h2>
        <p>
          You need to be at least 18 years old and able to make a contract. We decide on each application. Your link earns commissions once we have
          approved you. You are independent: you are not our employee, agent or partner, and can&apos;t make promises in our name.
        </p>

        <h2>Which sales count</h2>
        <ul>
          <li>The buyer opened our site through your link, and pays on carvinlookup.us within {cookieDays} days after that.</li>
          <li>Yours was the last affiliate link they opened.</li>
          <li>They haven&apos;t bought from us before, going by the email address they pay with.</li>
          <li>They aren&apos;t you, or somebody buying for you.</li>
        </ul>
        <p>
          We remember your link in a cookie. When a buyer blocks, deletes or declines cookies, or pays on another device, we can&apos;t see that you sent
          them, and the sale doesn&apos;t count.
        </p>

        <h2>Commissions</h2>
        <ul>
          <li><strong>Packs paid once:</strong> {oncePercent}% of what the buyer pays.</li>
          <li><strong>Monthly plans:</strong> {monthlyPercent}% of each payment, the first one included, for up to {monthlyPayments} payments of that plan.</li>
          <li>When we have agreed on other rates with you, your dashboard shows them, and they apply instead.</li>
          <li>When a buyer pays in another currency, we count our price in US dollars. Commissions are in US dollars.</li>
          <li>
            <strong>Refunds and disputes:</strong> when a buyer gets money back, from us or through their bank, the same share of your commission goes
            back. If we have paid you already, your next commissions make up for it. We don&apos;t ask you to send money back.
          </li>
        </ul>

        <h2>Payouts</h2>
        <ul>
          <li>A commission can be paid {holdDays} days after the payment it belongs to, because buyers can return unused reports for {REFUND_DAYS} days.</li>
          <li>We pay once a month, when at least {least} is ready. Less stays yours and waits for the next month.</li>
          <li>
            We pay by {PAYOUT_WAYS}. You choose one in your dashboard. Not every way works in every country: if yours doesn&apos;t, we agree on another one
            with you.
          </li>
          <li>
            We or the service we pay with (Wise, Mercury or Payoneer) write to the payout email in your dashboard and ask for what is needed. Enter bank
            details only on their secure page, never in an email. Our site never stores them. After you change that email we wait {payoutHoldDays} days.
          </li>
          <li>When a transfer comes back, for example because the bank details weren&apos;t entered in time, the amount returns to your balance and we pay it again.</li>
          <li>We pay the fee for sending. Your bank, or a bank in between, may charge you for receiving or converting money.</li>
          <li>
            Taxes on your commissions are yours to pay. We may ask you for a tax form before a payout, and we may have to report payments to a tax
            authority.
          </li>
        </ul>
        <p>
          Does something look wrong or missing? Write to us within 90 days of the sale, with what you know about it. We check it, and correct our mistakes.
        </p>

        <h2>Say that you are paid</h2>
        <p>
          Wherever you recommend us, say clearly that you earn a commission: close to the link, easy to see and easy to understand, and in videos also
          spoken. &ldquo;Paid link&rdquo; is clear. &ldquo;Affiliate link&rdquo; alone is not. This follows the{' '}
          <a href={SRC.ftcEndorsements.href} target="_blank" rel="noopener">Federal Trade Commission&apos;s guidance</a>. Mark links on websites with{' '}
          <code>rel=&quot;sponsored&quot;</code>.
        </p>

        <h2>What you may say about us</h2>
        <p>
          Only what is true, and what our reports really contain. The list is in your dashboard and on our <Link href="/data-sources">data sources</Link>{' '}
          page. In particular, don&apos;t say that a report contains accident reports, is official or comes from a government agency, or proves that a car
          has no problems. Describe your own experience only if you had it.
        </p>

        <h2>Not allowed</h2>
        <ul>
          <li>ads on the name CarVinLookup, on misspellings of it, or on names that look like it;</li>
          <li>posing as us, for example with a similar domain, logo or email address;</li>
          <li>unwanted email or messages, and comments posted in bulk;</li>
          <li>setting our cookie without a real click, hidden pages or frames, and paid or automated clicks;</li>
          <li>invented reviews, coupons or discounts, and paying people to buy;</li>
          <li>publishing or selling reports, which our Terms of Service forbid;</li>
          <li>showing our links next to illegal, hateful or sexual content;</li>
          <li>software that adds or changes links in somebody else&apos;s browser.</li>
        </ul>
        <p>We look at what affiliates publish about us, and may ask you to change it.</p>

        <h2>Our name and banners</h2>
        <p>You may use our name and the banners in your dashboard to link to us while you are in the program. Please don&apos;t change them.</p>

        <h2>When it ends</h2>
        <ul>
          <li>You can stop at any time, and so can we, with an email.</li>
          <li>We can pause your links at once when we see something these terms don&apos;t allow, or signs of fraud. We tell you why if you ask.</li>
          <li>While your links are paused, and after the end, new payments don&apos;t earn a commission, also not later on. That includes later payments of monthly plans you brought.</li>
          <li>
            What you earned before stays yours. During a pause and after the end we pay it once it is ready, also when it is less than {least}. The
            exception is a sale that came about in a way these terms forbid: it earns nothing. We can hold a payout while we check that, and tell you when
            we do. A correction of your balance is in your dashboard with its reason.
          </li>
        </ul>

        <h2>Changes</h2>
        <p>
          We can change these terms and the rates. We tell you by email at least 30 days before. New rates count for new sales; a monthly plan that you
          brought before keeps its rate and its number of payments. If you don&apos;t agree, you can stop.
        </p>

        <h2>Your data</h2>
        <p>
          We keep what you tell us when you apply, your payout email and how you want to be paid, your clicks as daily totals, your commissions and your payouts, to run the program
          and to pay you. Our <Link href="/privacy">Privacy Policy</Link> says more.
        </p>

        <h2>Our responsibility</h2>
        <p>
          We owe you the commissions these terms describe. We don&apos;t promise how much you will earn, or that the site and the tracking always work
          without a break. As far as the law allows, we are not liable for lost profit or indirect damage from the program.
        </p>

        <h2>Questions</h2>
        <p>Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
      </article>
    </main>
  );
}
