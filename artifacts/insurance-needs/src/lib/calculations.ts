import { CalculatorData } from "./schema";

export interface ScenarioBreakdown {
  incomeReplacement: number;
  mortgage: number;
  otherDebts: number;
  finalExpenses: number;
  education: number;
  emergencyFund: number;
  totalNeeds: number;
  totalAssets: number;
}

/**
 * A complete coverage analysis for one person — i.e. what would be required if
 * THIS person died (life), plus their own disability and critical-illness
 * needs.
 */
export interface CoverageScenario {
  role: "client" | "spouse";
  name: string;
  income: number;
  /** Survivor income credited against the income-replacement need (0 if single). */
  survivorIncome: number;
  /** Survivor's annual income before tax after applying the selected death assumption. */
  survivorIncomeBeforeTax: number;
  survivorIncomeMode: SurvivorIncomeMode | "not_applicable";
  /** Other continuing income (rental, survivor pension) credited against the need. */
  continuingIncome: number;
  /** Death-only CPP benefit for the survivor, annualized before tax. */
  cppSurvivorAnnualBeforeTax: number;
  /** Annual CPP credit after applying the same tax treatment as continuing income. */
  cppSurvivorCredit: number;

  lifeNeed: number;
  lifeInForce: number;
  lifeGap: number;

  disabilityNeedMonthly: number;
  disabilityLifestyleMonthly: number;
  disabilityMortgageAddedMonthly: number;
  disabilityPartnerCreditMonthly: number;
  disabilityOtherCreditMonthly: number;
  lifeLifestyleAnnual: number;
  disabilityTaxableInForceMonthly: number;
  disabilityNonTaxableInForceMonthly: number;
  /** After-tax effective in-force used against the need (taxable portion discounted). */
  disabilityInForceMonthly: number;
  disabilityGapMonthly: number;

  criticalIllnessNeed: number;
  criticalIllnessInForce: number;
  criticalIllnessGap: number;

  breakdown: ScenarioBreakdown;
}

export interface CalculationResults {
  // Client-facing aliases (back-compat) — mirror the client scenario.
  clientLifeNeed: number;
  clientLifeGap: number;
  disabilityNeedMonthly: number;
  disabilityGapMonthly: number;
  criticalIllnessNeed: number;
  criticalIllnessGap: number;
  breakdown: ScenarioBreakdown;

  client: CoverageScenario;
  /** Populated only for a joint (married / common-law) analysis. */
  spouse: CoverageScenario | null;
  isJoint: boolean;
}

export type SurvivorIncomeMode = "unchanged" | "reduced" | "ceases";

/** Life pays off the mortgage; disability must keep funding its payments. */
export function mortgageLifestyleAmounts(data: CalculatorData) {
  const payment = data.mortgageBalance > 0 ? data.mortgagePaymentMonthly : 0;
  return {
    lifeAnnual: Math.max(0, data.householdLifestyleAmount -
      (data.mortgagePaymentIncludedInLifestyle ? payment * 12 : 0)),
    disabilityMortgageAddedMonthly: data.mortgagePaymentIncludedInLifestyle ? 0 : payment,
  };
}

/** True when the household should be analyzed jointly (two spouses). */
export function hasPartner(data: CalculatorData): boolean {
  return data.maritalStatus === "married" || data.maritalStatus === "common_law";
}

/** Resolve the survivor's annual gross income for one death scenario. */
export function getSurvivorIncomeAssumption(
  data: CalculatorData,
  deceasedRole: "client" | "spouse",
): { mode: SurvivorIncomeMode | "not_applicable"; annualIncome: number } {
  if (!hasPartner(data)) {
    return { mode: "not_applicable", annualIncome: 0 };
  }

  const clientSurvives = deceasedRole === "spouse";
  const currentIncome = clientSurvives ? data.clientIncome : data.spouseIncome;
  const mode = clientSurvives
    ? data.clientIncomeAfterSpouseDeathMode
    : data.spouseIncomeAfterClientDeathMode;
  const reducedIncome = clientSurvives
    ? data.clientIncomeAfterSpouseDeath
    : data.spouseIncomeAfterClientDeath;

  if (mode === "ceases") return { mode, annualIncome: 0 };
  if (mode === "reduced") return { mode, annualIncome: reducedIncome };
  return { mode, annualIncome: currentIncome };
}

export function describeSurvivorIncomeAssumption(
  data: CalculatorData,
  scenario: CoverageScenario,
  formatCurrency: (value: number) => string,
): string {
  if (scenario.survivorIncomeMode === "not_applicable") return "";

  const survivorName =
    scenario.role === "client"
      ? data.spouseName.trim() || "Spouse"
      : data.clientName.trim() || "Client";
  const amount = formatCurrency(scenario.survivorIncomeBeforeTax);
  const deathPhrase = `after ${scenario.name}'s death`;

  if (scenario.survivorIncomeMode === "ceases") {
    return `${survivorName}'s annual income is assumed to cease ${deathPhrase}.`;
  }
  if (scenario.survivorIncomeMode === "reduced") {
    return `${survivorName}'s annual income is assumed to reduce to ${amount} before tax ${deathPhrase}.`;
  }
  return `${survivorName}'s annual income is assumed to continue unchanged at ${amount} before tax ${deathPhrase}.`;
}

// Liquid assets available to settle immediate needs. Excludes registered /
// retirement assets (RRSP, 401k, IRA) — earmarked for retirement and taxed on
// withdrawal — and real estate (the survivor's home).
function liquidAssetsOf(data: CalculatorData): number {
  return (
    data.cashSavings +
    data.nonRegisteredInvestments +
    data.taxFreeInvestments +
    data.otherAssets
  );
}

function computeScenario(data: CalculatorData, role: "client" | "spouse"): CoverageScenario {
  const isClient = role === "client";
  const partnered = hasPartner(data);

  const name = isClient
    ? data.clientName || "Client"
    : data.spouseName || "Spouse";
  const income = isClient ? data.clientIncome : data.spouseIncome;
  const partnerIncome = isClient ? data.spouseIncome : data.clientIncome;
  const survivorIncomeAssumption = getSurvivorIncomeAssumption(data, role);
  const lifeInForce = isClient ? data.clientLifeInsurance : data.spouseLifeInsurance;
  const disabilityTaxableInForceMonthly = isClient
    ? data.clientDisabilityTaxableMonthly
    : data.spouseDisabilityTaxableMonthly;
  const disabilityNonTaxableInForceMonthly = isClient
    ? data.clientDisabilityNonTaxableMonthly
    : data.spouseDisabilityNonTaxableMonthly;
  const criticalIllnessInForce = isClient
    ? data.clientCriticalIllness
    : data.spouseCriticalIllness;

  // Income replacement: replace either a percentage of the deceased's income
  // ("income" method) or a manually-entered annual household lifestyle amount
  // ("lifestyle" method), less income that continues for the survivor — the
  // surviving partner's own income (joint method) plus any other continuing
  // income (joint rental, survivor pension).
  const mortgageLifestyle = mortgageLifestyleAmounts(data);
  const replacementTarget =
    data.incomeReplacementMethod === "lifestyle"
      ? mortgageLifestyle.lifeAnnual
      : income * (data.incomeReplacementPercent / 100);
  // In "lifestyle" mode the target is an after-tax spending figure, so the
  // pre-tax continuing income credited against it must be converted to
  // after-tax using the SURVIVOR's own marginal rate: when the client dies the
  // spouse survives (spouse rate); when the spouse dies the client survives
  // (client rate). For a single client there is no survivor, so the client's
  // own rate is used for any other continuing income. In "income" mode both
  // sides are pre-tax, so no adjustment.
  const survivorMarginalRate = isClient
    ? partnered
      ? data.spouseMarginalTaxRate
      : data.clientMarginalTaxRate
    : data.clientMarginalTaxRate;
  const incomeToAfterTax =
    data.incomeReplacementMethod === "lifestyle"
      ? 1 - Math.min(1, Math.max(0, survivorMarginalRate / 100))
      : 1;
  const survivorCredit = survivorIncomeAssumption.annualIncome * incomeToAfterTax;
  const continuingCredit = data.otherIncome * incomeToAfterTax;
  const cppSurvivorAnnualBeforeTax = partnered
    ? (isClient ? data.spouseCppSurvivorMonthly : data.clientCppSurvivorMonthly) * 12
    : 0;
  const cppSurvivorCredit = cppSurvivorAnnualBeforeTax * incomeToAfterTax;
  const annualShortfall = Math.max(
    0,
    replacementTarget - survivorCredit - continuingCredit - cppSurvivorCredit,
  );
  const incomeReplacementNeed = annualShortfall * data.incomeReplacementYears;

  // Shared household obligations — funded in either death scenario.
  const totalOtherDebts = data.otherDebts.reduce((sum, debt) => sum + debt.balance, 0);
  const totalEducationTarget = data.children.length * data.educationFundPerChild;
  const educationNeed = Math.max(0, totalEducationTarget - data.existingEducationSavings);

  // Emergency reserve sized on household income.
  const householdMonthlyIncome =
    (data.clientIncome + (partnered ? data.spouseIncome : 0)) / 12;
  const emergencyFundNeed = householdMonthlyIncome * data.emergencyFundMonths;

  const totalNeeds =
    incomeReplacementNeed +
    data.mortgageBalance +
    totalOtherDebts +
    data.finalExpenses +
    educationNeed +
    emergencyFundNeed;

  const liquidAssets = liquidAssetsOf(data);

  const lifeNeed = Math.max(0, totalNeeds - liquidAssets);
  const lifeGap = Math.max(0, lifeNeed - lifeInForce);

  // Disability — this person's own income protection, expressed on an
  // after-tax basis. In "income" mode the need targets 66% of this person's
  // gross income (approximating take-home). In "lifestyle" mode the need is
  // the household lifestyle amount less income that continues while this
  // person is disabled: the partner's after-tax income (both are alive, so
  // each partner's own rate applies) and other continuing income. Taxable
  // (employer-paid) benefits are discounted by the assumed tax rate;
  // non-taxable (individually-paid) benefits count at full value.
  const partnerRate = isClient
    ? data.spouseMarginalTaxRate
    : data.clientMarginalTaxRate;
  const ownRate = isClient
    ? data.clientMarginalTaxRate
    : data.spouseMarginalTaxRate;
  const afterTax = (rate: number) => 1 - Math.min(1, Math.max(0, rate / 100));
  const disabilityLifestyleMonthly = data.householdLifestyleAmount / 12;
  const disabilityMortgageAddedMonthly = mortgageLifestyle.disabilityMortgageAddedMonthly;
  const disabilityPartnerCreditMonthly = ((partnered ? partnerIncome : 0) * afterTax(partnerRate)) / 12;
  const disabilityOtherCreditMonthly = (data.otherIncome * afterTax(ownRate)) / 12;
  const disabilityNeedMonthly =
    data.incomeReplacementMethod === "lifestyle"
      ? Math.max(
          0,
          disabilityLifestyleMonthly + disabilityMortgageAddedMonthly -
            disabilityPartnerCreditMonthly - disabilityOtherCreditMonthly,
        )
      : (income / 12) * 0.66;
  const taxRate = Math.min(1, Math.max(0, data.disabilityTaxRate / 100));
  const disabilityInForceMonthly =
    disabilityNonTaxableInForceMonthly + disabilityTaxableInForceMonthly * (1 - taxRate);
  const disabilityGapMonthly = Math.max(0, disabilityNeedMonthly - disabilityInForceMonthly);

  // Critical illness — multiple of this person's annual income.
  const criticalIllnessNeed = income * data.criticalIllnessIncomeMultiple;
  const criticalIllnessGap = Math.max(0, criticalIllnessNeed - criticalIllnessInForce);

  return {
    role,
    name,
    income,
    survivorIncome: survivorCredit,
    survivorIncomeBeforeTax: survivorIncomeAssumption.annualIncome,
    survivorIncomeMode: survivorIncomeAssumption.mode,
    continuingIncome: continuingCredit,
    cppSurvivorAnnualBeforeTax,
    cppSurvivorCredit,
    lifeNeed,
    lifeInForce,
    lifeGap,
    disabilityNeedMonthly,
    disabilityLifestyleMonthly,
    disabilityMortgageAddedMonthly,
    disabilityPartnerCreditMonthly,
    disabilityOtherCreditMonthly,
    lifeLifestyleAnnual: mortgageLifestyle.lifeAnnual,
    disabilityTaxableInForceMonthly,
    disabilityNonTaxableInForceMonthly,
    disabilityInForceMonthly,
    disabilityGapMonthly,
    criticalIllnessNeed,
    criticalIllnessInForce,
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

export function calculateNeeds(data: CalculatorData): CalculationResults {
  const isJoint = hasPartner(data);
  const client = computeScenario(data, "client");
  const spouse = isJoint ? computeScenario(data, "spouse") : null;

  return {
    clientLifeNeed: client.lifeNeed,
    clientLifeGap: client.lifeGap,
    disabilityNeedMonthly: client.disabilityNeedMonthly,
    disabilityGapMonthly: client.disabilityGapMonthly,
    criticalIllnessNeed: client.criticalIllnessNeed,
    criticalIllnessGap: client.criticalIllnessGap,
    breakdown: client.breakdown,
    client,
    spouse,
    isJoint,
  };
}
