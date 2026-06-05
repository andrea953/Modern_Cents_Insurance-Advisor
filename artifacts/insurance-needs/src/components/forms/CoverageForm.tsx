import { useFormContext } from "react-hook-form";
import { CalculatorData } from "@/lib/schema";
import { Section, Field } from "./Section";
import { CurrencyInput } from "./CurrencyInput";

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
          </div>
        )}
      </div>
    </Section>
  );
}
