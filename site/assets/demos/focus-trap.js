const demo = {
  name: "focus-trap",
  title: "Focus trap",
  family: "input-focus",
  packageName: "@brickbay/bricks-js-focus-trap",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Custom modal dialogs and drawers that need keyboard focus trapping, Tab and Shift+Tab wrapping, Escape handling, and focus restoration.",
  description:
    "A keyboard focus trap for custom dialogs and drawers. While active, Tab and Shift+Tab wrap inside the container, Escape calls onEscape and deactivates by default, and focus returns to the previously focused element.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "a container without querySelectorAll or contains throws TypeError",
    "non-function onEscape throws TypeError",
    "missing document throws Error from activate",
  ],
  exports: ["createFocusTrap"],
  api: [
    {
      name: "createFocusTrap",
      kind: "function",
      signature: "createFocusTrap(container: HTMLElement, options?: FocusTrapOptions): FocusTrap",
      description: "Wraps a container element in a focus trap. Validation runs at creation and activate() throws when no document is available.",
    },
    {
      name: "FocusTrap",
      kind: "interface",
      signature: "interface FocusTrap { activate(): void; deactivate(): void; isActive(): boolean }",
      description: "activate() moves focus in and attaches the capture keydown listener; deactivate() removes it and optionally restores focus.",
    },
    {
      name: "FocusTrapOptions",
      kind: "interface",
      signature:
        "interface FocusTrapOptions {\n  document?: Document | null\n  initialFocus?: HTMLElement | string | null\n  returnFocus?: boolean\n  escapeDeactivates?: boolean\n  onEscape?: (() => void) | null\n}",
      description:
        "initialFocus accepts an element, selector, or null (first focusable, else the container with a temporary tabindex=\"-1\"); returnFocus and escapeDeactivates default to true.",
    },
  ],
  examples: [
    {
      title: "Trap focus inside a custom dialog",
      language: "ts",
      code: `import { createFocusTrap } from "@brickbay/bricks-js-focus-trap";

const dialog = document.querySelector<HTMLElement>("#settings-dialog")!;
const trap = createFocusTrap(dialog, {
  onEscape: () => closeDialog(),
  initialFocus: "#settings-save",
});

openButton.addEventListener("click", () => {
  trap.activate(); // focus moves into the dialog
});

function closeDialog() {
  trap.deactivate(); // focus returns to the open button
}`,
    },
    {
      title: "Activate and deactivate explicitly",
      language: "ts",
      code: `import { createFocusTrap } from "@brickbay/bricks-js-focus-trap";

const trap = createFocusTrap(drawer, {
  document,
  returnFocus: true,
  escapeDeactivates: false,
  onEscape: () => showHint("Press the close button"),
});

trap.activate();
trap.isActive(); // true
trap.deactivate();
trap.isActive(); // false`,
    },
  ],
  mount(root, { module }) {
    const { createFocusTrap } = module;

    root.innerHTML = `
      <div class="site-demo-stage">
        <div class="site-focus-stage">
          <button type="button" class="site-btn" data-outside>Outside button</button>
          <div class="site-focus-dialog" data-dialog data-trap-active="false">
            <h3>Demo dialog</h3>
            <p>Tab / Shift+Tab cycle inside these buttons while the trap is active. Escape calls onEscape and deactivates.</p>
            <div class="site-action-row">
              <button type="button" class="site-btn" data-first>First action</button>
              <button type="button" class="site-btn">Second action</button>
              <button type="button" class="site-btn">Third action</button>
              <button type="button" class="site-btn" data-close>Close</button>
            </div>
          </div>
        </div>
      </div>
      <div class="site-controls" style="padding:0;">
        <label class="site-control site-control-check">
          <input type="checkbox" data-opt="returnFocus" checked>
          <span class="site-control-label">returnFocus (default true)</span>
        </label>
        <label class="site-control site-control-check">
          <input type="checkbox" data-opt="escapeDeactivates" checked>
          <span class="site-control-label">escapeDeactivates (default true)</span>
        </label>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn site-btn-primary" data-action="activate">activate()</button>
        <button type="button" class="site-btn" data-action="deactivate">deactivate()</button>
        <button type="button" class="site-btn" data-action="focus-outside">Focus outside</button>
        <button type="button" class="site-btn" data-action="focus-first">Focus first</button>
        <button type="button" class="site-btn" data-action="focus-last">Focus last</button>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-kbd-btn" data-key="Tab" data-shift="false">Tab</button>
        <button type="button" class="site-kbd-btn" data-key="Tab" data-shift="true">Shift+Tab</button>
        <button type="button" class="site-kbd-btn" data-key="Escape" data-shift="false">Escape</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Trap state</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Focus / key log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const dialog = root.querySelector("[data-dialog]");
    const outside = root.querySelector("[data-outside]");
    const firstButton = root.querySelector("[data-first]");
    const closeButton = root.querySelector("[data-close]");
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const returnFocusEl = root.querySelector('[data-opt="returnFocus"]');
    const escapeDeactivatesEl = root.querySelector('[data-opt="escapeDeactivates"]');
    let trap = null;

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
    const focusables = () => Array.from(dialog.querySelectorAll("button:not([disabled])"));
    const describe = (element) => {
      if (!element) return "null";
      if (element === outside) return "outside button";
      if (element === dialog) return "dialog container";
      const label = (element.textContent ?? "").trim().replace(/\s+/g, " ");
      return `${element.tagName.toLowerCase()} "${label}"`;
    };

    const createTrap = () => {
      if (trap && trap.isActive()) trap.deactivate();
      trap = createFocusTrap(dialog, {
        document,
        initialFocus: firstButton,
        returnFocus: returnFocusEl.checked,
        escapeDeactivates: escapeDeactivatesEl.checked,
        onEscape: () => log("onEscape callback fired"),
      });
      dialog.dataset.trapActive = String(trap.isActive());
    };

    const refresh = () => {
      dialog.dataset.trapActive = String(Boolean(trap && trap.isActive()));
      show({
        isActive: trap ? trap.isActive() : false,
        activeElement: describe(document.activeElement),
        returnFocus: returnFocusEl.checked,
        escapeDeactivates: escapeDeactivatesEl.checked,
        dialogTabIndex: dialog.getAttribute("tabindex"),
      });
    };

    createTrap();

    const onKeyDown = (event) => {
      if (!trap || !trap.isActive() || !event.isTrusted) return;
      if (event.key !== "Tab" && event.key !== "Escape") return;
      const before = describe(document.activeElement);
      const key = `${event.shiftKey ? "Shift+" : ""}${event.key}`;
      queueMicrotask(() => {
        log(`real key ${key} from ${before} -> focus ${describe(document.activeElement)} (active: ${trap.isActive()})`);
        refresh();
      });
    };
    const onFocusIn = (event) => {
      if (trap && trap.isActive()) {
        log(`focus moved to ${describe(event.target)}`);
      }
      refresh();
    };
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusin", onFocusIn);

    const simulateKey = (key, shiftKey) => {
      if (!trap || !trap.isActive()) {
        log("trap is not active — click activate() first", "muted");
        return;
      }
      const before = document.activeElement;
      const target = before && dialog.contains(before) ? before : dialog;
      const event = new KeyboardEvent("keydown", {
        key,
        shiftKey,
        bubbles: true,
        cancelable: true,
      });
      target.dispatchEvent(event);
      if (key === "Tab" && !event.defaultPrevented) {
        // Native Tab would move focus inside the dialog; emulate it for the click-driven demo.
        const list = focusables();
        const index = list.indexOf(before);
        if (index >= 0) {
          const next = list[index + (shiftKey ? -1 : 1)];
          if (next) next.focus();
        }
      }
      const label = `${shiftKey ? "Shift+" : ""}${key}`;
      log(
        `simulate ${label} from ${describe(before)} -> preventDefault=${event.defaultPrevented}, focus ${describe(document.activeElement)}`,
      );
      refresh();
    };

    root.querySelector('[data-action="activate"]').addEventListener("click", () => {
      try {
        trap.activate();
        log(`activate() — focus moved to ${describe(document.activeElement)}`);
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    });
    root.querySelector('[data-action="deactivate"]').addEventListener("click", () => {
      try {
        trap.deactivate();
        log(`deactivate() — focus restored to ${describe(document.activeElement)}`);
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
      }
    });
    root.querySelector('[data-action="focus-outside"]').addEventListener("click", () => {
      outside.focus();
      refresh();
    });
    root.querySelector('[data-action="focus-first"]').addEventListener("click", () => {
      firstButton.focus();
      refresh();
    });
    root.querySelector('[data-action="focus-last"]').addEventListener("click", () => {
      closeButton.focus();
      refresh();
    });
    for (const button of root.querySelectorAll("[data-key]")) {
      button.addEventListener("click", () =>
        simulateKey(button.dataset.key, button.dataset.shift === "true"),
      );
    }
    for (const checkbox of [returnFocusEl, escapeDeactivatesEl]) {
      checkbox.addEventListener("change", () => {
        try {
          createTrap();
          log(`rebuilt trap with returnFocus=${returnFocusEl.checked}, escapeDeactivates=${escapeDeactivatesEl.checked}`);
          refresh();
        } catch (error) {
          show(`${error.name}: ${error.message}`, true);
        }
      });
    }

    log("focus the outside button, then activate() — pressing Escape or deactivate() restores focus", "muted");
    refresh();
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusin", onFocusIn);
      try {
        if (trap) trap.deactivate();
      } catch {
        /* ignore */
      }
    };
  },
};

export default demo;
