const demo = {
  name: "overlay",
  title: "Overlay",
  family: "ui-behavior",
  packageName: "@brickbay/bricks-js-overlay",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Popovers, dialogs, drawers, and other overlays in plain pages or framework hooks that need pure open-state tracking with Escape and backdrop handling and reason-tagged change callbacks.",
  description:
    "A pure overlay open-state controller with reason-tagged changes: open/toggle use programmatic, close(reason) validates its reason, handleKey closes on Escape with reason escape, and backdropClick closes with reason backdrop.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "non-object options, non-boolean open/modal, non-function onOpenChange/subscribers, and non-string or empty keys throw TypeError",
    "unknown close reason strings throw RangeError, including when the overlay is already closed",
    "close, backdropClick, and Escape are no-ops when the overlay is already closed; handleKey returns false",
    "listener and onOpenChange errors propagate after state changes, with remaining callbacks still invoked",
  ],
  exports: ["createOverlay"],
  api: [
    {
      name: "createOverlay",
      kind: "function",
      signature: "createOverlay(options?: OverlayOptions): OverlayController",
      description:
        "Validates options at creation; open defaults to false and modal defaults to true. onOpenChange(open, reason) fires only on actual state changes.",
    },
    {
      name: "OverlayController",
      kind: "interface",
      signature:
        "isOpen(): boolean\nopen(): void\nclose(reason?: OverlayReason): void\ntoggle(): void\nhandleKey(key: string): boolean\nbackdropClick(): void\nsubscribe(listener: (open: boolean) => void): () => void",
      description:
        "open() and toggle() use reason programmatic; close(reason) validates the reason even while already closed; handleKey('Escape') closes with reason escape when open and returns whether it handled the key; backdropClick() closes with reason backdrop; subscribe returns an idempotent unsubscribe.",
    },
    {
      name: "OverlayOptions",
      kind: "interface",
      signature:
        "interface OverlayOptions { open?: boolean; modal?: boolean; onOpenChange?: (open: boolean, reason: OverlayReason) => void }",
      description:
        "modal is validated and exposed conceptually for hosts (focus trap, scroll lock); this controller closes on Escape and backdrop in both modes.",
    },
    {
      name: "OverlayReason",
      kind: "type",
      signature: 'type OverlayReason = "escape" | "backdrop" | "close" | "programmatic"',
      description: "Reason passed to onOpenChange; any other string throws RangeError.",
    },
  ],
  examples: [
    {
      title: "Track open state with close reasons",
      language: "ts",
      code: `import { createOverlay } from "@brickbay/bricks-js-overlay";

const overlay = createOverlay({
  onOpenChange: (open, reason) => {
    // reason: "escape" | "backdrop" | "close" | "programmatic"
    renderContent(open, reason);
  },
});

overlay.open();              // onOpenChange(true, "programmatic")
overlay.handleKey("Escape"); // closes with reason "escape"
overlay.backdropClick();     // no-op while already closed
overlay.close("close");      // valid reason, still a no-op while closed
overlay.close("bogus");      // throws RangeError`,
    },
    {
      title: "Subscribe and toggle",
      language: "ts",
      code: `import { createOverlay } from "@brickbay/bricks-js-overlay";

const overlay = createOverlay({ open: true, modal: false });
const off = overlay.subscribe((open) => syncBackdrop(open));

overlay.isOpen();  // true
overlay.toggle();  // closes with reason "programmatic"
overlay.toggle();  // opens with reason "programmatic"
overlay.handleKey("Enter"); // false — only Escape is handled
off();`,
    },
  ],
  mount(root, { module }) {
    const { createOverlay } = module;
    let controller = null;
    let off = null;
    let lastReason = null;
    let lastHandled = null;
    let lastCloseCall = null;

    root.innerHTML = `
      <div class="site-controls" style="padding:0;">
        <label class="site-control site-control-check">
          <input type="checkbox" data-config="modal" checked>
          <span class="site-control-label">modal (default true)</span>
        </label>
      </div>
      <div class="site-demo-stage" style="padding:0;">
        <div class="site-overlay-stage" data-stage></div>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn site-btn-primary" data-action="open">open()</button>
        <button type="button" class="site-btn" data-action="toggle">toggle()</button>
        <button type="button" class="site-btn" data-action="backdrop">backdropClick()</button>
        <button type="button" class="site-btn" data-action="close-programmatic">close("programmatic")</button>
        <button type="button" class="site-btn" data-action="close-close">close("close")</button>
        <button type="button" class="site-btn site-btn-danger" data-action="close-bogus">close("bogus") → error</button>
      </div>
      <div class="site-action-row">
        <span class="site-demo-label" style="margin:0;">Simulated keys:</span>
        <button type="button" class="site-kbd-btn" data-key="Escape">Escape</button>
        <button type="button" class="site-kbd-btn" data-key="Enter">Enter</button>
        <button type="button" class="site-kbd-btn" data-key="Space">Space</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Controller state</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Reason / key log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const stage = root.querySelector("[data-stage]");
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const modalEl = root.querySelector('[data-config="modal"]');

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

    const renderStage = () => {
      const open = controller.isOpen();
      if (!open) {
        stage.innerHTML = `<p class="site-demo-label" style="margin:0;padding:16px;">overlay is closed — click open() or toggle()</p>`;
        return;
      }
      stage.innerHTML = `
        <button type="button" class="site-overlay-backdrop" data-backdrop aria-label="Overlay backdrop (click to close)"></button>
        <div class="site-overlay-dialog" role="dialog" aria-modal="${modalEl.checked}" aria-label="Demo overlay">
          <h3>Overlay is open</h3>
          <p>Last reason: <code>${lastReason ?? "—"}</code> · modal: ${modalEl.checked}</p>
          <div class="site-action-row">
            <button type="button" class="site-btn" data-inside-close>close("close")</button>
          </div>
        </div>`;
      stage.querySelector("[data-backdrop]").addEventListener("click", () =>
        attempt(() => {
          controller.backdropClick();
          log("backdrop click -> backdropClick()");
        }),
      );
      stage.querySelector("[data-inside-close]").addEventListener("click", () =>
        attempt(() => {
          controller.close("close");
          lastCloseCall = 'close("close")';
          log('close("close")');
        }),
      );
    };

    const refresh = () => {
      renderStage();
      show({
        isOpen: controller ? controller.isOpen() : false,
        modal: modalEl.checked,
        lastReason,
        lastHandled,
        lastCloseCall,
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
      controller = createOverlay({
        modal: modalEl.checked,
        onOpenChange: (open, reason) => {
          lastReason = reason;
          log(`onOpenChange(${open}, "${reason}")`);
        },
      });
      off = controller.subscribe((open) => {
        log(`subscriber: open -> ${open}`);
      });
      refresh();
    };

    root.querySelector('[data-action="open"]').addEventListener("click", () =>
      attempt(() => {
        controller.open();
        log("open()");
      }),
    );
    root.querySelector('[data-action="toggle"]').addEventListener("click", () =>
      attempt(() => {
        controller.toggle();
        log("toggle()");
      }),
    );
    root.querySelector('[data-action="backdrop"]').addEventListener("click", () =>
      attempt(() => {
        controller.backdropClick();
        log("backdropClick()");
      }),
    );
    root.querySelector('[data-action="close-programmatic"]').addEventListener("click", () =>
      attempt(() => {
        controller.close("programmatic");
        lastCloseCall = 'close("programmatic")';
        log('close("programmatic")');
      }),
    );
    root.querySelector('[data-action="close-close"]').addEventListener("click", () =>
      attempt(() => {
        controller.close("close");
        lastCloseCall = 'close("close")';
        log('close("close")');
      }),
    );
    root.querySelector('[data-action="close-bogus"]').addEventListener("click", () =>
      attempt(() => {
        lastCloseCall = 'close("bogus")';
        controller.close("bogus");
      }),
    );
    for (const button of root.querySelectorAll("[data-key]")) {
      button.addEventListener("click", () =>
        attempt(() => {
          const key = button.dataset.key;
          const handled = controller.handleKey(key);
          lastHandled = { key, handled };
          log(`handleKey("${key}") -> ${handled} · open=${controller.isOpen()}`);
        }),
      );
    }
    modalEl.addEventListener("change", () =>
      attempt(() => {
        log(`rebuilt with modal=${modalEl.checked}`, "muted");
        build();
      }),
    );

    try {
      build();
      log("controller ready — open it, then close via backdrop, close(reason), or Escape", "muted");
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
