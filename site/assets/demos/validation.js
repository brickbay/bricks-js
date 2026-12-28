const demo = {
  name: "validation",
  title: "Validation",
  family: "forms",
  packageName: "@brickbay/bricks-js-validation",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Browser forms that need reusable validation rules and field-level error messages without a form library.",
  description:
    "Reusable rule factories plus field and object validators. Each rule returns the first error string or null, and validateFields reports only failing fields with valid: true/false.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "invalid rule configuration throws TypeError or RangeError at construction",
    "non-array rules, non-function rules, or rules returning non-string errors throw TypeError",
    "fields or values that are not plain record objects throw TypeError",
  ],
  exports: [
    "required",
    "minLength",
    "maxLength",
    "pattern",
    "email",
    "minValue",
    "maxValue",
    "oneOf",
    "equalsField",
    "custom",
    "validateField",
    "validateFields",
  ],
  api: [
    {
      name: "required",
      kind: "function",
      signature: 'required(message = "This field is required"): Rule',
      description: "Fails for null, undefined, blank strings, and empty arrays.",
    },
    {
      name: "minLength",
      kind: "function",
      signature: "minLength(min: number, message?: string): Rule",
      description: "Requires a string with at least min Unicode code points; throws RangeError for a negative or non-integer min.",
    },
    {
      name: "maxLength",
      kind: "function",
      signature: "maxLength(max: number, message?: string): Rule",
      description: "Requires a string with at most max Unicode code points; throws RangeError for a negative or non-integer max.",
    },
    {
      name: "pattern",
      kind: "function",
      signature: 'pattern(expression: RegExp, message = "Invalid format"): Rule',
      description: "Tests a string against a RegExp; throws TypeError when expression is not a RegExp.",
    },
    {
      name: "email",
      kind: "function",
      signature: 'email(message = "Enter a valid email"): Rule',
      description: "Checks a trimmed string against a simple local@domain.tld shape.",
    },
    {
      name: "minValue",
      kind: "function",
      signature: "minValue(min: number, message?: string): Rule",
      description: "Requires a finite number greater than or equal to min; throws TypeError for a non-finite bound.",
    },
    {
      name: "maxValue",
      kind: "function",
      signature: "maxValue(max: number, message?: string): Rule",
      description: "Requires a finite number less than or equal to max; throws TypeError for a non-finite bound.",
    },
    {
      name: "oneOf",
      kind: "function",
      signature: 'oneOf(allowed: readonly unknown[], message = "Choose a valid option"): Rule',
      description: "Requires the value to equal one of the allowed values with Object.is; throws TypeError for an empty array.",
    },
    {
      name: "equalsField",
      kind: "function",
      signature: 'equalsField(field: string, message = "Values do not match"): Rule',
      description: "Compares the value with values[field] for cross-field checks; throws TypeError for an empty field name.",
    },
    {
      name: "custom",
      kind: "function",
      signature:
        'custom(check: (value: unknown, values?: Record<string, unknown>) => boolean | string, message = "Invalid value"): Rule',
      description: "Runs a custom checker: true passes, a string becomes the error, false uses message; throws TypeError for a non-function.",
    },
    {
      name: "validateField",
      kind: "function",
      signature:
        "validateField(value: unknown, rules: readonly Rule[], values?: Record<string, unknown>): string | null",
      description: "Runs rules in order and returns the first non-empty error string, or null when valid.",
    },
    {
      name: "validateFields",
      kind: "function",
      signature:
        "validateFields(fields: Record<string, readonly Rule[]>, values: Record<string, unknown>): FieldValidationResult",
      description: "Validates each named field and returns { valid, errors } with only failing fields present.",
    },
    {
      name: "Rule",
      kind: "type",
      signature:
        "type Rule = (value: unknown, values?: Record<string, unknown>) => string | null",
      description: "Rule function signature shared by every factory and accepted by validateField/validateFields.",
    },
    {
      name: "FieldValidationResult",
      kind: "interface",
      signature:
        "interface FieldValidationResult { valid: boolean; errors: Partial<Record<string, string>> }",
      description: "Result returned by validateFields.",
    },
  ],
  examples: [
    {
      title: "Validate a small signup form",
      language: "ts",
      code: `import {
  email,
  equalsField,
  minLength,
  required,
  validateFields,
} from "@brickbay/bricks-js-validation";

const result = validateFields(
  {
    email: [required("Email required"), email()],
    password: [required("Password required"), minLength(8, "Too short")],
    confirm: [equalsField("password")],
  },
  { email: "a@b.com", password: "a-very-long-password", confirm: "a-very-long-password" },
);
// { valid: true, errors: {} }`,
    },
    {
      title: "Single value with a custom rule",
      language: "ts",
      code: `import { custom, oneOf, validateField } from "@brickbay/bricks-js-validation";

const rules = [
  oneOf(["red", "green", "blue"]),
  custom((value) => value !== "blue" || "blue is reserved"),
];

validateField("blue", rules); // "blue is reserved"
validateField("red", rules);  // null`,
    },
  ],
  mount(root, { module }) {
    const {
      required,
      minLength,
      maxLength,
      pattern,
      email,
      minValue,
      maxValue,
      oneOf,
      equalsField,
      custom,
      validateFields,
    } = module;

    root.innerHTML = `
      <div class="site-controls">
        <div class="site-control">
          <label class="site-control-label" for="val-rule">Rule</label>
          <select class="site-input" id="val-rule" data-rule>
            <option value="required">required()</option>
            <option value="email">email()</option>
            <option value="minLength">minLength(n)</option>
            <option value="maxLength">maxLength(n)</option>
            <option value="pattern">pattern(regex)</option>
            <option value="minValue">minValue(n)</option>
            <option value="maxValue">maxValue(n)</option>
            <option value="oneOf">oneOf(list)</option>
            <option value="equalsField">equalsField("other")</option>
            <option value="custom">custom(fn)</option>
          </select>
        </div>
        <div class="site-control">
          <label class="site-control-label" for="val-value">Value under test</label>
          <input class="site-input" id="val-value" data-value value="" placeholder="type a value…" autocomplete="off">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="val-other">values.other (equalsField)</label>
          <input class="site-input" id="val-other" data-other value="" placeholder="matching value" autocomplete="off">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="val-num" data-num-label>Number param</label>
          <input class="site-input" id="val-num" type="number" data-num value="3">
        </div>
        <div class="site-control site-control-wide">
          <label class="site-control-label" for="val-text" data-text-label>Text param</label>
          <input class="site-input" id="val-text" data-text value="^[A-Z]{3}-\\d{3}$" autocomplete="off" spellcheck="false">
        </div>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Live validation result</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Notes</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const ruleEl = root.querySelector("[data-rule]");
    const valueEl = root.querySelector("[data-value]");
    const otherEl = root.querySelector("[data-other]");
    const numEl = root.querySelector("[data-num]");
    const textEl = root.querySelector("[data-text]");
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const numLabel = root.querySelector("[data-num-label]");
    const textLabel = root.querySelector("[data-text-label]");
    let calls = 0;

    const show = (value, isError = false) => {
      readoutEl.classList.toggle("is-error", isError);
      readoutEl.textContent =
        typeof value === "string" ? value : JSON.stringify(value, null, 2);
    };
    const log = (message, tone = "") => {
      const item = document.createElement("li");
      item.textContent = message;
      if (tone) item.className = `is-${tone}`;
      logEl.append(item);
      logEl.scrollTop = logEl.scrollHeight;
    };

    const PARAMS = {
      required: { num: "", text: "" },
      email: { num: "", text: "" },
      minLength: { num: "min code points", text: "" },
      maxLength: { num: "max code points", text: "" },
      pattern: { num: "", text: "RegExp source" },
      minValue: { num: "minimum", text: "" },
      maxValue: { num: "maximum", text: "" },
      oneOf: { num: "", text: "comma-separated allowed values" },
      equalsField: { num: "", text: "" },
      custom: { num: "", text: "forbidden value" },
    };

    const defaultsFor = {
      minLength: { num: "3" },
      maxLength: { num: "8" },
      pattern: { text: "^[A-Z]{3}-\\d{3}$" },
      minValue: { num: "10" },
      maxValue: { num: "20" },
      oneOf: { text: "red, green, blue" },
      custom: { text: "admin" },
    };

    const updateParamLabels = () => {
      const params = PARAMS[ruleEl.value] ?? { num: "", text: "" };
      numLabel.textContent = params.num ? `Number param (${params.num})` : "Number param (unused)";
      textLabel.textContent = params.text ? `Text param (${params.text})` : "Text param (unused)";
      numEl.disabled = !params.num;
      textEl.disabled = !params.text;
    };

    const buildRule = () => {
      const name = ruleEl.value;
      const num = numEl.value === "" ? NaN : Number(numEl.value);
      const text = textEl.value;
      switch (name) {
        case "required":
          return required();
        case "email":
          return email();
        case "minLength":
          return minLength(num);
        case "maxLength":
          return maxLength(num);
        case "pattern":
          return pattern(new RegExp(text));
        case "custom":
          return custom((value) =>
            String(value) === text ? `Cannot be "${text}"` : true,
          );
        case "minValue":
          return minValue(num);
        case "maxValue":
          return maxValue(num);
        case "oneOf":
          return oneOf(
            text
              .split(",")
              .map((entry) => entry.trim())
              .filter((entry) => entry.length > 0),
          );
        case "equalsField":
          return equalsField("other");
        default:
          throw new Error(`unknown rule "${name}"`);
      }
    };

    const evaluate = () => {
      calls += 1;
      const name = ruleEl.value;
      const numeric = (name === "minValue" || name === "maxValue") &&
        valueEl.value.trim() !== "" &&
        !Number.isNaN(Number(valueEl.value));
      const value = numeric ? Number(valueEl.value) : valueEl.value;
      const values = { field: value, other: otherEl.value };
      try {
        const rule = buildRule();
        const error = module.validateField(value, [rule], values);
        const result = validateFields({ field: [rule] }, values);
        show({
          rule: name,
          value,
          values,
          error,
          valid: error === null,
          validateFields: result,
        });
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`rule configuration threw ${error.name}: ${error.message}`, "error");
      }
    };

    const onRuleChange = () => {
      const preset = defaultsFor[ruleEl.value];
      if (preset) {
        if (preset.num !== undefined) numEl.value = preset.num;
        if (preset.text !== undefined) textEl.value = preset.text;
      }
      updateParamLabels();
      evaluate();
    };

    ruleEl.addEventListener("change", onRuleChange);
    for (const input of [valueEl, otherEl, numEl, textEl]) {
      input.addEventListener("input", evaluate);
    }

    log("pick a rule, type a value, and watch validateField/validateFields run live", "muted");
    log("try: minLength with an empty value, or pattern with an invalid RegExp", "muted");
    updateParamLabels();
    evaluate();
    return () => {
      void calls;
    };
  },
};

export default demo;
