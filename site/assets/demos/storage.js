const demo = {
  name: "storage",
  title: "Storage",
  family: "platform",
  packageName: "@brickbay/bricks-js-storage",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Browser code that stores JSON values in namespaced Web Storage with safe fallbacks and memory fallback when storage is unavailable.",
  description:
    "A namespaced JSON wrapper over Web Storage. Keys are prefixed with <namespace>:, values are JSON-encoded, missing/corrupt entries resolve to the fallback, and an injectable backend or in-memory fallback keeps it testable without a DOM.",
  capabilities: {
    offline: true,
    network: false,
    durable: true,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "invalid namespace, key, or storage backend throws TypeError",
    "non-JSON-serializable values and undefined throw TypeError",
    "missing Web Storage throws Error when fallbackToMemory is false",
    "backend write errors propagate; unreadable or corrupt entries resolve to the fallback",
  ],
  exports: ["createStorage", "memoryStorage"],
  api: [
    {
      name: "createStorage",
      kind: "function",
      signature: "createStorage(options?: StorageOptions): Storage",
      description:
        'Creates a namespaced storage wrapper. namespace defaults to "bb"; storage defaults to globalThis.localStorage; fallbackToMemory defaults to true.',
    },
    {
      name: "memoryStorage",
      kind: "function",
      signature: "memoryStorage(): StorageLike",
      description: "Creates an in-memory StorageLike backend backed by a Map.",
    },
    {
      name: "Storage",
      kind: "interface",
      signature:
        "get<T>(key: string, fallback?: T): T | undefined\nset<T>(key: string, value: T): void\nhas(key: string): boolean\nremove(key: string): boolean\nkeys(): string[]\nclear(): void",
      description:
        "get decodes JSON and returns the fallback for missing, corrupt, or unreadable entries; set encodes JSON and throws TypeError for non-serializable values; keys() is sorted; clear() removes only keys in the namespace.",
    },
    {
      name: "StorageOptions",
      kind: "interface",
      signature:
        "interface StorageOptions { namespace?: string; storage?: StorageLike | null; fallbackToMemory?: boolean }",
      description:
        "namespace must match /^[A-Za-z0-9._-]+$/. Pass storage: null with fallbackToMemory: false to fail fast when Web Storage is missing.",
    },
    {
      name: "StorageLike",
      kind: "interface",
      signature:
        "interface StorageLike { readonly length: number; key(index: number): string | null; getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }",
      description: "Minimal Web Storage shape accepted by createStorage; the demo injects a fake backend.",
    },
  ],
  examples: [
    {
      title: "Namespaced JSON storage",
      language: "ts",
      code: `import { createStorage } from "@brickbay/bricks-js-storage";

const storage = createStorage({ namespace: "app" });
storage.set("theme", { mode: "dark" });
const theme = storage.get<{ mode: string }>("theme", { mode: "light" });
// { mode: "dark" } — stored as "app:theme" = '{"mode":"dark"}'

storage.has("theme"); // true
storage.keys();       // ["theme"]
storage.remove("theme"); // true
storage.clear();      // removes only keys in this namespace`,
    },
    {
      title: "Inject a fake backend and fall back to memory",
      language: "ts",
      code: `import { createStorage, memoryStorage } from "@brickbay/bricks-js-storage";

const backend = memoryStorage(); // or any { length, key, getItem, setItem, removeItem }
const storage = createStorage({ namespace: "demo", storage: backend });
storage.set("count", 3);

// No Web Storage available: use an in-memory backend instead of throwing.
const memory = createStorage({ namespace: "demo", storage: null, fallbackToMemory: true });

// Fail fast when Web Storage is missing:
// createStorage({ storage: null, fallbackToMemory: false }); // Error`,
    },
  ],
  mount(root, { module }) {
    const { createStorage } = module;
    const raw = new Map();
    raw.set("other:keep", "untouched");
    const backend = {
      get length() {
        return raw.size;
      },
      key(index) {
        return Array.from(raw.keys())[index] ?? null;
      },
      getItem(key) {
        return raw.has(key) ? raw.get(key) : null;
      },
      setItem(key, value) {
        raw.set(key, String(value));
      },
      removeItem(key) {
        raw.delete(key);
      },
      clear() {
        raw.clear();
      },
    };
    let storage = null;
    let lastResult = null;

    root.innerHTML = `
      <div class="site-controls" style="padding:0;">
        <div class="site-control">
          <label class="site-control-label" for="st-namespace">namespace</label>
          <input class="site-input" id="st-namespace" data-namespace value="app" autocomplete="off" spellcheck="false">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="st-backend">backend</label>
          <select class="site-input" id="st-backend" data-backend>
            <option value="fake">fake backend (injected)</option>
            <option value="memory">unavailable → memory fallback</option>
            <option value="fail">null + fallbackToMemory: false</option>
          </select>
        </div>
        <div class="site-control">
          <label class="site-control-label" for="st-key">key</label>
          <input class="site-input" id="st-key" data-key value="theme" autocomplete="off" spellcheck="false">
        </div>
        <div class="site-control site-control-wide">
          <label class="site-control-label" for="st-value">value (JSON parsed when valid, otherwise stored as a string)</label>
          <textarea class="site-input site-textarea" id="st-value" data-value rows="2" spellcheck="false">{"mode":"dark","fontSize":14}</textarea>
        </div>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn site-btn-primary" data-action="set">set(key, value)</button>
        <button type="button" class="site-btn" data-action="get">get(key)</button>
        <button type="button" class="site-btn" data-action="get-fallback">get(key, "FALLBACK")</button>
        <button type="button" class="site-btn" data-action="has">has(key)</button>
        <button type="button" class="site-btn" data-action="remove">remove(key)</button>
        <button type="button" class="site-btn" data-action="keys">keys()</button>
        <button type="button" class="site-btn site-btn-danger" data-action="clear">clear()</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Namespaced result</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Raw backend entries (namespace isolation)</p>
          <pre class="site-raw-store" data-raw></pre>
          <p class="site-demo-label" style="margin-top:10px;">Operation log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const namespaceEl = root.querySelector("[data-namespace]");
    const backendEl = root.querySelector("[data-backend]");
    const keyEl = root.querySelector("[data-key]");
    const valueEl = root.querySelector("[data-value]");
    const readoutEl = root.querySelector("[data-readout]");
    const rawEl = root.querySelector("[data-raw]");
    const logEl = root.querySelector("[data-log]");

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
    const parseValue = () => {
      const text = valueEl.value;
      try {
        return JSON.parse(text);
      } catch {
        return text;
      }
    };
    const paintRaw = () => {
      rawEl.textContent = JSON.stringify(Object.fromEntries(raw.entries()), null, 2);
    };
    const refresh = (result = lastResult) => {
      paintRaw();
      show({
        namespace: namespaceEl.value,
        backend: backendEl.value,
        keys: storage ? storage.keys() : [],
        result,
        rawBackend: Object.fromEntries(raw.entries()),
      });
    };

    const build = () => {
      const namespace = namespaceEl.value;
      const mode = backendEl.value;
      if (mode === "fake") {
        storage = createStorage({ namespace, storage: backend });
      } else if (mode === "memory") {
        storage = createStorage({ namespace, storage: null, fallbackToMemory: true });
      } else {
        storage = createStorage({ namespace, storage: null, fallbackToMemory: false });
      }
    };

    const attempt = (fn) => {
      try {
        if (!storage) {
          log("storage was not created — fix the namespace/backend configuration", "muted");
          return;
        }
        lastResult = fn();
        refresh(lastResult);
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
        paintRaw();
      }
    };

    root.querySelector('[data-action="set"]').addEventListener("click", () =>
      attempt(() => {
        const value = parseValue();
        storage.set(keyEl.value, value);
        log(`set("${keyEl.value}", ${JSON.stringify(value)})`);
        return { op: "set", key: keyEl.value, stored: value };
      }),
    );
    root.querySelector('[data-action="get"]').addEventListener("click", () =>
      attempt(() => {
        const value = storage.get(keyEl.value);
        log(`get("${keyEl.value}") -> ${JSON.stringify(value)}`);
        return { op: "get", key: keyEl.value, value };
      }),
    );
    root.querySelector('[data-action="get-fallback"]').addEventListener("click", () =>
      attempt(() => {
        const value = storage.get(keyEl.value, "FALLBACK");
        log(`get("${keyEl.value}", "FALLBACK") -> ${JSON.stringify(value)}`);
        return { op: "get(fallback)", key: keyEl.value, value };
      }),
    );
    root.querySelector('[data-action="has"]').addEventListener("click", () =>
      attempt(() => {
        const value = storage.has(keyEl.value);
        log(`has("${keyEl.value}") -> ${value}`);
        return { op: "has", key: keyEl.value, value };
      }),
    );
    root.querySelector('[data-action="remove"]').addEventListener("click", () =>
      attempt(() => {
        const value = storage.remove(keyEl.value);
        log(`remove("${keyEl.value}") -> ${value}`);
        return { op: "remove", key: keyEl.value, value };
      }),
    );
    root.querySelector('[data-action="keys"]').addEventListener("click", () =>
      attempt(() => {
        const value = storage.keys();
        log(`keys() -> ${JSON.stringify(value)}`);
        return { op: "keys", value };
      }),
    );
    root.querySelector('[data-action="clear"]').addEventListener("click", () =>
      attempt(() => {
        storage.clear();
        log("clear() — removed only keys in this namespace");
        return { op: "clear" };
      }),
    );
    for (const input of [namespaceEl, backendEl]) {
      input.addEventListener("change", () => {
        try {
          build();
          lastResult = null;
          log(
            `rebuilt with namespace="${namespaceEl.value}", backend=${backendEl.value}`,
            "muted",
          );
          refresh(null);
        } catch (error) {
          storage = null;
          show(`${error.name}: ${error.message}`, true);
          log(`${error.name}: ${error.message}`, "error");
          paintRaw();
        }
      });
    }

    try {
      build();
      log('seeded raw backend with "other:keep" — namespaced keys look like "app:<key>"', "muted");
      log("try namespace bad:ns to see TypeError, or the failing backend to see Error", "muted");
      refresh(null);
    } catch (error) {
      show(`${error.name}: ${error.message}`, true);
      log(`${error.name}: ${error.message}`, "error");
      paintRaw();
    }
  },
};

export default demo;
