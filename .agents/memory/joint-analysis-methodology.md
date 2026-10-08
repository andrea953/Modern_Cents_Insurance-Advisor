---
name: Joint analysis methodology (insurance-needs)
description: How the insurance-needs calculator models a married/common-law couple
---

# Joint analysis methodology

The insurance-needs calculator runs a **joint analysis** when `maritalStatus` is
`married` or `common_law` (see `hasPartner()` in `calculations.ts`). It produces
two independent death scenarios via `computeScenario(data, role)`:

- **If client dies** and **if spouse dies** — each returned as a `CoverageScenario`.
- In each scenario the **surviving spouse's income** is credited against the
  deceased's income-replacement need (`survivorCredit`, only when partnered),
  on top of `otherIncome` (non-salary continuing income like joint rental).
  Annual shortfall is floored at 0.
- **Shared obligations** (mortgage, other debts, education, final expenses,
  emergency reserve) are funded in BOTH scenarios — intentional per user choice.
- Emergency reserve is sized on **household income** (client + spouse when
  partnered); for single clients it stays client-income-only, so single-client
  results are unchanged.
- Disability and critical illness are per-person (each uses that person's own
  in-force coverage). In "income" mode the disability need is 66% of that
  person's gross income; in "lifestyle" mode it is household lifestyle spending
  less after-tax continuing income (partner income at the partner's own rate,
  other income at the disabled person's rate) — user flagged that lifestyle
  mode must drive disability too, not just life needs.

**Why:** user explicitly chose the "standard joint method" (survivor income
continues / reduces need; shared items funded in both scenarios) over independent
per-person analysis. Earlier the spouse was informational-only; this was a
deliberate, user-approved upgrade.

**How to apply:** `CalculationResults` keeps back-compat aliases
(`clientLifeNeed`, `clientLifeGap`, `disabilityNeedMonthly`, `breakdown`, etc.)
mirroring the client scenario; new joint UI reads `results.client` /
`results.spouse` / `results.isJoint`. Keep single-client behavior byte-for-byte
unchanged when adding features (gate new survivor logic behind `hasPartner`).
New schema fields backfill automatically via `coerceCalculatorData` per-field
fallback, so legacy saved records stay valid.

## Survivor earnings assumptions

The user chose "Income for either surviving partner": model the client's income
after the spouse dies and the spouse's income after the client dies independently.
Each may continue unchanged, reduce to a specified annual amount, or cease.

**Why:** the user requested the ability to model earnings that cease or reduce
following the other partner's death, and explicitly chose both survivor cases.

**How to apply:** these are death-scenario assumptions, not disability assumptions.
Keep current earnings for scenarios where both partners remain alive. Missing
assumptions on older saved clients must preserve the prior unchanged-income behavior.

## Mortgage spending differs between life and disability

Do not require identical spending targets for life and disability. Mortgage
payments may be excluded from the life lifestyle budget because the mortgage
is funded as a payoff lump sum. Those payments still need funding during
disability, when the mortgage remains outstanding.

**Why:** the user excluded mortgage payments for life insurance and identified
that using that same reduced budget for disability understated the need. They
asked to make this distinction available generally in the calculator.

**How to apply:** make payment inclusion explicit so advisors can avoid
double-counting. Taxes and insurance remain ongoing lifestyle expenses even
when the mortgage principal is paid off. Do not automatically alter real
client budgets based on an inferred payment or an individual case.

## CPP assumptions are advisor estimates

Treat expected CPP survivor benefits as advisor-entered assumptions, not a
determination of eligibility or a promise of benefits. Do not infer entitlement
or maximum benefits without verified current official information.

**Why:** the user requested expected CPP benefits independently for either
survivor, without automatic entitlement assumptions.

**How to apply:** preserve this distinction in explanatory copy and future
benefit-planning features; any automated entitlement guidance needs current
official sources first.
