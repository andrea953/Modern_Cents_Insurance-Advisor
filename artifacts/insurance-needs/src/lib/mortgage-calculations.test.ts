import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateNeeds } from "./calculations";
import { defaultValues, coerceCalculatorData, type CalculatorData } from "./schema";
import { getMortgageProjection } from "./mortgage-projection";
import { getLayeredPlan, projectedLifeGap } from "./insurance-layers";

const fixture: CalculatorData = {
  ...defaultValues, maritalStatus: "married", incomeReplacementMethod: "lifestyle",
  clientIncome: 160000, spouseIncome: 60000, spouseMarginalTaxRate: 20,
  householdLifestyleAmount: 96000, mortgageBalance: 300000,
  mortgagePaymentMonthly: 2000, mortgagePaymentIncludedInLifestyle: false,
  clientDisabilityNonTaxableMonthly: 3500, otherIncome: 0,
};

test("mortgage excluded from lifestyle is added for disability, but not life", () => {
  const withPayment = calculateNeeds(fixture);
  const withoutPayment = calculateNeeds({ ...fixture, mortgagePaymentMonthly: 0 });
  assert.equal(withPayment.client.disabilityNeedMonthly, 6000);
  assert.equal(withPayment.client.disabilityGapMonthly, 2500);
  assert.equal(withPayment.client.lifeGap, withoutPayment.client.lifeGap);
  assert.equal(withPayment.spouse!.disabilityMortgageAddedMonthly, 2000);
});

test("mortgage included in lifestyle is not added twice and is removed after life payoff", () => {
  const r = calculateNeeds({ ...fixture, mortgagePaymentIncludedInLifestyle: true });
  assert.equal(r.client.disabilityNeedMonthly, 4000);
  assert.equal(r.client.disabilityMortgageAddedMonthly, 0);
  assert.equal(r.client.lifeLifestyleAnnual, 72000);
  assert.equal(r.client.breakdown.incomeReplacement, 24000 * fixture.incomeReplacementYears);
});

test("income-based disability stays at 66% of own gross earnings", () => {
  const r = calculateNeeds({ ...fixture, incomeReplacementMethod: "income" });
  assert.equal(r.client.disabilityNeedMonthly, 160000 / 12 * .66);
});

test("equivalent budgets give identical results whether mortgage payments are included or excluded", () => {
  const excluded = calculateNeeds(fixture);
  const included = calculateNeeds({
    ...fixture, mortgagePaymentIncludedInLifestyle: true,
    householdLifestyleAmount: fixture.householdLifestyleAmount + fixture.mortgagePaymentMonthly * 12,
  });
  assert.equal(included.client.lifeGap, excluded.client.lifeGap);
  assert.equal(included.client.disabilityGapMonthly, excluded.client.disabilityGapMonthly);
  assert.equal(included.spouse!.lifeGap, excluded.spouse!.lifeGap);
  assert.equal(included.spouse!.disabilityGapMonthly, excluded.spouse!.disabilityGapMonthly);
});

test("single clients receive no partner disability credit", () => {
  const r = calculateNeeds({ ...fixture, maritalStatus: "single" });
  assert.equal(r.client.disabilityPartnerCreditMonthly, 0);
  assert.equal(r.client.disabilityNeedMonthly, 10000);
});

test("legacy records keep the previous assumptions and unknown rate stays unknown", () => {
  const d = coerceCalculatorData({ householdLifestyleAmount: 80000 });
  assert.equal(d.mortgagePaymentMonthly, 0);
  assert.equal(d.mortgageAnnualInterestRate, null);
  assert.equal(d.mortgageProjectionMethod, "flat");
});

test("zero-interest monthly schedule declines and stops at payoff", () => {
  const p = getMortgageProjection({ ...fixture, mortgageProjectionMethod: "amortized", mortgageAnnualInterestRate: 0 });
  assert.equal(p.method, "amortized");
  assert.equal(p.balanceAtYear(10), 60000);
  assert.equal(p.balanceAtYear(20), 0);
  assert.equal(p.payoffYears, 12.5);
});

test("interest accrues before each monthly payment", () => {
  const p = getMortgageProjection({ ...fixture, mortgageProjectionMethod: "amortized", mortgageAnnualInterestRate: 6 });
  assert.equal(p.balanceAtYear(1 / 12), 300000 * 1.005 - 2000);
  assert.ok(p.balanceAtYear(10) > 60000);
});

test("missing rate is explicitly flagged, not mistaken for a zero-interest loan", () => {
  const p = getMortgageProjection({ ...fixture, mortgageProjectionMethod: "amortized", mortgageAnnualInterestRate: null });
  assert.equal(p.method, "flat");
  assert.match(p.warning!, /enter a positive/i);
});

test("interest-only and overly long payoff estimates are explicitly flagged", () => {
  const interestOnly = getMortgageProjection({ ...fixture, mortgageProjectionMethod: "amortized", mortgageAnnualInterestRate: 8 });
  assert.match(interestOnly.warning!, /does not exceed/i);
  const tooLong = getMortgageProjection({ ...fixture, mortgagePaymentMonthly: 601, mortgageProjectionMethod: "amortized", mortgageAnnualInterestRate: 2 });
  assert.match(tooLong.warning!, /40-year/i);
});

test("declining mortgage changes layers, preserves current total, and keeps both scenarios funded", () => {
  const data = {
    ...fixture, mortgageProjectionMethod: "amortized" as const, mortgageAnnualInterestRate: 0,
    clientLifeInsurance: 0, spouseLifeInsurance: 0, cashSavings: 0,
    taxFreeInvestments: 0, nonRegisteredInvestments: 0, otherAssets: 0,
  };
  const r = calculateNeeds(data);
  for (const s of [r.client, r.spouse!]) {
    const plan = getLayeredPlan(data, s);
    assert.ok(Math.abs(plan.initialCoverage - s.lifeGap) < .001);
    assert.equal(plan.timeline.find(p => p.year === 10)!.mortgageBalance, 60000);
    for (let year = 0; year <= 40; year++) {
      const active = plan.layers.reduce((sum, l) => sum + (l.termYears === 0 || year < l.termYears ? l.amount : 0), 0);
      assert.ok(active + .001 >= projectedLifeGap(data, s, year));
    }
  }
});
