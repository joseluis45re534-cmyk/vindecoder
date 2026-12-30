import type { Metadata } from 'next';
import { isUuid } from '@/lib/ip';
import { NOINDEX_FOLLOW, pageMetadata } from '@/lib/seo';
import { SUPPORT_EMAIL } from '@/lib/site';

export const runtime = 'edge';

export const metadata: Metadata = {
  ...pageMetadata({ title: 'Unsubscribe', description: 'Stop our emails about vehicles you looked up on CarVinLookup.', path: '/unsubscribe' }),
  robots: NOINDEX_FOLLOW,
  referrer: 'no-referrer', // the address holds the id of the email
};

// A plain form, so it works without JavaScript. The page itself changes nothing.
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { m, done, failed } = await searchParams;
  const mail = isUuid(m) ? m : null;
  return (
    <main className="min-h-[60vh] flex items-center justify-center bg-slate-50 px-4 py-16">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-900/5 p-7 text-center">
        {done ? (
          <>
            <h1 className="font-display text-2xl font-bold text-slate-900">You are unsubscribed</h1>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              We won&apos;t send you emails about vehicles you look up any more. If you buy a report, you still get the emails that
              belong to your order.
            </p>
          </>
        ) : mail ? (
          <>
            <h1 className="font-display text-2xl font-bold text-slate-900">Stop these emails?</h1>
            {failed && (
              <p role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-slate-700">
                That did not work. Please try again in a minute, or write to{' '}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary underline">{SUPPORT_EMAIL}</a>.
              </p>
            )}
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">You won&apos;t get emails or offers about vehicles you looked up any more.</p>
            {/* The id is a field, not part of the address: Google's script reports where a form goes. */}
            <form method="post" action="/api/unsubscribe" className="mt-6">
              <input type="hidden" name="m" value={mail} />
              <button type="submit" className="w-full bg-primary text-white font-bold py-3 rounded-xl hover:brightness-110 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2">
                Unsubscribe
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="font-display text-2xl font-bold text-slate-900">Unsubscribe</h1>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              Please open the link &ldquo;Unsubscribe&rdquo; in one of our emails. Or write to{' '}
              <a href={`mailto:${SUPPORT_EMAIL}?subject=Unsubscribe`} className="font-semibold text-primary underline">{SUPPORT_EMAIL}</a> from the
              address you want us to stop writing to.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
