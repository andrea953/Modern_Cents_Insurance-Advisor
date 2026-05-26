import { useFormContext } from "react-hook-form";
import { CalculatorData, coerceCalculatorData } from "@/lib/schema";
import { calculateNeeds } from "@/lib/calculations";
import { useCurrency } from "@/components/currency-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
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

  const breakdownData = [
    { name: "Income replacement", value: results.breakdown.incomeReplacement, fill: "hsl(var(--chart-1))" },
    { name: "Mortgage", value: results.breakdown.mortgage, fill: "hsl(var(--chart-3))" },
    { name: "Other debts", value: results.breakdown.otherDebts, fill: "hsl(var(--chart-4))" },
    { name: "Education fund", value: results.breakdown.education, fill: "hsl(var(--chart-5))" },
    { name: "Emergency fund", value: results.breakdown.emergencyFund, fill: "hsl(var(--chart-2))" },
    { name: "Final expenses", value: results.breakdown.finalExpenses, fill: "hsl(var(--muted-foreground))" },
  ].filter((d) => d.value > 0);

  const comparisonData = [
    { name: "Client", current: data.clientLifeInsurance, recommended: results.clientLifeNeed },
    ...(data.hasSpouse
      ? [{ name: "Spouse", current: data.spouseLifeInsurance, recommended: results.spouseLifeNeed }]
      : []),
  ];

  const clientCoveragePct = results.clientLifeNeed > 0
    ? Math.min(100, Math.round((data.clientLifeInsurance / results.clientLifeNeed) * 100))
    : 100;
  const spouseCoveragePct = results.spouseLifeNeed > 0
    ? Math.min(100, Math.round((data.spouseLifeInsurance / results.spouseLifeNeed) * 100))
    : 100;

  const gapDonutData = [
    { name: "Covered", value: Math.min(data.clientLifeInsurance, results.clientLifeNeed), fill: "hsl(var(--chart-1))" },
    { name: "Gap", value: results.clientLifeGap, fill: "hsl(var(--destructive))" },
  ];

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
                  {data.clientName || "Client"}{data.hasSpouse ? ` & ${data.spouseName || "spouse"}` : ""} — life coverage gap
                </CardTitle>
              </div>
              <GapBadge gap={results.clientLifeGap + results.spouseLifeGap} />
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total need</p>
                <p className="font-display text-3xl font-semibold mt-1 tabular-nums">
                  {formatCurrency(results.clientLifeNeed + results.spouseLifeNeed)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Currently in force</p>
                <p className="font-display text-3xl font-semibold mt-1 tabular-nums">
                  {formatCurrency(data.clientLifeInsurance + (data.hasSpouse ? data.spouseLifeInsurance : 0))}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Recommended additional</p>
                <p className="font-display text-3xl font-semibold mt-1 tabular-nums text-accent">
                  {formatCurrency(results.clientLifeGap + results.spouseLifeGap)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Per-person cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <PersonCard
          label="Client"
          name={data.clientName || "Client"}
          need={results.clientLifeNeed}
          existing={data.clientLifeInsurance}
          gap={results.clientLifeGap}
          coveragePct={clientCoveragePct}
        />
        {data.hasSpouse && (
          <PersonCard
            label="Spouse"
            name={data.spouseName || "Spouse"}
            need={results.spouseLifeNeed}
            existing={data.spouseLifeInsurance}
            gap={results.spouseLifeGap}
            coveragePct={spouseCoveragePct}
          />
        )}
      </div>

      {/* Capital needs breakdown table */}
      <Card className="border-card-border print-break-inside-avoid">
        <CardHeader>
          <CardTitle className="font-display text-xl">Capital needs breakdown — client</CardTitle>
          <CardDescription>How the recommended life insurance need is calculated.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-border">
            <BreakdownRow label="Income replacement" detail={`${data.incomeReplacementPercent}% × ${data.incomeReplacementYears} yrs`} value={results.breakdown.incomeReplacement} />
            <BreakdownRow label="Mortgage payoff" value={results.breakdown.mortgage} />
            <BreakdownRow label="Other debts" value={results.breakdown.otherDebts} />
            <BreakdownRow label="Final expenses" value={results.breakdown.finalExpenses} />
            <BreakdownRow label="Education fund" detail={`${data.children.length} child${data.children.length === 1 ? "" : "ren"}`} value={results.breakdown.education} />
            <BreakdownRow label="Emergency fund" detail={`${data.emergencyFundMonths} months`} value={results.breakdown.emergencyFund} />
            <div className="flex items-center justify-between py-3 font-medium">
              <span>Total capital needs</span>
              <span className="font-mono tabular-nums">{formatCurrency(results.breakdown.totalNeeds)}</span>
            </div>
            <BreakdownRow label="Less: liquid assets" value={-results.breakdown.totalAssets} negative />
            <BreakdownRow label="Less: existing life insurance" value={-data.clientLifeInsurance} negative />
            <div className="flex items-center justify-between pt-4 mt-2 border-t-2 border-foreground/10">
              <span className="font-display text-lg font-semibold">Recommended additional coverage</span>
              <span className="font-mono tabular-nums text-2xl font-semibold text-accent">{formatCurrency(results.clientLifeGap)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border-card-border">
          <CardHeader>
            <CardTitle className="font-display text-lg">Need composition</CardTitle>
            <CardDescription>Where the capital is going.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdownData} layout="vertical" margin={{ top: 5, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                  <XAxis type="number" tickFormatter={(v) => formatCurrency(v)} stroke={chartTextColor} fontSize={10} />
                  <YAxis dataKey="name" type="category" width={120} stroke={chartTextColor} fontSize={11} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--popover-border))", borderRadius: 8, fontSize: 12 }}
                    formatter={(v: number) => formatCurrency(v)}
                  />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                    {breakdownData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-card-border">
          <CardHeader>
            <CardTitle className="font-display text-lg">Current vs recommended</CardTitle>
            <CardDescription>Side-by-side coverage comparison.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData} margin={{ top: 5, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="name" stroke={chartTextColor} fontSize={11} />
                  <YAxis tickFormatter={(v) => formatCurrency(v)} stroke={chartTextColor} fontSize={10} width={70} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--popover-border))", borderRadius: 8, fontSize: 12 }}
                    formatter={(v: number) => formatCurrency(v)}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="current" fill="hsl(var(--muted-foreground))" name="Current" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="recommended" fill="hsl(var(--primary))" name="Recommended" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-card-border lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-display text-lg">Client coverage gap</CardTitle>
            <CardDescription>Covered vs uncovered need.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={gapDonutData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={95}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {gapDonutData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--popover-border))", borderRadius: 8, fontSize: 12 }}
                    formatter={(v: number) => formatCurrency(v)}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Disability & critical illness */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border-card-border">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <CardTitle className="font-display text-lg">Disability insurance</CardTitle>
                  <CardDescription>Monthly benefit needed if unable to work.</CardDescription>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <Row label="Recommended monthly benefit" value={formatCurrency(results.disabilityNeedMonthly)} hint="66% of monthly income" />
            <Row label="Currently in force" value={formatCurrency(data.clientDisabilityMonthly)} />
            <Separator />
            <div className="flex items-center justify-between">
              <span className="font-medium">Monthly coverage gap</span>
              <span className="font-display text-2xl font-semibold tabular-nums text-accent">
                {formatCurrency(results.disabilityGapMonthly)}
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
            <Row label="Recommended lump sum" value={formatCurrency(results.criticalIllnessNeed)} hint="2× annual income" />
            <Row label="Currently in force" value={formatCurrency(data.clientCriticalIllness)} />
            <Separator />
            <div className="flex items-center justify-between">
              <span className="font-medium">Coverage gap</span>
              <span className="font-display text-2xl font-semibold tabular-nums text-accent">
                {formatCurrency(results.criticalIllnessGap)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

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

function BreakdownRow({ label, detail, value, negative }: { label: string; detail?: string; value: number; negative?: boolean }) {
  const { formatCurrency } = useCurrency();
  return (
    <div className="flex items-center justify-between py-2.5">
      <div className="flex flex-col">
        <span className="text-sm">{label}</span>
        {detail ? <span className="text-xs text-muted-foreground">{detail}</span> : null}
      </div>
      <span className={`font-mono tabular-nums text-sm ${negative ? "text-muted-foreground" : ""}`}>
        {negative && value < 0 ? `−${formatCurrency(Math.abs(value))}` : formatCurrency(Math.abs(value))}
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
