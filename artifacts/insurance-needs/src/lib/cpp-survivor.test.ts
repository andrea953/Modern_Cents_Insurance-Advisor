import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateNeeds } from "./calculations";
import { formatCppCurrency } from "./cpp-format";
import { calculatorSchema, coerceCalculatorData, defaultValues, type CalculatorData } from "./schema";

const household: CalculatorData = {
  ...defaultValues,
  maritalStatus: "married",
  clientIncome: 120_000,
  spouseIncome: 80_000,
  clientIncomeAfterSpouseDeathMode: "ceases",
  spouseIncomeAfterClientDeathMode: "ceases",
  incomeReplacementMethod: "lifestyle",
  householdLifestyleAmount: 100_000,
  clientMarginalTaxRate: 25,
  spouseMarginalTaxRate: 30,
  otherIncome: 10_000,
  clientCppSurvivorMonthly: 500,
  spouseCppSurvivorMonthly: 800,
};

test("each survivor gets their own annualized CPP credit at their own lifestyle tax rate", () => {
  for (const maritalStatus of ["married", "common_law"] as const) {
    const r = calculateNeeds({ ...household, maritalStatus });
    assert.equal(r.client.cppSurvivorAnnualBeforeTax, 9_600);
    assert.equal(r.client.cppSurvivorCredit, 6_720);
    assert.equal(r.spouse!.cppSurvivorAnnualBeforeTax, 6_000);
    assert.equal(r.spouse!.cppSurvivorCredit, 4_500);
    assert.equal(r.client.continuingIncome, 7_000);
    assert.equal(r.spouse!.continuingIncome, 7_500);
    assert.equal(r.client.breakdown.incomeReplacement, 862_800);
    assert.equal(r.spouse!.breakdown.incomeReplacement, 880_000);
  }
});

test("income mode credits gross CPP once independently of survivor earnings modes", () => {
  for (const mode of ["unchanged", "reduced", "ceases"] as const) {
    const d = { ...household, incomeReplacementMethod: "income" as const,
      clientIncomeAfterSpouseDeathMode: mode, spouseIncomeAfterClientDeathMode: mode,
      clientIncomeAfterSpouseDeath: 20_000, spouseIncomeAfterClientDeath: 15_000 };
    const r = calculateNeeds(d);
    assert.equal(r.client.cppSurvivorCredit, 9_600);
    assert.equal(r.spouse!.cppSurvivorCredit, 6_000);
    assert.equal(r.client.breakdown.incomeReplacement,
      Math.max(0, 84_000 - r.client.survivorIncome - 10_000 - 9_600) * 10);
    assert.equal(r.spouse!.breakdown.incomeReplacement,
      Math.max(0, 56_000 - r.spouse!.survivorIncome - 10_000 - 6_000) * 10);
  }
});

test("CPP cannot reduce capital income needs below zero", () => {
  const r = calculateNeeds({ ...household, clientCppSurvivorMonthly: 100_000,
    spouseCppSurvivorMonthly: 100_000 });
  assert.equal(r.client.breakdown.incomeReplacement, 0);
  assert.equal(r.spouse!.breakdown.incomeReplacement, 0);
});

test("CPP never changes disability, critical illness, or emergency reserve", () => {
  for (const incomeReplacementMethod of ["income", "lifestyle"] as const) {
    const base = calculateNeeds({ ...household, incomeReplacementMethod,
      clientCppSurvivorMonthly: 0, spouseCppSurvivorMonthly: 0 });
    const changed = calculateNeeds({ ...household, incomeReplacementMethod });
    for (const role of ["client", "spouse"] as const) {
      for (const field of ["disabilityNeedMonthly", "disabilityGapMonthly",
        "disabilityPartnerCreditMonthly", "disabilityOtherCreditMonthly",
        "criticalIllnessNeed", "criticalIllnessGap"] as const) {
        assert.equal(changed[role]![field], base[role]![field]);
      }
      assert.equal(changed[role]!.breakdown.emergencyFund, base[role]!.breakdown.emergencyFund);
    }
  }
});

test("single, divorced and widowed clients ignore retained CPP settings", () => {
  for (const maritalStatus of ["single", "divorced", "widowed"] as const) {
    const d = { ...household, maritalStatus };
    assert.deepEqual(calculateNeeds(d), calculateNeeds({ ...d,
      clientCppSurvivorMonthly: 0, spouseCppSurvivorMonthly: 0 }));
  }
});

test("legacy records default to zero and preserve existing needs", () => {
  const legacy: Record<string, unknown> = { ...household };
  delete legacy.clientCppSurvivorMonthly;
  delete legacy.spouseCppSurvivorMonthly;
  const restored = coerceCalculatorData(legacy);
  assert.equal(restored.clientCppSurvivorMonthly, 0);
  assert.equal(restored.spouseCppSurvivorMonthly, 0);
  assert.deepEqual(calculateNeeds(restored), calculateNeeds({ ...household,
    clientCppSurvivorMonthly: 0, spouseCppSurvivorMonthly: 0 }));
  assert.equal(calculatorSchema.parse(legacy).clientCppSurvivorMonthly, 0);
});

test("save/reload coercion preserves both monthly amounts and report calculation inputs", () => {
  const saved = coerceCalculatorData({ ...household, clientCppSurvivorMonthly: "500.25",
    spouseCppSurvivorMonthly: "800.50" });
  const loaded = coerceCalculatorData(JSON.parse(JSON.stringify(saved)));
  assert.equal(loaded.clientCppSurvivorMonthly, 500.25);
  assert.equal(loaded.spouseCppSurvivorMonthly, 800.50);
  assert.deepEqual(calculateNeeds(loaded), calculateNeeds(saved));
  const result = calculateNeeds(loaded);
  assert.equal(formatCppCurrency(result.client.cppSurvivorAnnualBeforeTax / 12), "$800.50");
  assert.equal(formatCppCurrency(result.spouse!.cppSurvivorAnnualBeforeTax / 12), "$500.25");
  assert.equal(formatCppCurrency(result.client.cppSurvivorCredit), "$6,724.20");
  assert.equal(formatCppCurrency(result.spouse!.cppSurvivorCredit), "$4,502.25");
  assert.equal(calculatorSchema.shape.clientCppSurvivorMonthly.safeParse(-1).success, false);
  assert.equal(calculatorSchema.shape.spouseCppSurvivorMonthly.safeParse("invalid").success, false);
});
