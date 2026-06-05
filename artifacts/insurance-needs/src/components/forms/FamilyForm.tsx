import { useFieldArray, useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import { CalculatorData } from "@/lib/schema";
import { Section, Field } from "./Section";
import { CurrencyInput } from "./CurrencyInput";

export function FamilyForm() {
  const { register, control, watch } = useFormContext<CalculatorData>();
  const { fields, append, remove } = useFieldArray({ control, name: "children" });
  const maritalStatus = watch("maritalStatus");
  const partnered = maritalStatus === "married" || maritalStatus === "common_law";

  return (
    <Section
      id="family"
      number={2}
      title="Family & dependents"
      description="People who rely on this income."
    >
      <div className="space-y-6">
        <div className="pt-2">
          <h4 className="text-sm font-semibold mb-1">Spouse / partner</h4>
          <p className="text-xs text-muted-foreground mb-3">
            {partnered
              ? "Included in a full joint analysis — each spouse gets their own life, disability, and critical illness needs."
              : "Set marital status to married or common-law to run a full joint analysis for both spouses."}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Spouse name" htmlFor="spouseName">
              <Input id="spouseName" placeholder="—" {...register("spouseName")} />
            </Field>
            <Field label="Spouse annual income">
              <CurrencyInput name="spouseIncome" />
            </Field>
            {partnered && (
              <>
                <Field label="Spouse current age" htmlFor="spouseAge">
                  <Input id="spouseAge" type="number" min={18} max={100} {...register("spouseAge")} />
                </Field>
                <Field label="Spouse planned retirement age" htmlFor="spouseRetirementAge">
                  <Input
                    id="spouseRetirementAge"
                    type="number"
                    min={50}
                    max={80}
                    {...register("spouseRetirementAge")}
                  />
                </Field>
              </>
            )}
          </div>
        </div>

        <div className="pt-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="text-sm font-semibold">Children & dependents</h4>
              <p className="text-xs text-muted-foreground">Each child adds an education fund to the need.</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ id: crypto.randomUUID(), name: "", age: 0, independenceAge: 22 })}
            >
              <Plus className="w-3.5 h-3.5 mr-1.5" /> Add child
            </Button>
          </div>

          {fields.length === 0 ? (
            <p className="text-sm text-muted-foreground italic px-4 py-6 text-center border border-dashed border-border rounded-lg">
              No dependents added.
            </p>
          ) : (
            <div className="space-y-2">
              {fields.map((f, i) => (
                <div key={f.id} className="grid grid-cols-12 gap-2 items-end rounded-lg border border-card-border bg-muted/30 p-3">
                  <div className="col-span-5">
                    <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Name</label>
                    <Input {...register(`children.${i}.name`)} placeholder="Jordan" />
                  </div>
                  <div className="col-span-3">
                    <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Age</label>
                    <Input type="number" min={0} max={30} {...register(`children.${i}.age`)} />
                  </div>
                  <div className="col-span-3">
                    <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Indep. age</label>
                    <Input type="number" min={18} max={30} {...register(`children.${i}.independenceAge`)} />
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
