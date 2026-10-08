import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import { CalculatorData } from "@/lib/schema";
import { Section, Field } from "./Section";
import { CurrencyInput } from "./CurrencyInput";

export function LiabilitiesForm() {
  const { register, control, watch } = useFormContext<CalculatorData>();
  const projectionMethod = watch("mortgageProjectionMethod");
  const { fields, append, remove } = useFieldArray({ control, name: "otherDebts" });

  return (
    <Section
      id="liabilities"
      number={5}
      title="Liabilities"
      description="Debts to be retired and final expenses to be covered."
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Mortgage balance">
            <CurrencyInput name="mortgageBalance" />
          </Field>
          <Field label="Final expenses" hint="Funeral, estate, probate (typical $25K)">
            <CurrencyInput name="finalExpenses" />
          </Field>
        </div>

        <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-4">
          <div>
            <h4 className="text-sm font-semibold">Mortgage payments &amp; declining protection</h4>
            <p className="text-xs text-muted-foreground mt-1">
              Life insurance funds the mortgage payoff. Disability must still fund its payments.
              These inputs apply to both partners and are saved with the analysis.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Monthly mortgage payment" htmlFor="mortgagePaymentMonthly" hint="Principal and interest only. Keep taxes and insurance in lifestyle spending.">
              <CurrencyInput name="mortgagePaymentMonthly" />
            </Field>
            <Field label="Mortgage payment in annual lifestyle?" htmlFor="mortgagePaymentIncludedInLifestyle" hint="Excluded: add payments for disability. Included: remove payments from life spending because the mortgage is paid off.">
              <Controller control={control} name="mortgagePaymentIncludedInLifestyle" render={({ field }) => (
                <select id="mortgagePaymentIncludedInLifestyle" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={field.value ? "included" : "excluded"} onChange={(e) => field.onChange(e.target.value === "included")}>
                  <option value="excluded">Excluded from the lifestyle amount</option>
                  <option value="included">Already included in the lifestyle amount</option>
                </select>
              )} />
            </Field>
            <Field label="Mortgage balance in term layers" htmlFor="mortgageProjectionMethod" hint="Estimates require a payment and rate; otherwise the guide uses the assumed payoff horizon.">
              <select id="mortgageProjectionMethod" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" {...register("mortgageProjectionMethod")}>
                <option value="flat">Hold balance level until assumed payoff</option>
                <option value="amortized">Estimate declining mortgage balance</option>
              </select>
            </Field>
            {projectionMethod === "amortized" && (
              <Field label="Annual mortgage interest rate (%)" htmlFor="mortgageAnnualInterestRate" hint="Enter the current rate. Blank means unknown; 0 means a genuine zero-interest loan.">
                <Controller control={control} name="mortgageAnnualInterestRate" render={({ field }) => (
                  <Input id="mortgageAnnualInterestRate" type="number" min={0} max={30} step={0.01} {...field} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? null : e.target.value)} />
                )} />
              </Field>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Mortgage payment adjustments affect household lifestyle mode only. Income-based disability remains the selected 66% income estimate.</p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="text-sm font-semibold">Other debts</h4>
              <p className="text-xs text-muted-foreground">Car loans, lines of credit, student debt, credit cards.</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ id: crypto.randomUUID(), name: "", balance: 0, monthlyPayment: 0 })}
            >
              <Plus className="w-3.5 h-3.5 mr-1.5" /> Add debt
            </Button>
          </div>

          {fields.length === 0 ? (
            <p className="text-sm text-muted-foreground italic px-4 py-6 text-center border border-dashed border-border rounded-lg">
              No additional debts.
            </p>
          ) : (
            <div className="space-y-2">
              {fields.map((f, i) => (
                <div key={f.id} className="grid grid-cols-12 gap-2 items-end rounded-lg border border-card-border bg-muted/30 p-3">
                  <div className="col-span-5">
                    <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Description</label>
                    <Input {...register(`otherDebts.${i}.name`)} placeholder="Car loan" />
                  </div>
                  <div className="col-span-3">
                    <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Balance</label>
                    <Input type="number" min={0} {...register(`otherDebts.${i}.balance`)} className="font-mono tabular-nums" />
                  </div>
                  <div className="col-span-3">
                    <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Monthly pmt</label>
                    <Input type="number" min={0} {...register(`otherDebts.${i}.monthlyPayment`)} className="font-mono tabular-nums" />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <Button type="button" variant="ghost" size="icon" onClick={() => remove(i)} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}
