import { z } from "zod";

export const childSchema = z.object({
  id: z.string(),
  name: z.string(),
  age: z.coerce.number().min(0).max(30),
  independenceAge: z.coerce.number().min(18).max(30).default(22),
});

export const debtSchema = z.object({
  id: z.string(),
  name: z.string(),
  balance: z.coerce.number().min(0),
  monthlyPayment: z.coerce.number().min(0),
});

export const INSURANCE_LAYER_TERMS = [10, 15, 20, 25, 30, 35, 40, 0] as const;
export const insuranceLayerSchema = z.object({
  id: z.string().min(1),
  termYears: z.coerce.number().int().refine(
    (value) => (INSURANCE_LAYER_TERMS as readonly number[]).includes(value),
    "Choose a supported term or permanent coverage",
  ),
  amount: z.coerce.number().min(0),
  purpose: z.string().max(300).default(""),
});
export type InsuranceLayer = z.infer<typeof insuranceLayerSchema>;

export const lifeCoverageExpirySchema = z.object({
  id: z.string().min(1),
  amount: z.coerce.number().min(0),
  expiryYears: z.coerce.number().int().min(1).max(100),
});

export const calculatorSchema = z.object({
  // 1. Client Profile
  clientName: z.string(),
  clientAge: z.coerce.number().min(18).max(100),
  gender: z.enum(["male", "female", "other"]),
  maritalStatus: z.enum(["single", "married", "common_law", "divorced", "widowed"]),
  province: z.string(),
  retirementAge: z.coerce.number().min(50).max(80),
  smokerStatus: z.boolean(),
  domesticOnly: z.boolean().default(false),

  // 2. Family & Dependents
  // When marital status is married / common-law these feed a full joint
  // analysis: each spouse gets their own death scenario (life), plus their
  // own disability and critical-illness needs.
  spouseName: z.string(),
  spouseIncome: z.coerce.number().min(0),
  spouseAge: z.coerce.number().min(18).max(100),
  spouseRetirementAge: z.coerce.number().min(50).max(80),
  children: z.array(childSchema),

  // 3. Income
  clientIncome: z.coerce.number().min(0),
  clientIncomeAfterSpouseDeathMode: z.enum(["unchanged", "reduced", "ceases"]).default("unchanged"),
  clientIncomeAfterSpouseDeath: z.coerce.number().min(0),
  otherIncome: z.coerce.number().min(0),
  spouseIncomeAfterClientDeathMode: z.enum(["unchanged", "reduced", "ceases"]).default("unchanged"),
  spouseIncomeAfterClientDeath: z.coerce.number().min(0),
  // Advisor-entered taxable monthly benefits, named for the recipient.
  clientCppSurvivorMonthly: z.coerce.number().min(0).default(0),
  spouseCppSurvivorMonthly: z.coerce.number().min(0).default(0),
  incomeGrowthRate: z.coerce.number().min(0).max(15),

  // 4. Assets & Savings
  cashSavings: z.coerce.number().min(0),
  nonRegisteredInvestments: z.coerce.number().min(0),
  registeredInvestments: z.coerce.number().min(0),
  taxFreeInvestments: z.coerce.number().min(0),
  realEstatePrimary: z.coerce.number().min(0),
  realEstateOther: z.coerce.number().min(0),
  otherAssets: z.coerce.number().min(0),

  // 5. Liabilities
  mortgageBalance: z.coerce.number().min(0),
  mortgagePaymentMonthly: z.coerce.number().min(0).default(0),
  mortgagePaymentIncludedInLifestyle: z.boolean().default(false),
  mortgageAnnualInterestRate: z.coerce.number().min(0).max(30).nullable().default(null),
  mortgageProjectionMethod: z.enum(["flat", "amortized"]).default("flat"),
  otherDebts: z.array(debtSchema),
  finalExpenses: z.coerce.number().min(0),

  // 6. Existing Coverage
  // Disability benefits are split by tax treatment: employer-paid group
  // benefits are taxable (worth less after tax), individually-paid benefits
  // are received tax-free. The taxable portion is discounted by
  // `disabilityTaxRate` when measured against the need.
  clientLifeInsurance: z.coerce.number().min(0),
  clientLifeCoverageExpiries: z.array(lifeCoverageExpirySchema).default([]),
  clientDisabilityTaxableMonthly: z.coerce.number().min(0),
  clientDisabilityNonTaxableMonthly: z.coerce.number().min(0),
  clientCriticalIllness: z.coerce.number().min(0),
  spouseLifeInsurance: z.coerce.number().min(0),
  spouseLifeCoverageExpiries: z.array(lifeCoverageExpirySchema).default([]),
  spouseDisabilityTaxableMonthly: z.coerce.number().min(0),
  spouseDisabilityNonTaxableMonthly: z.coerce.number().min(0),
  spouseCriticalIllness: z.coerce.number().min(0),

  // 7. Goals & Assumptions
  existingEducationSavings: z.coerce.number().min(0),
  educationFundPerChild: z.coerce.number().min(0),
  // How the income-replacement portion of the life need is sized:
  //  - "income": a percentage of the deceased's income (× years)
  //  - "lifestyle": a manually-entered annual household lifestyle amount to
  //    replace (× years). Survivor / other continuing income is still
  //    credited in both modes.
  incomeReplacementMethod: z.enum(["income", "lifestyle"]).default("income"),
  householdLifestyleAmount: z.coerce.number().min(0),
  // Marginal tax rates used to convert pre-tax continuing income to after-tax
  // when crediting it against the after-tax household lifestyle target (only
  // applied in "lifestyle" mode). Each death scenario uses the SURVIVOR's own
  // rate: when the client dies the spouse survives (spouse rate); when the
  // spouse dies the client survives (client rate).
  clientMarginalTaxRate: z.coerce.number().min(0).max(60),
  spouseMarginalTaxRate: z.coerce.number().min(0).max(60),
  incomeReplacementYears: z.coerce.number().min(1).max(40),
  incomeReplacementPercent: z.coerce.number().min(10).max(100),
  emergencyFundMonths: z.coerce.number().min(0).max(24),
  inflationRate: z.coerce.number().min(0).max(10),
  investmentReturnRate: z.coerce.number().min(0).max(15),
  criticalIllnessIncomeMultiple: z.coerce.number().min(0).max(10),
  // Assumed marginal tax rate applied to taxable (employer-paid) disability
  // benefits when comparing against the after-tax income need.
  disabilityTaxRate: z.coerce.number().min(0).max(60),

  // Layering is a separate implementation guide for the calculated life gap.
  mortgageProtectionYears: z.coerce.number().int().min(1).max(40).default(20),
  otherDebtProtectionYears: z.coerce.number().int().min(1).max(40).default(10),
  clientLayeredPlanMode: z.enum(["suggested", "custom"]).default("suggested"),
  spouseLayeredPlanMode: z.enum(["suggested", "custom"]).default("suggested"),
  clientInsuranceLayers: z.array(insuranceLayerSchema).default([]),
  spouseInsuranceLayers: z.array(insuranceLayerSchema).default([]),
});

export type CalculatorData = z.infer<typeof calculatorSchema>;

/**
 * Coerce a loose form-state object into fully-typed `CalculatorData`.
 *
 * React Hook Form returns input values as strings (even for `type="number"`
 * fields) unless `valueAsNumber` is set on every register call. Zod's
 * `coerce.number()` only runs during `parse`/`handleSubmit`, NOT during
 * `getValues()` / `watch()`. Without this helper, calculations like
 * `data.mortgageBalance + data.finalExpenses` concatenate strings
 * ("420000" + "25000" = "42000025000") and produce trillion-sized totals.
 *
 * Always run form values through this helper before saving to the API
 * or feeding them into `calculateNeeds`.
 */
export function coerceCalculatorData(raw: unknown): CalculatorData {
  // Migration: older records stored a single `clientDisabilityMonthly` /
  // `spouseDisabilityMonthly`. Map those onto the non-taxable bucket (which
  // preserves their prior full-value treatment) when the new split fields
  // are absent.
  const legacy = (raw ?? {}) as Record<string, unknown>;
  const migrated: Record<string, unknown> = { ...legacy };
  if (
    legacy.clientDisabilityMonthly != null &&
    legacy.clientDisabilityNonTaxableMonthly == null &&
    legacy.clientDisabilityTaxableMonthly == null
  ) {
    migrated.clientDisabilityNonTaxableMonthly = legacy.clientDisabilityMonthly;
  }
  if (
    legacy.spouseDisabilityMonthly != null &&
    legacy.spouseDisabilityNonTaxableMonthly == null &&
    legacy.spouseDisabilityTaxableMonthly == null
  ) {
    migrated.spouseDisabilityNonTaxableMonthly = legacy.spouseDisabilityMonthly;
  }
  // Migration: a single `marginalTaxRate` was previously used for both spouses.
  // Map it onto each per-spouse rate when the new fields are absent.
  if (legacy.marginalTaxRate != null) {
    if (legacy.clientMarginalTaxRate == null) {
      migrated.clientMarginalTaxRate = legacy.marginalTaxRate;
    }
    if (legacy.spouseMarginalTaxRate == null) {
      migrated.spouseMarginalTaxRate = legacy.marginalTaxRate;
    }
  }

  const merged = { ...defaultValues, ...(migrated as Partial<CalculatorData>) };
  const parsed = calculatorSchema.safeParse(merged);
  if (parsed.success) return parsed.data;

  // Per-field fallback so a single bad value never wipes the user's work.
  // For arrays (children, otherDebts) we parse item-by-item and drop only
  // the unparseable items instead of reverting the entire array to the
  // sample defaults.
  const arrayItemSchemas: Partial<Record<keyof CalculatorData, z.ZodTypeAny>> = {
    children: childSchema,
    otherDebts: debtSchema,
    clientInsuranceLayers: insuranceLayerSchema,
    spouseInsuranceLayers: insuranceLayerSchema,
    clientLifeCoverageExpiries: lifeCoverageExpirySchema,
    spouseLifeCoverageExpiries: lifeCoverageExpirySchema,
  };

  const out: Record<string, unknown> = {};
  for (const key of Object.keys(calculatorSchema.shape) as Array<keyof CalculatorData>) {
    const fieldSchema = calculatorSchema.shape[key];
    const candidate = (merged as Record<string, unknown>)[key];

    const itemSchema = arrayItemSchemas[key];
    if (itemSchema && Array.isArray(candidate)) {
      const cleaned = candidate
        .map((item) => itemSchema.safeParse(item))
        .filter((r): r is z.ZodSafeParseSuccess<unknown> => r.success)
        .map((r) => r.data);
      out[key] = cleaned;
      continue;
    }

    const fp = fieldSchema.safeParse(candidate);
    out[key] = fp.success
      ? fp.data
      : (defaultValues as Record<string, unknown>)[key];
  }
  return out as CalculatorData;
}

export const defaultValues: CalculatorData = {
  clientName: "",
  clientAge: 35,
  gender: "other",
  maritalStatus: "single",
  province: "ON",
  retirementAge: 65,
  smokerStatus: false,
  domesticOnly: false,

  spouseName: "",
  spouseIncome: 0,
  spouseAge: 35,
  spouseRetirementAge: 65,
  children: [],

  clientIncome: 95000,
  clientIncomeAfterSpouseDeathMode: "unchanged",
  clientIncomeAfterSpouseDeath: 0,
  otherIncome: 0,
  spouseIncomeAfterClientDeathMode: "unchanged",
  spouseIncomeAfterClientDeath: 0,
  clientCppSurvivorMonthly: 0,
  spouseCppSurvivorMonthly: 0,
  incomeGrowthRate: 3,

  cashSavings: 25000,
  nonRegisteredInvestments: 10000,
  registeredInvestments: 85000,
  taxFreeInvestments: 35000,
  realEstatePrimary: 650000,
  realEstateOther: 0,
  otherAssets: 15000,

  mortgageBalance: 420000,
  mortgagePaymentMonthly: 0,
  mortgagePaymentIncludedInLifestyle: false,
  mortgageAnnualInterestRate: null,
  mortgageProjectionMethod: "flat",
  otherDebts: [
    { id: "1", name: "Car Loan", balance: 18000, monthlyPayment: 450 }
  ],
  finalExpenses: 25000,

  clientLifeInsurance: 100000,
  clientLifeCoverageExpiries: [],
  clientDisabilityTaxableMonthly: 0,
  clientDisabilityNonTaxableMonthly: 0,
  clientCriticalIllness: 0,
  spouseLifeInsurance: 0,
  spouseLifeCoverageExpiries: [],
  spouseDisabilityTaxableMonthly: 0,
  spouseDisabilityNonTaxableMonthly: 0,
  spouseCriticalIllness: 0,

  existingEducationSavings: 0,
  educationFundPerChild: 80000,
  incomeReplacementMethod: "income",
  householdLifestyleAmount: 60000,
  clientMarginalTaxRate: 30,
  spouseMarginalTaxRate: 30,
  incomeReplacementYears: 10,
  incomeReplacementPercent: 70,
  emergencyFundMonths: 6,
  inflationRate: 2.5,
  investmentReturnRate: 5.5,
  criticalIllnessIncomeMultiple: 2,
  disabilityTaxRate: 30,
  mortgageProtectionYears: 20,
  otherDebtProtectionYears: 10,
  clientLayeredPlanMode: "suggested",
  spouseLayeredPlanMode: "suggested",
  clientInsuranceLayers: [],
  spouseInsuranceLayers: [],
};
