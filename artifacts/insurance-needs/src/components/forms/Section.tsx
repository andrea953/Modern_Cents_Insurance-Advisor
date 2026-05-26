import { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface SectionProps {
  id: string;
  number: number;
  title: string;
  description?: string;
  children: ReactNode;
}

export function Section({ id, number, title, description, children }: SectionProps) {
  return (
    <section id={id} className="scroll-mt-24 print-break-inside-avoid">
      <Card className="border-card-border shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex items-start gap-3">
            <span className="font-mono text-xs font-semibold text-primary tabular-nums mt-1">
              0{number}
            </span>
            <div className="flex-1">
              <CardTitle className="font-display text-2xl tracking-tight">{title}</CardTitle>
              {description ? (
                <CardDescription className="mt-1.5 text-sm">{description}</CardDescription>
              ) : null}
            </div>
          </div>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </section>
  );
}

interface FieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}

export function Field({ label, htmlFor, hint, children, className }: FieldProps) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <label
        htmlFor={htmlFor}
        className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
      >
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
