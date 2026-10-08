import { Controller, useFormContext } from "react-hook-form";
import { Slider } from "@/components/ui/slider";
import { CalculatorData } from "@/lib/schema";
import { Section, Field } from "./Section";
import { CurrencyInput } from "./CurrencyInput";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function IncomeForm() {
  const { control, watch } = useFormContext<CalculatorData>();
  const growth = watch("incomeGrowthRate");
  const maritalStatus = watch("maritalStatus");
  const partnered = maritalStatus === "married" || maritalStatus === "common_law";
  const clientIncomeAfterSpouseDeathMode = watch("clientIncomeAfterSpouseDeathMode");
  const spouseIncomeAfterClientDeathMode = watch("spouseIncomeAfterClientDeathMode");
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
            hint="Used in the joint analysis, with the survivor's post-death income assumption applied in each death scenario."
          >
            <CurrencyInput name="spouseIncome" />
          </Field>
        )}
        {partnered && (
          <div className="md:col-span-2 rounded-lg border border-border p-4 space-y-4">
            <div>
              <h4 className="text-sm font-semibold">Income after a partner's death</h4>
              <p className="text-xs text-muted-foreground mt-1">
                Choose how much of each survivor's annual employment income remains. Reduced
                amounts are entered before tax.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-4">
              <Field
                label="If the spouse dies, the client's income will:"
                htmlFor="clientIncomeAfterSpouseDeathMode"
                hint="Used in the 'if spouse dies' life-insurance scenario."
              >
                <Controller
                  control={control}
                  name="clientIncomeAfterSpouseDeathMode"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="clientIncomeAfterSpouseDeathMode"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unchanged">Continue unchanged</SelectItem>
                        <SelectItem value="reduced">Reduce to a new amount</SelectItem>
                        <SelectItem value="ceases">Cease</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              {clientIncomeAfterSpouseDeathMode === "reduced" && (
                <Field label="Client annual income after spouse's death (before tax)" htmlFor="clientIncomeAfterSpouseDeath">
                  <CurrencyInput name="clientIncomeAfterSpouseDeath" />
                </Field>
              )}
              </div>
              <div className="space-y-4">
              <Field
                label="If the client dies, the spouse's income will:"
                htmlFor="spouseIncomeAfterClientDeathMode"
                hint="Used in the 'if client dies' life-insurance scenario."
              >
                <Controller
                  control={control}
                  name="spouseIncomeAfterClientDeathMode"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="spouseIncomeAfterClientDeathMode"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unchanged">Continue unchanged</SelectItem>
                        <SelectItem value="reduced">Reduce to a new amount</SelectItem>
                        <SelectItem value="ceases">Cease</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              {spouseIncomeAfterClientDeathMode === "reduced" && (
                <Field label="Spouse annual income after client's death (before tax)" htmlFor="spouseIncomeAfterClientDeath">
                  <CurrencyInput name="spouseIncomeAfterClientDeath" />
                </Field>
              )}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Field
                label="Client CPP survivor benefit — monthly before tax"
                htmlFor="clientCppSurvivorMonthly"
                hint="Expected benefit received by the client if the spouse dies."
              >
                <CurrencyInput name="clientCppSurvivorMonthly" />
              </Field>
              <Field
                label="Spouse CPP survivor benefit — monthly before tax"
                htmlFor="spouseCppSurvivorMonthly"
                hint="Expected benefit received by the spouse if the client dies."
              >
                <CurrencyInput name="spouseCppSurvivorMonthly" />
              </Field>
            </div>
            <p className="text-xs text-muted-foreground">
              Advisor-entered expected taxable benefits; no CPP entitlement or maximum is
              inferred. Leave at zero if no benefit is expected. Each amount is annualized
              over the selected income-replacement period and credited only after a death,
              not during disability. Do not also include it in other continuing income.
            </p>
          </div>
        )}
        <Field
          label="Other continuing income"
          hint={`Annual non-salary continuing income, such as joint rental income or a non-CPP pension. Exclude CPP survivor benefits entered separately.${partnered ? " Employment income is handled by the assumptions above." : ""}`}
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
