import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateNeeds, describeSurvivorIncomeAssumption } from "./calculations";
import { coerceCalculatorData, defaultValues, type CalculatorData } from "./schema";

const household: CalculatorData = {
  ...defaultValues,
  maritalStatus: "married",
  clientName: "Test Client",
  spouseName: "Test Spouse",
  clientIncome: 120_000,
  spouseIncome: 80_000,
  incomeReplacementMethod: "lifestyle",
  householdLifestyleAmount: 100_000,
  clientMarginalTaxRate: 25,
  spouseMarginalTaxRate: 30,
  incomeReplacementYears: 10,
  otherIncome: 0,
};

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 0.000001, `${actual} should equal ${expected}`);
}

test("unchanged survivor income credits each survivor at their own tax rate", () => {
  const result = calculateNeeds(household);
  close(result.client.survivorIncome, 56_000);
  close(result.client.breakdown.incomeReplacement, 440_000);
  close(result.spouse!.survivorIncome, 90_000);
  close(result.spouse!.breakdown.incomeReplacement, 100_000);
});

test("reduced income uses independent amounts for the two death scenarios", () => {
  const result = calculateNeeds({
    ...household,
    clientIncomeAfterSpouseDeathMode: "reduced",
    clientIncomeAfterSpouseDeath: 40_000,
    spouseIncomeAfterClientDeathMode: "reduced",
    spouseIncomeAfterClientDeath: 20_000,
  });
  close(result.client.survivorIncomeBeforeTax, 20_000);
  close(result.client.survivorIncome, 14_000);
  close(result.client.breakdown.incomeReplacement, 860_000);
  close(result.spouse!.survivorIncomeBeforeTax, 40_000);
  close(result.spouse!.survivorIncome, 30_000);
  close(result.spouse!.breakdown.incomeReplacement, 700_000);
});

test("ceased earnings have zero credit, without discarding other continuing income", () => {
  const result = calculateNeeds({
    ...household,
    otherIncome: 10_000,
    clientIncomeAfterSpouseDeathMode: "ceases",
    spouseIncomeAfterClientDeathMode: "ceases",
    clientIncomeAfterSpouseDeath: 40_000,
    spouseIncomeAfterClientDeath: 20_000,
  });
  assert.equal(result.client.survivorIncome, 0);
  assert.equal(result.spouse!.survivorIncome, 0);
  close(result.client.breakdown.incomeReplacement, 930_000);
  close(result.spouse!.breakdown.incomeReplacement, 925_000);
});

test("income-based mode credits reduced earnings before tax", () => {
  const result = calculateNeeds({
    ...household,
    incomeReplacementMethod: "income",
    clientIncomeAfterSpouseDeathMode: "reduced",
    clientIncomeAfterSpouseDeath: 40_000,
    spouseIncomeAfterClientDeathMode: "reduced",
    spouseIncomeAfterClientDeath: 20_000,
  });
  close(result.client.survivorIncome, 20_000);
  close(result.client.breakdown.incomeReplacement, 640_000);
  close(result.spouse!.survivorIncome, 40_000);
  close(result.spouse!.breakdown.incomeReplacement, 160_000);
});

test("post-death changes do not alter disability or emergency-reserve calculations", () => {
  const unchanged = calculateNeeds(household);
  const adjusted = calculateNeeds({
    ...household,
    clientIncomeAfterSpouseDeathMode: "ceases",
    spouseIncomeAfterClientDeathMode: "reduced",
    spouseIncomeAfterClientDeath: 20_000,
  });
  assert.equal(adjusted.client.disabilityNeedMonthly, unchanged.client.disabilityNeedMonthly);
  assert.equal(adjusted.spouse!.disabilityNeedMonthly, unchanged.spouse!.disabilityNeedMonthly);
  assert.equal(adjusted.client.breakdown.emergencyFund, unchanged.client.breakdown.emergencyFund);
});

test("unpartnered households ignore retained survivor-income settings", () => {
  for (const maritalStatus of ["single", "divorced", "widowed"] as const) {
    const result = calculateNeeds({
      ...household,
      maritalStatus,
      clientIncomeAfterSpouseDeathMode: "reduced",
      clientIncomeAfterSpouseDeath: 40_000,
      spouseIncomeAfterClientDeathMode: "ceases",
    });
    assert.equal(result.spouse, null);
    assert.equal(result.client.survivorIncome, 0);
    assert.equal(result.client.survivorIncomeMode, "not_applicable");
    close(result.client.breakdown.incomeReplacement, 1_000_000);
  }
});

test("legacy clients preserve unchanged-income behavior", () => {
  const legacy: Record<string, unknown> = { ...household };
  delete legacy.clientIncomeAfterSpouseDeathMode;
  delete legacy.clientIncomeAfterSpouseDeath;
  delete legacy.spouseIncomeAfterClientDeathMode;
  delete legacy.spouseIncomeAfterClientDeath;
  const restored = coerceCalculatorData(legacy);
  assert.equal(restored.clientIncomeAfterSpouseDeathMode, "unchanged");
  assert.equal(restored.spouseIncomeAfterClientDeathMode, "unchanged");
  assert.deepEqual(calculateNeeds(restored), calculateNeeds(household));
});

test("saved amounts survive coercion and serialize into explicit report assumptions", () => {
  const restored = coerceCalculatorData(JSON.parse(JSON.stringify({
    ...household,
    clientIncomeAfterSpouseDeathMode: "ceases",
    spouseIncomeAfterClientDeathMode: "reduced",
    spouseIncomeAfterClientDeath: "20000",
  })));
  const result = calculateNeeds(restored);
  assert.equal(restored.spouseIncomeAfterClientDeath, 20_000);
  assert.match(
    describeSurvivorIncomeAssumption(restored, result.client, (n) => `$${n}`),
    /Test Spouse.*reduce to \$20000 before tax after Test Client's death/,
  );
  assert.match(
    describeSurvivorIncomeAssumption(restored, result.spouse!, (n) => `$${n}`),
    /Test Client.*cease after Test Spouse's death/,
  );
});
