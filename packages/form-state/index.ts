export type FormValues = Record<string, unknown>;
export type FormErrors<V extends FormValues> = Partial<Record<keyof V & string, string>>;
export type FormTouched<V extends FormValues> = Partial<Record<keyof V & string, boolean>>;

export type FieldValidator<V extends FormValues, K extends keyof V & string = keyof V & string> = (
  value: V[K],
  values: V,
) => string | null | undefined;

export type FieldValidators<V extends FormValues> = Partial<
  Record<keyof V & string, FieldValidator<V>[]>
>;

export interface FormOptions<V extends FormValues> {
  initial: V;
  validators?: FieldValidators<V>;
  onSubmit?: (values: V) => void | Promise<void>;
}

export interface FormSnapshot<V extends FormValues> {
  values: V;
  errors: FormErrors<V>;
  touched: FormTouched<V>;
  dirty: boolean;
  submitting: boolean;
  submitted: boolean;
}

export interface Form<V extends FormValues> {
  get(): FormSnapshot<V>;
  setValue<K extends keyof V & string>(name: K, value: V[K]): void;
  setValues(patch: Partial<V>): void;
  blur(name: keyof V & string): void;
  touch(name: keyof V & string): void;
  validate(name?: keyof V & string): boolean;
  submit(): Promise<boolean>;
  reset(next?: V): void;
  subscribe(listener: (snapshot: FormSnapshot<V>) => void): () => void;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function shallowEqual(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    if (!Object.is(a[key], b[key])) return false;
  }
  return true;
}

export function createForm<V extends FormValues>(options: FormOptions<V>): Form<V> {
  if (!isPlainObject(options) || !isPlainObject(options.initial)) {
    throw new TypeError("form-state: options.initial must be an object");
  }
  if (options.validators !== undefined && !isPlainObject(options.validators)) {
    throw new TypeError("form-state: validators must be an object of field validator arrays");
  }
  if (options.onSubmit !== undefined && typeof options.onSubmit !== "function") {
    throw new TypeError("form-state: onSubmit must be a function when provided");
  }
  const validators: FieldValidators<V> = options.validators ?? {};
  for (const [field, rules] of Object.entries(validators)) {
    if (!Array.isArray(rules) || rules.some((rule) => typeof rule !== "function")) {
      throw new TypeError(`form-state: validators.${field} must be an array of functions`);
    }
  }
  const initial: V = { ...options.initial };
  const onSubmit = options.onSubmit;

  let values: V = { ...initial };
  let errors: FormErrors<V> = {};
  let touched: FormTouched<V> = {};
  let submitting = false;
  let submitted = false;
  const listeners = new Set<(snapshot: FormSnapshot<V>) => void>();

  function snapshot(): FormSnapshot<V> {
    return {
      values: { ...values },
      errors: { ...errors },
      touched: { ...touched },
      dirty: !shallowEqual(values, initial),
      submitting,
      submitted,
    };
  }

  function notify(): void {
    const current = snapshot();
    for (const listener of Array.from(listeners)) listener(current);
  }

  function runValidators(field: keyof V & string): string | undefined {
    const rules = validators[field];
    if (!rules) return undefined;
    for (const rule of rules) {
      const result = rule(values[field] as V[keyof V & string], values);
      if (result === null || result === undefined || result === "") continue;
      if (typeof result !== "string") {
        throw new TypeError("form-state: validator must return a string, null, or undefined");
      }
      return result;
    }
    return undefined;
  }

  function validateField(field: keyof V & string): void {
    const error = runValidators(field);
    if (error === undefined) {
      delete errors[field];
    } else {
      errors[field] = error;
    }
  }

  function computeAllErrors(): FormErrors<V> {
    const next: FormErrors<V> = {};
    for (const field of Object.keys(validators) as Array<keyof V & string>) {
      const error = runValidators(field);
      if (error !== undefined) next[field] = error;
    }
    errors = next;
    return next;
  }

  function assertField(field: unknown): asserts field is keyof V & string {
    if (typeof field !== "string" || field.length === 0) {
      throw new TypeError("form-state: field name must be a non-empty string");
    }
  }

  return {
    get: snapshot,
    setValue<K extends keyof V & string>(name: K, value: V[K]): void {
      assertField(name);
      values = { ...values, [name]: value };
      if (touched[name]) validateField(name);
      notify();
    },
    setValues(patch: Partial<V>): void {
      if (!isPlainObject(patch)) {
        throw new TypeError("form-state: patch must be an object");
      }
      values = { ...values, ...(patch as V) };
      for (const field of Object.keys(touched)) {
        if (touched[field as keyof V & string]) validateField(field as keyof V & string);
      }
      notify();
    },
    touch(name: keyof V & string): void {
      assertField(name);
      touched = { ...touched, [name]: true };
      notify();
    },
    blur(name: keyof V & string): void {
      assertField(name);
      touched = { ...touched, [name]: true };
      validateField(name);
      notify();
    },
    validate(name?: keyof V & string): boolean {
      if (name === undefined) {
        computeAllErrors();
      } else {
        assertField(name);
        validateField(name);
      }
      notify();
      return Object.keys(errors).length === 0;
    },
    async submit(): Promise<boolean> {
      if (submitting) return false;
      submitted = true;
      const clean = Object.keys(computeAllErrors()).length === 0;
      if (!clean) {
        notify();
        return false;
      }
      if (!onSubmit) {
        notify();
        return true;
      }
      submitting = true;
      notify();
      try {
        await onSubmit({ ...values });
        return true;
      } finally {
        submitting = false;
        notify();
      }
    },
    reset(next?: V): void {
      if (next !== undefined && !isPlainObject(next)) {
        throw new TypeError("form-state: reset values must be an object");
      }
      values = next ? { ...next } : { ...initial };
      errors = {};
      touched = {};
      submitting = false;
      submitted = false;
      notify();
    },
    subscribe(listener: (snapshot: FormSnapshot<V>) => void): () => void {
      if (typeof listener !== "function") {
        throw new TypeError("form-state: listener must be a function");
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
