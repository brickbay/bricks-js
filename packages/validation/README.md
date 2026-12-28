# validation

Reusable validation rules and object/field validators for browser forms. No DOM dependency.

## Usage

```ts
import { email, equalsField, minLength, required, validateFields } from "@brickbay/bricks-js-validation";

const result = validateFields(
  {
    email: [required("Email required"), email()],
    password: [required("Password required"), minLength(8, "Too short")],
    confirm: [equalsField("password")],
  },
  { email: "a@b.com", password: "longenough", confirm: "longenough" },
);
// { valid: true, errors: {} }
```

## Rules

`required`, `minLength`, `maxLength`, `pattern`, `email`, `minValue`, `maxValue`, `oneOf`, `equalsField`, `custom`.

- Each rule returns the first error string or `null`; `validateField(value, rules, values)` runs rules in order and returns the first non-empty error.
- `equalsField` and `custom` receive the whole `values` object for cross-field checks.
- String length counts Unicode code points (`Array.from`), not UTF-16 units.
- `validateFields(fields, values)` validates each named field and returns `{ valid, errors }` with only failing fields present.

## Failure modes

- Invalid factory configuration (negative length, non-RegExp pattern, non-finite bounds, empty `oneOf`, empty field name, non-function checker) throws `TypeError` or `RangeError` at construction.
- Non-array rules, non-function rules, or a rule returning a non-string/non-null value throws `TypeError`.
- `fields` or `values` that are not plain objects throw `TypeError`.
