import { useFormContext } from "react-hook-form";
import { CalculatorData, coerceCalculatorData } from "@/lib/schema";
import { formatCppCurrency } from "@/lib/cpp-format";
import { calculateNeeds, CoverageScenario, describeSurvivorIncomeAssumption } from "@/lib/calculations";
import { useCurrency } from "@/components/currency-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { LayeredInsuranceGuide } from "@/components/LayeredInsuranceGuide";
import { Progress } from "@/components/ui/progress";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { ArrowDownRight, Check, Shield, HeartPulse, Activity } from "lucide-react";

function useResults() {
  const { watch } = useFormContext<CalculatorData>();
  const raw = watch();
  const data = coerceCalculatorData(raw);
  return { data, results: calculateNeeds(data) };
}

function GapBadge({ gap }: { gap: number }) {
  if (gap <= 0) {
    return (
      <Badge className="bg-primary/10 text-primary border-primary/20 hover:bg-primary/10">
        <Check className="w-3 h-3 mr-1" /> Fully covered
      </Badge>
    );
  }
  return (
    <Badge variant="destructive" className="bg-destructive/10 text-destructive border-destructive/20 hover:bg-destructive/10">
      <ArrowDownRight className="w-3 h-3 mr-1" /> Coverage gap
    </Badge>
  );
}

export function ResultsDashboard() {
  const { data, results } = useResults();
  const { formatCurrency } = useCurrency();

  const chartTextColor = "hsl(var(--muted-foreground))";
  const gridColor = "hsl(var(--border))";

  const scenarios: CoverageScenario[] = results.spouse
    ? [results.client, results.spouse]
    : [results.client];

  const combinedGap = scenarios.reduce((s, sc) => s + sc.lifeGap, 0);

  const comparisonData = scenarios.map((s) => ({
    name: s.name,
    current: s.lifeInForce,
    recommended: s.lifeNeed,
  }));

  return (
    <div className="space-y-8">
      {/* Summary headline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-3 border-card-border bg-gradient-to-br from-primary/5 to-accent/5">
          <CardHeader>
            <div className="flex items-start justify-between flex-wrap gap-4">
              <div>
                <CardDescription className="font-mono text-xs uppercase tracking-wider">
                  Summary recommendation
                </CardDescription>
                <CardTitle className="font-display text-3xl mt-1 tracking-tight">
                  {results.isJoint
                    ? "Household — life coverage gap"
                    : `${data.clientName || "Client"} — life coverage gap`}
                </CardTitle>
              </div>
              <GapBadge gap={combinedGap} />
            </div>
          </CardHeader>
          <CardContent>
            {results.isJoint ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {results.client.name} — additional
                  </p>
                  <p className="font-display text-3xl font-semibold mt-1 tabular-nums">
                    {formatCurrency(results.client.lifeGap)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {results.spouse!.name} — additional
                  </p>
                  <p className="font-display text-3xl font-semibold mt-1 tabular-nums">
                    {formatCurrency(results.spouse!.lifeGap)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Combined additional</p>
                  <p className="font-display text-3xl font-semibold mt-1 tabular-nums text-accent">
                    {formatCurrency(combinedGap)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total need</p>
                  <p className="font-display text-3xl font-semibold mt-1 tabular-nums">
                    {formatCurrency(results.client.lifeNeed)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Currently in force</p>
                  <p className="font-display text-3xl font-semibold mt-1 tabular-nums">
                    {formatCurrency(results.client.lifeInForce)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Recommended additional</p>
                  <p className="font-display text-3xl font-semibold mt-1 tabular-nums text-accent">
                    {formatCurrency(results.client.lifeGap)}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Per-person cards */}
      <div className={`grid grid-cols-1 gap-4 ${results.isJoint ? "lg:grid-cols-2" : ""}`}>
        {scenarios.map((s) => (
          <PersonCard
            key={s.role}
            label={s.role === "client" ? "Client" : "Spouse / partner"}
            name={s.name}
            need={s.lifeNeed}
            existing={s.lifeInForce}
            gap={s.lifeGap}
            coveragePct={
              s.lifeNeed > 0
                ? Math.min(100, Math.round((s.lifeInForce / s.lifeNeed) * 100))
                : 100
            }
          />
        ))}
      </div>

      {/* Capital needs breakdown table(s) */}
      {scenarios.map((s) => (
        <Card key={s.role} className="border-card-border print-break-inside-avoid">
          <CardHeader>
            <CardTitle className="font-display text-xl">
              Capital needs breakdown{results.isJoint ? ` — if ${s.name} dies` : " — client"}
            </CardTitle>
            <CardDescription>How the recommended life insurance need is calculated.</CardDescription>
          </CardHeader>
          <CardContent>
            {results.isJoint && (
              <p className="text-sm text-muted-foreground mb-3">
                {describeSurvivorIncomeAssumption(data, s, formatCurrency)}
              </p>
            )}
            <div className="divide-y divide-border">
              <BreakdownRow
                label="Income replacement"
                detail={`${
                  data.incomeReplacementMethod === "lifestyle"
                    ? `${formatCurrency(s.lifeLifestyleAnnual)}/yr lifestyle after mortgage payoff`
                    : `${data.incomeReplacementPercent}% of income`
                } × ${data.incomeReplacementYears} yrs${
                  s.survivorIncome + s.continuingIncome + s.cppSurvivorCredit > 0
                    ? `, less ${formatCurrency(s.survivorIncome + s.continuingIncome + s.cppSurvivorCredit)}/yr ${
                        data.incomeReplacementMethod === "lifestyle" ? "after-tax " : ""
                      }continuing income`
                    : ""
                }`}
                value={s.breakdown.incomeReplacement}
              />
              {results.isJoint && (
                <BreakdownRow
                  label="CPP survivor benefit — annual credit"
                  detail={`${formatCppCurrency(s.cppSurvivorAnnualBeforeTax / 12)}/mo before tax for ${s.role === "client" ? data.spouseName || "Spouse" : data.clientName || "Client"}; ${data.incomeReplacementMethod === "lifestyle" ? "after-tax" : "before-tax"} annual credit already included in income replacement above, not a separate capital deduction`}
                  value={s.cppSurvivorCredit}
                  formatter={formatCppCurrency}
                />
              )}
              <BreakdownRow label="Mortgage payoff" value={s.breakdown.mortgage} />
              <BreakdownRow label="Other debts" value={s.breakdown.otherDebts} />
              <BreakdownRow label="Final expenses" value={s.breakdown.finalExpenses} />
              <BreakdownRow label="Education fund" detail={`${data.children.length} child${data.children.length === 1 ? "" : "ren"}`} value={s.breakdown.education} />
              <BreakdownRow label="Emergency fund" detail={`${data.emergencyFundMonths} months`} value={s.breakdown.emergencyFund} />
              <div className="flex items-center justify-between py-3 font-medium">
                <span>Total capital needs</span>
                <span className="font-mono tabular-nums">{formatCurrency(s.breakdown.totalNeeds)}</span>
              </div>
              <BreakdownRow label="Less: liquid assets" value={-s.breakdown.totalAssets} negative />
              <BreakdownRow label="Less: existing life insurance" value={-s.lifeInForce} negative />
              <div className="flex items-center justify-between pt-4 mt-2 border-t-2 border-foreground/10">
                <span className="font-display text-lg font-semibold">Recommended additional coverage</span>
                <span className="font-mono tabular-nums text-2xl font-semibold text-accent">{formatCurrency(s.lifeGap)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Current vs recommended */}
      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-display text-lg">Current vs recommended life coverage</CardTitle>
          <CardDescription>Side-by-side coverage comparison.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 min-w-0 overflow-hidden">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} margin={{ top: 5, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="name" stroke={chartTextColor} fontSize={11} />
                <YAxis tickFormatter={(v) => formatCurrency(v)} stroke={chartTextColor} fontSize={10} width={70} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--popover-border))", borderRadius: 8, fontSize: 12 }}
                  formatter={(v: number) => formatCurrency(v)}
                />
                <Bar dataKey="current" fill="hsl(var(--muted-foreground))" name="Current" radius={[4, 4, 0, 0]} />
                <Bar dataKey="recommended" fill="hsl(var(--primary))" name="Recommended" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Disability & critical illness — per person */}
      {scenarios.map((s) => (
        <div key={s.role} className="space-y-3">
          {results.isJoint && (
            <h3 className="font-display text-lg font-semibold">{s.name}</h3>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="border-card-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <CardTitle className="font-display text-lg">Disability insurance</CardTitle>
                    <CardDescription>Monthly benefit needed if unable to work.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.incomeReplacementMethod === "lifestyle" && (
                  <div className="rounded-md border border-border bg-muted/20 p-3 space-y-2 text-sm" data-testid={`disability-breakdown-${s.role}`}>
                    <Row label="Monthly household lifestyle" value={formatCurrency(s.disabilityLifestyleMonthly)} />
                    <Row label="Mortgage payments added" value={formatCurrency(s.disabilityMortgageAddedMonthly)} hint={data.mortgagePaymentIncludedInLifestyle ? "Already included in lifestyle; not counted twice" : "Still payable during disability"} />
                    {results.isJoint && <Row label="Less partner income (after tax)" value={formatCurrency(-s.disabilityPartnerCreditMonthly)} />}
                    <Row label="Less other income (after tax)" value={formatCurrency(-s.disabilityOtherCreditMonthly)} />
                  </div>
                )}
                <Row label="Recommended monthly benefit" value={formatCurrency(s.disabilityNeedMonthly)} hint={data.incomeReplacementMethod === "lifestyle" ? "Household lifestyle less continuing income" : "66% of monthly income"} />
                <Row
                  label="Currently in force (after tax)"
                  value={formatCurrency(s.disabilityInForceMonthly)}
                  hint={`${formatCurrency(s.disabilityNonTaxableInForceMonthly)} non-taxable + ${formatCurrency(s.disabilityTaxableInForceMonthly)} taxable less ${data.disabilityTaxRate.toFixed(0)}% tax`}
                />
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="font-medium">Monthly coverage gap</span>
                  <span className="font-display text-2xl font-semibold tabular-nums text-accent">
                    {formatCurrency(s.disabilityGapMonthly)}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="border-card-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <HeartPulse className="w-5 h-5" />
                  </div>
                  <div>
                    <CardTitle className="font-display text-lg">Critical illness</CardTitle>
                    <CardDescription>Lump sum on diagnosis of covered condition.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <Row label="Recommended lump sum" value={formatCurrency(s.criticalIllnessNeed)} hint={`${data.criticalIllnessIncomeMultiple.toFixed(1)}× annual income`} />
                <Row label="Currently in force" value={formatCurrency(s.criticalIllnessInForce)} />
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="font-medium">Coverage gap</span>
                  <span className="font-display text-2xl font-semibold tabular-nums text-accent">
                    {formatCurrency(s.criticalIllnessGap)}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      ))}

      <LayeredInsuranceGuide />

      <div className="text-xs text-muted-foreground italic pt-2">
        This analysis uses the capital needs methodology. Figures are illustrative and assume static
        values; speak with a licensed advisor for product recommendations specific to your situation.
      </div>
    </div>
  );
}

function PersonCard({ label, name, need, existing, gap, coveragePct }: {
  label: string;
  name: string;
  need: number;
  existing: number;
  gap: number;
  coveragePct: number;
}) {
  const { formatCurrency } = useCurrency();
  return (
    <Card className="border-card-border">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-secondary text-secondary-foreground flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <CardDescription className="font-mono text-[10px] uppercase tracking-wider">{label}</CardDescription>
              <CardTitle className="font-display text-xl">{name}</CardTitle>
            </div>
          </div>
          <GapBadge gap={gap} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Need" value={formatCurrency(need)} />
          <Stat label="In force" value={formatCurrency(existing)} />
          <Stat label="Gap" value={formatCurrency(gap)} emphasis />
        </div>
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-muted-foreground">Coverage progress</span>
            <span className="font-mono tabular-nums">{coveragePct}%</span>
          </div>
          <Progress value={coveragePct} className="h-2" />
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`font-display text-lg font-semibold tabular-nums mt-0.5 ${emphasis ? "text-accent" : ""}`}>{value}</p>
    </div>
  );
}

function BreakdownRow({ label, detail, value, negative, formatter }: { label: string; detail?: string; value: number; negative?: boolean; formatter?: (value: number) => string }) {
  const { formatCurrency } = useCurrency();
  const format = formatter ?? formatCurrency;
  return (
    <div className="flex items-center justify-between py-2.5">
      <div className="flex flex-col">
        <span className="text-sm">{label}</span>
        {detail ? <span className="text-xs text-muted-foreground">{detail}</span> : null}
      </div>
      <span className={`font-mono tabular-nums text-sm ${negative ? "text-muted-foreground" : ""}`}>
        {negative && value < 0 ? `−${format(Math.abs(value))}` : format(Math.abs(value))}
      </span>
    </div>
  );
}

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm">{label}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <span className="font-mono tabular-nums">{value}</span>
    </div>
  );
}
