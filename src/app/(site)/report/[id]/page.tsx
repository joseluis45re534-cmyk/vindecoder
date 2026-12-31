import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import JsonLd from '@/components/JsonLd';
import ReportView from '@/components/report/ReportView';
import SampleReportGuide from '@/components/report/SampleReportGuide';
import { getSampleReport } from '@/lib/sample-reports';
import { getSampleGuide } from '@/lib/sample-report-guides';
import { sampleReportLd, topLevelBreadcrumbLd } from '@/lib/structured-data';
import { SITE_URL, SITE_NAME } from '@/lib/site';
import { emailOwnsReport } from '@/lib/account';
import { reportsLeft } from '@/lib/packs';
import { getEnv } from '@/lib/cf';
import { followupSwitches } from '@/lib/followups';
import { whoIsSignedIn } from '@/lib/signed-in';

export const runtime = 'edge';

// Sample reports (curated, fictional VINs — see lib/sample-reports.ts) are
// indexable, labeled educational content. Every other VIN is a real or
// potential customer's report and must never be indexed or leak vehicle
// identity into crawlable metadata — see robots.ts for the matching allow
// carve-out that opens exactly these sample paths and nothing else under
// /report/.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const sample = getSampleReport(id);

  if (sample) {
    // title.absolute guarantees the exact string is used with no ambiguity
    // around whether the root layout's title.template gets applied to a
    // dynamic-route generateMetadata result — keep the site's "X | CarVinLookup"
    // convention explicit here rather than relying on template inheritance.
    const title = `Sample report: ${sample.title} | ${SITE_NAME}`;
    // Each sample's own scenario (clean, theft record, salvage, lien) — one shared
    // template description made the four look like duplicates to Google.
    const description =
      getSampleGuide(sample.vin)?.metaDescription ??
      `Sample CarVinLookup report for a ${sample.title}: title status, damage, odometer, theft, liens, and recalls. An illustrative example only.`;
    const url = `${SITE_URL}/report/${sample.vin}`;
    return {
      title: { absolute: title },
      description,
      alternates: { canonical: `/report/${sample.vin}` },
      robots: { index: true, follow: true },
      openGraph: {
        type: 'website',
        siteName: SITE_NAME,
        title,
        description,
        url,
        locale: 'en_US',
        images: [{ url: sample.img, width: 800, height: 450, alt: sample.alt }],
      },
      twitter: { card: 'summary_large_image', title, description, images: [sample.img] },
    };
  }

  // Real report — generic, non-identifying metadata; never indexed.
  return {
    title: { absolute: `Vehicle history report | ${SITE_NAME}` },
    description: 'Your CarVinLookup vehicle history report.',
    robots: { index: false, follow: false },
  };
}

export default async function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sample = getSampleReport(id);
  const guide = sample ? getSampleGuide(sample.vin) : undefined;

  // A signed-in visitor already gave us their email at sign-up — skip the
  // pre-preview email gate and log the preview under their account email.
  // Guarded so a missing Supabase config just falls through to the gate.
  let initialEmail: string | undefined;
  // This account already unlocked the vehicle: show the report, not the checkout.
  let owned = false;
  // Reports this account has paid for and not used yet.
  let unused = 0;
  // Somebody is signed in, but we couldn't look up what they own: the checkout then says so.
  let unchecked = false;
  // Our emails after a preview are on: the email question then says what people agree to.
  let followups = false;
  try {
    // Sample reports have no email gate, so skip the auth round-trip for them.
    if (!sample) {
      const env = await getEnv();
      const user = await whoIsSignedIn();
      initialEmail = user?.email;
      unchecked = user === undefined;
      if (initialEmail) {
        owned = await emailOwnsReport(env, initialEmail, id.toUpperCase());
        if (!owned) unused = await reportsLeft(env, initialEmail);
      } else {
        // Never worth a long wait: without an answer the form leaves the emails out, and nobody gets any.
        const off = new Promise<false>((r) => setTimeout(() => r(false), 1500));
        followups = await Promise.race([followupSwitches(env).then((s) => s.on), off]);
      }
    }
  } catch {
    unchecked = true; // the database didn't answer
  }

  return (
    <>
      {sample && (
        <JsonLd
          data={[
            sampleReportLd({ vin: sample.vin, title: sample.title, url: `${SITE_URL}/report/${sample.vin}` }),
            topLevelBreadcrumbLd(`Sample report: ${sample.title}`, `/report/${sample.vin}`),
          ]}
        />
      )}
      {sample ? (
        // Indexable sample: render inline (no Suspense) so the H1 and report rows
        // are in the initial HTML, not a hidden streaming chunk that
        // non-JavaScript crawlers and AI extractors skip.
        <ReportView id={id} sample={sample}>
          {guide && <SampleReportGuide guide={guide} />}
        </ReportView>
      ) : (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-slate-50"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>}>
          <ReportView id={id} sample={sample} initialEmail={initialEmail} owned={owned} unchecked={unchecked} unused={unused} followups={followups} />
        </Suspense>
      )}
    </>
  );
}
