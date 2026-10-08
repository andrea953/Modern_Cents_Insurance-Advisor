import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { CalculatorData, coerceCalculatorData, INSURANCE_LAYER_TERMS } from "@/lib/schema";
import { calculateNeeds, CoverageScenario } from "@/lib/calculations";
import { getLayeredPlan, layerLabel, LayeredPlan } from "@/lib/insurance-layers";
import { useCurrency } from "@/components/currency-provider";
import { CurrencyInput } from "@/components/forms/CurrencyInput";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertTriangle, Plus, RotateCcw, Trash2, Pencil } from "lucide-react";

const selectClass =
  "h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function HorizonInput({ name, label, testId }: { name: "mortgageProtectionYears" | "otherDebtProtectionYears"; label: string; testId: string }) {
  const { control } = useFormContext<CalculatorData>();
  return (
    <div className="space-y-1">
      <label htmlFor={name} className="text-xs font-medium">{label}</label>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <div className="flex items-center gap-2">
            <Input
              id={name}
              data-testid={testId}
              type="number"
              min={1}
              max={40}
              step={1}
              className="w-24 font-mono"
              value={field.value ?? ""}
              onChange={(e) => {
                const n = Math.round(Number(e.target.value));
                if (e.target.value !== "" && Number.isFinite(n)) field.onChange(Math.min(40, Math.max(1, n)));
              }}
            />
            <span className="text-xs text-muted-foreground">years from today (1–40)</span>
          </div>
        )}
      />
    </div>
  );
}

function PlanCard({ scenario, plan, role }: { scenario: CoverageScenario; plan: LayeredPlan; role: "client" | "spouse" }) {
  const { control, setValue, register } = useFormContext<CalculatorData>();
  const { formatCurrency } = useCurrency();
  const arrName = role === "client" ? "clientInsuranceLayers" : "spouseInsuranceLayers";
  const modeName = role === "client" ? "clientLayeredPlanMode" : "spouseLayeredPlanMode";
  const { fields, append, remove, replace } = useFieldArray({ control, name: arrName });
  const custom = plan.mode === "custom";
  const newId = () => `${role}-custom-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  const customize = () => {
    replace(plan.suggestedLayers.map((l) => ({ ...l })));
    setValue(modeName, "custom", { shouldDirty: true });
  };
  const reset = () => {
    replace([]);
    setValue(modeName, "suggested", { shouldDirty: true });
  };
  const addLayer = () => {
    const blank = { id: newId(), termYears: 10, amount: 0, purpose: "" };
    if (!custom) {
      replace([...plan.suggestedLayers.map((l) => ({ ...l })), blank]);
      setValue(modeName, "custom", { shouldDirty: true });
    } else append(blank);
  };

  const sf = plan.largestShortfall;
  return (
    <Card className="border-card-border" data-testid={`card-layered-${role}`}>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardDescription className="font-mono text-[10px] uppercase tracking-wider">
              {role === "client" ? "Client" : "Spouse / partner"} plan
            </CardDescription>
            <CardTitle className="font-display text-xl">If {scenario.name} dies</CardTitle>
          </div>
          <Badge variant="outline">{custom ? "Advisor custom" : "Suggested"}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Current gap <span className="font-mono tabular-nums text-foreground">{formatCurrency(plan.currentGap)}</span>
          {" "}| Planned initial coverage{" "}
          <span className="font-mono tabular-nums text-foreground">{formatCurrency(plan.initialCoverage)}</span>
          {plan.initialDifference > 0.5 && (
            <span> (surplus of {formatCurrency(plan.initialDifference)} over the current gap)</span>
          )}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {plan.expiryBuffer > 0.5 && (
          <p className="rounded-md border border-border bg-muted/50 p-3 text-sm" data-testid={`expiry-buffer-${role}`}>
            Existing-policy expiry increases future additional need. The suggested plan requires
            {" "}{formatCurrency(plan.requiredInitialCoverage)} from today, including
            {" "}{formatCurrency(plan.expiryBuffer)} above today's gap to cover future shortfalls.
            All new layers start together; they cannot increase later.
          </p>
        )}
        {plan.assumptions.filter((a) => a.startsWith(`If ${scenario.name} dies:`)).map((a, i) => (
          <p key={i} className="text-xs text-muted-foreground">{a}</p>
        ))}
        {plan.mortgageProjectionWarning && (
          <p role="alert" className="rounded-md border border-amber-400/50 bg-amber-50 p-3 text-sm text-amber-900" data-testid={`warning-mortgage-${role}`}>
            {plan.mortgageProjectionWarning}
          </p>
        )}
        {sf && (
          <div role="alert" className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm" data-testid={`warning-shortfall-${role}`}>
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-destructive" />
            <p>
              {sf.year === 0
                ? `Coverage is short of the need today by ${formatCurrency(sf.amount)}.`
                : `At year ${sf.year}, planned additional coverage is below the projected need by ${formatCurrency(sf.amount)}. Review new-layer and existing-policy expiries.`}
            </p>
          </div>
        )}

        {!custom && plan.layers.length === 0 && (
          <p className="text-sm text-muted-foreground rounded-md bg-muted/50 p-3">
            Existing coverage and liquid assets already meet the calculated need, so no additional layers are suggested.
            You can still add a layer manually.
          </p>
        )}

        {!custom && plan.layers.length > 0 && (
          <ul className="divide-y divide-border rounded-md border border-border">
            {plan.layers.map((l) => (
              <li key={l.id} className="flex flex-wrap items-start justify-between gap-3 p-3" data-testid={`row-suggested-${l.id}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{layerLabel(l.termYears)}</p>
                  <p className="text-xs text-muted-foreground break-words">{l.purpose}</p>
                </div>
                <span className="font-mono tabular-nums text-sm">{formatCurrency(l.amount)}</span>
              </li>
            ))}
          </ul>
        )}

        {custom && (
          <div className="space-y-3">
            {fields.length === 0 && <p className="text-sm text-muted-foreground">No layers. Add one below.</p>}
            {fields.map((f, i) => (
              <div key={f.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-md border border-border p-3" data-testid={`row-layer-${role}-${i}`}>
                <div className="sm:col-span-3">
                  <label htmlFor={`${arrName}-${i}-term`} className="text-[10px] uppercase tracking-wider text-muted-foreground">Term</label>
                  <Controller
                    control={control}
                    name={`${arrName}.${i}.termYears`}
                    render={({ field }) => (
                      <select
                        id={`${arrName}-${i}-term`}
                        className={selectClass}
                        data-testid={`select-term-${role}-${i}`}
                        value={field.value}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      >
                        {INSURANCE_LAYER_TERMS.map((t) => (
                          <option key={t} value={t}>{layerLabel(t)}</option>
                        ))}
                      </select>
                    )}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor={`${arrName}-${i}-amount`} className="text-[10px] uppercase tracking-wider text-muted-foreground">Amount</label>
                  <CurrencyInput name={`${arrName}.${i}.amount`} id={`${arrName}-${i}-amount`} />
                </div>
                <div className="sm:col-span-5">
                  <label htmlFor={`${arrName}-${i}-purpose`} className="text-[10px] uppercase tracking-wider text-muted-foreground">What it covers</label>
                  <Input id={`${arrName}-${i}-purpose`} maxLength={300} data-testid={`input-purpose-${role}-${i}`} {...register(`${arrName}.${i}.purpose`)} />
                </div>
                <div className="sm:col-span-1 flex items-end">
                  <Button type="button" variant="ghost" size="icon" aria-label="Delete layer" data-testid={`button-delete-layer-${role}-${i}`} onClick={() => remove(i)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {!custom && (
            <Button type="button" size="sm" variant="outline" onClick={customize} data-testid={`button-customize-${role}`}>
              <Pencil className="w-3.5 h-3.5 mr-1.5" /> Customize
            </Button>
          )}
          <Button type="button" size="sm" variant="outline" onClick={addLayer} data-testid={`button-add-layer-${role}`}>
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Add layer
          </Button>
          {custom && (
            <Button type="button" size="sm" variant="ghost" onClick={reset} data-testid={`button-reset-${role}`}>
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Reset to suggestions
            </Button>
          )}
        </div>

        <div>
          <p className="text-xs font-medium mb-1.5">Additional coverage over time (from today)</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid={`table-timeline-${role}`}>
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="py-1 pr-3 font-medium">Year</th>
                  <th className="py-1 pr-3 font-medium text-right">Mortgage balance</th>
                  <th className="py-1 pr-3 font-medium text-right">Existing life active</th>
                  <th className="py-1 pr-3 font-medium text-right">Additional need</th>
                  <th className="py-1 pr-3 font-medium text-right">Layers active</th>
                  <th className="py-1 font-medium text-right">Shortfall</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono tabular-nums">
                {plan.timeline.map((p) => (
                  <tr key={p.year}>
                    <td className="py-1.5 pr-3">{p.year === 0 ? "Today" : `Year ${p.year}`}</td>
                    <td className="py-1.5 pr-3 text-right">{formatCurrency(p.mortgageBalance)}</td>
                    <td className="py-1.5 pr-3 text-right">{formatCurrency(p.existingCoverage)}</td>
                    <td className="py-1.5 pr-3 text-right">{formatCurrency(p.need)}</td>
                    <td className="py-1.5 pr-3 text-right">{formatCurrency(p.coverage)}</td>
                    <td className={`py-1.5 text-right ${p.shortfall > 0.01 ? "text-destructive" : ""}`}>{formatCurrency(p.shortfall)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function LayeredInsuranceGuide() {
  const { watch } = useFormContext<CalculatorData>();
  const data = coerceCalculatorData(watch());
  const results = calculateNeeds(data);
  const scenarios: CoverageScenario[] = results.spouse ? [results.client, results.spouse] : [results.client];

  return (
    <section className="space-y-4" data-testid="section-layered-guide">
      <div>
        <h3 className="font-display text-xl font-semibold">Layered life insurance guide</h3>
        <p className="text-sm text-muted-foreground max-w-3xl mt-1">
          Covers each person's projected life gap with concurrent layers that all start together, including future
          shortfalls from existing-policy expiry. This may require more coverage initially than today's gap. Terms are illustrative
          pending underwriting. Income support counts down from today over the selected {data.incomeReplacementYears} years,
          not anew at a later death. Each person is planned separately; plans are not combined.
        </p>
      </div>
      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-display text-base">Debt projection assumptions</CardTitle>
          <CardDescription>
            Mortgage estimates use the payment and rate entered under Liabilities. The mortgage horizon below applies
            only to the flat-balance method. Other debts remain level until their selected horizon. Shared by both plans.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-6">
          <HorizonInput name="mortgageProtectionYears" label="Mortgage protection horizon" testId="input-mortgage-years" />
          <HorizonInput name="otherDebtProtectionYears" label="Other debt protection horizon" testId="input-other-debt-years" />
        </CardContent>
      </Card>
      <div className={`grid grid-cols-1 gap-4 ${scenarios.length > 1 ? "xl:grid-cols-2" : ""}`}>
        {scenarios.map((s) => (
          <PlanCard key={s.role} scenario={s} role={s.role} plan={getLayeredPlan(data, s)} />
        ))}
      </div>
      <details className="text-xs text-muted-foreground rounded-md border border-border p-3">
        <summary className="cursor-pointer font-medium text-foreground">Assumptions</summary>
        <ul className="list-disc pl-5 mt-2 space-y-1">
          {[...new Set(scenarios.flatMap((s) => getLayeredPlan(data, s).assumptions))].map((a, i) => <li key={i}>{a}</li>)}
        </ul>
      </details>
      <p className="text-xs text-muted-foreground">
        The broader term-duration guidance in the client report is an optional discussion point; it is not an additional amount on top of these layers.
      </p>
    </section>
  );
}
