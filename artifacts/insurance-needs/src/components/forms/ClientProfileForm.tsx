import { Controller, useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CalculatorData } from "@/lib/schema";
import { Section, Field } from "./Section";

const PROVINCES = [
  "AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT",
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL",
  "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT",
  "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI",
  "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
];

export function ClientProfileForm() {
  const { register, control } = useFormContext<CalculatorData>();
  return (
    <Section
      id="client-profile"
      number={1}
      title="Client profile"
      description="Who is this analysis for?"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Full name" htmlFor="clientName" className="md:col-span-2">
          <Input id="clientName" placeholder="Alex Morgan" {...register("clientName")} />
        </Field>

        <Field label="Current age" htmlFor="clientAge">
          <Input id="clientAge" type="number" min={18} max={100} {...register("clientAge")} />
        </Field>

        <Field label="Planned retirement age" htmlFor="retirementAge">
          <Input id="retirementAge" type="number" min={50} max={80} {...register("retirementAge")} />
        </Field>

        <Field label="Gender">
          <Controller
            control={control}
            name="gender"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Prefer not to say</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
        </Field>

        <Field label="Marital status">
          <Controller
            control={control}
            name="maritalStatus"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="single">Single</SelectItem>
                  <SelectItem value="married">Married</SelectItem>
                  <SelectItem value="common_law">Common-law</SelectItem>
                  <SelectItem value="divorced">Divorced</SelectItem>
                  <SelectItem value="widowed">Widowed</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
        </Field>

        <Field label="Province / State">
          <Controller
            control={control}
            name="province"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent className="max-h-72">
                  {PROVINCES.map((p) => (
                    <SelectItem key={p} value={p}>{p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>

        <Field label="Smoker" hint="Affects insurance premiums materially">
          <Controller
            control={control}
            name="smokerStatus"
            render={({ field }) => (
              <div className="flex items-center gap-3 h-9">
                <Switch checked={field.value} onCheckedChange={field.onChange} />
                <span className="text-sm text-muted-foreground">
                  {field.value ? "Smoker" : "Non-smoker"}
                </span>
              </div>
            )}
          />
        </Field>

        <Field
          label="Domestic-only client"
          hint="Use domestic retirement-account terminology in reports"
          className="md:col-span-2"
        >
          <Controller
            control={control}
            name="domesticOnly"
            render={({ field }) => (
              <div className="flex items-center gap-3 h-9">
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  aria-label="Domestic-only client"
                />
                <span className="text-sm text-muted-foreground">
                  {field.value ? "Domestic accounts only" : "Include international account references"}
                </span>
              </div>
            )}
          />
        </Field>
      </div>
    </Section>
  );
}
