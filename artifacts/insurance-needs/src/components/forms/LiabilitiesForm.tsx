import { useFieldArray, useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import { CalculatorData } from "@/lib/schema";
import { Section, Field } from "./Section";
import { CurrencyInput } from "./CurrencyInput";

export function LiabilitiesForm() {
  const { register, control } = useFormContext<CalculatorData>();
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
