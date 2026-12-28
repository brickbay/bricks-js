import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import { createForm, type FormOptions } from "./index.ts";

const required =
  (message = "Required") =>
  (value: unknown): string | null =>
    typeof value === "string" && value.trim() !== "" ? null : message;

test("form-state validates on blur and tracks touched, errors, and dirty", () => {
  const form = createForm({
    initial: { email: "", name: "Ada" },
    validators: { email: [required("Email is required")] },
  });
  const seen: string[] = [];
  form.subscribe((snapshot) => seen.push(JSON.stringify(snapshot.errors)));
  assert.equal(form.get().dirty, false);
  form.setValue("email", "");
  assert.equal(form.get().dirty, false);
  form.blur("email");
  const state = form.get();
  assert.equal(state.touched.email, true);
  assert.equal(state.errors.email, "Email is required");
  form.setValue("email", "a@b.c");
  assert.equal(form.get().errors.email, undefined);
  assert.equal(form.get().dirty, true);
  assert.equal(seen.length, 3);
});

test("form-state cross-field validators receive full values", () => {
  const form = createForm({
    initial: { password: "a", confirm: "b" },
    validators: {
      confirm: [(value, values) => (value === values.password ? null : "Passwords differ")],
    },
  });
  assert.equal(form.validate("confirm"), false);
  assert.equal(form.get().errors.confirm, "Passwords differ");
  assert.equal(form.get().touched.confirm, undefined);
  form.blur("confirm");
  assert.equal(form.get().touched.confirm, true);
  form.setValues({ confirm: "a" });
  assert.equal(form.get().errors.confirm, undefined);
  assert.equal(form.validate(), true);
});

test("form-state submit blocks on errors, awaits onSubmit, and reports submitting", async () => {
  const submitted: unknown[] = [];
  let release: () => void = () => {};
  const form = createForm({
    initial: { email: "" },
    validators: { email: [required()] },
    onSubmit: async (values) => {
      submitted.push(values);
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    },
  });
  assert.equal(await form.submit(), false);
  assert.equal(form.get().submitted, true);
  assert.equal(submitted.length, 0);

  form.setValue("email", "a@b.c");
  const pending = form.submit();
  assert.equal(form.get().submitting, true);
  assert.equal(await form.submit(), false);
  assert.equal(submitted.length, 1);
  release();
  assert.equal(await pending, true);
  assert.equal(form.get().submitting, false);
});

test("form-state reset restores initial or provided values", () => {
  const form = createForm({ initial: { a: 1 } });
  form.setValue("a", 2);
  form.touch("a");
  form.reset();
  assert.deepEqual(form.get(), {
    values: { a: 1 },
    errors: {},
    touched: {},
    dirty: false,
    submitting: false,
    submitted: false,
  });
  form.reset({ a: 9 });
  assert.equal(form.get().values.a, 9);
  assert.equal(form.get().dirty, true);
});

test("form-state rejects bad options, validators, and callbacks", () => {
  assert.throws(() => createForm(cast<FormOptions<Record<string, unknown>>>(null)), TypeError);
  assert.throws(() => createForm(cast<FormOptions<Record<string, unknown>>>({ initial: [] })), TypeError);
  assert.throws(() => createForm(cast<FormOptions<Record<string, unknown>>>({ initial: {}, validators: 1 })), TypeError);
  assert.throws(() => createForm(cast<FormOptions<Record<string, unknown>>>({ initial: {}, onSubmit: 1 })), TypeError);
  assert.throws(() => createForm({ initial: { a: "" }, validators: { a: [1 as never] } }), TypeError);
  const form = createForm({ initial: { a: "" }, validators: { a: [() => cast(1 as never)] } });
  form.touch("a");
  assert.throws(() => form.validate(), TypeError);
  assert.throws(() => form.subscribe(cast(null as never)), TypeError);
  assert.throws(() => form.setValues(cast(null as never)), TypeError);
  assert.throws(() => (form.setValue as (name: string, value: unknown) => void)("", 1), TypeError);
});
