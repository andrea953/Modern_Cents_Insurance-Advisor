import { Section, Field } from "./Section";
import { CurrencyInput } from "./CurrencyInput";

export function CoverageForm() {
  return (
    <Section
      id="coverage"
      number={6}
      title="Existing coverage"
      description="What's already in force — we subtract this from the calculated need."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Client life insurance (face amount)">
          <CurrencyInput name="clientLifeInsurance" />
        </Field>
        <Field label="Spouse life insurance (face amount)">
          <CurrencyInput name="spouseLifeInsurance" />
        </Field>
        <Field label="Client disability — monthly benefit" hint="Group + individual combined">
          <CurrencyInput name="clientDisabilityMonthly" />
        </Field>
        <Field label="Client critical illness — lump sum">
          <CurrencyInput name="clientCriticalIllness" />
        </Field>
      </div>
    </Section>
  );
}
