import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { CalculatorData } from "@/lib/schema";
import { Section, Field } from "./Section";
import { CurrencyInput } from "./CurrencyInput";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function CoverageExpiries({ role }: { role: "client" | "spouse" }) {
  const { control, watch } = useFormContext<CalculatorData>();
  const name = role === "client" ? "clientLifeCoverageExpiries" : "spouseLifeCoverageExpiries";
  const { fields, append, remove } = useFieldArray({ control, name });
  const entries = watch(name) ?? [];
  const total = Number(watch(role === "client" ? "clientLifeInsurance" : "spouseLifeInsurance")) || 0;
  const expiringTotal = entries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
  return (
    <div className="space-y-3 mt-4" data-testid={`coverage-expiries-${role}`}>
      <p className="text-sm font-medium">Existing life coverage expiry assumptions</p>
      <p className="text-xs text-muted-foreground">
        Add each expiring portion of the face amount above, not additional coverage. Enter the term remaining,
        not the policy's original term length. Years count from today;
        coverage stops being credited at that year. Any unlisted amount is assumed to continue.
        Leave empty to preserve the no-expiry assumption. No renewal is assumed.
      </p>
      {fields.map((entry, i) => (
        <div key={entry.id} className="flex flex-wrap items-end gap-3 rounded-md border border-border p-3">
          <Field label="Expiring face amount" htmlFor={`${name}-${i}-amount`}>
            <CurrencyInput name={`${name}.${i}.amount`} id={`${name}-${i}-amount`} />
          </Field>
          <div className="space-y-1">
            <label htmlFor={`${name}-${i}-years`} className="text-sm font-medium">Term remaining (years)</label>
            <Controller control={control} name={`${name}.${i}.expiryYears`} render={({ field }) => (
              <Input id={`${name}-${i}-years`} type="number" min={1} max={100} step={1}
                className="w-28" value={field.value ?? ""}
                onChange={(e) => {
                  // Keep form state valid while the number control is cleared
                  // transiently during replacement, as with the debt horizons.
                  const years = Math.round(Number(e.target.value));
                  if (e.target.value !== "" && Number.isFinite(years)) {
                    field.onChange(Math.min(100, Math.max(1, years)));
                  }
                }} />
            )} />
            {(!Number.isInteger(Number(entries[i]?.expiryYears)) || Number(entries[i]?.expiryYears) < 1 || Number(entries[i]?.expiryYears) > 100) && (
              <p role="alert" className="text-xs text-destructive">Enter a whole number from 1 to 100.</p>
            )}
          </div>
          <Button type="button" variant="ghost" onClick={() => remove(i)} aria-label={`Remove ${role} coverage expiry ${i + 1}`}>Remove</Button>
        </div>
      ))}
      {expiringTotal > total && (
        <p role="alert" className="text-sm text-destructive">
          Expiring amounts exceed the existing life face amount. Correct these entries; projected existing coverage cannot fall below zero.
        </p>
      )}
      <Button type="button" size="sm" variant="outline" data-testid={`add-coverage-expiry-${role}`}
        onClick={() => append({ id: crypto.randomUUID(), amount: Math.max(0, total - expiringTotal), expiryYears: 10 })}>
        Add expiring coverage
      </Button>
    </div>
  );
}

export function CoverageForm() {
  const { watch } = useFormContext<CalculatorData>();
  const maritalStatus = watch("maritalStatus");
  const partnered = maritalStatus === "married" || maritalStatus === "common_law";

  return (
    <Section
      id="coverage"
      number={6}
      title="Existing coverage"
      description="What's already in force — we subtract this from the calculated need."
    >
      <div className="space-y-6">
        <div>
          {partnered && <h4 className="text-sm font-semibold mb-3">Client</h4>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Client life insurance (face amount)">
              <CurrencyInput name="clientLifeInsurance" />
            </Field>
            <Field label="Client critical illness — lump sum">
              <CurrencyInput name="clientCriticalIllness" />
            </Field>
            <Field
              label="Client disability — taxable monthly benefit"
              hint="Employer-paid group LTD; benefits are taxed, so they're discounted by the assumed tax rate."
            >
              <CurrencyInput name="clientDisabilityTaxableMonthly" />
            </Field>
            <Field
              label="Client disability — non-taxable monthly benefit"
              hint="Individually-paid coverage; benefits are received tax-free and count at full value."
            >
              <CurrencyInput name="clientDisabilityNonTaxableMonthly" />
            </Field>
          </div>
          <CoverageExpiries role="client" />
        </div>

        {partnered && (
          <div className="pt-2 border-t border-border">
            <h4 className="text-sm font-semibold mb-3 mt-4">Spouse / partner</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Field label="Spouse life insurance (face amount)">
                <CurrencyInput name="spouseLifeInsurance" />
              </Field>
              <Field label="Spouse critical illness — lump sum">
                <CurrencyInput name="spouseCriticalIllness" />
              </Field>
              <Field
                label="Spouse disability — taxable monthly benefit"
                hint="Employer-paid group LTD; benefits are taxed, so they're discounted by the assumed tax rate."
              >
                <CurrencyInput name="spouseDisabilityTaxableMonthly" />
              </Field>
              <Field
                label="Spouse disability — non-taxable monthly benefit"
                hint="Individually-paid coverage; benefits are received tax-free and count at full value."
              >
                <CurrencyInput name="spouseDisabilityNonTaxableMonthly" />
              </Field>
            </div>
            <CoverageExpiries role="spouse" />
          </div>
        )}
      </div>
    </Section>
  );
}
