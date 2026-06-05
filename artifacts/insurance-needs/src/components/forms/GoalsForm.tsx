import { Controller, useFormContext } from "react-hook-form";
import { Slider } from "@/components/ui/slider";
import { CalculatorData } from "@/lib/schema";
import { Section, Field } from "./Section";
import { CurrencyInput } from "./CurrencyInput";

export function GoalsForm() {
  const { control, watch } = useFormContext<CalculatorData>();
  const years = watch("incomeReplacementYears");
  const pct = watch("incomeReplacementPercent");
  const months = watch("emergencyFundMonths");
  const inflation = watch("inflationRate");
  const returns = watch("investmentReturnRate");
  const ciMultiple = watch("criticalIllnessIncomeMultiple");
  const disabilityTaxRate = watch("disabilityTaxRate");

  return (
    <Section
      id="goals"
      number={7}
      title="Goals & assumptions"
      description="Planning targets and economic assumptions."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Education fund per child">
          <CurrencyInput name="educationFundPerChild" />
        </Field>

        <Field label={`Income replacement — ${years} years`} hint="How long survivors need income support">
          <Controller
            control={control}
            name="incomeReplacementYears"
            render={({ field }) => (
              <Slider min={1} max={30} step={1} value={[Number(field.value) || 0]} onValueChange={(v) => field.onChange(v[0])} className="pt-2" />
            )}
          />
        </Field>

        <Field label={`Income replacement — ${pct}%`} hint="Typically 60–75% of pre-tax income">
          <Controller
            control={control}
            name="incomeReplacementPercent"
            render={({ field }) => (
              <Slider min={10} max={100} step={5} value={[Number(field.value) || 0]} onValueChange={(v) => field.onChange(v[0])} className="pt-2" />
            )}
          />
        </Field>

        <Field label={`Emergency fund — ${months} months`} hint="Months of household expenses">
          <Controller
            control={control}
            name="emergencyFundMonths"
            render={({ field }) => (
              <Slider min={0} max={24} step={1} value={[Number(field.value) || 0]} onValueChange={(v) => field.onChange(v[0])} className="pt-2" />
            )}
          />
        </Field>

        <Field label={`Inflation — ${inflation?.toFixed(1) ?? 0}%`}>
          <Controller
            control={control}
            name="inflationRate"
            render={({ field }) => (
              <Slider min={0} max={10} step={0.5} value={[Number(field.value) || 0]} onValueChange={(v) => field.onChange(v[0])} className="pt-2" />
            )}
          />
        </Field>

        <Field label={`Investment return — ${returns?.toFixed(1) ?? 0}%`}>
          <Controller
            control={control}
            name="investmentReturnRate"
            render={({ field }) => (
              <Slider min={0} max={15} step={0.5} value={[Number(field.value) || 0]} onValueChange={(v) => field.onChange(v[0])} className="pt-2" />
            )}
          />
        </Field>

        <Field
          label={`Critical illness — ${(Number(ciMultiple) || 0).toFixed(1)}× annual income`}
          hint="Lump-sum target as a multiple of income (industry guidance: 1–3×)"
        >
          <Controller
            control={control}
            name="criticalIllnessIncomeMultiple"
            render={({ field }) => (
              <Slider
                min={0}
                max={10}
                step={0.5}
                value={[Number(field.value) || 0]}
                onValueChange={(v) => field.onChange(v[0])}
                className="pt-2"
              />
            )}
          />
        </Field>

        <Field
          label={`Disability tax rate — ${(Number(disabilityTaxRate) || 0).toFixed(0)}%`}
          hint="Assumed marginal tax rate applied to taxable (employer-paid) disability benefits"
        >
          <Controller
            control={control}
            name="disabilityTaxRate"
            render={({ field }) => (
              <Slider
                min={0}
                max={60}
                step={1}
                value={[Number(field.value) || 0]}
                onValueChange={(v) => field.onChange(v[0])}
                className="pt-2"
              />
            )}
          />
        </Field>
      </div>
    </Section>
  );
}
