import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import {
  custom,
  email,
  equalsField,
  maxLength,
  maxValue,
  minLength,
  minValue,
  oneOf,
  pattern,
  required,
  validateField,
  validateFields,
  type Rule,
} from "./index.ts";

test("required handles null, undefined, blank strings, and empty arrays", () => {
  const rule = required();
  for (const value of [null, undefined, "", "   ", []]) {
    assert.equal(rule(value), "This field is required");
  }
  for (const value of [0, false, "x", ["a"]]) {
    assert.equal(rule(value), null);
  }
});

test("string rules check length, pattern, and email", () => {
  assert.equal(validateField("abc", [minLength(3), maxLength(3)]), null);
  assert.equal(validateField("ab", [minLength(3)]), "Must be at least 3 characters");
  assert.equal(validateField("abcd", [maxLength(3)]), "Must be at most 3 characters");
  assert.equal(validateField("😀😀", [maxLength(2)]), null);
  assert.equal(validateField("12-34", [pattern(/^\d+-\d+$/)]), null);
  assert.equal(validateField("nope", [pattern(/^\d+$/, "Digits only")]), "Digits only");
  assert.equal(validateField("a @ b.com", [email()]), "Enter a valid email");
  assert.equal(validateField(" a@b.com ", [email()]), null);
  assert.equal(validateField(42, [minLength(1)]), "Must be at least 1 characters");
});

test("numeric and choice rules validate their input types", () => {
  assert.equal(validateField(5, [minValue(1), maxValue(10)]), null);
  assert.equal(validateField(0, [minValue(1)]), "Must be at least 1");
  assert.equal(validateField(11, [maxValue(10)]), "Must be at most 10");
  assert.equal(validateField("5", [maxValue(10)]), "Must be at most 10");
  assert.equal(validateField("b", [oneOf(["a", "b"])]), null);
  assert.equal(validateField("c", [oneOf(["a", "b"], "Pick a or b")]), "Pick a or b");
});

test("equalsField and custom receive the full values object", () => {
  const values = { password: "secret", confirm: "secret" };
  assert.equal(equalsField("password")("secret", values), null);
  assert.equal(equalsField("password")("other", values), "Values do not match");
  assert.equal(equalsField("password")("secret"), "Values do not match");
  assert.equal(custom((value, all) => value === all?.expected)("ok", { expected: "ok" }), null);
  assert.equal(custom(() => "Nope")(1), "Nope");
  assert.equal(custom(() => false)(1), "Invalid value");
  assert.equal(custom(() => true)(1), null);
});

test("validateField returns the first error and rejects bad rule results", () => {
  assert.equal(validateField("", [required("Required"), minLength(3)]), "Required");
  assert.equal(validateField("x", [minLength(3, "Too short"), maxLength(1, "Too long")]), "Too short");
  assert.equal(validateField("x", [() => null as unknown as string]), null);
  assert.throws(() => validateField("x", [cast<Rule>(() => 1)]), TypeError);
  assert.throws(() => validateField("x", cast<Rule[]>("rules")), TypeError);
  assert.throws(() => validateField("x", [cast<Rule>(1)]), TypeError);
});

test("validateFields reports partial errors and valid false when anything fails", () => {
  const result = validateFields(
    {
      email: [required("Email required"), email()],
      password: [required("Password required"), minLength(8, "Too short")],
      confirm: [equalsField("password")],
    },
    { email: "bad", password: "short", confirm: "different" },
  );
  assert.deepEqual(result, {
    valid: false,
    errors: { email: "Enter a valid email", password: "Too short", confirm: "Values do not match" },
  });
  assert.deepEqual(validateFields({ email: [email()] }, { email: "a@b.com" }), { valid: true, errors: {} });
  assert.deepEqual(validateFields({ email: [required()] }, {}), { valid: false, errors: { email: "This field is required" } });
  assert.throws(() => validateFields(cast<Record<string, readonly Rule[]>>([]), {}), TypeError);
  assert.throws(() => validateFields({}, cast<Record<string, unknown>>([])), TypeError);
});

test("rule factories reject invalid configuration", () => {
  assert.throws(() => minLength(-1), RangeError);
  assert.throws(() => maxLength(1.5), RangeError);
  assert.throws(() => pattern(cast<RegExp>(".*")), TypeError);
  assert.throws(() => minValue(Number.NaN), TypeError);
  assert.throws(() => maxValue(cast<number>("1")), TypeError);
  assert.throws(() => oneOf([]), TypeError);
  assert.throws(() => equalsField(""), TypeError);
  assert.throws(() => custom(cast<(value: unknown) => boolean>(1)), TypeError);
});
