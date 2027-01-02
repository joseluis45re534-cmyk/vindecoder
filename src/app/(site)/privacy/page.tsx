import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMetadata } from '@/lib/seo';
import { FOLLOWUP } from '@/lib/followup-terms';
import { formatRevised, pageRevised, SUPPORT_EMAIL } from '@/lib/site';
import JsonLd from '@/components/JsonLd';
import { topLevelBreadcrumbLd } from '@/lib/structured-data';

export const runtime = 'edge';

// Set by hand in lib/site.ts when this policy changes — never computed at render time.
const UPDATED = pageRevised('/privacy');

export const metadata: Metadata = pageMetadata({
  title: 'Privacy Policy',
  description:
    'How CarVinLookup collects, uses, and protects your information when you run a vehicle history report.',
  path: '/privacy',
});

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-white">
      <JsonLd data={topLevelBreadcrumbLd('Privacy Policy', '/privacy')} />
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 prose-content">
        <h1 className="text-4xl font-extrabold text-slate-900 mb-6 tracking-tight">Privacy Policy</h1>
        <p>
          Last updated: <time dateTime={UPDATED}>{formatRevised(UPDATED)}</time>
        </p>
        <p>
          CarVinLookup respects your privacy. This policy explains what we collect and how we use it. By using the site you
          agree to the practices described here.
        </p>
        <h2>Information we collect</h2>
        <ul>
          <li>
            <strong>VIN lookups</strong> you enter to generate a report, and the email address you give to see a free
            vehicle preview (your browser also keeps that email in local storage so you don&apos;t have to retype it).
          </li>
          <li>
            <strong>Account &amp; billing details</strong> (email, your name if you gave one, payment confirmation) when you
            create an account or purchase a report.
          </li>
          <li><strong>Messages you send us</strong> through the support chat or the contact form.</li>
          <li>
            <strong>Your IP address and approximate location</strong> (country). We use the IP address to rate-limit
            previews, checkouts without an account, the support chat, the contact form, our page counts, and sign-in attempts
            (the counters keep only a hash of it), and we store a hashed version with each VIN lookup.
          </li>
          <li>
            <strong>Usage data</strong>: the pages you view, the page you came from, your country, and the VIN for lookups,
            recorded by our own first-party analytics without cookies; Cloudflare Web Analytics also counts page views
            without cookies, and Google Analytics measures visits as described below.
          </li>
          <li>
            <strong>Which partner sent you</strong>, if you came through an affiliate partner&apos;s link. We keep it with your
            purchase to pay the partner a commission. We don&apos;t tell partners who you are or which vehicle you checked.
          </li>
          <li>
            <strong>If you are an affiliate partner</strong>: what you write in your application, your payout email and how you want to be paid, your
            commissions and your payouts. We use it to run the program, to pay you and to keep our books. We pay
            through Wise, Mercury or Payoneer, which get your name and payout email from us and your bank details from you.
          </li>
        </ul>
        <h2>How we use it</h2>
        <p>To generate your reports, process payments, provide support, prevent fraud, and improve the service. We do not sell your personal information.</p>
        <h2 id="emails" className="scroll-mt-24">Emails about a vehicle you looked up</h2>
        <p>
          If the free preview form told you about these emails, we use the address you entered there to send you up to{' '}
          {FOLLOWUP.emails} emails in {FOLLOWUP.roundDays} days about the vehicle you looked up, with offers. We do this only for visitors in
          the United States. For this we keep the address, the VIN, what the free preview showed, whether you opened the
          payment page and which reports you chose there, when you agreed and to which text, your country, and which emails we
          sent. We also note when you open our page from a link in one of them. The emails contain no tracking pixel: their pictures are the same
          files for everybody and don’t tell us who opened an email.
        </p>
        <p>
          They stop when you buy a report. The unsubscribe link in every one of them stops them for good, and so does a message to{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. We then keep your address on a list of people we no longer
          write to. Emails that belong to an order of yours still reach you.
        </p>
        <h2>Service providers</h2>
        <ul>
          <li>
            <strong>Stripe</strong> processes payments and subscriptions and emails your receipt. We never store full card
            numbers on our servers.
          </li>
          <li>
            <strong>Supabase</strong> runs account sign-in, including the emails with a sign-in link. If you buy without an
            account, we may give Supabase the email address you paid with right after the payment, so that it can send you a
            sign-in link to your report. That prepares an account for this address, which starts when you open the link.
          </li>
          <li>
            <strong>Resend</strong> delivers the order confirmations we send ourselves, so it handles your email address and
            what the email says: the vehicle, its VIN, the link that opens your report, and your payment (amount, date, card
            type and last four digits, order number and next payment). It also delivers our mails to affiliate partners about
            their application and payouts, and the emails about a vehicle you looked up, if you agreed to them. It tells us when
            an email could not be delivered or was marked as spam.
          </li>
          <li><strong>Cloudflare</strong> hosts the site, protects it from abuse, and provides cookieless web analytics.</li>
          <li>
            <strong>Anthropic</strong> powers the support chat assistant: your chat messages are sent to Anthropic&apos;s API
            to generate replies, and the conversation is stored in our database so our team can follow up.
          </li>
          <li>
            <strong>Our vehicle-data providers</strong> receive the VIN you enter in order to return that vehicle&apos;s
            records (see <Link href="/data-sources">Data Sources</Link>). Vehicle photos, make logos and the pictures and
            styles inside a report can load from third-party hosts (such as our data provider&apos;s servers,
            retail.photos.vin, goodcar.com, and auction sites); those hosts see your IP address and the address of the file,
            which can include the VIN.
          </li>
          <li>
            <strong>The U.S. Department of Transportation and New York State</strong> answer two free lookups on our site: the
            truck lookup and the mileage lookup for New York. Your browser sends the VIN you type there straight to their
            servers, which also see your IP address. We don&apos;t receive that VIN and don&apos;t store it.
          </li>
          <li>
            <strong>Google</strong> provides the &ldquo;Add as a preferred source&rdquo; button in our footer. Its script
            loads from news.google.com on every page, so Google receives your IP address and browser details, and it may
            read or set its own google.com cookies under Google&apos;s privacy policy.
          </li>
          <li>
            <strong>Google Analytics and Google Ads</strong> measure how visitors use the site and which of our ads lead to
            purchases, through the Google tag. Google receives your IP address and browser details, the pages
            you view, and events such as a preview request, the start of a checkout, and a purchase with its amount and a
            scrambled order number. We never send it your email address, your card details or the link that opens a report
            you bought. We also take VINs out of the page addresses we send, but Google&apos;s script can read the address
            of the page it runs on, and a report page&apos;s address contains the VIN. The tag runs in Google&apos;s consent
            mode: it sets no cookies until you accept them in our cookie banner, but it may send cookieless measurement
            pings to Google before then.
          </li>
        </ul>
        <h2>Data sources</h2>
        <p>Vehicle records originate from NMVTIS, state motor vehicle departments, insurers, salvage and auction sources, the National Vehicle Service, NHTSA and Black Book, and are governed by their respective terms.</p>
        <h2>Your choices</h2>
        <p>
          You can request access to or deletion of your account data by contacting{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. See our <Link href="/cookies">Cookie Policy</Link> for the
          cookies and browser storage the site uses.
        </p>
      </article>
    </main>
  );
}
