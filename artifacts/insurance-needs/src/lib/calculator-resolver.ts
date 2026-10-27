import { toNestErrors } from "@hookform/resolvers";
import type { FieldError, Resolver } from "react-hook-form";
import { calculatorSchema, type CalculatorData } from "./schema";

/**
 * The installed legacy Zod resolver reads Zod 3's `error.errors`, whereas
 * this calculator uses Zod 4's `error.issues`. Return normal RHF errors
 * instead of rejecting trigger()/onChange validation for incomplete drafts.
 */
export const calculatorResolver: Resolver<CalculatorData> = (values, _context, options) => {
  const parsed = calculatorSchema.safeParse(values);
  if (parsed.success) return { values: parsed.data, errors: {} };

  const errors: Record<string, FieldError> = {};
  for (const issue of parsed.error.issues) {
    const path = issue.path.join(".") || "root";
    errors[path] ??= { type: issue.code, message: issue.message };
  }
  return { values: {}, errors: toNestErrors(errors, options) };
};
