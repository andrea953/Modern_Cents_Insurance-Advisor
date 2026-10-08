import { useFormContext } from "react-hook-form";
import { CalculatorData, coerceCalculatorData } from "@/lib/schema";
import { formatCppCurrency } from "@/lib/cpp-format";
import { calculateNeeds, CalculationResults, CoverageScenario, describeSurvivorIncomeAssumption } from "@/lib/calculations";
import { useCurrency } from "@/components/currency-provider";
import { LayeredInsuranceReport } from "@/components/LayeredInsuranceReport";
import logoUrl from "@assets/Big_logo_1779807447253.png";

function roundUp(n: number, step: number): number {
  if (n <= 0) return 0;
  return Math.ceil(n / step) * step;
}

function termSuggestion(
  youngestDependentAge: number | null,
  retirementAge: number,
  age: number,
): {
  label: string;
  yearsToRetirement: number;
  yearsToIndependence: number;
} {
  const yearsToRetirement = Math.max(0, retirementAge - age);
  const yearsToIndependence =
    youngestDependentAge != null ? Math.max(0, 22 - youngestDependentAge) : 0;
  const target = Math.max(yearsToRetirement, yearsToIndependence, 10);
  if (target <= 10) return { label: "10-year term", yearsToRetirement, yearsToIndependence };
  if (target <= 20) return { label: "20-year term", yearsToRetirement, yearsToIndependence };
  if (target <= 30) return { label: "30-year term", yearsToRetirement, yearsToIndependence };
  return { label: "Permanent or 30-year term", yearsToRetirement, yearsToIndependence };
}

function firstNameOf(name: string, fallback: string): string {
  const trimmed = (name || "").trim();
  return trimmed ? trimmed.split(/\s+/)[0] : fallback;
}

interface Recommendation {
  product: string;
  amount: string;
  rationale: string;
  termGuidance?: string;
  priority: "Priority" | "Recommended" | "Consider";
}

function buildRecommendations(
  data: CalculatorData,
  r: CalculationResults,
  formatCurrency: (n: number) => string,
): Recommendation[] {
  const recs: Recommendation[] = [];
  const youngest = data.children.length
    ? Math.min(...data.children.map((c) => c.age))
    : null;

  const scenarios: CoverageScenario[] = r.spouse ? [r.client, r.spouse] : [r.client];

  for (const s of scenarios) {
    const term =
      s.role === "client"
        ? termSuggestion(youngest, data.retirementAge, data.clientAge)
        : termSuggestion(youngest, data.spouseRetirementAge, data.spouseAge);
    const suffix = r.isJoint ? ` — ${s.name}` : ` — ${data.clientName || "client"}`;
    const termHorizonDrivers = [
      term.yearsToRetirement >= term.yearsToIndependence && term.yearsToRetirement > 10
        ? `${term.yearsToRetirement} years to planned retirement`
        : null,
      term.yearsToIndependence >= term.yearsToRetirement && term.yearsToIndependence > 10
        ? `${term.yearsToIndependence} years until the youngest dependent reaches 22`
        : null,
    ].filter((driver): driver is string => driver !== null);

    if (s.lifeGap > 0) {
      const amount = roundUp(s.lifeGap, 25_000);
      recs.push({
        product: `Life insurance${suffix}`,
        amount: formatCurrency(amount),
        rationale: `Covers income replacement, debts, and ${data.children.length ? "education for dependents" : "final expenses"} in the event of death during working years.`,
        termGuidance: `${term.label}. This broader term-duration guidance ${
          termHorizonDrivers.length
            ? `reflects ${termHorizonDrivers.join(" and ")}`
            : "uses a 10-year minimum"
        }; the coverage amount above is calculated using the selected ${data.incomeReplacementYears}-year income-replacement period.`,
        priority: "Priority",
      });
    }

    if (s.disabilityGapMonthly > 0) {
      const amount = roundUp(s.disabilityGapMonthly, 100);
      recs.push({
        product: `Long-term disability insurance${r.isJoint ? ` — ${s.name}` : ""}`,
        amount: `${formatCurrency(amount)} / month`,
        rationale:
          data.incomeReplacementMethod === "lifestyle"
            ? "Covers the household lifestyle spending not met by continuing income if illness or injury prevents working for an extended period — statistically the most common claim before age 65."
            : "Replaces ~66% of income if illness or injury prevents working for an extended period — statistically the most common claim before age 65.",
        priority: "Priority",
      });
    }

    if (s.criticalIllnessGap > 0) {
      const amount = roundUp(s.criticalIllnessGap, 25_000);
      recs.push({
        product: `Critical illness insurance${r.isJoint ? ` — ${s.name}` : ""}`,
        amount: formatCurrency(amount),
        rationale: "Lump-sum benefit on diagnosis of a covered condition (cancer, heart attack, stroke) — helps cover treatment costs, time off work, and lifestyle changes.",
        priority: "Recommended",
      });
    }
  }

  if (data.children.length > 0 && r.client.breakdown.education > 0) {
    const alreadySaved = data.existingEducationSavings;
    const rationale =
      alreadySaved > 0
        ? `${formatCurrency(alreadySaved)} is already earmarked for education; continue to fund a registered education account to close the remaining ${formatCurrency(r.client.breakdown.education)} gap across ${data.children.length} ${data.children.length === 1 ? "child" : "children"}.`
        : `Consider opening a registered education account to build toward the projected ${formatCurrency(r.client.breakdown.education)} education need across ${data.children.length} ${data.children.length === 1 ? "child" : "children"}.`;
    recs.push({
      product: "Education savings plan",
      amount: `${formatCurrency(data.educationFundPerChild)} / child target`,
      rationale,
      priority: "Consider",
    });
  }

  if (recs.length === 0) {
    recs.push({
      product: "Coverage adequate — periodic review",
      amount: "—",
      rationale: "Current coverage meets the calculated need. Revisit annually or after major life events (marriage, child, home purchase, income change).",
      priority: "Recommended",
    });
  }

  return recs;
}

function buildKeyFindings(
  data: CalculatorData,
  r: CalculationResults,
  formatCurrency: (n: number) => string,
): string[] {
  const findings: string[] = [];

  const fullName = (data.clientName || "").trim();
  const firstName = fullName ? fullName.split(/\s+/)[0] : "";
  const they = firstName || "You";
  const their = firstName ? `${firstName}'s` : "Your";
  const spouseName = data.spouseName.trim();
  const spouseFirst = firstNameOf(spouseName, "the spouse");
  const kids = data.children.filter((c) => (c.name || "").trim() || c.age >= 0);
  const kidNames = kids
    .map((c) => (c.name || "").trim())
    .filter((n) => n.length > 0);

  // 1. Client life insurance — anchor on client + family
  if (r.client.lifeGap > 0) {
    const familyClause = spouseName
      ? kids.length > 0
        ? ` to protect ${spouseName} and ${kids.length === 1 ? "your child" : `your ${kids.length} children`}`
        : ` to protect ${spouseName}`
      : kids.length > 0
      ? ` to protect ${kids.length === 1 ? "your child" : `your ${kids.length} children`}`
      : "";
    findings.push(
      `${they} ${they === "You" ? "have" : "has"} a life insurance shortfall of ${formatCurrency(r.client.lifeGap)} relative to the calculated capital need${familyClause}. Income replacement is modeled over the selected ${data.incomeReplacementYears}-year period.`,
    );
  } else {
    findings.push(
      `${their} current life insurance meets or exceeds the calculated capital need — coverage is on track.`,
    );
  }

  // 2. Client disability — personal income framing
  if (r.client.disabilityGapMonthly > 0) {
    findings.push(
      data.incomeReplacementMethod === "lifestyle"
        ? `Disability coverage falls short by ${formatCurrency(r.client.disabilityGapMonthly)} per month — if ${they.toLowerCase() === "you" ? "you were" : `${firstName} was`} unable to work for an extended period, the household could not sustain its ${formatCurrency(data.householdLifestyleAmount)} annual lifestyle spending from continuing income alone.`
        : `Disability coverage falls short by ${formatCurrency(r.client.disabilityGapMonthly)} per month — if ${they.toLowerCase() === "you" ? "you were" : `${firstName} was`} unable to work for an extended period, the household would not be able to replace the ${formatCurrency(data.clientIncome)} annual income.`,
    );
  } else if (r.client.disabilityInForceMonthly > 0) {
    findings.push(
      data.incomeReplacementMethod === "lifestyle"
        ? `Disability coverage of ${formatCurrency(r.client.disabilityInForceMonthly)} per month (after-tax effective) meets the recommended target based on the household's ${formatCurrency(data.householdLifestyleAmount)} annual lifestyle spending.`
        : `Disability coverage of ${formatCurrency(r.client.disabilityInForceMonthly)} per month (after-tax effective) meets the recommended target against ${their} ${formatCurrency(data.clientIncome)} annual income.`,
    );
  }

  // 3. Client critical illness — qualitative
  if (r.client.criticalIllnessGap > 0) {
    const inForce = data.clientCriticalIllness;
    findings.push(
      inForce > 0
        ? `Critical illness coverage of ${formatCurrency(inForce)} is in place for ${firstName || "the client"}. Industry guidance typically suggests 1–3× annual salary as a starting point for discussion.`
        : `${firstName || "The client"} has no critical illness coverage in place. Industry guidance typically suggests 1–3× annual salary as a starting point for discussion.`,
    );
  }

  // 4-6. Spouse findings (joint analysis only)
  if (r.spouse) {
    const sp = r.spouse;
    if (sp.lifeGap > 0) {
      const protectName = firstName || "the surviving spouse";
      const familyClause = kids.length > 0
        ? ` to protect ${protectName} and ${kids.length === 1 ? "your child" : `your ${kids.length} children`}`
        : ` to protect ${protectName}`;
      findings.push(
        `${spouseName || "The spouse"} has a life insurance shortfall of ${formatCurrency(sp.lifeGap)} relative to the calculated capital need${familyClause}. Income replacement is modeled over the selected ${data.incomeReplacementYears}-year period.`,
      );
    } else {
      findings.push(
        `${spouseName || "The spouse"}'s current life insurance meets or exceeds the calculated capital need — coverage is on track.`,
      );
    }

    if (sp.disabilityGapMonthly > 0) {
      findings.push(
        data.incomeReplacementMethod === "lifestyle"
          ? `${spouseFirst}'s disability coverage falls short by ${formatCurrency(sp.disabilityGapMonthly)} per month against the household's ${formatCurrency(data.householdLifestyleAmount)} annual lifestyle spending.`
          : `${spouseFirst}'s disability coverage falls short by ${formatCurrency(sp.disabilityGapMonthly)} per month against ${formatCurrency(sp.income)} of annual income.`,
      );
    } else if (sp.disabilityInForceMonthly > 0) {
      findings.push(
        data.incomeReplacementMethod === "lifestyle"
          ? `${spouseFirst}'s disability coverage of ${formatCurrency(sp.disabilityInForceMonthly)} per month (after-tax effective) meets the recommended target based on the household's ${formatCurrency(data.householdLifestyleAmount)} annual lifestyle spending.`
          : `${spouseFirst}'s disability coverage of ${formatCurrency(sp.disabilityInForceMonthly)} per month (after-tax effective) meets the recommended target against ${formatCurrency(sp.income)} annual income.`,
      );
    }

    if (sp.criticalIllnessGap > 0) {
      const inForce = data.spouseCriticalIllness;
      findings.push(
        inForce > 0
          ? `Critical illness coverage of ${formatCurrency(inForce)} is in place for ${spouseFirst}. Industry guidance typically suggests 1–3× annual salary as a starting point for discussion.`
          : `${spouseFirst} has no critical illness coverage in place. Industry guidance typically suggests 1–3× annual salary as a starting point for discussion.`,
      );
    }
  }

  // 7. Dependents — name them
  if (kids.length > 0) {
    const labelled = kidNames.length > 0
      ? kidNames.length === 1
        ? kidNames[0]
        : kidNames.length === 2
        ? `${kidNames[0]} and ${kidNames[1]}`
        : `${kidNames.slice(0, -1).join(", ")}, and ${kidNames[kidNames.length - 1]}`
      : kids.length === 1 ? "one dependent child" : `${kids.length} dependent children`;
    const eduTarget = formatCurrency(data.educationFundPerChild);
    const targetClause = kids.length === 1
      ? `targeting ${eduTarget}`
      : `targeting ${eduTarget} per child`;
    const saved = data.existingEducationSavings;
    const savedClause = saved > 0
      ? ` ${formatCurrency(saved)} is already set aside toward education.`
      : "";
    findings.push(
      `Income-replacement horizon and education planning include ${labelled} (${targetClause}).${savedClause}`,
    );
  }

  // 8. Liquidity vs need
  const liquidRatio =
    r.client.breakdown.totalNeeds > 0
      ? Math.round((r.client.breakdown.totalAssets / r.client.breakdown.totalNeeds) * 100)
      : 100;
  findings.push(
    `Liquid assets currently offset ${liquidRatio}% of ${their} total capital needs (${formatCurrency(r.client.breakdown.totalAssets)} of ${formatCurrency(r.client.breakdown.totalNeeds)}), excluding retirement assets such as ${data.domesticOnly ? "RRSPs" : "RRSPs and 401(k)s"}.`,
  );

  return findings;
}

export function ClientReport({ preview = false }: { preview?: boolean } = {}) {
  const { watch } = useFormContext<CalculatorData>();
  const raw = watch();
  const data = coerceCalculatorData(raw);
  const r = calculateNeeds(data);
  const { formatCurrency, currency } = useCurrency();

  const recommendations = buildRecommendations(data, r, formatCurrency);
  const findings = buildKeyFindings(data, r, formatCurrency);

  const scenarios: CoverageScenario[] = r.spouse ? [r.client, r.spouse] : [r.client];
  const combinedGap = scenarios.reduce((s, sc) => s + sc.lifeGap, 0);

  const today = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const householdName = data.clientName || "Client";
  const totalAssets =
    data.cashSavings +
    data.nonRegisteredInvestments +
    data.registeredInvestments +
    data.taxFreeInvestments +
    data.realEstatePrimary +
    data.realEstateOther +
    data.otherAssets;
  const totalDebts =
    data.mortgageBalance +
    data.otherDebts.reduce((s, d) => s + d.balance, 0);
  const netWorth = totalAssets - totalDebts;

  return (
    <div className={`report-doc bg-white text-black font-serif${preview ? " report-preview" : ""}`}>
      {/* Cover */}
      <section className="report-cover">
        <div className="flex items-start justify-between gap-6 pb-6 border-b-2 border-[#1a1a2e]">
          <div className="flex items-center gap-3">
            <img src={logoUrl} alt="" className="w-12 h-12 rounded-md object-cover" />
            <div>
              <p className="font-sans text-[10px] tracking-[0.18em] uppercase text-neutral-500">
                Modern CENTS
              </p>
              <p className="font-sans text-sm font-semibold">
                Insurance Needs Analysis
                {householdName ? ` for ${householdName}` : ""}
                {r.isJoint && data.spouseName.trim() ? ` & ${data.spouseName.trim()}` : ""}
              </p>
            </div>
          </div>
          <div className="text-right font-sans text-xs text-neutral-600">
            <p>Prepared {today}</p>
            <p className="mt-0.5">Currency: {currency}</p>
          </div>
        </div>

        <div className="mt-10">
          <p className="font-sans text-[11px] tracking-[0.18em] uppercase text-neutral-500">
            Prepared for
          </p>
          <h1 className="font-serif-display text-4xl font-semibold mt-2 leading-tight">
            {householdName}
            {r.isJoint && data.spouseName.trim() ? ` & ${data.spouseName.trim()}` : ""}
          </h1>
          <p className="text-neutral-700 mt-3 max-w-2xl text-[13px] leading-relaxed">
            This document summarizes your family's protection needs using the capital needs
            methodology. It compares what would be required to maintain your household's standard
            of living against what is currently in place, and outlines specific next steps.
          </p>
        </div>

        {/* Headline numbers */}
        {r.isJoint ? (
          <div className="grid grid-cols-3 gap-4 mt-8">
            <Stat
              label={`Additional — ${firstNameOf(data.clientName, "Client")}`}
              value={formatCurrency(r.client.lifeGap)}
            />
            <Stat
              label={`Additional — ${firstNameOf(data.spouseName, "Spouse")}`}
              value={formatCurrency(r.spouse!.lifeGap)}
            />
            <Stat
              label="Combined additional"
              value={formatCurrency(combinedGap)}
              emphasis
            />
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-4 mt-8">
            <Stat label="Total life need" value={formatCurrency(r.client.lifeNeed)} />
            <Stat label="Currently in force" value={formatCurrency(r.client.lifeInForce)} />
            <Stat label="Recommended additional" value={formatCurrency(r.client.lifeGap)} emphasis />
          </div>
        )}
      </section>

      <hr className="report-rule" />

      {/* Executive summary */}
      <section>
        <SectionHeader number="01" title="Executive summary" />
        <div className="space-y-2.5 text-[13px] leading-relaxed">
          {findings.map((f, i) => (
            <div key={i} className="flex gap-3">
              <span className="font-sans text-[11px] text-neutral-400 mt-1 tabular-nums">
                {String(i + 1).padStart(2, "0")}
              </span>
              <p>{f}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Household snapshot */}
      <section className="mt-8 report-break-avoid">
        <SectionHeader number="02" title="Household snapshot" />
        <div className="grid grid-cols-2 gap-x-10 gap-y-2 text-[12.5px]">
          <Field label="Client">
            {data.clientName || "—"}, age {data.clientAge}
          </Field>
          <Field label="Annual income">{formatCurrency(data.clientIncome)}</Field>
          {(data.spouseName.trim() || data.spouseIncome > 0) && (
            <>
              <Field label="Spouse">
                {data.spouseName.trim() || "—"}
                {r.isJoint ? `, age ${data.spouseAge}` : ""}
              </Field>
              <Field label="Spouse income">{formatCurrency(data.spouseIncome)}</Field>
              <Field label="Household income">
                {formatCurrency(data.clientIncome + data.spouseIncome)}
              </Field>
            </>
          )}
          <Field label="Dependents">
            {data.children.length === 0
              ? "None"
              : data.children
                  .map((c) => `${c.name || "Child"} (${c.age})`)
                  .join(", ")}
          </Field>
          <Field label="Total assets">{formatCurrency(totalAssets)}</Field>
          <Field label="Total liabilities">{formatCurrency(totalDebts)}</Field>
          <Field label="Estimated net worth">{formatCurrency(netWorth)}</Field>
          <Field label="Province / region">{data.province || "—"}</Field>
        </div>
      </section>

      {/* Capital needs breakdown */}
      <section className="mt-8">
        <SectionHeader number="03" title="How your need was calculated" />
        <p className="text-[12.5px] text-neutral-700 mb-4 leading-relaxed">
          The capital needs methodology adds together the lump sums required to replace income,
          retire debt, fund children's education, cover final expenses, and maintain an emergency
          reserve. Liquid assets and existing policies are then subtracted to determine any
          shortfall.{r.isJoint ? " Each spouse is analyzed separately — the table below shows what would be required if that person died, with only the survivor income assumed to continue credited against the need." : ""}
        </p>
        <div className={r.isJoint ? "space-y-6" : ""}>
          {scenarios.map((s) => (
            <div key={s.role} className="report-break-avoid">
              {r.isJoint && (
                <>
                  <h3 className="font-serif-display text-[15px] font-semibold mb-2">
                    If {s.name} dies
                  </h3>
                  <p className="text-[12px] text-neutral-600 leading-relaxed mb-2">
                    {describeSurvivorIncomeAssumption(data, s, formatCurrency)}
                  </p>
                </>
              )}
              <div className="border border-neutral-300 rounded-md overflow-hidden">
                <Line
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
                  formatter={formatCurrency}
                />
                {r.isJoint && (
                  <Line
                    label="CPP survivor benefit — annual credit"
                    detail={`${formatCppCurrency(s.cppSurvivorAnnualBeforeTax / 12)}/mo before tax for ${s.role === "client" ? data.spouseName || "Spouse" : data.clientName || "Client"}; ${data.incomeReplacementMethod === "lifestyle" ? "after-tax" : "before-tax"} annual credit already included in income replacement above, not a separate capital deduction. Advisor-entered expectation, not a determination of CPP entitlement.`}
                    value={s.cppSurvivorCredit}
                    formatter={formatCppCurrency}
                  />
                )}
                <Line label="Mortgage payoff" value={s.breakdown.mortgage} formatter={formatCurrency} />
                <Line label="Other debts" value={s.breakdown.otherDebts} formatter={formatCurrency} />
                <Line label="Final expenses" value={s.breakdown.finalExpenses} formatter={formatCurrency} />
                <Line label="Education fund" detail={`${data.children.length} ${data.children.length === 1 ? "child" : "children"}`} value={s.breakdown.education} formatter={formatCurrency} />
                <Line label="Emergency reserve" detail={`${data.emergencyFundMonths} months household income`} value={s.breakdown.emergencyFund} formatter={formatCurrency} />
                <Line label="Total capital required" value={s.breakdown.totalNeeds} formatter={formatCurrency} strong />
                <Line label="Less: liquid assets available" value={-s.breakdown.totalAssets} formatter={formatCurrency} muted />
                <Line label={`Less: existing life insurance${r.isJoint ? ` (${s.name})` : " (client)"}`} value={-s.lifeInForce} formatter={formatCurrency} muted />
                <Line label={`Recommended additional coverage — ${s.name}`} value={s.lifeGap} formatter={formatCurrency} accent />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Per-person findings */}
      <section className="mt-8">
        <SectionHeader number="04" title="Coverage findings" />
        <div className="space-y-6">
          {scenarios.map((s) => {
            const inForceDisability = s.disabilityInForceMonthly;
            const inForceCI = s.criticalIllnessInForce;
            return (
              <div key={s.role} className="space-y-4 report-break-avoid">
                {r.isJoint && (
                  <h3 className="font-serif-display text-[15px] font-semibold">
                    {s.name}
                  </h3>
                )}
                <PersonFinding
                  name={r.isJoint ? `${s.name} — life insurance` : s.name}
                  need={s.lifeNeed}
                  inForce={s.lifeInForce}
                  gap={s.lifeGap}
                  formatCurrency={formatCurrency}
                />
                <div className="grid grid-cols-2 gap-4">
                  <CoverageBox
                    title="Disability protection"
                    need={`${formatCurrency(s.disabilityNeedMonthly)} / month`}
                    inForce={`${formatCurrency(inForceDisability)} / month`}
                    gap={`${formatCurrency(s.disabilityGapMonthly)} / month`}
                    note={`${data.incomeReplacementMethod === "lifestyle" ? "Targets household lifestyle spending less continuing income." : "Targets 66% of monthly income."} In-force shown after tax: ${formatCurrency(s.disabilityNonTaxableInForceMonthly)} non-taxable + ${formatCurrency(s.disabilityTaxableInForceMonthly)} taxable (less ${data.disabilityTaxRate.toFixed(0)}% tax).`}
                  />
                  <CoverageBox
                    title="Critical illness protection"
                    need={formatCurrency(s.criticalIllnessNeed)}
                    inForce={formatCurrency(inForceCI)}
                    gap={formatCurrency(s.criticalIllnessGap)}
                    note={`Targets ${data.criticalIllnessIncomeMultiple.toFixed(1)}× annual income to cover treatment, recovery time, and lifestyle costs.`}
                  />
                </div>
                {data.incomeReplacementMethod === "lifestyle" && (
                  <div className="border border-neutral-300 rounded-md overflow-hidden">
                    <p className="p-2 text-[12px] font-semibold bg-neutral-50">Monthly disability calculation — {s.name}</p>
                    <Line label="Household lifestyle spending" value={s.disabilityLifestyleMonthly} formatter={formatCurrency} />
                    <Line label="Mortgage payments added" detail={data.mortgagePaymentIncludedInLifestyle ? "Already included in lifestyle; no double-counting" : "Payments continue during disability"} value={s.disabilityMortgageAddedMonthly} formatter={formatCurrency} />
                    {r.isJoint && <Line label="Less partner income (after tax)" value={-s.disabilityPartnerCreditMonthly} formatter={formatCurrency} />}
                    <Line label="Less other continuing income (after tax)" value={-s.disabilityOtherCreditMonthly} formatter={formatCurrency} />
                    <Line label="Monthly benefit needed (minimum zero)" value={s.disabilityNeedMonthly} formatter={formatCurrency} strong />
                    <Line label="Less existing disability benefits (after tax)" value={-s.disabilityInForceMonthly} formatter={formatCurrency} />
                    <Line label="Additional monthly disability gap (minimum zero)" value={s.disabilityGapMonthly} formatter={formatCurrency} accent />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Recommendations */}
      <section className="mt-8">
        <SectionHeader number="05" title="Recommendations" />
        <p className="text-[12.5px] text-neutral-700 mb-4 leading-relaxed">
          The coverage amounts below address gaps identified using the selected income-replacement
          period. Separate life-insurance term guidance may reflect a longer dependent or retirement
          horizon. Amounts are rounded for quoting; final premiums depend on health, lifestyle, and
          insurer underwriting.
        </p>
        <div className="space-y-3">
          {recommendations.map((rec, i) => (
            <div
              key={i}
              className="border border-neutral-300 rounded-md p-4 report-break-avoid"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span
                      className={`font-sans text-[10px] tracking-wider uppercase px-2 py-0.5 rounded-full border shrink-0 ${
                        rec.priority === "Priority"
                          ? "border-[#7c5cff] text-[#5b3fd4] bg-[#f0ecff]"
                          : rec.priority === "Recommended"
                          ? "border-[#d97a3a] text-[#a14e16] bg-[#fdf1e7]"
                          : "border-neutral-400 text-neutral-700 bg-neutral-100"
                      }`}
                    >
                      {rec.priority}
                    </span>
                    <h3 className="font-serif-display text-[15px] font-semibold break-words">
                      {rec.product}
                    </h3>
                  </div>
                  <p className="text-[12.5px] text-neutral-700 leading-relaxed mt-1 break-words">
                    {rec.rationale}
                  </p>
                  {rec.termGuidance && (
                    <p className="text-[12px] text-neutral-600 leading-relaxed mt-3 border-t border-neutral-200 pt-2 break-words">
                      <span className="font-semibold">Optional broader term discussion (not an extra amount added to the layered plan): </span>
                      {rec.termGuidance}
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0 max-w-[36%]">
                  <p className="font-sans text-[10px] uppercase tracking-wider text-neutral-500">
                    Coverage
                  </p>
                  <p className="font-serif-display text-[18px] font-semibold tabular-nums mt-0.5 break-words">
                    {rec.amount}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <LayeredInsuranceReport />

      {/* Next steps */}
      <section className="mt-8 report-break-avoid">
        <SectionHeader number="06" title="Next steps" />
        <ol className="space-y-2.5 text-[13px] leading-relaxed">
          {[
            "Review this analysis together and confirm the assumptions reflect your goals (income replacement period, retirement age, dependent timelines).",
            "Gather any updated information needed for quoting — current medications, recent physician visits, and tobacco/cannabis use within the last 12 months.",
            "Compare quotes across two to three insurers for the recommended coverage. Term lengths can be tailored to align with your retirement and dependents' timelines.",
            "Complete applications and underwriting. Most policies require a brief medical questionnaire; larger amounts may require a paramedical exam.",
            "Schedule an annual review to reassess after life events: marriage, new child, home purchase, income change, or business ownership changes.",
          ].map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="font-sans font-semibold text-[12px] text-[#5b3fd4] mt-0.5 tabular-nums">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Disclaimer */}
      <footer className="mt-10 pt-4 border-t border-neutral-300 text-[10px] text-neutral-500 leading-relaxed">
        This analysis is illustrative and uses the capital needs methodology. It is not a contract
        of insurance and does not constitute a quote, recommendation of a specific product, or
        substitute for licensed financial or insurance advice. Figures assume static values and do
        not project future inflation, taxation, or investment performance. Speak with a licensed
        insurance professional before making coverage decisions. Modern CENTS — {today}.
      </footer>
    </div>
  );
}

function Stat({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className="border border-neutral-300 rounded-md p-3.5 bg-neutral-50">
      <p className="font-sans text-[10px] uppercase tracking-wider text-neutral-500">{label}</p>
      <p
        className={`font-serif-display text-2xl font-semibold mt-1 tabular-nums ${
          emphasis ? "text-[#5b3fd4]" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function SectionHeader({ number, title }: { number: string; title: string }) {
  return (
    <div className="flex items-baseline gap-3 mb-4 pb-2 border-b border-neutral-300">
      <span className="font-sans text-[11px] tabular-nums text-[#5b3fd4] font-semibold tracking-wider">
        {number}
      </span>
      <h2 className="font-serif-display text-xl font-semibold">{title}</h2>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-dotted border-neutral-300 pb-1.5">
      <span className="text-neutral-600">{label}</span>
      <span className="font-medium text-right">{children}</span>
    </div>
  );
}

function Line({
  label,
  detail,
  value,
  formatter,
  strong,
  muted,
  accent,
}: {
  label: string;
  detail?: string;
  value: number;
  formatter: (n: number) => string;
  strong?: boolean;
  muted?: boolean;
  accent?: boolean;
}) {
  const isNeg = value < 0;
  const display = isNeg ? `−${formatter(Math.abs(value))}` : formatter(value);
  return (
    <div
      className={`flex items-center justify-between px-4 py-2.5 border-b border-neutral-200 last:border-0 ${
        strong ? "bg-neutral-100 font-semibold" : ""
      } ${accent ? "bg-[#f0ecff]" : ""}`}
    >
      <div>
        <span className={`text-[12.5px] ${muted ? "text-neutral-500" : ""}`}>{label}</span>
        {detail && (
          <span className="font-sans text-[10.5px] text-neutral-500 ml-2">— {detail}</span>
        )}
      </div>
      <span
        className={`font-mono text-[12.5px] tabular-nums ${
          accent ? "text-[#5b3fd4] font-semibold text-[14px]" : ""
        } ${muted ? "text-neutral-500" : ""}`}
      >
        {display}
      </span>
    </div>
  );
}

function PersonFinding({
  name,
  need,
  inForce,
  gap,
  formatCurrency,
}: {
  name: string;
  need: number;
  inForce: number;
  gap: number;
  formatCurrency: (n: number) => string;
}) {
  const pct = need > 0 ? Math.min(100, Math.round((inForce / need) * 100)) : 100;
  return (
    <div className="border border-neutral-300 rounded-md p-4 report-break-avoid">
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-serif-display text-[15px] font-semibold">{name}</h3>
        <span
          className={`font-sans text-[10px] tracking-wider uppercase px-2 py-0.5 rounded-full ${
            gap > 0
              ? "bg-[#fdf1e7] text-[#a14e16]"
              : "bg-[#e7f5ec] text-[#1f6f3d]"
          }`}
        >
          {gap > 0 ? "Coverage gap" : "Fully covered"}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-3 mb-3">
        <MiniStat label="Need" value={formatCurrency(need)} />
        <MiniStat label="In force" value={formatCurrency(inForce)} />
        <MiniStat label="Gap" value={formatCurrency(gap)} emphasis={gap > 0} />
      </div>
      <div>
        <div className="flex items-center justify-between text-[10px] text-neutral-500 mb-1">
          <span>Coverage progress</span>
          <span className="font-mono tabular-nums">{pct}%</span>
        </div>
        <div className="h-1.5 bg-neutral-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#5b3fd4]"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function MiniStat({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div>
      <p className="font-sans text-[9.5px] uppercase tracking-wider text-neutral-500">{label}</p>
      <p
        className={`font-serif-display text-[15px] font-semibold tabular-nums mt-0.5 ${
          emphasis ? "text-[#a14e16]" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function CoverageBox({
  title,
  need,
  inForce,
  gap,
  note,
}: {
  title: string;
  need: string;
  inForce: string;
  gap: string;
  note: string;
}) {
  return (
    <div className="border border-neutral-300 rounded-md p-4 report-break-avoid">
      <h3 className="font-serif-display text-[14px] font-semibold mb-2">{title}</h3>
      <div className="space-y-1 text-[12px]">
        <div className="flex justify-between">
          <span className="text-neutral-600">Recommended</span>
          <span className="font-mono tabular-nums">{need}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-600">In force</span>
          <span className="font-mono tabular-nums">{inForce}</span>
        </div>
        <div className="flex justify-between pt-1 mt-1 border-t border-neutral-200 font-semibold">
          <span>Gap</span>
          <span className="font-mono tabular-nums text-[#a14e16]">{gap}</span>
        </div>
      </div>
      <p className="text-[10.5px] text-neutral-500 mt-2 leading-relaxed">{note}</p>
    </div>
  );
}
