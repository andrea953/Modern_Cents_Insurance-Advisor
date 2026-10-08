import type { CalculatorData, InsuranceLayer } from "./schema";
import type { CoverageScenario } from "./calculations";
import { getMortgageProjection } from "./mortgage-projection";

export interface LayeredProjectionPoint {
  year: number;
  need: number;
  coverage: number;
  shortfall: number;
  mortgageBalance: number;
}

export interface LayeredPlan {
  mode: "suggested" | "custom";
  layers: InsuranceLayer[];
  suggestedLayers: InsuranceLayer[];
  currentGap: number;
  initialCoverage: number;
  initialDifference: number;
  timeline: LayeredProjectionPoint[];
  largestShortfall: { year: number; amount: number } | null;
  assumptions: string[];
  mortgageProjectionWarning: string | null;
}

interface TimedNeed {
  purpose: string;
  atYear: (year: number) => number;
}

function timedNeeds(data: CalculatorData, scenario: CoverageScenario): TimedNeed[] {
  const b = scenario.breakdown;
  const until = (amount: number, horizon: number) => (year: number) =>
    year < horizon ? amount : 0;
  return [
    {
      purpose: "Income support",
      atYear: (year) =>
        b.incomeReplacement * Math.max(0, data.incomeReplacementYears - year) /
        data.incomeReplacementYears,
    },
    { purpose: "Mortgage protection", atYear: getMortgageProjection(data).balanceAtYear },
    { purpose: "Other debt protection", atYear: until(b.otherDebts, data.otherDebtProtectionYears) },
    {
      purpose: "Education funding",
      atYear: (year) => data.children.reduce((sum, child) => {
        const horizon = Math.max(1, child.independenceAge - child.age);
        return sum + (year < horizon ? b.education / data.children.length : 0);
      }, 0),
    },
    { purpose: "Emergency reserve", atYear: until(b.emergencyFund, data.incomeReplacementYears) },
    { purpose: "Ongoing final expenses", atYear: () => b.finalExpenses },
  ];
}

/** Illustrative countdown from today, not a new replacement period at each death date. */
export function projectedLifeGap(
  data: CalculatorData,
  scenario: CoverageScenario,
  year: number,
): number {
  return Math.max(
    0,
    timedNeeds(data, scenario).reduce((sum, need) => sum + need.atYear(year), 0) -
      scenario.breakdown.totalAssets - scenario.lifeInForce,
  );
}

export function layerLabel(termYears: number): string {
  return termYears === 0 ? "Permanent" : `Term ${termYears}`;
}

export function activeLayerCoverage(layers: InsuranceLayer[], year: number): number {
  return layers.reduce((sum, layer) =>
    sum + (layer.termYears === 0 || year < layer.termYears ? layer.amount : 0), 0);
}

export function getLayeredPlan(data: CalculatorData, scenario: CoverageScenario): LayeredPlan {
  const mortgage = getMortgageProjection(data);
  const needs = timedNeeds(data, scenario);
  const suggestedLayers: InsuranceLayer[] = [];
  let previousYear = 0;
  let previousGap = scenario.lifeGap;
  for (const termYears of [10, 20, 30, 40]) {
    const remainingGap = projectedLifeGap(data, scenario, termYears);
    const amount = Math.max(0, previousGap - remainingGap);
    if (amount > 0) {
      const purposes = needs
        .filter((need) => need.atYear(previousYear) > need.atYear(termYears))
        .map((need) => need.purpose);
      suggestedLayers.push({
        id: `${scenario.role}-term-${termYears}`,
        termYears,
        amount,
        purpose: `${purposes.join(", ")} declining or ending within years ${previousYear + 1}–${termYears}.`,
      });
    }
    previousGap = remainingGap;
    previousYear = termYears;
  }
  if (previousGap > 0) {
    suggestedLayers.push({
      id: `${scenario.role}-permanent`,
      termYears: 0,
      amount: previousGap,
      purpose: "Ongoing final expenses not offset by liquid assets or existing life coverage.",
    });
  }

  const mode = scenario.role === "client" ? data.clientLayeredPlanMode : data.spouseLayeredPlanMode;
  const layers = mode === "custom"
    ? (scenario.role === "client" ? data.clientInsuranceLayers : data.spouseInsuranceLayers)
    : suggestedLayers;
  const initialCoverage = activeLayerCoverage(layers, 0);
  const checkpointYears = [...new Set([0, 10, 20, 30, 40, ...layers.map((l) => l.termYears)])]
    .sort((a, b) => a - b);
  const timeline = checkpointYears.map((year) => {
    const need = projectedLifeGap(data, scenario, year);
    const coverage = activeLayerCoverage(layers, year);
    return { year, need, coverage, shortfall: Math.max(0, need - coverage), mortgageBalance: mortgage.balanceAtYear(year) };
  });
  // Needs never increase under this model. Worst gaps therefore occur at
  // inception or immediately when a layer expires (also check ongoing coverage).
  const worst = timeline.reduce<LayeredProjectionPoint | null>(
    (current, point) => !current || point.shortfall > current.shortfall ? point : current,
    null,
  );
  const assumptions = [
    `Income support counts down from today over the selected ${data.incomeReplacementYears} years; it does not restart for a later death.`,
    ...(scenario.breakdown.mortgage > 0
      ? [mortgage.method === "amortized"
          ? `Mortgage balances are estimated from the entered monthly principal-and-interest payment and fixed annual interest rate, using monthly interest at annual rate ÷ 12. Estimated payoff: ${mortgage.payoffYears.toFixed(1)} years. The separate flat-balance horizon does not override this schedule.`
          : `Mortgage protection ends at the assumed payoff horizon of ${data.mortgageProtectionYears} years. The balance is held level until then; no loan amortization is inferred.`,
        ...(mortgage.warning ? [mortgage.warning] : [])]
      : []),
    ...(scenario.breakdown.otherDebts > 0
      ? [`Other debt protection ends at the assumed payoff horizon of ${data.otherDebtProtectionYears} years, with balances held level until then.`]
      : []),
    ...(scenario.breakdown.education > 0
      ? ["The education gap is split equally among children and ends at each child's selected independence age (at least one year from today)."]
      : []),
    ...(scenario.breakdown.emergencyFund > 0
      ? ["The emergency-reserve need ends with the income-support horizon."]
      : []),
    "Liquid assets and existing life insurance are assumed to remain available at their current amounts. Review existing policy expiry dates before relying on these offsets.",
    "All layers start together. Suggested temporary horizons round up to 10-year milestones; only unfunded ongoing final expenses create a permanent layer.",
    "This is an illustrative needs guide, not a quote or lender amortization schedule. Mortgage estimates exclude taxes, insurance, fees, prepayments and future rate or payment changes. No inflation, income growth, investment returns or new borrowing are projected. Product availability, underwriting, premiums and suitability require advisor review.",
  ];
  return {
    mode,
    layers,
    suggestedLayers,
    currentGap: scenario.lifeGap,
    initialCoverage,
    initialDifference: initialCoverage - scenario.lifeGap,
    timeline,
    largestShortfall: worst && worst.shortfall > 0.01
      ? { year: worst.year, amount: worst.shortfall }
      : null,
    assumptions,
    mortgageProjectionWarning: mortgage.warning,
  };
}
