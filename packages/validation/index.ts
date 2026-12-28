export type Rule = (value: unknown, values?: Record<string, unknown>) => string | null;

export interface FieldValidationResult {
  valid: boolean;
  errors: Partial<Record<string, string>>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function required(message = "This field is required"): Rule {
  return (value) => {
    if (value === null || value === undefined) return message;
    if (typeof value === "string" && value.trim() === "") return message;
    if (Array.isArray(value) && value.length === 0) return message;
    return null;
  };
}

export function minLength(min: number, message?: string): Rule {
  if (!Number.isInteger(min) || min < 0) {
    throw new RangeError("validation: minLength requires a non-negative integer");
  }
  const fallback = message ?? `Must be at least ${min} characters`;
  return (value) => {
    if (typeof value !== "string") return fallback;
    return Array.from(value).length < min ? fallback : null;
  };
}

export function maxLength(max: number, message?: string): Rule {
  if (!Number.isInteger(max) || max < 0) {
    throw new RangeError("validation: maxLength requires a non-negative integer");
  }
  const fallback = message ?? `Must be at most ${max} characters`;
  return (value) => {
    if (typeof value !== "string") return fallback;
    return Array.from(value).length > max ? fallback : null;
  };
}

export function pattern(expression: RegExp, message = "Invalid format"): Rule {
  if (!(expression instanceof RegExp)) {
    throw new TypeError("validation: pattern requires a RegExp");
  }
  return (value) => {
    if (typeof value !== "string") return message;
    return expression.test(value) ? null : message;
  };
}

export function email(message = "Enter a valid email"): Rule {
  const expression = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return (value) => {
    if (typeof value !== "string") return message;
    return expression.test(value.trim()) ? null : message;
  };
}

export function minValue(min: number, message?: string): Rule {
  if (typeof min !== "number" || !Number.isFinite(min)) {
    throw new TypeError("validation: minValue requires a finite number");
  }
  const fallback = message ?? `Must be at least ${min}`;
  return (value) => {
    if (typeof value !== "number" || Number.isNaN(value)) return fallback;
    return value < min ? fallback : null;
  };
}

export function maxValue(max: number, message?: string): Rule {
  if (typeof max !== "number" || !Number.isFinite(max)) {
    throw new TypeError("validation: maxValue requires a finite number");
  }
  const fallback = message ?? `Must be at most ${max}`;
  return (value) => {
    if (typeof value !== "number" || Number.isNaN(value)) return fallback;
    return value > max ? fallback : null;
  };
}

export function oneOf(allowed: readonly unknown[], message = "Choose a valid option"): Rule {
  if (!Array.isArray(allowed) || allowed.length === 0) {
    throw new TypeError("validation: oneOf requires a non-empty array");
  }
  const options = [...allowed];
  return (value) => (options.some((option) => Object.is(option, value)) ? null : message);
}

export function equalsField(field: string, message = "Values do not match"): Rule {
  if (typeof field !== "string" || field.length === 0) {
    throw new TypeError("validation: equalsField requires a non-empty field name");
  }
  return (value, values) => {
    if (!values || !Object.hasOwn(values, field)) return message;
    return Object.is(value, values[field]) ? null : message;
  };
}

export function custom(
  check: (value: unknown, values?: Record<string, unknown>) => boolean | string,
  message = "Invalid value",
): Rule {
  if (typeof check !== "function") {
    throw new TypeError("validation: custom requires a function");
  }
  return (value, values) => {
    const result = check(value, values);
    if (result === true) return null;
    if (typeof result === "string") return result;
    return message;
  };
}

export function validateField(
  value: unknown,
  rules: readonly Rule[],
  values?: Record<string, unknown>,
): string | null {
  if (!Array.isArray(rules)) {
    throw new TypeError("validation: rules must be an array");
  }
  for (const rule of rules) {
    if (typeof rule !== "function") {
      throw new TypeError("validation: each rule must be a function");
    }
    const result = rule(value, values);
    if (result === null || result === undefined) continue;
    if (typeof result !== "string") {
      throw new TypeError("validation: rule must return a string or null");
    }
    if (result.length > 0) return result;
  }
  return null;
}

export function validateFields(
  fields: Record<string, readonly Rule[]>,
  values: Record<string, unknown>,
): FieldValidationResult {
  if (!isRecord(fields)) {
    throw new TypeError("validation: fields must be an object of rule arrays");
  }
  if (!isRecord(values)) {
    throw new TypeError("validation: values must be an object");
  }
  const errors: Partial<Record<string, string>> = {};
  for (const [name, rules] of Object.entries(fields)) {
    const error = validateField(values[name], rules, values);
    if (error !== null) {
      errors[name] = error;
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
