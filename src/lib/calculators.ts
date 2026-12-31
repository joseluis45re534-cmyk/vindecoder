// The maths of the three calculators. A calculator and the examples, tables and answers on its page use the same
// functions and the same starting values, so a text can't say something else than the calculator above it.
// Checked on 2026-12-31 against the CFPB's table (SRC.cfpbCompareLoans) and the Federal Reserve's lease (SRC.fedRentCharge).

export const CALCULATORS = [
  { path: '/auto-loan-calculator', name: 'Auto loan calculator', gives: 'monthly payment and total interest, with a payment table by APR and length' },
  { path: '/lease-calculator', name: 'Lease calculator', gives: 'monthly payment step by step, with money factors as APR' },
  { path: '/depreciation-calculator', name: 'Depreciation calculator', gives: 'future value, yearly rate from two prices, value against what is still owed' },
] as const;

export const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

// ---------------------------------------------------------------------------
// Loan. The APR is in percent a year.
export const LOAN_START = { price: 25000, down: 5000, apr: 7.5, months: 60 } as const;

/** The monthly payment of a loan with equal payments. */
export function loanPayment(amount: number, apr: number, months: number): number {
  const r = apr / 100 / 12;
  return r === 0 ? amount / months : (amount * r) / (1 - Math.pow(1 + r, -months));
}

/** All the interest paid over the life of the loan. */
export const loanInterest = (amount: number, apr: number, months: number) => loanPayment(amount, apr, months) * months - amount;

/** What is still owed after `paid` payments. */
export function loanBalance(amount: number, apr: number, months: number, paid: number): number {
  const r = apr / 100 / 12;
  if (r === 0) return amount * (1 - paid / months);
  const grown = Math.pow(1 + r, paid);
  return amount * grown - (loanPayment(amount, apr, months) * (grown - 1)) / r;
}

// ---------------------------------------------------------------------------
// Lease. Residual (of the MSRP) and tax are in percent.
export interface Lease { msrp: number; price: number; down: number; residualPct: number; moneyFactor: number; months: number; taxPct: number }
export const LEASE_START: Lease = { msrp: 35000, price: 33000, down: 2000, residualPct: 57, moneyFactor: 0.0015, months: 36, taxPct: 7 };

/** A money factor as an approximate APR in percent: twice the average amount owed, 12 months, 100 percent. */
export const moneyFactorApr = (moneyFactor: number) => moneyFactor * 2400;

export function leasePayment({ msrp, price, down, residualPct, moneyFactor, months, taxPct }: Lease) {
  const residual = msrp * (residualPct / 100);
  const financed = Math.max(price - down, 0);
  const depreciation = Math.max((financed - residual) / months, 0);
  const rent = (financed + residual) * moneyFactor;
  const base = depreciation + rent;
  const tax = base * (taxPct / 100);
  const monthly = base + tax;
  return { residual, financed, depreciation, rent, base, tax, monthly, total: monthly * months + down };
}

// ---------------------------------------------------------------------------
// Depreciation. Rates are in percent of what was left the year before; new cars lose most in year one, so it has its own.
export const VALUE_START = { price: 35000, firstYear: 20, laterYears: 15, years: 5 } as const;

export function valueByYear(price: number, firstYear: number, laterYears: number, years: number) {
  const out: { year: number; value: number; lost: number }[] = [];
  for (let year = 1, before = price; year <= years; year++) {
    const value = before * (1 - (year === 1 ? firstYear : laterYears) / 100);
    out.push({ year, value, lost: before - value });
    before = value;
  }
  return out;
}

/** The yearly loss in percent when a price falls from `from` to `to` in `years` years. */
export const yearlyLoss = (from: number, to: number, years: number) => 100 * (1 - Math.pow(to / from, 1 / years));
