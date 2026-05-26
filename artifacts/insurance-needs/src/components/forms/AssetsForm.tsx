import { Section, Field } from "./Section";
import { CurrencyInput } from "./CurrencyInput";

export function AssetsForm() {
  return (
    <Section
      id="assets"
      number={4}
      title="Assets & savings"
      description="Liquid and illiquid resources available to the family."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Cash & savings">
          <CurrencyInput name="cashSavings" />
        </Field>
        <Field label="Non-registered investments" hint="Taxable brokerage">
          <CurrencyInput name="nonRegisteredInvestments" />
        </Field>
        <Field label="Registered investments" hint="RRSP, 401(k), IRA">
          <CurrencyInput name="registeredInvestments" />
        </Field>
        <Field label="Tax-free investments" hint="TFSA, Roth">
          <CurrencyInput name="taxFreeInvestments" />
        </Field>
        <Field label="Education savings" hint="RESP, 529, or other earmarked for children" className="md:col-span-2">
          <CurrencyInput name="existingEducationSavings" />
        </Field>
        <Field label="Primary residence (market value)">
          <CurrencyInput name="realEstatePrimary" />
        </Field>
        <Field label="Other real estate">
          <CurrencyInput name="realEstateOther" />
        </Field>
        <Field label="Other assets" hint="Vehicles, collectibles, business equity" className="md:col-span-2">
          <CurrencyInput name="otherAssets" />
        </Field>
      </div>
    </Section>
  );
}
