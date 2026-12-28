const demo = {
  name: "accordion",
  title: "Accordion",
  family: "ui-behavior",
  packageName: "@brickbay/bricks-js-accordion",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Accordion and disclosure UIs in plain pages or framework hooks that need single or multiple open panels, optional collapse locking, pure keyboard navigation, and snapshot-safe subscriptions.",
  description:
    "A pure accordion controller: single or multiple open panels, optional collapse locking, pure keyboard navigation helpers (ArrowDown/ArrowUp/Home/End), onChange snapshots, and snapshot-safe subscriptions — no DOM required.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "missing or non-object options, empty or non-string item ids, non-array open, non-boolean multiple/collapsible, and non-function callbacks throw TypeError",
    "duplicate item ids or open ids, unknown open ids, and more than one initial open item in single mode throw RangeError",
    "toggle and setOpen throw RangeError for unknown ids; isOpen returns false for unknown ids",
    "listener or onChange errors propagate after state changes, with every callback still invoked",
  ],
  exports: ["createAccordion"],
  api: [
    {
      name: "createAccordion",
      kind: "function",
      signature: "createAccordion(options: AccordionOptions): AccordionController",
      description:
        "Validates items, initial open ids, multiple/collapsible, and onChange at creation. open defaults to []; collapsible defaults to true and multiple to false.",
    },
    {
      name: "AccordionController",
      kind: "interface",
      signature:
        "open(): readonly string[]\nisOpen(id: string): boolean\ntoggle(id: string): boolean\nsetOpen(id: string, open: boolean): void\nnextId(current: string): string | null\nprevId(current: string): string | null\nfirstId(): string | null\nlastId(): string | null\nhandleKey(current: string, key: string): string | null\nsubscribe(listener: (open: readonly string[]) => void): () => void",
      description:
        "open returns a snapshot copy in open order; toggle/setOpen throw RangeError for unknown ids; handleKey maps ArrowDown/ArrowUp/Home/End to a focus id and returns null for other keys without changing open state.",
    },
    {
      name: "AccordionOptions",
      kind: "interface",
      signature:
        "interface AccordionOptions {\n  items: readonly string[]\n  open?: readonly string[]\n  multiple?: boolean\n  collapsible?: boolean\n  onChange?: (open: readonly string[]) => void\n}",
      description:
        "multiple defaults to false (single open panel); collapsible defaults to true (set false to lock the last open panel); onChange fires only when the open set changes.",
    },
  ],
  examples: [
    {
      title: "Track open panels and keyboard focus",
      language: "ts",
      code: `import { createAccordion } from "@brickbay/bricks-js-accordion";

const accordion = createAccordion({
  items: ["shipping", "returns", "warranty"],
  open: ["shipping"],
  multiple: false,
  collapsible: true,
  onChange: (open) => renderPanels(open),
});

const off = accordion.subscribe((open) => paint(open));
accordion.toggle("returns"); // ["returns"]
accordion.handleKey("returns", "ArrowDown"); // "warranty"
accordion.setOpen("warranty", true); // ["warranty"]
off();`,
    },
    {
      title: "Multiple panels with collapse locking off",
      language: "ts",
      code: `import { createAccordion } from "@brickbay/bricks-js-accordion";

const accordion = createAccordion({
  items: ["billing", "shipping", "returns"],
  multiple: true,
  collapsible: false,
});

accordion.toggle("billing"); // true — open: ["billing"]
accordion.toggle("shipping"); // true — open: ["billing", "shipping"]
accordion.setOpen("billing", false); // still allowed while another panel is open
accordion.toggle("shipping"); // false — last open panel cannot collapse`,
    },
  ],
  mount(root, { module }) {
    const { createAccordion } = module;
    const items = ["shipping", "returns", "warranty"];
    const panelText = {
      shipping: "Orders ship in 2–4 business days.",
      returns: "Returns are accepted within 30 days.",
      warranty: "Every brick carries a 12-month warranty.",
    };
    let controller = null;
    let focused = null;
    let lastResult = null;
    let off = null;

    root.innerHTML = `
      <div class="site-controls" style="padding:0;">
        <label class="site-control site-control-check">
          <input type="checkbox" data-config="multiple">
          <span class="site-control-label">multiple (default false)</span>
        </label>
        <label class="site-control site-control-check">
          <input type="checkbox" data-config="collapsible" checked>
          <span class="site-control-label">collapsible (default true)</span>
        </label>
        <div class="site-control">
          <label class="site-control-label" for="acc-initial">open initially</label>
          <select class="site-input" id="acc-initial" data-config="initial">
            <option value="">[] (none)</option>
            <option value="shipping" selected>["shipping"]</option>
            <option value="returns">["returns"]</option>
            <option value="warranty">["warranty"]</option>
          </select>
        </div>
      </div>
      <div class="site-demo-stage">
        <div class="site-accordion" data-accordion></div>
      </div>
      <div class="site-action-row">
        <span class="site-demo-label" style="margin:0;">Simulated keys:</span>
        <button type="button" class="site-kbd-btn" data-key="ArrowDown">ArrowDown</button>
        <button type="button" class="site-kbd-btn" data-key="ArrowUp">ArrowUp</button>
        <button type="button" class="site-kbd-btn" data-key="Home">Home</button>
        <button type="button" class="site-kbd-btn" data-key="End">End</button>
        <button type="button" class="site-kbd-btn" data-key="Enter">Enter</button>
        <button type="button" class="site-kbd-btn" data-key="Space">Space</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Controller state</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">State / key log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const accordionEl = root.querySelector("[data-accordion]");
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const config = {
      multiple: root.querySelector('[data-config="multiple"]'),
      collapsible: root.querySelector('[data-config="collapsible"]'),
      initial: root.querySelector('[data-config="initial"]'),
    };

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
    const initialOpen = () =>
      config.initial.value === "" ? [] : [config.initial.value];

    const renderAccordion = () => {
      const open = controller.open();
      accordionEl.innerHTML = items
        .map((id) => {
          const expanded = open.includes(id);
          return `<div class="site-accordion-item">
            <button type="button" class="site-accordion-trigger" data-acc-trigger="${id}"
              aria-expanded="${expanded}" aria-controls="acc-panel-${id}"
              data-focused="${focused === id}">
              <span>${id}</span>
              <span class="site-accordion-chevron">${expanded ? "open ▾" : "closed ▸"}</span>
            </button>
            <div class="site-accordion-panel" id="acc-panel-${id}" ${expanded ? "" : "hidden"}>${panelText[id]}</div>
          </div>`;
        })
        .join("");
      for (const trigger of accordionEl.querySelectorAll("[data-acc-trigger]")) {
        trigger.addEventListener("click", () => toggleItem(trigger.dataset.accTrigger));
      }
    };

    const refresh = () => {
      renderAccordion();
      show({
        open: controller ? controller.open() : [],
        focused,
        multiple: config.multiple.checked,
        collapsible: config.collapsible.checked,
        initialOpen: initialOpen(),
        lastResult,
      });
    };

    const toggleItem = (id) => {
      try {
        focused = id;
        const result = controller.toggle(id);
        log(`toggle("${id}") -> ${result} · open=${JSON.stringify(controller.open())}`);
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    };

    const pressKey = (key) => {
      try {
        const current = focused ?? controller.firstId();
        if (current === null) return;
        const result = controller.handleKey(current, key);
        lastResult = { current, key, result };
        log(`handleKey("${current}", "${key}") -> ${JSON.stringify(result)}`);
        if (result !== null) {
          focused = result;
          log(`focus -> "${focused}"`);
        } else if (key === "Enter" || key === "Space" || key === " ") {
          log(`app: ${key} activates the focused header -> toggle("${current}")`);
          const toggled = controller.toggle(current);
          log(`toggle("${current}") -> ${toggled} · open=${JSON.stringify(controller.open())}`);
        }
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    };

    const build = () => {
      if (off) off();
      controller = createAccordion({
        items,
        open: initialOpen(),
        multiple: config.multiple.checked,
        collapsible: config.collapsible.checked,
        onChange: (open) => log(`onChange(${JSON.stringify(open)})`),
      });
      const open = controller.open();
      focused = open[0] ?? controller.firstId();
      off = controller.subscribe((nextOpen) => {
        log(`subscriber: open -> ${JSON.stringify(nextOpen)}`);
      });
      refresh();
    };

    for (const key of ["multiple", "collapsible", "initial"]) {
      config[key].addEventListener("change", () => {
        try {
          log(
            `config changed: multiple=${config.multiple.checked}, collapsible=${config.collapsible.checked}, open=${JSON.stringify(initialOpen())}`,
            "muted",
          );
          build();
        } catch (error) {
          show(`${error.name}: ${error.message}`, true);
          log(`${error.name}: ${error.message}`, "error");
        }
      });
    }
    for (const button of root.querySelectorAll("[data-key]")) {
      button.addEventListener("click", () => pressKey(button.dataset.key));
    }

    try {
      build();
      log("controller ready — click a header or use the simulated keys", "muted");
    } catch (error) {
      show(`${error.name}: ${error.message}`, true);
      log(`${error.name}: ${error.message}`, "error");
    }
    return () => {
      if (off) off();
    };
  },
};

export default demo;
