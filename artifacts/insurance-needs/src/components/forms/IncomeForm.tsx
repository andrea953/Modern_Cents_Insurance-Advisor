import { Controller, useFormContext } from "react-hook-form";
import { Slider } from "@/components/ui/slider";
import { CalculatorData } from "@/lib/schema";
import { Section, Field } from "./Section";
import { CurrencyInput } from "./CurrencyInput";

export function IncomeForm() {
  const { control, watch } = useFormContext<CalculatorData>();
  const growth = watch("incomeGrowthRate");
  const maritalStatus = watch("maritalStatus");
  const partnered = maritalStatus === "married" || maritalStatus === "common_law";
  return (
    <Section
      id="income"
      number={3}
      title="Income"
      description="Current household income from all sources."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Client annual employment income">
          <CurrencyInput name="clientIncome" />
        </Field>
        {partnered && (
          <Field
            label="Spouse annual employment income"
            hint="Used in the joint analysis — the survivor's salary offsets the income to insure in each death scenario."
          >
            <CurrencyInput name="spouseIncome" />
          </Field>
        )}
        <Field
          label="Other continuing income"
          hint="Non-salary income that keeps coming after a death — joint rental, survivor pension. A surviving spouse's salary is handled automatically by the joint analysis."
          className={partnered ? "md:col-span-2" : undefined}
        >
          <CurrencyInput name="otherIncome" />
        </Field>
        <Field
          label={`Expected income growth rate — ${(Number(growth) || 0).toFixed(1)}%`}
          hint="Used to inflate future earnings"
          className="md:col-span-2"
        >
          <Controller
            control={control}
            name="incomeGrowthRate"
            render={({ field }) => (
              <Slider
                min={0}
                max={10}
                step={0.1}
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
