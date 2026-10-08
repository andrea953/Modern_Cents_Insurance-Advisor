import { useFormContext } from "react-hook-form";
import { CalculatorData, coerceCalculatorData } from "@/lib/schema";
import { calculateNeeds, CoverageScenario } from "@/lib/calculations";
import { getLayeredPlan, layerLabel } from "@/lib/insurance-layers";
import { useCurrency } from "@/components/currency-provider";

export function LayeredInsuranceReport() {
  const { watch } = useFormContext<CalculatorData>();
  const data = coerceCalculatorData(watch());
  const r = calculateNeeds(data);
  const { formatCurrency } = useCurrency();
  const scenarios: CoverageScenario[] = r.spouse ? [r.client, r.spouse] : [r.client];
  const plans = scenarios.map((s) => ({ s, plan: getLayeredPlan(data, s) }));

  return (
    <section className="mt-8" data-testid="report-layered-plan">
      <div className="flex items-baseline gap-3 mb-4 pb-2 border-b border-neutral-300">
        <span className="font-sans text-[11px] tabular-nums text-[#5b3fd4] font-semibold tracking-wider">05A</span>
        <h2 className="font-serif-display text-xl font-semibold">Layered life insurance plan</h2>
      </div>
      <p className="text-[12.5px] text-neutral-700 mb-4 leading-relaxed">
        Suggested plans cover projected life gaps with concurrent layers that all start together,
        including future shortfalls from entered existing-policy expiries. Initial coverage may exceed today's gap.
        Advisor-customized plans may differ from the calculated need. The timeline compares additional
        need with the new layers only, after existing coverage and liquid assets are credited.
        Terms are illustrative pending underwriting. Each person is shown separately.
      </p>
      <div className="space-y-6">
        {plans.map(({ s, plan }) => (
          <div key={s.role} className="space-y-3">
            <h3 className="font-serif-display text-[15px] font-semibold">
              {r.isJoint ? `If ${s.name} dies` : "Plan"}
              {plan.mode === "custom" ? " (advisor-customized plan)" : " (suggested plan)"}
            </h3>
            <p className="text-[12px] text-neutral-600">
              Current gap {formatCurrency(plan.currentGap)}; planned initial coverage {formatCurrency(plan.initialCoverage)}
              {plan.initialDifference > 0.5 ? ` (${formatCurrency(plan.initialDifference)} above the current gap)` : ""}.
            </p>
            {plan.expiryBuffer > 0.5 && (
              <p className="text-[12px] border border-neutral-300 rounded-md p-2 report-break-avoid" data-testid={`report-expiry-buffer-${s.role}`}>
                Existing-policy expiry increases future additional need. Suggested initial coverage of
                {" "}{formatCurrency(plan.requiredInitialCoverage)} includes {formatCurrency(plan.expiryBuffer)} above
                today's gap to fund future shortfalls. All new layers start together and cannot increase later.
              </p>
            )}
            {plan.largestShortfall && (
              <p className="text-[12px] border border-red-300 bg-red-50 text-red-800 rounded-md p-2 report-break-avoid">
                Warning: {plan.largestShortfall.year === 0
                  ? `coverage is short of the need today by ${formatCurrency(plan.largestShortfall.amount)}.`
                  : `at year ${plan.largestShortfall.year}, planned additional coverage is below the projected need by ${formatCurrency(plan.largestShortfall.amount)}.`}
              </p>
            )}
            {plan.mortgageProjectionWarning && (
              <p className="text-[12px] border border-amber-300 bg-amber-50 text-amber-900 rounded-md p-2">
                {plan.mortgageProjectionWarning}
              </p>
            )}
            <div className="border border-neutral-300 rounded-md overflow-hidden">
              {plan.layers.length === 0 ? (
                <p className="p-3 text-[12px] text-neutral-600">No additional layers planned.</p>
              ) : plan.layers.map((l) => (
                <div key={l.id} className="flex justify-between gap-4 p-2.5 border-b border-neutral-200 last:border-0 text-[12px] report-break-avoid">
                  <div className="min-w-0">
                    <p className="font-semibold">{layerLabel(l.termYears)}</p>
                    <p className="text-neutral-600 break-words">{l.purpose || "No purpose noted."}</p>
                  </div>
                  <span className="tabular-nums shrink-0">{formatCurrency(l.amount)}</span>
                </div>
              ))}
            </div>
            <table className="w-full text-[11.5px] border border-neutral-300">
              <thead className="bg-neutral-50 text-left">
                <tr>
                  <th className="p-1.5 font-semibold">Year</th>
                  <th className="p-1.5 font-semibold text-right">Mortgage balance</th>
                  <th className="p-1.5 font-semibold text-right">Existing life active</th>
                  <th className="p-1.5 font-semibold text-right">Additional need</th>
                  <th className="p-1.5 font-semibold text-right">Layers active</th>
                  <th className="p-1.5 font-semibold text-right">Shortfall</th>
                </tr>
              </thead>
              <tbody>
                {plan.timeline.map((p) => (
                  <tr key={p.year} className="border-t border-neutral-200 report-break-avoid">
                    <td className="p-1.5">{p.year === 0 ? "Today" : `Year ${p.year}`}</td>
                    <td className="p-1.5 text-right tabular-nums">{formatCurrency(p.mortgageBalance)}</td>
                    <td className="p-1.5 text-right tabular-nums">{formatCurrency(p.existingCoverage)}</td>
                    <td className="p-1.5 text-right tabular-nums">{formatCurrency(p.need)}</td>
                    <td className="p-1.5 text-right tabular-nums">{formatCurrency(p.coverage)}</td>
                    <td className="p-1.5 text-right tabular-nums">{formatCurrency(p.shortfall)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
      <div className="mt-4 report-break-avoid">
        <p className="text-[12px] font-semibold mb-1">Assumptions</p>
        <ul className="list-disc pl-5 text-[11.5px] text-neutral-600 space-y-1">
          {[...new Set(plans.flatMap(({ plan }) => plan.assumptions))].map((a, i) => <li key={i} className="break-words">{a}</li>)}
        </ul>
      </div>
    </section>
  );
}
