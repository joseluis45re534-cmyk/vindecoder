import { AFFILIATE } from '@/lib/affiliate-terms';
import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { formatRevised, pageRevised, SUPPORT_EMAIL } from '@/lib/site';
import JsonLd from '@/components/JsonLd';
import { topLevelBreadcrumbLd } from '@/lib/structured-data';

export const runtime = 'edge';

// Set by hand in lib/site.ts when this policy changes — never computed at render time.
const UPDATED = pageRevised('/cookies');

export const metadata: Metadata = pageMetadata({
  title: 'Cookie Policy',
  description:
    'What cookies and local storage CarVinLookup uses: essential sign-in cookies, Google Analytics and Ads cookies only if you accept, and how to control them.',
  path: '/cookies',
});

export default function CookiePage() {
  return (
    <main className="min-h-screen bg-white">
      <JsonLd data={topLevelBreadcrumbLd('Cookie Policy', '/cookies')} />
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 prose-content">
        <h1 className="text-4xl font-extrabold text-slate-900 mb-6 tracking-tight">Cookie Policy</h1>
        <p>
          Last updated: <time dateTime={UPDATED}>{formatRevised(UPDATED)}</time>
        </p>
        <p>
          This policy explains the cookies and similar storage technologies CarVinLookup uses, and how you can control them.
          For how we handle personal data generally, see our <Link href="/privacy">Privacy Policy</Link>.
        </p>

        <h2>What we use</h2>
        <ul>
          <li>
            <strong>Essential.</strong> If you have an account, sign-in cookies keep you signed in, so you can open your
            reports on any device and manage your subscription. A separate session cookie keeps administrators signed in
            to the admin panel. The site cannot function correctly without essential cookies, so they cannot be disabled.
          </li>
          <li>
            <strong>Your cookie choice.</strong> Our cookie banner (shown while Google measurement is on) remembers whether
            you accepted or declined optional cookies in a <code>cvl_consent</code> cookie, for one year.
          </li>
          <li>
            <strong>Partner links.</strong> If you come to us through the link of an affiliate partner, a{' '}
            <code>cvl_ref</code> cookie remembers which partner sent you, for {AFFILIATE.cookieDays} days, so that we can pay
            them a commission if you buy. It says nothing about you. If you decline cookies in our banner, it is deleted.
          </li>
          <li>
            <strong>Local storage.</strong> Our support chat widget stores anonymous visitor and conversation IDs so your
            chat continues if you reload the page. When you enter your email for a free vehicle preview, it is saved in
            local storage so you don&apos;t have to retype it, together with a note of the text about our emails that stood
            there. After a purchase, a short note there records that it was
            counted, so reloading the page doesn&apos;t count it again. When you go to checkout, your browser also keeps
            the payment reference and the email you used, so a report you bought opens there again without signing in.
            It also remembers which pack you chose, and that you bought several reports, to remind you of the unused ones.
            Signing out removes the payment reference, your email and these notes, and clearing your browser&apos;s site data removes all of it.
          </li>
          <li>
            <strong>Analytics.</strong> Our own first-party analytics records individual events — the page, the referring
            page, your country, and the VIN for lookups — and Cloudflare Web Analytics, from our hosting provider, counts
            page views too. Neither uses cookies.
          </li>
          <li>
            <strong>Google &ldquo;Add as a preferred source&rdquo; button.</strong> This footer button loads a script from
            Google on every page. Google may read or set its own google.com cookies, governed by Google&apos;s privacy
            policy; you can block third-party cookies in your browser settings.
          </li>
          <li>
            <strong>Google Analytics and Google Ads.</strong> We measure visits, and which of our ads lead to purchases,
            with the Google tag. It runs in Google&apos;s consent mode: no cookies until you accept in our banner, though it
            may send cookieless measurement pings to Google before then. After you accept, Google Analytics sets{' '}
            <code>_ga</code> (tells visitors apart) and <code>_ga_&lt;ID&gt;</code> (keeps a visit together), each for up to
            two years, and Google may set further cookies on our site that link a purchase to the ad that was clicked. If
            you decline, none of these are set.
          </li>
        </ul>

        <h2>Payment provider</h2>
        <p>
          During checkout, our payment processor (Stripe) may set its own cookies to process payments securely and
          prevent fraud. These are governed by Stripe&apos;s own cookie and privacy policies.
        </p>

        <h2>Controlling cookies</h2>
        <p>
          You can block or delete cookies through your browser settings, and clear local storage the same way. Disabling
          essential cookies may break parts of the site (such as signing in). To change a cookie-banner choice, delete the{' '}
          <code>cvl_consent</code> cookie (or clear this site&apos;s data) and the banner will appear again.
        </p>

        <h2>Questions</h2>
        <p>
          Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> or use our{' '}
          <Link href="/contact">contact page</Link>.
        </p>
      </article>
    </main>
  );
}
