import { Input } from "@/components/ui/input";
import { useCurrency } from "@/components/currency-provider";
import { Controller, useFormContext } from "react-hook-form";

interface Props {
  name: string;
  placeholder?: string;
  id?: string;
}

export function CurrencyInput({ name, placeholder, id }: Props) {
  const { control } = useFormContext();
  const { currency } = useCurrency();
  const symbol = currency === "USD" ? "$" : "CA$";
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-mono">
            {symbol}
          </span>
          <Input
            id={id ?? name}
            inputMode="numeric"
            placeholder={placeholder}
            className="pl-10 font-mono tabular-nums"
            value={field.value ?? ""}
            onChange={(e) => {
              const raw = e.target.value.replace(/[^\d.]/g, "");
              field.onChange(raw === "" ? 0 : Number(raw));
            }}
          />
        </div>
      )}
    />
  );
}
