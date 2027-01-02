import Link from 'next/link';
import { CheckLandingPage, checkMetadata } from '@/components/checks/CheckLandingPage';
import { NoteTable, ext, tableLink } from '@/components/problems/Table';
import { LIEN_LOOKUPS, LIEN_LOOKUPS_CHECKED } from '@/lib/lien-lookups';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { stateAnchor, statesText } from '@/lib/state-rules';

export const runtime = 'edge';
export const metadata = checkMetadata('lien-check');

export default function Page() {
  return (
    <CheckLandingPage slug="lien-check">
      <div className="prose-content">
        <h2 id="how" className="scroll-mt-24">How do you check if a car has a lien?</h2>
        <p>Do all four steps before you pay. Each one can show something that the others miss.</p>
        <ol>
          <li>
            <strong>Read the title.</strong> Look for a lienholder&apos;s name on the front, and for a stamp, a signature, or a letter that
            releases the lien. The VIN on the title has to be the one on the car, and the owner&apos;s name the one on the seller&apos;s ID. If
            the seller has no paper title, the lender may hold it, or it is an{' '}
            <Link href="/blog/electronic-car-title">electronic title</Link>.
          </li>
          <li>
            <strong>Ask the state that issued the title.</strong> In {statesText(LIEN_LOOKUPS)}, you can see online whether a car has a
            lien. <a href="#lookups">Here are their lookups</a>.
          </li>
          <li>
            <strong>Run the VIN.</strong> Our report shows lien records of the National Vehicle Service, with the lender and the date when they
            are on file, and the states where the car had a title. A report with NMVTIS data alone doesn&apos;t answer the question: liens
            aren&apos;t on the Justice Department&apos;s list of <a href={SRC.nmvtis.href} {...ext}>what it contains</a>.
          </li>
          <li>
            <strong>Call the lender together with the seller.</strong> Take the number from the lender&apos;s own website. Ask whether the loan
            is open, how much is left to pay, and when the release will be sent.
          </li>
        </ol>

        <h2 id="lookups" className="scroll-mt-24">Which states show liens online?</h2>
        <p>
          These {statesText(LIEN_LOOKUPS)} do, and it&apos;s free. In most of them, the VIN is all you need. Each one knows only its own
          titles, so use the state that issued the title of this car.
        </p>
      </div>
      <NoteTable
        caption="Official lien lookups, state by state"
        columns={['State', 'What you enter', 'What it shows']}
        rows={LIEN_LOOKUPS.map((l) => ({
          id: `lien-${stateAnchor(l)}`,
          name: (
            <>
              <a href={l.href} {...ext} className={tableLink}>{l.state}</a>
              <span className="block text-xs font-normal text-slate-500">{l.by}</span>
            </>
          ),
          value: l.enter,
          note: l.shows,
        }))}
      />
      <div className="prose-content">
        <p>
          We read these pages on {formatRevised(LIEN_LOOKUPS_CHECKED)} and searched the websites of all 50 states for more.
        </p>

        <h2 id="other-states" className="scroll-mt-24">What if your state has no lien lookup?</h2>
        <p>
          Go to the title office together with the seller. The office has the state&apos;s own record in front of it, so pay when it confirms
          that the title can be put in your name. This is also{' '}
          <a href={SRC.azLiens.href} {...ext}>Arizona&apos;s advice to buyers</a>.
        </p>
        <p>
          You can also ask the state for the title record before you meet. Georgia mails you{' '}
          <a href={SRC.gaPrintout.href} {...ext}>a printout for $1</a> that shows how many lienholders are on file. Many other states give such
          records out only for a reason that the law allows. Nevada, for example, wants{' '}
          <a href={SRC.nvRecords.href} {...ext}>proof of your legal right to it</a>, such as a bill of sale.
        </p>

        <h2 id="results" className="scroll-mt-24">What does the result mean?</h2>
        <p>A lien on record isn&apos;t always an open loan, and a clean result doesn&apos;t cover everything.</p>
      </div>
      <NoteTable
        caption="What the result of a lien check means"
        columns={['Result', 'What it means', 'What to do']}
        rows={[
          {
            id: 'result-lien', name: 'A lien is listed', value: 'Somebody has a claim on record, most often a lender',
            note: <>Ask for the lien release, and call the lender. The loan may be paid by now: in <a href={SRC.ohLienRelease.href} {...ext} className={tableLink}>Ohio</a> and <a href={SRC.wvTitles.href} {...ext} className={tableLink}>West Virginia</a>, a lien that was released on paper stays in the records until the title is cleared at an office.</>,
          },
          {
            id: 'result-released', name: 'Released or canceled', value: 'The lender has given up its claim',
            note: <>Check whether a second lien is listed. Ask for a copy of the release, in case the title office wants to see it.</>,
          },
          {
            id: 'result-none', name: 'No lien', value: 'This state has none on file today',
            note: <>Another state may have one, and <a href={SRC.uccRepairLien.href} {...ext} className={tableLink}>a repair shop&apos;s claim</a> may not be in the lookup. Arizona adds new liens every day, so <a href={SRC.azLiens.href} {...ext} className={tableLink}>look and transfer the title on the same day</a>.</>,
          },
          {
            id: 'result-nothing', name: 'Nothing found', value: 'The search found no title for this number',
            note: <>Compare all 17 characters. Then read which state issued the title, and use the lookup of that state.</>,
          },
        ]}
      />
      <div className="prose-content">
        <h2 id="lien" className="scroll-mt-24">What is a lien on a car?</h2>
        <p>
          A lien is a legal claim on the car by someone other than the owner, most often the bank or finance company whose loan paid for it. The
          car is the security for the loan: if the borrower stops paying, the lender can take it back. The Federal Trade Commission says that
          the creditor <a href={SRC.ftcFinance.href} {...ext}>has a lien on the car&apos;s title</a>, and in some cases keeps the title itself,
          until the contract is paid in full.
        </p>
        <p>
          Not every lien comes from a car loan. A repair shop that hasn&apos;t been paid can have a claim on a car that it is holding. In
          Arizona, <a href={SRC.azLiens.href} {...ext}>unpaid child support and court fines</a> can block the transfer as well. So ask whether
          anyone at all has a claim on the car, not only whether the loan is paid.
        </p>

        <h2 id="lienholder" className="scroll-mt-24">What is a lienholder on a car?</h2>
        <p>
          The lienholder is the person or company that has the claim: usually the bank, credit union, or finance company that lent the money.
          The title normally names it. Some states call it the{' '}
          <Link href="/blog/registered-owner-vs-legal-owner">legal owner</Link>, while the person who drives the car is the registered owner.
        </p>
        <p>
          While the loan is open, the lender may hold the paper title, or the state keeps it as an electronic record. So a seller with a loan
          often has no title to show you. That is normal, but it makes the lender your next call.
        </p>

        <h2 id="why" className="scroll-mt-24">Why does an open lien matter?</h2>
        <p>
          You can lose the car. Under the model law that states use for secured loans, the lender&apos;s claim{' '}
          <a href={SRC.uccLien.href} {...ext}>continues after the car is sold</a>, unless the lender agreed to give it up. New York&apos;s DMV
          tells buyers that without proof of payment, <a href={SRC.nyBuyer.href} {...ext}>the lienholder could repossess the car</a> from them.
        </p>
        <p>
          You may also not get a title. While a lien is on record, the state may refuse to issue one in your name, or it may put the old lender
          on yours.
        </p>

        <h2 id="buying" className="scroll-mt-24">Can you safely buy a car that still has a loan?</h2>
        <p>
          Yes, when the money goes to the right place. Ask for the lender&apos;s name and the payoff amount in writing. Then pay at the
          lender&apos;s office or at a bank, so that the payoff goes straight to the lender. Keep the rest of the money until you have the lien
          release, or a title without a lienholder.
        </p>
        <p>
          If the payoff is more than your price, the seller has to add the difference at the same time. If they can&apos;t, the lien stays on
          the car, so walk away. At a dealer, get the promise to pay off the old loan in the purchase contract. Our guide goes through{' '}
          <Link href="/blog/how-to-buy-a-car-with-a-lien">buying a car with a lien</Link> step by step, and another one is for{' '}
          <Link href="/blog/how-to-sell-a-car-with-a-loan">selling a car with a loan</Link>.
        </p>

        <h2 id="release" className="scroll-mt-24">What should a lien release say?</h2>
        <p>
          It is the lender&apos;s signed statement that the debt is paid and its claim is over. Ask for the original, and compare the VIN on it
          with the car.
        </p>
        <p>
          Each state has its own list. New York wants{' '}
          <a href={SRC.nyLienRelease.href} {...ext}>the lender&apos;s official letterhead and the signature of an authorized officer</a>; a
          letter from a private person has to be notarized. Indiana asks for{' '}
          <a href={SRC.inLien.href} {...ext}>the owner&apos;s name, the date, and the car&apos;s year, make, and VIN</a>. Look at your own
          state&apos;s list before the sale, because a missing detail can hold up your title. Here is{' '}
          <Link href="/blog/lien-release-letter">what a lien release letter must say</Link>, with a template.
        </p>
      </div>
    </CheckLandingPage>
  );
}
