import FollowupsPanel from '@/components/admin/FollowupsPanel';
import { requireAdminPage } from '@/lib/admin-page';
import { getEnv } from '@/lib/cf';
import { followupOverview, type FollowupOverview } from '@/lib/followup-admin';
import { shortError } from '@/lib/short-error';

export const runtime = 'edge';

export default async function FollowupsPage() {
  await requireAdminPage();
  let data: FollowupOverview | null = null;
  try {
    data = await followupOverview(await getEnv());
  } catch (err) {
    console.error('[admin] follow-ups failed to load:', shortError(err));
  }
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">Follow-up emails</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          For people who looked at a free preview, or left the payment page. At most four emails in 30 days, about one car, in the U.S. only.
        </p>
      </div>
      {data ? (
        <FollowupsPanel data={data} />
      ) : (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          The follow-ups could not be loaded. Please reload the page.
        </p>
      )}
    </div>
  );
}
