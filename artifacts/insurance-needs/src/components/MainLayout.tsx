import { useEffect, useState } from "react";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { calculatorSchema, defaultValues, CalculatorData } from "@/lib/schema";
import { useTheme } from "@/components/theme-provider";
import { useCurrency } from "@/components/currency-provider";
import { Moon, Sun, Printer } from "lucide-react";
import logoUrl from "@assets/Big_logo_1779807447253.png";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { ClientProfileForm } from "@/components/forms/ClientProfileForm";
import { FamilyForm } from "@/components/forms/FamilyForm";
import { IncomeForm } from "@/components/forms/IncomeForm";
import { AssetsForm } from "@/components/forms/AssetsForm";
import { LiabilitiesForm } from "@/components/forms/LiabilitiesForm";
import { CoverageForm } from "@/components/forms/CoverageForm";
import { GoalsForm } from "@/components/forms/GoalsForm";
import { ResultsDashboard } from "@/components/ResultsDashboard";

const NAV_SECTIONS = [
  { id: "client-profile", label: "Client profile" },
  { id: "family", label: "Family & dependents" },
  { id: "income", label: "Income" },
  { id: "assets", label: "Assets & savings" },
  { id: "liabilities", label: "Liabilities" },
  { id: "coverage", label: "Existing coverage" },
  { id: "goals", label: "Goals & assumptions" },
];

const STORAGE_KEY = "modern-cents-data";

function loadInitial(): CalculatorData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return defaultValues;
    const parsed = JSON.parse(saved);
    const validated = calculatorSchema.safeParse(parsed);
    return validated.success ? validated.data : defaultValues;
  } catch {
    return defaultValues;
  }
}

export function MainLayout() {
  const { theme, setTheme } = useTheme();
  const { currency, setCurrency } = useCurrency();
  const [activeId, setActiveId] = useState<string>(NAV_SECTIONS[0]!.id);
  const [tab, setTab] = useState<string>("inputs");

  const methods = useForm<CalculatorData>({
    resolver: zodResolver(calculatorSchema),
    defaultValues: loadInitial(),
    mode: "onChange",
  });

  const { watch } = methods;
  const values = watch();

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(values));
      } catch {
        // ignore quota errors
      }
    }, 400);
    return () => clearTimeout(t);
  }, [values]);

  useEffect(() => {
    if (tab !== "inputs") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] }
    );
    NAV_SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [tab]);

  const handleReset = () => {
    if (window.confirm("Reset all inputs to the example defaults?")) {
      methods.reset(defaultValues);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  };

  return (
    <FormProvider {...methods}>
      <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
        <header className="sticky top-0 z-20 bg-background/85 backdrop-blur border-b border-border no-print">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src={logoUrl}
                alt="Modern CENTS"
                className="w-10 h-10 rounded-lg shadow-sm object-cover"
              />
              <div>
                <h1 className="font-display font-semibold text-lg leading-tight tracking-tight">
                  Modern <span className="text-primary">CENTS</span>
                </h1>
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest">Insurance needs analysis</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <div className="hidden sm:flex items-center rounded-md border border-border p-0.5 mr-2">
                {(["USD", "CAD"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCurrency(c)}
                    className={`px-2.5 py-1 text-xs font-mono font-semibold rounded ${currency === c ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setTheme(theme === "light" ? "dark" : "light")}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Toggle theme"
              >
                {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </Button>
              <Separator orientation="vertical" className="h-6 mx-1" />
              <Button variant="ghost" size="sm" onClick={handleReset} className="text-muted-foreground hover:text-destructive">
                Reset
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()} className="ml-1">
                <Printer className="w-3.5 h-3.5 mr-1.5" /> Print
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
          <Tabs value={tab} onValueChange={setTab} className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print">
              <div>
                <h2 className="font-display text-3xl font-semibold tracking-tight">
                  {tab === "inputs" ? "Build the picture" : "Recommendations"}
                </h2>
                <p className="text-sm text-muted-foreground mt-1 max-w-xl">
                  {tab === "inputs"
                    ? "Numbers update live as you type. Your inputs are saved automatically to this browser."
                    : "Capital needs methodology. Coverage gaps shown for life, disability, and critical illness."}
                </p>
              </div>
              <TabsList className="bg-muted/60 p-1">
                <TabsTrigger value="inputs" className="px-5 data-[state=active]:bg-background data-[state=active]:shadow-sm">Inputs</TabsTrigger>
                <TabsTrigger value="results" className="px-5 data-[state=active]:bg-background data-[state=active]:shadow-sm">Results</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="inputs" className="focus-visible:outline-none">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
                <aside className="xl:col-span-3 no-print">
                  <nav className="sticky top-24 flex flex-col gap-0.5 text-sm border-l border-border pl-4">
                    {NAV_SECTIONS.map((s, i) => {
                      const active = activeId === s.id;
                      return (
                        <a
                          key={s.id}
                          href={`#${s.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                          }}
                          className={`relative px-3 py-2 rounded-md transition-colors ${
                            active
                              ? "text-primary font-medium"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {active && (
                            <span className="absolute -left-[17px] top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary rounded-r" />
                          )}
                          <span className="font-mono text-[10px] tabular-nums mr-2 opacity-60">
                            0{i + 1}
                          </span>
                          {s.label}
                        </a>
                      );
                    })}
                  </nav>
                </aside>

                <div className="xl:col-span-9 space-y-6 max-w-4xl">
                  <ClientProfileForm />
                  <FamilyForm />
                  <IncomeForm />
                  <AssetsForm />
                  <LiabilitiesForm />
                  <CoverageForm />
                  <GoalsForm />
                  <div className="pt-4">
                    <Button
                      type="button"
                      size="lg"
                      className="w-full sm:w-auto"
                      onClick={() => setTab("results")}
                    >
                      See recommendations →
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="results" className="focus-visible:outline-none">
              <ResultsDashboard />
            </TabsContent>
          </Tabs>
        </main>

        <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground no-print">
          Modern CENTS — illustrative analysis only. Not a substitute for licensed advice.
        </footer>
      </div>
    </FormProvider>
  );
}
