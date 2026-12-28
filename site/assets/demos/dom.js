const demo = {
  name: "dom",
  title: "DOM helpers",
  family: "platform",
  packageName: "@brickbay/bricks-js-dom",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Browser scripts that need tiny query, event subscription, element creation, text, and class helpers with injectable document/root.",
  description:
    "A handful of typed DOM helpers: qs/qsa queries over an injectable root, on() subscription with an idempotent unsubscribe, createElement with attributes/text/children, setText, and toggleClass.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "empty or non-string selectors, tags, event types, class names, or invalid listeners throw TypeError",
    "missing document or root throws Error; invalid attrs or children throw TypeError",
    "DOM exceptions from invalid selectors or class tokens propagate",
  ],
  exports: ["qs", "qsa", "on", "createElement", "setText", "toggleClass"],
  api: [
    {
      name: "qs",
      kind: "function",
      signature: "qs<T extends Element = HTMLElement>(selector: string, root: ParentNode | null = null): T | null",
      description: "querySelector over root (defaults to globalThis.document); throws TypeError for an empty/non-string selector.",
    },
    {
      name: "qsa",
      kind: "function",
      signature: "qsa<T extends Element = HTMLElement>(selector: string, root: ParentNode | null = null): T[]",
      description: "querySelectorAll over root as an array.",
    },
    {
      name: "on",
      kind: "function",
      signature:
        "on(target: EventTarget | null | undefined, type: string, listener: EventListenerOrEventListenerObject | null, options?: AddEventListenerOptions | boolean): () => void",
      description:
        "Wraps addEventListener and returns an idempotent unsubscribe; listener may be a function or an object with handleEvent; throws TypeError for invalid target/type/listener.",
    },
    {
      name: "createElement",
      kind: "function",
      signature: "createElement(tag: string, options?: CreateElementOptions): HTMLElement",
      description:
        "Validates the tag name, applies attrs (true becomes an empty attribute; false/null/undefined are skipped), assigns textContent, and appends string or Node children. A document can be injected.",
    },
    {
      name: "setText",
      kind: "function",
      signature: "setText(element: Element | null | undefined, text: string): void",
      description: "Writes textContent; throws TypeError when element is missing or text is not a string.",
    },
    {
      name: "toggleClass",
      kind: "function",
      signature: "toggleClass(element: Element | null | undefined, className: string, force?: boolean): boolean",
      description:
        "Toggles a single class with classList.toggle, optionally forced; throws TypeError for a missing element, invalid class name (whitespace), or non-boolean force.",
    },
    {
      name: "CreateElementOptions",
      kind: "interface",
      signature:
        "interface CreateElementOptions { attrs?: Record<string, string | number | boolean | null | undefined>; text?: string; children?: ReadonlyArray<Node | string>; document?: Document | null }",
      description: "Options for createElement.",
    },
  ],
  examples: [
    {
      title: "Query, create, and toggle classes",
      language: "ts",
      code: `import { createElement, on, qs, qsa, setText, toggleClass } from "@brickbay/bricks-js-dom";

const button = createElement("button", {
  attrs: { type: "button", disabled: false },
  text: "Save",
});
qs("#app")?.append(button);

const off = on(button, "click", () => toggleClass(button, "active"));
setText(qs(".status")!, "Saved");
qsa(".row"); // HTMLElement[]
off(); // idempotent unsubscribe`,
    },
    {
      title: "Inject a root or document",
      language: "ts",
      code: `import { createElement, qs, qsa } from "@brickbay/bricks-js-dom";

const list = qs<HTMLElement>("#list")!;
const items = qsa<HTMLElement>(".item", list); // scoped to list

const badge = createElement("span", {
  attrs: { class: "badge", "aria-hidden": true },
  text: \`\${items.length} items\`,
  children: [" ", createElement("strong", { text: "!" })],
});
list.append(badge);`,
    },
  ],
  mount(root, { module }) {
    const { qs, qsa, on, createElement, setText, toggleClass } = module;
    let createdCount = 0;
    let clickCount = 0;
    let offExisting = null;
    let listenerAttached = false;

    root.innerHTML = `
      <div class="site-demo-stage">
        <div class="site-dom-stage" data-stage>
          <ul class="site-dom-list">
            <li class="site-demo-target item" data-item="alpha">Alpha</li>
            <li class="site-demo-target item" data-item="beta">Beta</li>
            <li class="site-demo-target item" data-item="gamma">Gamma</li>
          </ul>
          <p class="site-dom-status" data-status>Status text</p>
          <div class="site-action-row">
            <button type="button" class="site-btn" data-existing>Existing button (on click)</button>
            <span class="site-pill" data-clicks>clicks: 0</span>
          </div>
          <div class="site-action-row" data-created-slot></div>
        </div>
      </div>
      <div class="site-controls" style="padding:0;">
        <div class="site-control">
          <label class="site-control-label" for="dom-selector">selector</label>
          <input class="site-input" id="dom-selector" data-selector value=".item" autocomplete="off" spellcheck="false">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="dom-class">class name</label>
          <input class="site-input" id="dom-class" data-class value="is-active" autocomplete="off" spellcheck="false">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="dom-force">toggleClass force</label>
          <select class="site-input" id="dom-force" data-force>
            <option value="toggle">undefined (toggle)</option>
            <option value="true">true (force add)</option>
            <option value="false">false (force remove)</option>
          </select>
        </div>
        <div class="site-control">
          <label class="site-control-label" for="dom-text">status text</label>
          <input class="site-input" id="dom-text" data-text value="Updated by setText" autocomplete="off">
        </div>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn site-btn-primary" data-action="qs">qs(selector, stage)</button>
        <button type="button" class="site-btn" data-action="qsa">qsa(selector, stage)</button>
        <button type="button" class="site-btn" data-action="create">createElement + append</button>
        <button type="button" class="site-btn" data-action="create-children">createElement with children</button>
        <button type="button" class="site-btn" data-action="set-text">setText(status, text)</button>
        <button type="button" class="site-btn" data-action="toggle-class">toggleClass(first match, class, force)</button>
        <button type="button" class="site-btn" data-action="detach">off() existing listener</button>
        <button type="button" class="site-btn" data-action="attach">on(existing, "click", …)</button>
        <button type="button" class="site-btn site-btn-danger" data-action="remove-created">remove created</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Element state</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">DOM log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const stage = root.querySelector("[data-stage]");
    const statusEl = root.querySelector("[data-status]");
    const existingBtn = root.querySelector("[data-existing]");
    const clicksEl = root.querySelector("[data-clicks]");
    const createdSlot = root.querySelector("[data-created-slot]");
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const selectorEl = root.querySelector("[data-selector]");
    const classEl = root.querySelector("[data-class]");
    const forceEl = root.querySelector("[data-force]");
    const textEl = root.querySelector("[data-text]");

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
      let firstClasses = [];
      let itemCount = null;
      try {
        const first = qs(".item", stage);
        firstClasses = first ? Array.from(first.classList) : [];
        itemCount = qsa(".item", stage).length;
      } catch {
        /* ignore */
      }
      show({
        statusText: statusEl.textContent,
        items: itemCount,
        firstItemClasses: firstClasses,
        created: qsa("[data-created]", stage).length,
        listenerAttached,
        clicks: clickCount,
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

    const attach = () => {
      if (listenerAttached) return;
      offExisting = on(existingBtn, "click", () => {
        clickCount += 1;
        clicksEl.textContent = `clicks: ${clickCount}`;
        log(`on() listener received click #${clickCount}`);
        refresh();
      });
      listenerAttached = true;
      log('on(existingButton, "click", listener) attached');
    };

    root.querySelector('[data-action="qs"]').addEventListener("click", () =>
      attempt(() => {
        const selector = selectorEl.value;
        const element = qs(selector, stage);
        log(`qs(${JSON.stringify(selector)}, stage) -> ${element ? `<${element.tagName.toLowerCase()}>` : "null"}`);
      }),
    );
    root.querySelector('[data-action="qsa"]').addEventListener("click", () =>
      attempt(() => {
        const selector = selectorEl.value;
        const elements = qsa(selector, stage);
        log(`qsa(${JSON.stringify(selector)}, stage) -> ${elements.length} element(s)`);
      }),
    );
    root.querySelector('[data-action="create"]').addEventListener("click", () =>
      attempt(() => {
        createdCount += 1;
        const button = createElement("button", {
          attrs: {
            type: "button",
            class: "site-btn",
            "data-created": String(createdCount),
            title: "created by createElement",
            disabled: false,
            hidden: null,
          },
          text: `Created ${createdCount}`,
        });
        on(button, "click", () => log(`created button #${createdCount} clicked`));
        createdSlot.append(button);
        log(`createElement("button", { attrs, text: "Created ${createdCount}" }) → appended`);
      }),
    );
    root.querySelector('[data-action="create-children"]').addEventListener("click", () =>
      attempt(() => {
        createdCount += 1;
        const wrapper = createElement("span", {
          attrs: { class: "site-demo-target", "data-created": String(createdCount) },
          text: `Item ${createdCount}: `,
          children: [
            createElement("strong", { text: "bold child" }),
            " + text child",
          ],
        });
        createdSlot.append(wrapper);
        log(`createElement("span", { text, children: [element, "string"] }) → appended`);
      }),
    );
    root.querySelector('[data-action="set-text"]').addEventListener("click", () =>
      attempt(() => {
        setText(statusEl, textEl.value);
        log(`setText(status, ${JSON.stringify(textEl.value)})`);
      }),
    );
    root.querySelector('[data-action="toggle-class"]').addEventListener("click", () =>
      attempt(() => {
        const target = qs(".item", stage);
        if (!target) {
          log("no .item matched — nothing to toggle", "muted");
          return;
        }
        const force = forceEl.value === "toggle" ? undefined : forceEl.value === "true";
        const result = toggleClass(target, classEl.value, force);
        log(
          `toggleClass(first .item, ${JSON.stringify(classEl.value)}, ${force === undefined ? "undefined" : force}) -> ${result}`,
        );
      }),
    );
    root.querySelector('[data-action="detach"]').addEventListener("click", () =>
      attempt(() => {
        if (!listenerAttached) {
          log("listener is not attached", "muted");
          return;
        }
        offExisting();
        listenerAttached = false;
        offExisting = null;
        log("called off() — existing button clicks are no longer logged");
      }),
    );
    root.querySelector('[data-action="attach"]').addEventListener("click", () =>
      attempt(() => {
        attach();
      }),
    );
    root.querySelector('[data-action="remove-created"]').addEventListener("click", () =>
      attempt(() => {
        const created = qsa("[data-created]", stage);
        for (const element of created) element.remove();
        log(`removed ${created.length} created element(s)`);
      }),
    );
    for (const input of [selectorEl, classEl, forceEl, textEl]) {
      input.addEventListener("input", refresh);
      input.addEventListener("change", refresh);
    }

    attach();
    log("helpers are wired to the live preview above — try qs/qsa, createElement, setText, toggleClass", "muted");
    log("try selector ?? or a class name with a space to see thrown errors", "muted");
    refresh();
    return () => {
      if (offExisting) offExisting();
    };
  },
};

export default demo;
