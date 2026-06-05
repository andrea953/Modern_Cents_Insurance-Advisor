import { useEffect, useState } from "react";
import { useForm, FormProvider, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { calculatorSchema, defaultValues, CalculatorData, coerceCalculatorData } from "@/lib/schema";
import { useTheme } from "@/components/theme-provider";
import { useCurrency } from "@/components/currency-provider";
import { useToast } from "@/hooks/use-toast";
import { Moon, Sun, Printer, ArrowLeft, Save, Check, AlertTriangle } from "lucide-react";
import logoUrl from "@assets/Big_logo_1779807447253.png";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { ClientProfileForm } from "@/components/forms/ClientProfileForm";
import { FamilyForm } from "@/components/forms/FamilyForm";
import { IncomeForm } from "@/components/forms/IncomeForm";
import { AssetsForm } from "@/components/forms/AssetsForm";
import { LiabilitiesForm } from "@/components/forms/LiabilitiesForm";
import { CoverageForm } from "@/components/forms/CoverageForm";
import { GoalsForm } from "@/components/forms/GoalsForm";
import { ResultsDashboard } from "@/components/ResultsDashboard";
import { ClientReport } from "@/components/ClientReport";

const NAV_SECTIONS = [
  { id: "client-profile", label: "Client profile" },
  { id: "family", label: "Family & dependents" },
  { id: "income", label: "Income" },
  { id: "assets", label: "Assets & savings" },
  { id: "liabilities", label: "Liabilities" },
  { id: "coverage", label: "Existing coverage" },
  { id: "goals", label: "Goals & assumptions" },
];

export interface ClientEditorProps {
  clientId: string;
  initialName: string;
  initialData?: Partial<CalculatorData>;
  onBack: () => void;
  onSave: (name: string, data: CalculatorData) => Promise<void> | void;
  isSaving?: boolean;
  rightSlot?: React.ReactNode;
}

export function MainLayout({
  initialName,
  initialData,
  onBack,
  onSave,
  isSaving,
  rightSlot,
}: ClientEditorProps) {
  const { theme, setTheme } = useTheme();
  const { currency, setCurrency } = useCurrency();
  const { toast } = useToast();
  const [activeId, setActiveId] = useState<string>(NAV_SECTIONS[0]!.id);
  const [tab, setTab] = useState<string>("inputs");
  const [savedAt, setSavedAt] = useState<number | null>(null);

  // The form's `clientName` field IS the client's name. The separate
  // top-level `name` column on the clients table is derived from it, so the
  // header input and the "Full name" input in the Client Profile section
  // always stay in sync.
  const seededInitial: Partial<CalculatorData> = {
    ...initialData,
    clientName:
      initialData?.clientName && initialData.clientName.trim().length > 0
        ? initialData.clientName
        : initialName,
  };
  const methods = useForm<CalculatorData>({
    resolver: zodResolver(calculatorSchema),
    defaultValues: { ...defaultValues, ...seededInitial },
    mode: "onChange",
  });
  const { formState } = methods;
  const errorCount = Object.keys(formState.errors).length;

  useEffect(() => {
    if (tab !== "inputs") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    NAV_SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [tab]);

  const handleSave = async () => {
    // Validate to surface errors inline, but do NOT block the save.
    // Drafts with invalid fields should still persist so users never lose work.
    const valid = await methods.trigger();
    try {
      const coerced = coerceCalculatorData(methods.getValues());
      const displayName = coerced.clientName.trim() || "Untitled client";
      await onSave(displayName, coerced);
      setSavedAt(Date.now());
      setTimeout(() => setSavedAt(null), 2200);
      if (!valid) {
        const errs = methods.formState.errors;
        const firstField = Object.keys(errs)[0];
        toast({
          title: "Saved with warnings",
          description: firstField
            ? `Check the highlighted fields (e.g. "${firstField}") before generating the final report.`
            : "Some fields need attention before generating the final report.",
        });
      }
    } catch {
      // mutation error already surfaces a toast via ClientEditorPage onError
    }
  };

  const handlePrint = () => {
    // Browsers use document.title as the default Save-as-PDF filename.
    const clientName = (methods.getValues("clientName") || "").trim();
    const previousTitle = document.title;
    document.title = clientName
      ? `Modern CENTS — Insurance Needs Analysis for ${clientName}`
      : "Modern CENTS — Insurance Needs Analysis";
    const restore = () => {
      document.title = previousTitle;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
  };

  return (
    <FormProvider {...methods}>
      <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
        <header className="sticky top-0 z-20 bg-background/85 backdrop-blur border-b border-border no-print">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back to clients" className="text-muted-foreground hover:text-foreground shrink-0">
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <img src={logoUrl} alt="Modern CENTS" className="w-9 h-9 rounded-lg shadow-sm object-cover shrink-0" />
              <div className="min-w-0">
                <Controller
                  control={methods.control}
                  name="clientName"
                  render={({ field }) => (
                    <Input
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      placeholder="Client name"
                      className="font-display font-semibold text-base h-8 border-transparent shadow-none px-2 -ml-2 hover:border-border focus-visible:border-border bg-transparent"
                    />
                  )}
                />
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest pl-0.5">Modern CENTS</p>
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
              <Button variant="ghost" size="icon" onClick={() => setTheme(theme === "light" ? "dark" : "light")} className="text-muted-foreground hover:text-foreground" aria-label="Toggle theme">
                {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </Button>
              <Separator orientation="vertical" className="h-6 mx-1" />
              <Button variant="outline" size="sm" onClick={handlePrint}>
                <Printer className="w-3.5 h-3.5 mr-1.5" /> Print
              </Button>
              {errorCount > 0 && (
                <span
                  className="hidden md:inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 mr-1"
                  title="Some fields need attention — you can still save"
                >
                  <AlertTriangle className="w-3 h-3" />
                  {errorCount} {errorCount === 1 ? "field needs attention" : "fields need attention"}
                </span>
              )}
              <Button size="sm" onClick={handleSave} disabled={isSaving} className="ml-1">
                {savedAt ? <Check className="w-3.5 h-3.5 mr-1.5" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
                {savedAt ? "Saved" : isSaving ? "Saving…" : "Save"}
              </Button>
              {rightSlot}
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 no-print">
          <Tabs value={tab} onValueChange={setTab} className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print">
              <div>
                <h2 className="font-display text-3xl font-semibold tracking-tight">
                  {tab === "inputs"
                    ? "Build the picture"
                    : tab === "results"
                    ? "Recommendations"
                    : "Client report"}
                </h2>
                <p className="text-sm text-muted-foreground mt-1 max-w-xl">
                  {tab === "inputs"
                    ? "Numbers update live as you type. Hit save when you're ready to lock it in."
                    : tab === "results"
                    ? "Capital needs methodology. Coverage gaps shown for life, disability, and critical illness."
                    : "Preview of the printable PDF report. Use Print to export — page breaks are honored."}
                </p>
              </div>
              <TabsList className="bg-muted/60 p-1">
                <TabsTrigger value="inputs" className="px-5 data-[state=active]:bg-background data-[state=active]:shadow-sm">Inputs</TabsTrigger>
                <TabsTrigger value="results" className="px-5 data-[state=active]:bg-background data-[state=active]:shadow-sm">Results</TabsTrigger>
                <TabsTrigger value="report" className="px-5 data-[state=active]:bg-background data-[state=active]:shadow-sm">Report</TabsTrigger>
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
                            active ? "text-primary font-medium" : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {active && <span className="absolute -left-[17px] top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary rounded-r" />}
                          <span className="font-mono text-[10px] tabular-nums mr-2 opacity-60">0{i + 1}</span>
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
                    <Button type="button" size="lg" className="w-full sm:w-auto" onClick={() => setTab("results")}>
                      See recommendations →
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="results" className="focus-visible:outline-none">
              <ResultsDashboard />
            </TabsContent>

            <TabsContent value="report" className="focus-visible:outline-none">
              <div className="no-print">
                <ClientReport preview />
              </div>
            </TabsContent>
          </Tabs>
        </main>

        {/* Print-only client-facing report — always rendered, hidden on screen */}
        <div className="print-only">
          <ClientReport />
        </div>

        <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground no-print">
          Modern CENTS — illustrative analysis only. Not a substitute for licensed advice.
        </footer>
      </div>
    </FormProvider>
  );
}
