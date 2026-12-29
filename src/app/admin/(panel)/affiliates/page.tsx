import { requireAdminPage } from '@/lib/admin-page';
import { allAffiliates, notDue } from '@/lib/affiliate-program';
import { AFFILIATE } from '@/lib/affiliate-terms';
import { getEnv } from '@/lib/cf';
import { formatPrice } from '@/lib/pricing';
import { shortError } from '@/lib/short-error';
import AffiliateList, { UndoPayout } from '@/components/admin/AffiliateList';

export const runtime = 'edge';

export default async function AffiliatesPage() {
  await requireAdminPage();
  let data: Awaited<ReturnType<typeof allAffiliates>> | null = null;
  try {
    data = await allAffiliates(await getEnv());
  } catch (err) {
    console.error('[admin] affiliates failed to load:', shortError(err));
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">Affiliates</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Usual rates: {AFFILIATE.oncePercent}% of packs paid once, {AFFILIATE.monthlyPercent}% of monthly plans for {AFFILIATE.monthlyPayments} payments.
          You promised a payout once a month from {formatPrice(AFFILIATE.minPayoutCents)}. You send the money yourself, by bank transfer (Wise or Mercury).
        </p>
      </div>
      {!data ? (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          The affiliates could not be loaded. Please reload the page.
        </p>
      ) : (
        <>
          <AffiliateList rows={data.rows.map((a) => ({ ...a, why: notDue(a, a.ready) }))} />
          <section className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-x-auto">
            <h3 className="font-bold text-slate-900 px-5 pt-5 pb-3">Payouts written down</h3>
            {data.payouts.length === 0 ? <p className="px-5 pb-5 text-sm text-slate-500">None yet.</p> : (
              <table className="w-full text-sm min-w-[640px]">
                <thead className="bg-slate-50 text-slate-500 text-left">
                  <tr>{['Day (UTC)', 'Affiliate', 'Amount', 'To', 'Transfer number', 'Sent back, or a mistake?'].map((h) => <th key={h} className="px-5 py-3 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.payouts.map((p) => (
                    <tr key={p.reference}>
                      <td className="px-5 py-3">{p.created_at.slice(0, 10)}</td>
                      <td className="px-5 py-3">{p.code ?? '–'}</td>
                      <td className="px-5 py-3 font-semibold">{formatPrice(p.cents)}</td>
                      <td className="px-5 py-3">{p.paid_to}</td>
                      <td className="px-5 py-3 font-mono text-xs">{p.reference}</td>
                      <td className="px-5 py-3"><UndoPayout id={p.affiliate_id} reference={p.reference} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  );
}
