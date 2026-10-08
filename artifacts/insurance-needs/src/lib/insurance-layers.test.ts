import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateNeeds } from "./calculations";
import { activeLayerCoverage, getLayeredPlan, projectedLifeGap } from "./insurance-layers";
import { coerceCalculatorData, defaultValues, type CalculatorData } from "./schema";

const base: CalculatorData = {
  ...defaultValues,
  clientIncome: 60_000,
  incomeReplacementPercent: 100,
  incomeReplacementYears: 10,
  cashSavings: 0,
  nonRegisteredInvestments: 0,
  taxFreeInvestments: 0,
  otherAssets: 0,
  mortgageBalance: 0,
  otherDebts: [],
  finalExpenses: 0,
  clientLifeInsurance: 0,
  spouseLifeInsurance: 0,
  emergencyFundMonths: 0,
  children: [],
};

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 0.000001, `${actual} should equal ${expected}`);
}

test("a 10-year income need and 20-year mortgage produce concurrent 600k/400k layers", () => {
  const data = { ...base, mortgageBalance: 400_000 };
  const scenario = calculateNeeds(data).client;
  const plan = getLayeredPlan(data, scenario);
  assert.deepEqual(plan.layers.map(({ termYears, amount }) => ({ termYears, amount })), [
    { termYears: 10, amount: 600_000 },
    { termYears: 20, amount: 400_000 },
  ]);
  assert.equal(plan.initialCoverage, scenario.lifeGap);
  assert.equal(activeLayerCoverage(plan.layers, 10), 400_000);
  assert.equal(activeLayerCoverage(plan.layers, 20), 0);
  assert.equal(plan.largestShortfall, null);
});

test("remaining income support counts down, without extending to retirement", () => {
  const scenario = calculateNeeds(base).client;
  const plan = getLayeredPlan(base, scenario);
  assert.equal(projectedLifeGap(base, scenario, 5), 300_000);
  assert.equal(projectedLifeGap(base, scenario, 10), 0);
  assert.deepEqual(plan.layers.map((l) => l.termYears), [10]);
  assert.match(plan.assumptions.join(" "), /does not restart/);
});

test("only unfunded ongoing final expenses create permanent coverage", () => {
  const data = { ...base, finalExpenses: 25_000 };
  const plan = getLayeredPlan(data, calculateNeeds(data).client);
  assert.equal(plan.layers.find((l) => l.termYears === 0)?.amount, 25_000);
  const funded = { ...data, cashSavings: 50_000 };
  assert.equal(
    getLayeredPlan(funded, calculateNeeds(funded).client).layers.some((l) => l.termYears === 0),
    false,
  );
});

test("liquid assets and existing coverage offset needs once, not once per layer", () => {
  const data = {
    ...base, mortgageBalance: 400_000, finalExpenses: 25_000,
    cashSavings: 50_000, clientLifeInsurance: 100_000,
  };
  const plan = getLayeredPlan(data, calculateNeeds(data).client);
  assert.equal(plan.initialCoverage, 875_000);
  assert.deepEqual(plan.layers.map((l) => l.amount), [600_000, 275_000]);
  assert.equal(plan.timeline.find((p) => p.year === 10)?.need, 275_000);
});

test("education uses each child's chosen independence age and net education savings", () => {
  const data = {
    ...base, clientIncome: 0, educationFundPerChild: 100_000, existingEducationSavings: 60_000,
    children: [
      { id: "a", name: "First", age: 10, independenceAge: 18 },
      { id: "b", name: "Second", age: 10, independenceAge: 28 },
    ],
  };
  const plan = getLayeredPlan(data, calculateNeeds(data).client);
  assert.deepEqual(plan.layers.map((l) => [l.termYears, l.amount]), [[10, 70_000], [20, 70_000]]);
});

test("debt horizons are explicit level-balance assumptions rounded up, not fabricated amortization", () => {
  const data = { ...base, clientIncome: 0, mortgageBalance: 400_000, mortgageProtectionYears: 13 };
  const scenario = calculateNeeds(data).client;
  assert.equal(projectedLifeGap(data, scenario, 12), 400_000);
  assert.equal(projectedLifeGap(data, scenario, 13), 0);
  assert.equal(getLayeredPlan(data, scenario).layers[0].termYears, 20);
});

test("a custom plan can cover today yet fail when a shorter layer expires", () => {
  const data: CalculatorData = {
    ...base, mortgageBalance: 400_000, clientLayeredPlanMode: "custom",
    clientInsuranceLayers: [{ id: "custom", termYears: 10, amount: 1_000_000, purpose: "Advisor choice" }],
  };
  const plan = getLayeredPlan(data, calculateNeeds(data).client);
  assert.equal(plan.initialDifference, 0);
  assert.deepEqual(plan.largestShortfall, { year: 10, amount: 400_000 });
  assert.equal(plan.layers[0].purpose, "Advisor choice");
});

test("custom 15-year expiries are included in future-shortfall checks", () => {
  const data: CalculatorData = {
    ...base, clientIncome: 50_000, incomeReplacementYears: 20,
    clientLayeredPlanMode: "custom",
    clientInsuranceLayers: [{ id: "custom", termYears: 15, amount: 1_000_000, purpose: "" }],
  };
  assert.deepEqual(
    getLayeredPlan(data, calculateNeeds(data).client).largestShortfall,
    { year: 15, amount: 250_000 },
  );
});

test("empty and adequate plans are handled without phantom coverage", () => {
  const empty: CalculatorData = { ...base, clientLayeredPlanMode: "custom", clientInsuranceLayers: [] };
  assert.deepEqual(
    getLayeredPlan(empty, calculateNeeds(empty).client).largestShortfall,
    { year: 0, amount: 600_000 },
  );
  const adequate = { ...base, clientLifeInsurance: 900_000 };
  const plan = getLayeredPlan(adequate, calculateNeeds(adequate).client);
  assert.deepEqual(plan.layers, []);
  assert.equal(plan.largestShortfall, null);
});

test("legacy clients default to suggestions, and custom layers survive JSON save/coercion", () => {
  const legacy: Record<string, unknown> = { ...base };
  for (const key of [
    "mortgageProtectionYears", "otherDebtProtectionYears", "clientLayeredPlanMode",
    "spouseLayeredPlanMode", "clientInsuranceLayers", "spouseInsuranceLayers",
  ]) delete legacy[key];
  const restored = coerceCalculatorData(legacy);
  assert.equal(restored.clientLayeredPlanMode, "suggested");
  assert.equal(restored.mortgageProtectionYears, 20);
  const custom = coerceCalculatorData(JSON.parse(JSON.stringify({
    ...base, clientLayeredPlanMode: "custom",
    clientInsuranceLayers: [
      { id: "saved", termYears: "20", amount: "600000", purpose: "Retained advisor note" },
    ],
  })));
  assert.deepEqual(custom.clientInsuranceLayers, [
    { id: "saved", termYears: 20, amount: 600_000, purpose: "Retained advisor note" },
  ]);
  assert.equal(getLayeredPlan(custom, calculateNeeds(custom).client).mode, "custom");
  assert.deepEqual(calculateNeeds(custom), calculateNeeds(base));
});

test("suggested layers match the current gap and cover every later year in both death scenarios", () => {
  for (let i = 0; i < 20; i++) {
    const data: CalculatorData = {
      ...base,
      maritalStatus: "common_law",
      clientIncome: 100_000 + i * 1_111,
      spouseIncome: 20_000 + i * 211,
      incomeReplacementYears: 1 + i * 2,
      incomeReplacementMethod: i % 2 === 0 ? "income" : "lifestyle",
      householdLifestyleAmount: 95_000,
      spouseIncomeAfterClientDeathMode: "reduced",
      spouseIncomeAfterClientDeath: 10_000,
      clientIncomeAfterSpouseDeathMode: "ceases",
      mortgageBalance: 350_000,
      mortgageProtectionYears: 1 + i * 2,
      otherDebts: [{ id: "debt", name: "Debt", balance: 12_345, monthlyPayment: 200 }],
      otherDebtProtectionYears: 40 - i,
      cashSavings: i * 3_333,
      clientLifeInsurance: i * 2_222,
      spouseLifeInsurance: i * 1_234,
      finalExpenses: 25_000,
      emergencyFundMonths: 6,
      children: [{ id: "child", name: "Child", age: i, independenceAge: 25 }],
    };
    const results = calculateNeeds(data);
    for (const scenario of [results.client, results.spouse!]) {
      const plan = getLayeredPlan(data, scenario);
      close(plan.initialCoverage, scenario.lifeGap);
      close(projectedLifeGap(data, scenario, 0), scenario.lifeGap);
      assert.equal(plan.largestShortfall, null);
      for (let year = 0; year <= 45; year++) {
        const gap = projectedLifeGap(data, scenario, year);
        assert.ok(activeLayerCoverage(plan.layers, year) + 0.000001 >= gap);
      }
    }
  }
});

test("partial existing coverage stops at the exact expiry year, without changing today's gap", () => {
  const data: CalculatorData = {
    ...base, clientLifeInsurance: 400_000,
    clientLifeCoverageExpiries: [{ id: "term", amount: 300_000, expiryYears: 5 }],
  };
  const scenario = calculateNeeds(data).client;
  assert.equal(scenario.lifeGap, 200_000);
  close(projectedLifeGap(data, scenario, 4.999), 0);
  close(projectedLifeGap(data, scenario, 5), 200_000);
  const plan = getLayeredPlan(data, scenario);
  assert.equal(plan.timeline.find((p) => p.year === 5)?.existingCoverage, 100_000);
  assert.equal(plan.largestShortfall, null);
});

test("a future peak needs extra initial coverage even when today's gap is zero", () => {
  const data: CalculatorData = {
    ...base, clientIncome: 0, mortgageBalance: 400_000, clientLifeInsurance: 400_000,
    clientLifeCoverageExpiries: [{ id: "term", amount: 400_000, expiryYears: 7 }],
  };
  const scenario = calculateNeeds(data).client;
  const plan = getLayeredPlan(data, scenario);
  assert.equal(plan.currentGap, 0);
  assert.equal(plan.requiredInitialCoverage, 400_000);
  assert.equal(plan.expiryBuffer, 400_000);
  assert.deepEqual(plan.layers.map((l) => [l.termYears, l.amount]), [[20, 400_000]]);
  assert.equal(plan.largestShortfall, null);
  assert.equal(plan.timeline.find((p) => p.year === 7)?.need, 400_000);
});

test("custom plans detect shortfalls at existing-policy expiry between term milestones", () => {
  const data: CalculatorData = {
    ...base, clientLifeInsurance: 600_000,
    clientLifeCoverageExpiries: [{ id: "term", amount: 600_000, expiryYears: 7 }],
    clientLayeredPlanMode: "custom", clientInsuranceLayers: [],
  };
  const plan = getLayeredPlan(data, calculateNeeds(data).client);
  assert.deepEqual(plan.largestShortfall, { year: 7, amount: 180_000 });
  assert.equal(plan.requiredInitialCoverage, 180_000);
  assert.equal(plan.initialCoverage, 0);
});

test("expiry at or beyond year 40 can require permanent final-expense cover", () => {
  for (const expiryYears of [40, 55, 100]) {
    const data: CalculatorData = {
      ...base, clientIncome: 0, finalExpenses: 25_000, clientLifeInsurance: 25_000,
      clientLifeCoverageExpiries: [{ id: "term", amount: 25_000, expiryYears }],
    };
    const plan = getLayeredPlan(data, calculateNeeds(data).client);
    assert.deepEqual(plan.layers.map((l) => [l.termYears, l.amount]), [[0, 25_000]]);
    assert.equal(plan.expiryBuffer, 25_000);
    assert.equal(plan.largestShortfall, null);
    assert.equal(plan.timeline.find((p) => p.year === expiryYears)?.need, 25_000);
  }
});

test("expiry coinciding with a need ending does not fabricate a future shortfall", () => {
  const data: CalculatorData = {
    ...base, clientLifeInsurance: 600_000,
    clientLifeCoverageExpiries: [{ id: "term", amount: 600_000, expiryYears: 10 }],
  };
  assert.deepEqual(getLayeredPlan(data, calculateNeeds(data).client).layers, []);
});

test("over-entered expiry amounts are explicitly flagged and never create negative coverage", () => {
  const data: CalculatorData = {
    ...base, clientLifeInsurance: 100_000,
    clientLifeCoverageExpiries: [{ id: "bad", amount: 200_000, expiryYears: 3 }],
  };
  const plan = getLayeredPlan(data, calculateNeeds(data).client);
  assert.equal(plan.timeline.find((p) => p.year === 3)?.existingCoverage, 0);
  assert.match(plan.assumptions.join(" "), /exceed current life coverage/);
});

test("legacy no-expiry records and each spouse's saved expiry assumptions round-trip independently", () => {
  const legacy: Record<string, unknown> = { ...base };
  delete legacy.clientLifeCoverageExpiries;
  delete legacy.spouseLifeCoverageExpiries;
  const restored = coerceCalculatorData(JSON.parse(JSON.stringify(legacy)));
  assert.deepEqual(restored.clientLifeCoverageExpiries, []);
  assert.deepEqual(restored.spouseLifeCoverageExpiries, []);
  assert.deepEqual(getLayeredPlan(restored, calculateNeeds(restored).client), getLayeredPlan(base, calculateNeeds(base).client));
  const data = coerceCalculatorData(JSON.parse(JSON.stringify({
    ...base, maritalStatus: "married",
    clientLifeCoverageExpiries: [{ id: "client", amount: "200000", expiryYears: "7" }],
    spouseLifeCoverageExpiries: [{ id: "spouse", amount: "50000", expiryYears: "11" }],
    spouseLayeredPlanMode: "custom",
    spouseInsuranceLayers: [{ id: "saved", amount: 20_000, termYears: 15, purpose: "Advisor note" }],
  })));
  assert.deepEqual(data.clientLifeCoverageExpiries, [{ id: "client", amount: 200_000, expiryYears: 7 }]);
  assert.deepEqual(data.spouseLifeCoverageExpiries, [{ id: "spouse", amount: 50_000, expiryYears: 11 }]);
  assert.equal(data.spouseInsuranceLayers[0].purpose, "Advisor note");
});

test("multiple policy expiries are covered at every year in each independent death scenario", () => {
  for (let i = 1; i <= 20; i++) {
    const data: CalculatorData = {
      ...base, maritalStatus: "married", spouseIncome: 40_000,
      clientIncomeAfterSpouseDeathMode: "ceases",
      spouseIncomeAfterClientDeathMode: "ceases",
      incomeReplacementYears: 2 * i, mortgageBalance: 300_000, finalExpenses: 25_000,
      clientLifeInsurance: 600_000, spouseLifeInsurance: 400_000,
      clientLifeCoverageExpiries: [
        { id: "early", amount: 200_000, expiryYears: i },
        { id: "late", amount: 350_000, expiryYears: 2 * i + 1 },
      ],
      spouseLifeCoverageExpiries: [
        { id: "spouse", amount: 400_000, expiryYears: 41 + i },
      ],
      mortgageProjectionMethod: i % 2 ? "flat" : "amortized",
      mortgagePaymentMonthly: 2_500, mortgageAnnualInterestRate: 4,
    };
    const r = calculateNeeds(data);
    for (const scenario of [r.client, r.spouse!]) {
      const plan = getLayeredPlan(data, scenario);
      close(plan.initialCoverage, plan.requiredInitialCoverage);
      assert.ok(plan.initialCoverage >= scenario.lifeGap - 0.000001);
      assert.equal(plan.largestShortfall, null);
      for (let year = 0; year <= 101; year += 0.25) {
        assert.ok(activeLayerCoverage(plan.layers, year) + 0.000001 >= projectedLifeGap(data, scenario, year));
      }
    }
    const spousePlan = getLayeredPlan(data, r.spouse!);
    if (![10, 20, 30, 40].includes(i)) {
      assert.equal(spousePlan.timeline.find((p) => p.year === i), undefined);
    }
    assert.equal(spousePlan.timeline.find((p) => p.year === 41 + i)?.existingCoverage, 0);
  }
});
