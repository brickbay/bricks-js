const demo = {
  name: "shortcuts",
  title: "Shortcuts",
  family: "input-focus",
  packageName: "@brickbay/bricks-js-shortcuts",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Web apps and editors that need a small keyboard shortcut manager with scopes, edit-safe skipping, and preventDefault control.",
  description:
    "A keyboard shortcut registry: parse combos such as mod+k, match modifiers, scope bindings, skip editable targets by default, and control preventDefault/stopPropagation from one keydown listener.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "missing target or target without addEventListener throws Error",
    "empty or malformed combo, non-function handler, or invalid scope throws TypeError",
    "unknown key or modifier throws RangeError",
  ],
  exports: ["createShortcuts"],
  api: [
    {
      name: "createShortcuts",
      kind: "function",
      signature: "createShortcuts(options?: ShortcutOptions): Shortcuts",
      description:
        "Attaches one keydown listener to target (defaults to globalThis.document). ignoreEditable defaults to true; target validation throws Error when missing.",
    },
    {
      name: "Shortcuts",
      kind: "interface",
      signature:
        "register(combo: string, handler: (event: KeyboardEventLike) => void, options?: RegisterOptions): () => void\nsetScope(scope: string | null): void\ngetScope(): string | null\nbindings(): ShortcutBinding[]\ndestroy(): void",
      description:
        "register returns an idempotent unregister; scoped bindings fire only while their scope is active; destroy removes the listener and clears bindings.",
    },
    {
      name: "ShortcutOptions",
      kind: "interface",
      signature: "interface ShortcutOptions { target?: ShortcutTargetLike | null; ignoreEditable?: boolean }",
      description: "target must implement addEventListener/removeEventListener; ignoreEditable defaults to true.",
    },
    {
      name: "RegisterOptions",
      kind: "interface",
      signature:
        "interface RegisterOptions { preventDefault?: boolean; stopPropagation?: boolean; allowInInput?: boolean; scope?: string | null }",
      description:
        "preventDefault defaults to true; allowInInput lets a binding run while an input/textarea/select/contentEditable target is focused; scope limits the binding to an active scope.",
    },
    {
      name: "ShortcutBinding",
      kind: "interface",
      signature: "interface ShortcutBinding { combo: string; handler: (event: KeyboardEventLike) => void; options?: RegisterOptions }",
      description: "Snapshot entry returned by bindings().",
    },
    {
      name: "KeyboardEventLike",
      kind: "interface",
      signature:
        "interface KeyboardEventLike { key: string; ctrlKey?: boolean; altKey?: boolean; shiftKey?: boolean; metaKey?: boolean; target?: { tagName?: string; isContentEditable?: boolean } | null; preventDefault(): void; stopPropagation?(): void }",
      description: "Minimal keyboard event shape accepted by handlers and used for matching.",
    },
    {
      name: "ShortcutTargetLike",
      kind: "interface",
      signature: "interface ShortcutTargetLike { addEventListener(type: string, listener: (event: KeyboardEventLike) => void): void; removeEventListener(type: string, listener: (event: KeyboardEventLike) => void): void }",
      description: "Injectable event target (document, window, or any element).",
    },
  ],
  examples: [
    {
      title: "Global and scoped shortcuts",
      language: "ts",
      code: `import { createShortcuts } from "@brickbay/bricks-js-shortcuts";

const shortcuts = createShortcuts({ target: document });

const offPalette = shortcuts.register("mod+k", () => openPalette());
shortcuts.setScope("editor");
const offSave = shortcuts.register("mod+s", save, { scope: "editor", allowInInput: true });

shortcuts.getScope(); // "editor"
shortcuts.bindings(); // [{ combo: "mod+k", ... }, { combo: "mod+s", ... }]
offPalette();
shortcuts.destroy();`,
    },
    {
      title: "Edit-safe by default",
      language: "ts",
      code: `import { createShortcuts } from "@brickbay/bricks-js-shortcuts";

const shortcuts = createShortcuts({ target: document }); // ignoreEditable: true

shortcuts.register("mod+b", () => toggleBold()); // skipped while an input is focused
shortcuts.register("mod+k", () => openPalette(), { preventDefault: false });

// An input with allowInInput still fires while editing:
shortcuts.register("mod+enter", submit, { allowInInput: true });`,
    },
  ],
  mount(root, { module }) {
    const { createShortcuts } = module;
    let shortcuts = null;
    let firedCount = 0;
    let lastAction = null;
    let ignoreEditable = true;

    root.innerHTML = `
      <div class="site-demo-stage">
        <div class="site-shortcut-region" data-region tabindex="0" style="display:flex;flex-direction:column;gap:10px;outline:none;">
          <p class="site-demo-label" style="margin:0;">Demo region — click here, then press a shortcut, or use the simulated keys below</p>
          <input class="site-input" data-input placeholder="Edit-safe input: shortcuts are skipped here" aria-label="Edit-safe shortcut test input">
          <div class="site-action-row">
            <button type="button" class="site-btn" data-region-btn>Focusable button inside region</button>
            <span class="site-pill" data-last-action>no action yet</span>
          </div>
        </div>
      </div>
      <div class="site-controls" style="padding:0;">
        <div class="site-control">
          <label class="site-control-label" for="sc-scope">Scope</label>
          <select class="site-input" id="sc-scope" data-scope>
            <option value="global">global (null)</option>
            <option value="editor">editor</option>
          </select>
        </div>
        <label class="site-control site-control-check">
          <input type="checkbox" data-ignore-editable checked>
          <span class="site-control-label">ignoreEditable (default true)</span>
        </label>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-kbd-btn" data-sim="mod+k" data-on="region">mod+k</button>
        <button type="button" class="site-kbd-btn" data-sim="mod+s" data-on="region">mod+s</button>
        <button type="button" class="site-kbd-btn" data-sim="mod+b" data-on="region">mod+b</button>
        <button type="button" class="site-kbd-btn" data-sim="?" data-on="region">?</button>
        <button type="button" class="site-kbd-btn" data-sim="mod+s" data-on="input">mod+s in input (edit-safe)</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Shortcut registry</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Fired actions / key log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const region = root.querySelector("[data-region]");
    const input = root.querySelector("[data-input]");
    const scopeEl = root.querySelector("[data-scope]");
    const ignoreEl = root.querySelector("[data-ignore-editable]");
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const lastActionEl = root.querySelector("[data-last-action]");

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

    const refresh = () => {
      const bindings = shortcuts
        ? shortcuts.bindings().map((binding) => ({
            combo: binding.combo,
            scope: binding.options?.scope ?? null,
            preventDefault: binding.options?.preventDefault !== false,
            allowInInput: binding.options?.allowInInput === true,
          }))
        : [];
      show({
        scope: shortcuts ? shortcuts.getScope() : null,
        ignoreEditable,
        firedCount,
        lastAction,
        bindings,
      });
    };

    const fire = (action) => {
      firedCount += 1;
      lastAction = action;
      lastActionEl.textContent = action;
      lastActionEl.className = "site-pill site-pill-ok";
      log(`action fired: ${action}`);
      refresh();
    };

    const build = () => {
      if (shortcuts) shortcuts.destroy();
      region.removeEventListener("keydown", onKeyLog);
      shortcuts = createShortcuts({ target: region, ignoreEditable });
      shortcuts.register("mod+k", () => fire("open-command-palette"));
      shortcuts.register("mod+s", () => fire("save-document"));
      shortcuts.register("mod+b", () => fire("bold"), { scope: "editor" });
      shortcuts.register("?", () => fire("toggle-help"));
      shortcuts.setScope(scopeEl.value === "global" ? null : scopeEl.value);
      // Registered after createShortcuts so the logger sees event.defaultPrevented
      // after the shortcut handler has run.
      region.addEventListener("keydown", onKeyLog);
    };

    const onKeyLog = (event) => {
      const target = event.target;
      const tag = target && target.tagName ? target.tagName.toLowerCase() : "?";
      const parts = [];
      if (event.ctrlKey) parts.push("ctrl");
      if (event.metaKey) parts.push("meta");
      if (event.altKey) parts.push("alt");
      if (event.shiftKey) parts.push("shift");
      parts.push(event.key);
      log(
        `keydown ${parts.join("+")} on <${tag}> · defaultPrevented=${event.defaultPrevented}` +
          (tag === "input" ? " (editable → skipped unless allowInInput)" : ""),
        event.defaultPrevented ? "" : "muted",
      );
    };

    const simulate = (combo, where) => {
      const target = where === "input" ? input : region;
      const parts = combo.split("+");
      const key = parts.pop();
      const init = { key, bubbles: true, cancelable: true };
      for (const part of parts) {
        if (part === "mod") init.metaKey = true;
        else if (part === "ctrl" || part === "control") init.ctrlKey = true;
        else if (part === "alt") init.altKey = true;
        else if (part === "shift") init.shiftKey = true;
      }
      if (where === "input") input.focus();
      const event = new KeyboardEvent("keydown", init);
      target.dispatchEvent(event);
      refresh();
    };

    for (const button of root.querySelectorAll("[data-sim]")) {
      button.addEventListener("click", () => simulate(button.dataset.sim, button.dataset.on));
    }

    scopeEl.addEventListener("change", () => {
      try {
        shortcuts.setScope(scopeEl.value === "global" ? null : scopeEl.value);
        log(`setScope(${JSON.stringify(shortcuts.getScope())})`);
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    });

    ignoreEl.addEventListener("change", () => {
      try {
        ignoreEditable = ignoreEl.checked;
        build();
        log(`rebuilt shortcuts with ignoreEditable=${ignoreEditable}`);
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    });

    try {
      build();
    } catch (error) {
      show(`${error.name}: ${error.message}`, true);
      log(`${error.name}: ${error.message}`, "error");
      return;
    }

    log("bindings registered: mod+k, mod+s, mod+b [editor], ?", "muted");
    log("mod+b only fires while scope is editor; mod+s in the input is skipped (edit-safe)", "muted");
    refresh();
    return () => {
      region.removeEventListener("keydown", onKeyLog);
      if (shortcuts) shortcuts.destroy();
    };
  },
};

export default demo;
