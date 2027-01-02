import Link from 'next/link';
import { CheckLandingPage, checkMetadata } from '@/components/checks/CheckLandingPage';
import { ext } from '@/components/problems/Table';
import { CRASH_REPORT_ANSWER } from '@/lib/crash-reports';
import { SRC } from '@/lib/sources';
import { TRUCK_CHECK_PATH } from '@/lib/truck-check';

export const runtime = 'edge';
export const metadata = checkMetadata('accident-check');

export default function Page() {
  return (
    <CheckLandingPage slug="accident-check">
      <div className="prose-content">
        <h2 id="crash-reports" className="scroll-mt-24">Can you look up a car&apos;s crash report by VIN?</h2>
        <p>{CRASH_REPORT_ANSWER}</p>
        <ul>
          <li>
            <strong>Arkansas:</strong> the State Police keeps the reports of all crashes in the state, also those of the local police. Its{' '}
            <a href={SRC.arCrashes.href} {...ext}>search by VIN</a> is free and finds the reports about a car.{' '}
            <a href={SRC.arCrashFees.href} {...ext}>A copy costs $25</a>, or $10 if you were in the crash.
          </li>
          <li>
            <strong>Georgia:</strong> the website that sells the reports{' '}
            <a href={SRC.gaCrashes.href} {...ext}>asks for a last name, the date of the crash</a>, and one more detail, which can be the VIN.
          </li>
          <li>
            <strong>Virginia:</strong> no crash reports, but a summary of the DMV&apos;s own records.{' '}
            <a href={SRC.vaInquiry.href} {...ext}>It costs $12</a> and can name water damage, for example. You need the VIN, the make, and the
            model.
          </li>
          <li>
            <strong>Heavy trucks and buses, in every state:</strong> the U.S. Department of Transportation publishes their crashes. Our{' '}
            <Link href={TRUCK_CHECK_PATH}>free truck lookup</Link> finds them by VIN.
          </li>
        </ul>
        <p>
          Anywhere else, the seller is your best source. Ask when and where the crash was, and who was driving. With these details, the seller
          can order the report and show it to you.
        </p>
      </div>
    </CheckLandingPage>
  );
}
