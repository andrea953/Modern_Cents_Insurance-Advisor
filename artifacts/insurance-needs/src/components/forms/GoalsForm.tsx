import { Controller, useFormContext } from "react-hook-form";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CalculatorData } from "@/lib/schema";
import { Section, Field } from "./Section";
import { CurrencyInput } from "./CurrencyInput";

export function GoalsForm() {
  const { control, watch } = useFormContext<CalculatorData>();
  const years = watch("incomeReplacementYears");
  const pct = watch("incomeReplacementPercent");
  const replacementMethod = watch("incomeReplacementMethod");
  const clientMarginalTaxRate = watch("clientMarginalTaxRate");
  const spouseMarginalTaxRate = watch("spouseMarginalTaxRate");
  const maritalStatus = watch("maritalStatus");
  const partnered = maritalStatus === "married" || maritalStatus === "common_law";
  const clientName = watch("clientName");
  const spouseName = watch("spouseName");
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

        <Field
          label="Income replacement method"
          hint="Replace a share of income, or a manual household lifestyle amount"
        >
          <Controller
            control={control}
            name="incomeReplacementMethod"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="income">% of income</SelectItem>
                  <SelectItem value="lifestyle">Household lifestyle amount</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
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

        {replacementMethod === "lifestyle" ? (
          <>
            <Field
              label="Household lifestyle to replace (per year)"
              hint="Annual after-tax lifestyle the household needs maintained, less any continuing income"
            >
              <CurrencyInput name="householdLifestyleAmount" />
            </Field>
            <Field
              label={`Average tax rate (${clientName || "Client"}) — ${(Number(clientMarginalTaxRate) || 0).toFixed(0)}%`}
              hint={
                partnered
                  ? `Applied to ${clientName || "the client"}'s income when they survive (i.e. if ${spouseName || "the spouse"} dies)`
                  : "Converts pre-tax continuing income to after-tax to match the lifestyle figure"
              }
            >
              <Controller
                control={control}
                name="clientMarginalTaxRate"
                render={({ field }) => (
                  <Slider min={0} max={60} step={1} value={[Number(field.value) || 0]} onValueChange={(v) => field.onChange(v[0])} className="pt-2" />
                )}
              />
            </Field>
            {partnered && (
              <Field
                label={`Average tax rate (${spouseName || "Spouse"}) — ${(Number(spouseMarginalTaxRate) || 0).toFixed(0)}%`}
                hint={`Applied to ${spouseName || "the spouse"}'s income when they survive (i.e. if ${clientName || "the client"} dies)`}
              >
                <Controller
                  control={control}
                  name="spouseMarginalTaxRate"
                  render={({ field }) => (
                    <Slider min={0} max={60} step={1} value={[Number(field.value) || 0]} onValueChange={(v) => field.onChange(v[0])} className="pt-2" />
                  )}
                />
              </Field>
            )}
          </>
        ) : (
          <Field label={`Income replacement — ${pct}%`} hint="Typically 60–75% of pre-tax income">
            <Controller
              control={control}
              name="incomeReplacementPercent"
              render={({ field }) => (
                <Slider min={10} max={100} step={5} value={[Number(field.value) || 0]} onValueChange={(v) => field.onChange(v[0])} className="pt-2" />
              )}
            />
          </Field>
        )}

        <Field label={`Emergency fund — ${months} months`} hint="Months of household expenses">
          <Controller
            control={control}
            name="emergencyFundMonths"
            render={({ field }) => (
              <Slider min={0} max={24} step={1} value={[Number(field.value) || 0]} onValueChange={(v) => field.onChange(v[0])} className="pt-2" />
            )}
          />
        </Field>

        <Field label={`Inflation — ${(Number(inflation) || 0).toFixed(1)}%`}>
          <Controller
            control={control}
            name="inflationRate"
            render={({ field }) => (
              <Slider min={0} max={10} step={0.1} value={[Number(field.value) || 0]} onValueChange={(v) => field.onChange(v[0])} className="pt-2" />
            )}
          />
        </Field>

        <Field label={`Investment return — ${(Number(returns) || 0).toFixed(1)}%`}>
          <Controller
            control={control}
            name="investmentReturnRate"
            render={({ field }) => (
              <Slider min={0} max={15} step={0.1} value={[Number(field.value) || 0]} onValueChange={(v) => field.onChange(v[0])} className="pt-2" />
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
          hint="Assumed average tax rate applied to taxable (employer-paid) disability benefits"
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
