import { CalculatorData } from "./schema";

export interface CalculationResults {
  clientLifeNeed: number;
  clientLifeGap: number;
  spouseLifeNeed: number;
  spouseLifeGap: number;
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
  // Income replacement
  const replacementIncomeClient = data.clientIncome * (data.incomeReplacementPercent / 100);
  const incomeReplacementNeedClient = replacementIncomeClient * data.incomeReplacementYears;

  let incomeReplacementNeedSpouse = 0;
  if (data.hasSpouse) {
    const replacementIncomeSpouse = data.spouseIncome * (data.incomeReplacementPercent / 100);
    incomeReplacementNeedSpouse = replacementIncomeSpouse * data.incomeReplacementYears;
  }

  // Debts
  const totalOtherDebts = data.otherDebts.reduce((sum, debt) => sum + debt.balance, 0);
  
  // Education
  const educationNeed = data.children.length * data.educationFundPerChild;
  
  // Emergency Fund
  const monthlyHouseholdIncome = (data.clientIncome + (data.hasSpouse ? data.spouseIncome : 0)) / 12;
  const emergencyFundNeed = monthlyHouseholdIncome * data.emergencyFundMonths;

  const totalNeedsShared = data.mortgageBalance + totalOtherDebts + data.finalExpenses + educationNeed + emergencyFundNeed;
  
  const totalNeedsClient = incomeReplacementNeedClient + totalNeedsShared;
  const totalNeedsSpouse = incomeReplacementNeedSpouse + totalNeedsShared;

  // Liquid assets (excluding primary real estate for survivor)
  const liquidAssets = data.cashSavings + data.nonRegisteredInvestments + data.registeredInvestments + data.taxFreeInvestments + data.otherAssets;

  const clientLifeNeed = Math.max(0, totalNeedsClient - liquidAssets);
  const clientLifeGap = Math.max(0, clientLifeNeed - data.clientLifeInsurance);

  const spouseLifeNeed = Math.max(0, totalNeedsSpouse - liquidAssets);
  const spouseLifeGap = Math.max(0, spouseLifeNeed - data.spouseLifeInsurance);

  // Disability
  const disabilityNeedMonthly = (data.clientIncome / 12) * 0.66;
  const disabilityGapMonthly = Math.max(0, disabilityNeedMonthly - data.clientDisabilityMonthly);

  // Critical Illness (2 years income typical)
  const criticalIllnessNeed = data.clientIncome * 2;
  const criticalIllnessGap = Math.max(0, criticalIllnessNeed - data.clientCriticalIllness);

  return {
    clientLifeNeed,
    clientLifeGap,
    spouseLifeNeed,
    spouseLifeGap,
    disabilityNeedMonthly,
    disabilityGapMonthly,
    criticalIllnessNeed,
    criticalIllnessGap,
    breakdown: {
      incomeReplacement: incomeReplacementNeedClient,
      mortgage: data.mortgageBalance,
      otherDebts: totalOtherDebts,
      finalExpenses: data.finalExpenses,
      education: educationNeed,
      emergencyFund: emergencyFundNeed,
      totalNeeds: totalNeedsClient,
      totalAssets: liquidAssets
    }
  };
}
