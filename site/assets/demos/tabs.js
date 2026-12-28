const demo = {
  name: "tabs",
  title: "Tabs",
  family: "ui-behavior",
  packageName: "@brickbay/bricks-js-tabs",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Tabs UI in plain pages or framework hooks that need pure selection state, disabled-item skipping, automatic or manual keyboard activation, orientation-aware arrow keys, Home/End, and loop control.",
  description:
    "A pure tabs controller with no DOM: selection state, disabled-item skipping, orientation-aware arrow keys, automatic vs manual activation, Home/End, optional looping, and pure handleKey transitions you can apply to your own markup.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "missing or non-object options, empty or non-string item ids, non-boolean loop, and non-function onChange throw TypeError",
    "duplicate item ids, unknown disabled ids, unknown or disabled explicit selected ids, and unknown activation or orientation values throw RangeError",
    "select returns false for unknown or disabled ids instead of throwing",
    "listener or onChange errors propagate after state changes, with every listener still notified",
  ],
  exports: ["createTabs"],
  api: [
    {
      name: "createTabs",
      kind: "function",
      signature: "createTabs(options: TabsOptions): TabsController",
      description:
        "Validates items, disabled ids, activation, orientation, and loop at creation. selected defaults to the first enabled item.",
    },
    {
      name: "TabsController",
      kind: "interface",
      signature:
        "selected(): string | null\nselect(id: string): boolean\nnextId(current: string): string | null\nprevId(current: string): string | null\nfirstId(): string | null\nlastId(): string | null\nhandleKey(current: string, key: string): TabsKeyResult\nsubscribe(listener: (selected: string | null) => void): () => void",
      description:
        "select returns false for unknown or disabled ids and is a no-op returning true for the current id; handleKey is pure and returns { focus, select }; subscribe returns an idempotent unsubscribe.",
    },
    {
      name: "TabsOptions",
      kind: "interface",
      signature:
        "interface TabsOptions {\n  items: readonly string[]\n  disabled?: readonly string[]\n  selected?: string\n  activation?: TabsActivation\n  orientation?: TabsOrientation\n  loop?: boolean\n  onChange?: (selected: string, previous: string | null) => void\n}",
      description:
        "activation defaults to automatic, orientation to horizontal, loop to true. onChange receives the new and previous selected ids only on actual changes.",
    },
    {
      name: "TabsKeyResult",
      kind: "interface",
      signature: "interface TabsKeyResult { focus: string | null; select: string | null }",
      description:
        "Result of handleKey: focus is the id to move focus to; select is the id to pass to select() (automatic mode moves, or Enter/Space in manual mode).",
    },
    {
      name: "TabsActivation",
      kind: "type",
      signature: 'type TabsActivation = "automatic" | "manual"',
      description: "Arrow/Home/End select immediately in automatic mode; manual mode selects on Enter/Space.",
    },
    {
      name: "TabsOrientation",
      kind: "type",
      signature: 'type TabsOrientation = "horizontal" | "vertical"',
      description: "Horizontal uses ArrowRight/ArrowLeft; vertical uses ArrowDown/ArrowUp.",
    },
  ],
  examples: [
    {
      title: "Controller with disabled tabs and keyboard transitions",
      language: "ts",
      code: `import { createTabs } from "@brickbay/bricks-js-tabs";

const tabs = createTabs({
  items: ["account", "billing", "security"],
  disabled: ["security"],
  onChange: (selected, previous) => render(selected, previous),
});

const off = tabs.subscribe((selected) => paintPanels(selected));
tabs.select("billing");
tabs.handleKey("billing", "ArrowRight"); // { focus: "account", select: "account" }
off();`,
    },
    {
      title: "Manual activation in a vertical tab list",
      language: "ts",
      code: `import { createTabs } from "@brickbay/bricks-js-tabs";

const tabs = createTabs({
  items: ["general", "billing", "security"],
  activation: "manual",
  orientation: "vertical",
  loop: false,
});

tabs.handleKey("general", "ArrowDown"); // { focus: "billing", select: null }
tabs.handleKey("billing", "Enter");     // { focus: null, select: "billing" }
tabs.select("billing");`,
    },
  ],
  mount(root, { module }) {
    const { createTabs } = module;
    const items = ["account", "billing", "security"];
    let controller = null;
    let focused = null;
    let lastKeyResult = null;
    let off = null;

    root.innerHTML = `
      <div class="site-controls" style="padding:0;">
        <label class="site-control site-control-check">
          <input type="checkbox" data-config="disabled" checked>
          <span class="site-control-label">disabled: ["security"]</span>
        </label>
        <div class="site-control">
          <label class="site-control-label" for="tabs-activation">activation</label>
          <select class="site-input" id="tabs-activation" data-config="activation">
            <option value="automatic">automatic</option>
            <option value="manual">manual</option>
          </select>
        </div>
        <div class="site-control">
          <label class="site-control-label" for="tabs-orientation">orientation</label>
          <select class="site-input" id="tabs-orientation" data-config="orientation">
            <option value="horizontal">horizontal</option>
            <option value="vertical">vertical</option>
          </select>
        </div>
        <label class="site-control site-control-check">
          <input type="checkbox" data-config="loop" checked>
          <span class="site-control-label">loop (default true)</span>
        </label>
      </div>
      <div class="site-demo-stage">
        <div data-tabs-stage></div>
        <div class="site-tab-panel" data-tab-panel></div>
      </div>
      <div class="site-action-row">
        <span class="site-demo-label" style="margin:0;">Simulated keys:</span>
        <button type="button" class="site-kbd-btn" data-key="ArrowRight">ArrowRight</button>
        <button type="button" class="site-kbd-btn" data-key="ArrowLeft">ArrowLeft</button>
        <button type="button" class="site-kbd-btn" data-key="ArrowDown">ArrowDown</button>
        <button type="button" class="site-kbd-btn" data-key="ArrowUp">ArrowUp</button>
        <button type="button" class="site-kbd-btn" data-key="Home">Home</button>
        <button type="button" class="site-kbd-btn" data-key="End">End</button>
        <button type="button" class="site-kbd-btn" data-key="Enter">Enter</button>
        <button type="button" class="site-kbd-btn" data-key="Space">Space</button>
        <button type="button" class="site-kbd-btn" data-key="Escape">Escape</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Controller state</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Selection / key log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const stage = root.querySelector("[data-tabs-stage]");
    const panel = root.querySelector("[data-tab-panel]");
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const config = {
      disabled: root.querySelector('[data-config="disabled"]'),
      activation: root.querySelector('[data-config="activation"]'),
      orientation: root.querySelector('[data-config="orientation"]'),
      loop: root.querySelector('[data-config="loop"]'),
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
    const disabledIds = () => (config.disabled.checked ? ["security"] : []);
    const isDisabled = (id) => disabledIds().includes(id);

    const renderTabs = () => {
      const selected = controller.selected();
      const orientation = config.orientation.value;
      stage.innerHTML = `<div class="site-tabs-list" role="tablist" aria-orientation="${orientation}" data-orientation="${orientation}">
        ${items
          .map(
            (id) => `<button type="button" class="site-tab" role="tab" data-tab="${id}"
              aria-selected="${selected === id}"
              aria-controls="tabs-panel-${id}"
              data-focused="${focused === id}"
              tabindex="${focused === id ? "0" : "-1"}"
              ${isDisabled(id) ? "disabled" : ""}>${id}${isDisabled(id) ? " (disabled)" : ""}</button>`,
          )
          .join("")}
      </div>`;
      for (const button of stage.querySelectorAll("[data-tab]")) {
        button.addEventListener("click", () => selectTab(button.dataset.tab));
      }
      panel.id = `tabs-panel-${selected ?? "none"}`;
      panel.textContent = selected
        ? `Panel for "${selected}" — focused tab: ${focused ?? "none"}`
        : "No selectable tabs (every item is disabled).";
      panel.hidden = selected === null;
    };

    const refresh = () => {
      renderTabs();
      const selected = controller ? controller.selected() : null;
      show({
        selected,
        focused,
        disabled: disabledIds(),
        activation: config.activation.value,
        orientation: config.orientation.value,
        loop: config.loop.checked,
        neighbors: selected
          ? {
              next: controller.nextId(selected),
              prev: controller.prevId(selected),
              first: controller.firstId(),
              last: controller.lastId(),
            }
          : null,
        lastKeyResult,
      });
    };

    const selectTab = (id) => {
      try {
        const changed = controller.select(id);
        focused = id;
        log(`select("${id}") -> ${changed}`);
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    };

    const pressKey = (key) => {
      try {
        const current = focused ?? controller.selected() ?? controller.firstId();
        if (current === null) {
          log("no enabled tab to start from", "muted");
          return;
        }
        const result = controller.handleKey(current, key);
        lastKeyResult = { current, key, result };
        log(`handleKey("${current}", "${key}") -> ${JSON.stringify(result)}`);
        if (result.select !== null) {
          const changed = controller.select(result.select);
          log(`select(${JSON.stringify(result.select)}) -> ${changed}`);
        }
        if (result.focus !== null) {
          focused = result.focus;
          log(`focus -> "${focused}"`);
        }
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    };

    const build = () => {
      if (off) off();
      const gen = { current: true };
      controller = createTabs({
        items,
        disabled: disabledIds(),
        activation: config.activation.value,
        orientation: config.orientation.value,
        loop: config.loop.checked,
        onChange: (selected, previous) => {
          if (!gen.current) return;
          log(`onChange("${selected}", previous=${JSON.stringify(previous)})`);
        },
      });
      focused = controller.selected();
      off = controller.subscribe((selected) => {
        if (!gen.current) return;
        log(`subscriber: selected -> ${JSON.stringify(selected)}`);
      });
      refresh();
    };

    for (const key of ["disabled", "activation", "orientation", "loop"]) {
      config[key].addEventListener("change", () => {
        try {
          log(`config changed: disabled=${JSON.stringify(disabledIds())}, activation=${config.activation.value}, orientation=${config.orientation.value}, loop=${config.loop.checked}`, "muted");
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
      log("controller ready — click a tab or use the simulated keys", "muted");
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
