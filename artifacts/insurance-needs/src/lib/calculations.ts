import { CalculatorData } from "./schema";

export interface CalculationResults {
  clientLifeNeed: number;
  clientLifeGap: number;
  disabilityNeedMonthly: number;
  disabilityGapMonthly: number;
  criticalIllnessNeed: number;
  criticalIllnessGap: number;

  breakdown: {
    incomeReplacement: number;
    mortgage: number;
    otherDebts: number;
    finalExpenses: number;
    education: number;
    emergencyFund: number;
    totalNeeds: number;
    totalAssets: number;
  };
}

export function calculateNeeds(data: CalculatorData): CalculationResults {
  // Income replacement.
  // The household needs to replace a percentage of the client's employment
  // income. Income that continues after the client's death (joint rental,
  // survivor pension, etc.) reduces the annual gap that must be insured.
  const replacementIncomeClient = data.clientIncome * (data.incomeReplacementPercent / 100);
  const annualIncomeShortfall = Math.max(0, replacementIncomeClient - data.otherIncome);
  const incomeReplacementNeed = annualIncomeShortfall * data.incomeReplacementYears;

  // Debts
  const totalOtherDebts = data.otherDebts.reduce((sum, debt) => sum + debt.balance, 0);

  // Education — subtract money already earmarked (RESP / 529 etc.)
  const totalEducationTarget = data.children.length * data.educationFundPerChild;
  const educationNeed = Math.max(0, totalEducationTarget - data.existingEducationSavings);

  // Emergency fund — based on client income alone
  const monthlyIncome = data.clientIncome / 12;
  const emergencyFundNeed = monthlyIncome * data.emergencyFundMonths;

  const totalNeeds =
    incomeReplacementNeed +
    data.mortgageBalance +
    totalOtherDebts +
    data.finalExpenses +
    educationNeed +
    emergencyFundNeed;

  // Liquid assets available to settle immediate needs.
  // Excludes registered/retirement assets (RRSP, 401k, IRA) because they
  // are earmarked for retirement income and typically carry tax on
  // withdrawal. Also excludes real estate (survivor's home).
  const liquidAssets =
    data.cashSavings +
    data.nonRegisteredInvestments +
    data.taxFreeInvestments +
    data.otherAssets;

  const clientLifeNeed = Math.max(0, totalNeeds - liquidAssets);
  const clientLifeGap = Math.max(0, clientLifeNeed - data.clientLifeInsurance);

  // Disability
  const disabilityNeedMonthly = (data.clientIncome / 12) * 0.66;
  const disabilityGapMonthly = Math.max(0, disabilityNeedMonthly - data.clientDisabilityMonthly);

  // Critical Illness (multiple of annual income, configurable in 0.5 increments)
  const criticalIllnessNeed = data.clientIncome * data.criticalIllnessIncomeMultiple;
  const criticalIllnessGap = Math.max(0, criticalIllnessNeed - data.clientCriticalIllness);

  return {
    clientLifeNeed,
    clientLifeGap,
    disabilityNeedMonthly,
    disabilityGapMonthly,
    criticalIllnessNeed,
    criticalIllnessGap,
    breakdown: {
      incomeReplacement: incomeReplacementNeed,
      mortgage: data.mortgageBalance,
      otherDebts: totalOtherDebts,
      finalExpenses: data.finalExpenses,
      education: educationNeed,
      emergencyFund: emergencyFundNeed,
      totalNeeds,
      totalAssets: liquidAssets,
    },
  };
}
