import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { adminSecret, COOKIE_NAME, verifySession } from '@/lib/auth';
import { getEnv } from '@/lib/cf';

/**
 * Every admin page calls this first, before it loads anything. The middleware sends
 * signed-out visitors to the login page too, but it may not be the only lock: it matches on
 * the address, and Next.js serves a page under more than one (its data file "/admin.rsc"
 * doesn't match "/admin/:path*", and several Next.js advisories of 2026 are ways around
 * middleware). The layout can't do this job: Next.js can render a page without it.
 */
export async function requireAdminPage(): Promise<void> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!(await verifySession(token, adminSecret(await getEnv())))) redirect('/admin/login');
}
