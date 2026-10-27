import assert from "node:assert/strict";
import { test } from "node:test";
import { calculatorResolver } from "./calculator-resolver";
import { defaultValues } from "./schema";

const resolver = calculatorResolver;
const options = { fields: {}, shouldUseNativeValidation: false };

test("an incomplete new client produces field errors, not a rejected validation promise", async () => {
  const result = await resolver({ ...defaultValues, clientAge: 0 }, undefined, options);
  assert.ok(result.errors.clientAge);
  assert.deepEqual(result.values, {});
});

test("valid client values can proceed to saving", async () => {
  const result = await resolver({ ...defaultValues, clientName: "Synthetic client" }, undefined, options);
  assert.deepEqual(result.errors, {});
  assert.equal(result.values.clientName, "Synthetic client");
});

test("invalid nested fields are returned as nested field errors", async () => {
  const result = await resolver({
    ...defaultValues,
    children: [{ id: "test-child", name: "Synthetic child", age: -1, independenceAge: 22 }],
  }, undefined, options);
  assert.ok(result.errors.children?.[0]?.age);
});
