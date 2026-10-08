import type { CalculatorData } from "./schema";

export interface MortgageProjection {
  method: "flat" | "amortized";
  warning: string | null;
  payoffYears: number;
  balanceAtYear: (year: number) => number;
}

/**
 * Illustrative monthly principal-and-interest schedule, not a lender quote.
 * Invalid requested projections are explicitly flagged, never silently used.
 */
export function getMortgageProjection(data: CalculatorData): MortgageProjection {
  const flat = (warning: string | null = null): MortgageProjection => ({
    method: "flat",
    warning,
    payoffYears: data.mortgageProtectionYears,
    balanceAtYear: (year) => year < data.mortgageProtectionYears ? data.mortgageBalance : 0,
  });
  if (data.mortgageProjectionMethod !== "amortized" || data.mortgageBalance === 0) return flat();
  if (data.mortgagePaymentMonthly <= 0 || data.mortgageAnnualInterestRate === null) {
    return flat("Mortgage estimate unavailable: enter a positive monthly principal-and-interest payment and an annual interest rate. The flat-balance assumption is shown until these are provided.");
  }
  const rate = data.mortgageAnnualInterestRate / 100 / 12;
  if (data.mortgagePaymentMonthly <= data.mortgageBalance * rate) {
    return flat("The mortgage payment does not exceed estimated monthly interest, so the balance would not decline. Review the inputs; the flat-balance assumption is shown instead.");
  }
  const balances = [data.mortgageBalance];
  let balance = data.mortgageBalance;
  let months = 0;
  while (balance > 0 && months < 480) {
    balance = Math.max(0, balance * (1 + rate) - data.mortgagePaymentMonthly);
    balances.push(balance);
    months++;
  }
  if (balance > 0.01) {
    return flat("These inputs do not repay the mortgage within the guide's 40-year range. No amortized layer suggestion is available; review the payment and rate. The flat-balance assumption is shown instead.");
  }
  return {
    method: "amortized",
    warning: null,
    payoffYears: months / 12,
    balanceAtYear: (year) => balances[Math.min(months, Math.max(0, Math.floor(year * 12)))],
  };
}
