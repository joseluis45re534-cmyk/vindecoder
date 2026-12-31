import type { Metadata } from 'next';
import Link from 'next/link';
import PaymentCalculator from '@/components/PaymentCalculator';
import CalculatorPage from '@/components/calculators/CalculatorPage';
import NumberTable from '@/components/calculators/NumberTable';
import { LOAN_START, loanBalance, loanInterest, loanPayment, usd0, usd2 } from '@/lib/calculators';
import { pageMetadata } from '@/lib/seo';
import { SRC } from '@/lib/sources';

export const runtime = 'edge';

export const metadata: Metadata = pageMetadata({
  title: 'Auto Loan Calculator: Monthly Car Payment',
  description:
    'Free auto loan calculator. Enter the price, down payment, APR, and term to see your monthly car payment and total interest, with a payment table by rate.',
  path: '/auto-loan-calculator',
});

// The example is what the calculator shows before you touch it.
const { apr, months } = LOAN_START;
const amount = LOAN_START.price - LOAN_START.down;
const LONGER = 72;
const RATES = [4, 6, 8, 10, 12, 15, 18];
const TERMS = [36, 48, 60, 72, 84];
const payment = loanPayment(amount, apr, months);
const longer = loanPayment(amount, apr, LONGER);
const monthlyRate = apr / 1200;

const answer =
  `Your monthly car payment depends on three things: the amount you borrow, the APR, and the number of months. A ${usd0.format(amount)} loan at ${apr}% APR for ${months} months ` +
  `costs ${usd2.format(payment)} a month and ${usd0.format(loanInterest(amount, apr, months))} in interest. Over ${LONGER} months the payment falls to ${usd2.format(longer)}, ` +
  `but the interest rises to ${usd0.format(loanInterest(amount, apr, LONGER))}.`;

const faq = [
  { q: 'How is a car loan payment calculated?', a: 'From the amount you borrow (the price minus your down payment), the APR, and the number of months. Every payment is the same size. It first covers the interest for that month, and the rest pays down the loan.' },
  { q: 'How much is the payment on a $30,000 car loan?', a: `At ${apr}% APR, a $30,000 loan costs ${usd2.format(loanPayment(30000, apr, 60))} a month over 60 months and ${usd2.format(loanPayment(30000, apr, 72))} over 72 months. Another rate changes the payment, so enter the APR you were offered.` },
  { q: 'Does a longer loan term lower my payment?', a: 'Yes, but you pay more interest in total. A shorter loan costs more per month and less overall.' },
  { q: 'Why check a vehicle history before financing?', a: 'A salvage or branded title can make a car harder to finance and insure, and lowers resale value. Running the VIN first protects the money you are about to borrow.' },
];

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;

export default function AutoLoanCalculatorPage() {
  return (
    <CalculatorPage
      path="/auto-loan-calculator"
      h1="Auto loan calculator"
      intro="Estimate your monthly car payment and total interest before you sign."
      calculator={<PaymentCalculator />}
      answer={answer}
      sources={[SRC.ftcFinance, SRC.cfpbCompareLoans]}
      faq={faq}
      cta="Check the car before you finance it"
    >
      <div className="prose-content">
        <h2>How is a car loan payment calculated?</h2>
        <p>Loans with equal monthly payments use one formula:</p>
        <p>
          <strong>payment = amount × r ÷ (1 − (1 + r)<sup>−n</sup>)</strong>
        </p>
        <p>
          Here r is the APR divided by 12, and n is the number of months. In the example, r is {apr}% ÷ 12 ={' '}
          {(100 * monthlyRate).toFixed(3)}% and n is {months}. Each payment first covers that month&apos;s interest, and the rest pays
          down the loan. Of the first {usd2.format(payment)}, {usd2.format(amount * monthlyRate)} is interest. Of the last one, only{' '}
          {usd2.format(loanBalance(amount, apr, months, months - 1) * monthlyRate)} is.
        </p>

        <h2>Monthly payment on a {usd0.format(amount)} loan</h2>
        <p>
          Find your APR on the left and the length of the loan at the top. For another amount, scale the payment: $30,000 costs one
          and a half times as much.
        </p>
      </div>
      <NumberTable
        caption={`Monthly payment on a ${usd0.format(amount)} car loan by APR and number of months`}
        head={['APR', ...TERMS.map((n) => `${n} mo.`)]}
        rows={RATES.map((r) => [`${r}%`, ...TERMS.map((n) => usd0.format(loanPayment(amount, r, n)))])}
      />
      <div className="prose-content">
        <p>
          The APR takes in the interest rate and the credit costs you are charged. It also depends on your credit rating, the amount,
          and the length of the loan, says the <a href={SRC.ftcFinance.href} {...ext}>FTC</a>. So compare two offers by their APR.
        </p>

        <h2>What does a longer loan cost?</h2>
        <p>This is the same {usd0.format(amount)} at {apr}% APR, paid off faster or slower:</p>
      </div>
      <NumberTable
        caption={`Monthly payment and total interest of a ${usd0.format(amount)} loan at ${apr}% APR, by length`}
        head={['Length', 'Monthly payment', 'Total interest']}
        rows={TERMS.map((n) => [`${n} months`, usd2.format(loanPayment(amount, apr, n)), usd0.format(loanInterest(amount, apr, n))])}
      />
      <div className="prose-content">
        <p>
          A longer loan also makes it more likely that you owe more than the car is worth. Some financial experts recommend five
          years or less, notes the <a href={SRC.cfpbCompareLoans.href} {...ext}>Consumer Financial Protection Bureau</a>. Our{' '}
          <Link href="/depreciation-calculator">depreciation calculator</Link> puts the two side by side.
        </p>

        <h2>What the calculator leaves out</h2>
        <p>
          The result covers the car and the interest. Taxes, title, registration, dealer fees, insurance, and add-ons such as service
          contracts come on top. If you finance them, you pay interest on them too. Ask the dealer for the
          &ldquo;out-the-door&rdquo; price in writing: the total with taxes and fees, before financing. Our guide shows{' '}
          <Link href="/how-to/negotiate-used-car-price">how to negotiate a used car&apos;s price</Link>.
        </p>

        <h2>Four steps before you sign</h2>
        <ol>
          <li>
            <strong>Get an offer from a bank or credit union first.</strong> At the dealer you can then compare the APR, the length,
            and the amount financed of both offers.
          </li>
          <li>
            <strong>Agree on the price of the car before you talk about a trade-in.</strong> Otherwise a generous trade-in offer can
            hide a higher price.
          </li>
          <li>
            <strong>Look at the total cost, not only the monthly payment.</strong> A low payment often means a longer loan and a
            higher rate.
          </li>
          <li>
            <strong>Check the VIN.</strong> A salvage title, flood damage, or an odometer rollback can wipe out any savings, and it
            makes the car harder to insure and resell. Run a <Link href="/#vin-search">VIN check</Link> before you borrow money for it.
          </li>
        </ol>
      </div>
    </CalculatorPage>
  );
}
