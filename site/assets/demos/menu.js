const demo = {
  name: "menu",
  title: "Menu",
  family: "ui-behavior",
  packageName: "@brickbay/bricks-js-menu",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Dropdown and popup menus in plain pages or framework hooks that need open state, active-item tracking with disabled skipping, keyboard handling for arrows/Home/End/Enter/Space/Escape/Tab, selection, and loop control.",
  description:
    "A pure menu controller: open state, active-item tracking that skips disabled items, keyboard handling for arrows, Home/End, Enter/Space, Escape, and Tab, selection callbacks, loop control, and snapshot-safe subscriptions.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "missing or non-object options, empty or non-string item ids, non-array disabled, non-boolean loop, and non-function callbacks/listeners throw TypeError",
    "duplicate item ids, unknown or disabled selected ids, and unknown disabled ids throw RangeError",
    "setActive and select return false for unknown or disabled ids; select with no active item returns false",
    "listener, onSelect, and onOpenChange errors propagate after state changes, with remaining callbacks still invoked",
  ],
  exports: ["createMenu"],
  api: [
    {
      name: "createMenu",
      kind: "function",
      signature: "createMenu(options: MenuOptions): MenuController",
      description:
        "Validates items, disabled ids, selected, loop, and callbacks at creation. Initial state is { open: false, active: null }; loop defaults to true.",
    },
    {
      name: "MenuController",
      kind: "interface",
      signature:
        "isOpen(): boolean\nopen(): void\nclose(): void\ntoggle(): void\nactive(): string | null\nsetActive(id: string | null): boolean\nnext(): void\nprev(): void\nfirst(): void\nlast(): void\nselect(id?: string): boolean\nhandleKey(key: string): boolean\nsubscribe(listener: (state: MenuState) => void): () => void",
      description:
        "open sets active to selected or the first enabled item; setActive/select return false for unknown or disabled ids; select calls onSelect then closes; handleKey returns whether the key was handled.",
    },
    {
      name: "MenuOptions",
      kind: "interface",
      signature:
        "interface MenuOptions {\n  items: readonly string[]\n  disabled?: readonly string[]\n  selected?: string\n  loop?: boolean\n  onSelect?: (id: string) => void\n  onOpenChange?: (open: boolean) => void\n}",
      description:
        "selected must be a known, enabled item and becomes active when the menu opens. onOpenChange fires only on actual open/close changes; onSelect fires before closing.",
    },
    {
      name: "MenuState",
      kind: "interface",
      signature: "interface MenuState { open: boolean; active: string | null }",
      description: "Snapshot passed to subscribers.",
    },
  ],
  examples: [
    {
      title: "Open, navigate, and select",
      language: "ts",
      code: `import { createMenu } from "@brickbay/bricks-js-menu";

const menu = createMenu({
  items: ["edit", "duplicate", "delete"],
  disabled: ["duplicate"],
  selected: "edit",
  onSelect: (id) => runAction(id),
  onOpenChange: (open) => renderMenu(open),
});

menu.open();                 // active = "edit" (selected item)
menu.handleKey("ArrowDown"); // active = "delete" (skips disabled duplicate)
menu.handleKey("Enter");     // onSelect("delete"), closes
menu.active();               // null`,
    },
    {
      title: "Subscribe to state and use direct methods",
      language: "ts",
      code: `import { createMenu } from "@brickbay/bricks-js-menu";

const menu = createMenu({ items: ["copy", "paste", "delete"], disabled: ["paste"] });
const off = menu.subscribe(({ open, active }) => paint(open, active));

menu.toggle();            // open, active = "copy"
menu.next();              // "delete" (skips disabled "paste")
menu.prev();              // "copy"
menu.setActive("paste");  // false — disabled
menu.setActive("nope");   // false — unknown
menu.select("delete");    // true — onSelect + close
off();`,
    },
  ],
  mount(root, { module }) {
    const { createMenu } = module;
    const items = ["edit", "duplicate", "delete"];
    let controller = null;
    let lastKey = null;
    let off = null;

    root.innerHTML = `
      <div class="site-controls" style="padding:0;">
        <label class="site-control site-control-check">
          <input type="checkbox" data-config="disabled" checked>
          <span class="site-control-label">disabled: ["duplicate"]</span>
        </label>
        <div class="site-control">
          <label class="site-control-label" for="menu-selected">selected (initial active)</label>
          <select class="site-input" id="menu-selected" data-config="selected">
            <option value="">undefined</option>
            <option value="edit" selected>"edit"</option>
            <option value="delete">"delete"</option>
          </select>
        </div>
        <label class="site-control site-control-check">
          <input type="checkbox" data-config="loop" checked>
          <span class="site-control-label">loop (default true)</span>
        </label>
      </div>
      <div class="site-demo-stage">
        <div class="site-menu-wrap">
          <button type="button" class="site-btn site-btn-primary" data-trigger
            aria-haspopup="menu" aria-expanded="false" aria-controls="demo-menu-list">
            Actions ▾
          </button>
          <ul class="site-menu-list" id="demo-menu-list" role="menu" data-list hidden></ul>
        </div>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn" data-action="open">open()</button>
        <button type="button" class="site-btn" data-action="close">close()</button>
        <button type="button" class="site-btn" data-action="toggle">toggle()</button>
        <button type="button" class="site-btn" data-action="set-null">setActive(null)</button>
      </div>
      <div class="site-action-row">
        <span class="site-demo-label" style="margin:0;">Simulated keys:</span>
        <button type="button" class="site-kbd-btn" data-key="ArrowDown">ArrowDown</button>
        <button type="button" class="site-kbd-btn" data-key="ArrowUp">ArrowUp</button>
        <button type="button" class="site-kbd-btn" data-key="Home">Home</button>
        <button type="button" class="site-kbd-btn" data-key="End">End</button>
        <button type="button" class="site-kbd-btn" data-key="Enter">Enter</button>
        <button type="button" class="site-kbd-btn" data-key="Space">Space</button>
        <button type="button" class="site-kbd-btn" data-key="Escape">Escape</button>
        <button type="button" class="site-kbd-btn" data-key="Tab">Tab</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Controller state</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Callback / key log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const trigger = root.querySelector("[data-trigger]");
    const list = root.querySelector("[data-list]");
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const config = {
      disabled: root.querySelector('[data-config="disabled"]'),
      selected: root.querySelector('[data-config="selected"]'),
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
    const disabledIds = () => (config.disabled.checked ? ["duplicate"] : []);
    const selectedValue = () => (config.selected.value === "" ? undefined : config.selected.value);

    const renderMenu = () => {
      const open = controller.isOpen();
      const active = controller.active();
      trigger.setAttribute("aria-expanded", String(open));
      list.hidden = !open;
      list.innerHTML = items
        .map((id) => {
          const disabled = disabledIds().includes(id);
          return `<li role="none"><button type="button" class="site-menu-item" role="menuitem"
            data-item="${id}" data-active="${active === id}" ${disabled ? "disabled" : ""}>
            <span>${id}</span>
            <span class="site-menu-tag">${disabled ? "disabled" : active === id ? "active" : ""}</span>
          </button></li>`;
        })
        .join("");
      for (const item of list.querySelectorAll("[data-item]")) {
        item.addEventListener("click", () =>
          attempt(() => {
            const changed = controller.select(item.dataset.item);
            log(`select("${item.dataset.item}") -> ${changed}`);
          }),
        );
      }
    };

    const refresh = () => {
      renderMenu();
      const selected = selectedValue();
      show({
        isOpen: controller ? controller.isOpen() : false,
        active: controller ? controller.active() : null,
        disabled: disabledIds(),
        selected: selected === undefined ? null : selected,
        loop: config.loop.checked,
        lastKey,
      });
    };

    const attempt = (fn) => {
      try {
        fn();
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    };

    const build = () => {
      if (off) off();
      const options = {
        items,
        disabled: disabledIds(),
        loop: config.loop.checked,
        onSelect: (id) => log(`onSelect("${id}")`),
        onOpenChange: (open) => log(`onOpenChange(${open})`),
      };
      const selected = selectedValue();
      if (selected !== undefined) options.selected = selected;
      controller = createMenu(options);
      off = controller.subscribe((state) => {
        log(`subscriber: { open: ${state.open}, active: ${JSON.stringify(state.active)} }`);
      });
      refresh();
    };

    trigger.addEventListener("click", () =>
      attempt(() => {
        controller.toggle();
        log(`toggle() -> isOpen=${controller.isOpen()}`);
      }),
    );
    for (const action of ["open", "close", "toggle"]) {
      root.querySelector(`[data-action="${action}"]`).addEventListener("click", () =>
        attempt(() => {
          controller[action]();
          log(`${action}() -> isOpen=${controller.isOpen()}`);
        }),
      );
    }
    root.querySelector('[data-action="set-null"]').addEventListener("click", () =>
      attempt(() => {
        const changed = controller.setActive(null);
        log(`setActive(null) -> ${changed}`);
      }),
    );
    for (const button of root.querySelectorAll("[data-key]")) {
      button.addEventListener("click", () =>
        attempt(() => {
          const key = button.dataset.key;
          const handled = controller.handleKey(key);
          lastKey = { key, handled };
          log(`handleKey("${key}") -> ${handled} · open=${controller.isOpen()}, active=${JSON.stringify(controller.active())}`);
        }),
      );
    }
    for (const key of ["disabled", "selected", "loop"]) {
      config[key].addEventListener("change", () =>
        attempt(() => {
          log(
            `config changed: disabled=${JSON.stringify(disabledIds())}, selected=${JSON.stringify(selectedValue() ?? null)}, loop=${config.loop.checked}`,
            "muted",
          );
          build();
        }),
      );
    }

    try {
      build();
      log("controller ready — toggle the menu, then use the simulated keys", "muted");
      log("ArrowDown/Up, Home/End move active; Enter/Space select; Escape closes; Tab closes and returns false", "muted");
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
