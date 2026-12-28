const demo = {
  name: "form-state",
  title: "Form state",
  family: "forms",
  packageName: "@brickbay/bricks-js-form-state",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Forms that need field state (values, touched, errors, dirty) and submit orchestration, with validator functions supplied by the app.",
  description:
    "A form state machine: bind inputs to setValue and blur, read values/touched/errors/dirty from a snapshot, validate fields or the whole form, and orchestrate async submit with submitting and submitted flags.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "non-object initial or patch, non-array validators, non-function callbacks throw TypeError",
    "a validator returning a non-string truthy value throws TypeError",
    "a rejected onSubmit clears submitting and rethrows",
  ],
  exports: ["createForm"],
  api: [
    {
      name: "createForm",
      kind: "function",
      signature: "createForm<V extends FormValues>(options: FormOptions<V>): Form<V>",
      description: "Creates a form controller from initial values, optional per-field validator arrays, and an optional onSubmit handler.",
    },
    {
      name: "Form",
      kind: "interface",
      signature:
        "get(): FormSnapshot<V>\nsetValue<K>(name: K, value: V[K]): void\nsetValues(patch: Partial<V>): void\nblur(name): void\ntouch(name): void\nvalidate(name?): boolean\nsubmit(): Promise<boolean>\nreset(next?: V): void\nsubscribe(listener): () => void",
      description:
        "setValue/setValues update values and re-validate touched fields; blur touches and validates; validate returns whether the form is error-free; submit resolves true on success and false when blocked or already submitting.",
    },
    {
      name: "FormSnapshot",
      kind: "interface",
      signature:
        "interface FormSnapshot<V> { values: V; errors: FormErrors<V>; touched: FormTouched<V>; dirty: boolean; submitting: boolean; submitted: boolean }",
      description: "Shallow-copy snapshot returned by get() and passed to subscribe listeners.",
    },
    {
      name: "FormOptions",
      kind: "interface",
      signature:
        "interface FormOptions<V> { initial: V; validators?: FieldValidators<V>; onSubmit?: (values: V) => void | Promise<void> }",
      description: "Creation options. onSubmit may be async; submitting is true while it is pending.",
    },
    {
      name: "FieldValidator",
      kind: "type",
      signature: "type FieldValidator<V, K> = (value: V[K], values: V) => string | null | undefined",
      description: "Per-field validator returning the first error message or null/undefined when valid.",
    },
    {
      name: "FieldValidators",
      kind: "type",
      signature: "type FieldValidators<V> = Partial<Record<keyof V & string, FieldValidator<V>[]>>",
      description: "Map of field names to validator arrays.",
    },
    {
      name: "FormValues",
      kind: "type",
      signature: "type FormValues = Record<string, unknown>",
      description: "Generic values record used by form-state generics.",
    },
    {
      name: "FormErrors",
      kind: "type",
      signature: "type FormErrors<V> = Partial<Record<keyof V & string, string>>",
      description: "Map of failing field names to error strings.",
    },
    {
      name: "FormTouched",
      kind: "type",
      signature: "type FormTouched<V> = Partial<Record<keyof V & string, boolean>>",
      description: "Map of field names marked touched or blurred.",
    },
  ],
  examples: [
    {
      title: "Create a form with validators and async submit",
      language: "ts",
      code: `import { createForm } from "@brickbay/bricks-js-form-state";

const form = createForm({
  initial: { email: "" },
  validators: {
    email: [
      (value) => (String(value).trim() ? null : "Email is required"),
      (value) => (String(value).includes("@") ? null : "Enter a valid email"),
    ],
  },
  onSubmit: async (values) => {
    await fetch("/api/users", { method: "POST", body: JSON.stringify(values) });
  },
});

form.subscribe((snapshot) => render(snapshot));
form.setValue("email", "ada@example.com");
form.blur("email");
const ok = await form.submit(); // true`,
    },
    {
      title: "Validate, touch, and reset",
      language: "ts",
      code: `import { createForm } from "@brickbay/bricks-js-form-state";

const form = createForm({
  initial: { name: "", age: "" },
  validators: {
    name: [(value) => (String(value).trim() ? null : "Name is required")],
    age: [(value) => (Number(value) >= 18 ? null : "Must be 18 or older")],
  },
});

form.validate(); // false — computes errors for every field
form.blur("name"); // touched.name = true, validates name
form.reset(); // back to initial values, empty errors/touched`,
    },
  ],
  mount(root, { module }) {
    const { createForm } = module;
    let lastSubmit = null;
    let lastError = null;
    let submitMode = "resolve";

    root.innerHTML = `
      <div class="site-demo-output" style="grid-template-columns: minmax(0,1fr);">
        <div class="site-demo-pane">
          <div class="site-controls" style="padding:0;">
            <div class="site-control">
              <label class="site-control-label" for="fs-name">name</label>
              <input class="site-input" id="fs-name" data-field="name" value="" autocomplete="off">
              <span class="site-demo-label" data-error-for="name" style="margin:0;"></span>
            </div>
            <div class="site-control">
              <label class="site-control-label" for="fs-email">email</label>
              <input class="site-input" id="fs-email" data-field="email" value="" autocomplete="off">
              <span class="site-demo-label" data-error-for="email" style="margin:0;"></span>
            </div>
            <div class="site-control">
              <label class="site-control-label" for="fs-age">age</label>
              <input class="site-input" id="fs-age" data-field="age" value="" inputmode="numeric" autocomplete="off">
              <span class="site-demo-label" data-error-for="age" style="margin:0;"></span>
            </div>
          </div>
        </div>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn" data-action="blur-name">blur("name")</button>
        <button type="button" class="site-btn" data-action="blur-email">blur("email")</button>
        <button type="button" class="site-btn" data-action="blur-age">blur("age")</button>
        <button type="button" class="site-btn" data-action="validate">validate()</button>
        <button type="button" class="site-btn site-btn-primary" data-action="submit">submit()</button>
        <button type="button" class="site-btn" data-action="reset">reset()</button>
        <label class="site-control-label" for="fs-mode" style="margin-left:4px;">onSubmit</label>
        <select class="site-input" id="fs-mode" data-mode style="width:auto;">
          <option value="resolve">resolves</option>
          <option value="reject">rejects</option>
        </select>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">form.get() snapshot</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Lifecycle log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const modeEl = root.querySelector("[data-mode]");
    const inputs = Array.from(root.querySelectorAll("[data-field]"));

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

    const form = createForm({
      initial: { name: "", email: "", age: "" },
      validators: {
        name: [(value) => (String(value).trim() === "" ? "Name is required" : null)],
        email: [
          (value) => (String(value).trim() === "" ? "Email is required" : null),
          (value) => (String(value).includes("@") ? null : "Enter a valid email"),
        ],
        age: [
          (value) => (String(value).trim() === "" ? "Age is required" : null),
          (value) => (Number(value) >= 18 ? null : "Must be 18 or older"),
        ],
      },
      onSubmit: async (values) => {
        log(`onSubmit(${JSON.stringify(values)}) started`);
        await new Promise((resolve) => setTimeout(resolve, 320));
        if (submitMode === "reject") {
          throw new Error("Server rejected the form");
        }
        log("onSubmit resolved");
      },
    });

    const paintErrors = (snapshot) => {
      for (const input of inputs) {
        const field = input.dataset.field;
        const marker = root.querySelector(`[data-error-for="${field}"]`);
        if (!marker) continue;
        const error = snapshot.errors[field];
        const touched = snapshot.touched[field];
        marker.textContent = error ? `⚠ ${error}` : touched ? "✓ touched, valid" : "not touched";
        marker.style.color = error ? "var(--site-danger)" : "var(--site-muted)";
      }
    };

    const refresh = (snapshot = form.get()) => {
      paintErrors(snapshot);
      show(
        {
          ...snapshot,
          onSubmit: submitMode,
          lastSubmit,
          lastError,
        },
        Boolean(lastError),
      );
    };

    const renderSnapshot = () => {
      const snapshot = form.get();
      for (const input of inputs) {
        const field = input.dataset.field;
        if (input.value !== String(snapshot.values[field] ?? "")) {
          input.value = String(snapshot.values[field] ?? "");
        }
      }
      refresh(snapshot);
    };

    const off = form.subscribe((snapshot) => refresh(snapshot));

    for (const input of inputs) {
      input.addEventListener("input", () => {
        try {
          form.setValue(input.dataset.field, input.value);
        } catch (error) {
          show(`${error.name}: ${error.message}`, true);
          log(`${error.name}: ${error.message}`, "error");
        }
      });
    }

    const act = (fn) => {
      try {
        fn();
        renderSnapshot();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    };

    for (const field of ["name", "email", "age"]) {
      root.querySelector(`[data-action="blur-${field}"]`).addEventListener("click", () =>
        act(() => {
          form.blur(field);
          log(`blur("${field}") — touched + validated`);
        }),
      );
    }
    root.querySelector('[data-action="validate"]').addEventListener("click", () =>
      act(() => {
        const valid = form.validate();
        log(`validate() -> ${valid}`);
      }),
    );
    root.querySelector('[data-action="reset"]').addEventListener("click", () =>
      act(() => {
        form.reset();
        lastSubmit = null;
        lastError = null;
        log("reset() — initial values, cleared errors/touched");
      }),
    );
    modeEl.addEventListener("change", () => {
      submitMode = modeEl.value;
      log(`onSubmit mode -> ${submitMode}`, "muted");
      refresh();
    });
    root.querySelector('[data-action="submit"]').addEventListener("click", async () => {
      lastError = null;
      lastSubmit = null;
      try {
        log("submit() called");
        const ok = await form.submit();
        lastSubmit = ok;
        log(`submit() resolved ${ok}`, ok ? "" : "muted");
        refresh();
      } catch (error) {
        lastSubmit = false;
        lastError = `${error.name}: ${error.message}`;
        log(`submit() rejected: ${lastError}`, "error");
        renderSnapshot();
      }
    });

    renderSnapshot();
    log("form ready — type, blur fields, then validate or submit", "muted");
    return () => off();
  },
};

export default demo;
