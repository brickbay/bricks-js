# form-state

Form state machine: values, touched fields, per-field errors, dirty tracking, submit orchestration, and subscriptions.

## When to use

Use to manage form state in any framework: bind inputs to `setValue`/`blur`, render `errors`/`touched`, and call `submit`.

## Not for

Validation rules: pass rule functions in from `validation` or your own code. State persistence: use `storage`.

## Install

Link `@brickbay/bricks-js-form-state` (or copy `packages/form-state/`).

```ts
import { createForm } from "@brickbay/bricks-js-form-state";

const form = createForm({
  initial: { email: "" },
  validators: { email: [(value) => (String(value).includes("@") ? null : "Invalid email")] },
  onSubmit: async (values) => api.post("/users", values),
});
form.subscribe((snapshot) => render(snapshot));
form.blur("email");
await form.submit();
```

## API

- `createForm({ initial, validators?, onSubmit? })` -> `Form<V>`. Each field validator is `(value, values) => string | null | undefined`; the first non-empty string wins.
- `get()` returns a snapshot: `values`, `errors`, `touched`, `dirty`, `submitting`, `submitted`.
- `setValue(name, value)` / `setValues(patch)` update values; touched fields are re-validated immediately.
- `blur(name)` marks the field touched, validates it, and notifies; `touch(name)` marks it touched without validating.
- `validate(name?)` validates one field or all fields, notifies, and returns whether the form is error-free.
- `submit()` validates all fields, marks `submitted`, blocks when errors exist, sets `submitting` while awaiting `onSubmit(values)`, and resolves to `true` on success. A second `submit()` while one is running resolves to `false`.
- `reset(next?)` restores the initial values (or `next`), clearing errors, touched, and submit flags.
- `subscribe(listener)` returns an idempotent unsubscribe.

## Behavior

`dirty` is a shallow comparison of current values against initial values. Snapshots are shallow copies so listeners cannot mutate store internals.

## Failure modes

- Non-object `initial`/`patch`, non-array validator lists, non-function validators, `onSubmit`, or listeners throw `TypeError`.
- A validator returning a non-string truthy value throws `TypeError` from `validate`/`blur`/`submit`.
- A rejected `onSubmit` clears `submitting`, notifies, and rethrows to the caller.

## Capabilities

Offline, no network, in-memory only, safe to call concurrently, no admin.
