const demo = {
  name: "store",
  title: "Store",
  family: "state",
  packageName: "@brickbay/bricks-js-store",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Browser or Node code that needs a small typed observable store with atomic set/update, snapshot-safe subscriptions, and selector subscriptions.",
  description:
    "A small typed observable store: read with get, replace with set, derive with update or select, rest with reset, and subscribe with snapshot-safe dispatch that keeps notifying other listeners when one throws.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "missing options or initial throws TypeError",
    "non-function listener, updater, selector, or equals throws TypeError",
    "listener and selector errors propagate from set or update after state changes",
  ],
  exports: ["createStore"],
  api: [
    {
      name: "createStore",
      kind: "function",
      signature: "createStore<T>(options: StoreOptions<T>): Store<T>",
      description: "Creates a store with an initial value and an optional equality function (default Object.is).",
    },
    {
      name: "Store",
      kind: "interface",
      signature:
        "get(): T\nset(next: T): void\nupdate(updater: (current: T) => T): void\nsubscribe(listener: (value: T) => void): () => void\nselect<S>(selector: (value: T) => S, listener: (selected: S, value: T) => void, options?: SelectOptions<S>): () => void\nreset(): void",
      description:
        "set and update notify subscribers when the value changes; subscribe and select return idempotent unsubscribes; reset restores the initial value.",
    },
    {
      name: "StoreOptions",
      kind: "interface",
      signature: "interface StoreOptions<T> { initial: T; equals?: (a: T, b: T) => boolean }",
      description: "Creation options; equals overrides the default Object.is comparison.",
    },
    {
      name: "SelectOptions",
      kind: "interface",
      signature: "interface SelectOptions<S> { equals?: (a: S, b: S) => boolean; immediate?: boolean }",
      description: "Selector options; equals compares selected values and immediate fires the listener on subscribe.",
    },
    {
      name: "StoreListener",
      kind: "type",
      signature: "type StoreListener<T> = (value: T) => void",
      description: "Listener passed to subscribe; invoked with the new value after a change.",
    },
  ],
  examples: [
    {
      title: "Counter store with update and select",
      language: "ts",
      code: `import { createStore } from "@brickbay/bricks-js-store";

const store = createStore({ initial: { count: 0, todos: [] as string[] } });

const offSelect = store.select(
  (state) => state.count,
  (count) => console.log("count is now", count),
  { immediate: true }, // fires with 0 right away
);

store.update((state) => ({ ...state, count: state.count + 1 })); // 1
store.set({ count: 10, todos: ["ship docs"] });
store.reset(); // back to { count: 0, todos: [] }
offSelect();`,
    },
    {
      title: "Snapshot-safe listeners",
      language: "ts",
      code: `import { createStore } from "@brickbay/bricks-js-store";

const store = createStore({ initial: 0 });
const off = store.subscribe((value) => {
  console.log("value", value);
  if (value === 1) off(); // removing during dispatch does not disturb this pass
});

store.set(1);
store.set(2); // listener no longer runs`,
    },
  ],
  mount(root, { module }) {
    const { createStore } = module;
    const initial = { count: 0, todos: [] };
    let store;
    let offSubscribe = null;
    let offSelect = null;
    let todoId = 0;
    let notifications = 0;

    root.innerHTML = `
      <div class="site-action-row">
        <button type="button" class="site-btn site-btn-primary" data-action="inc">update: count + 1</button>
        <button type="button" class="site-btn" data-action="dec">update: count - 1</button>
        <button type="button" class="site-btn" data-action="set">set(): count = 10</button>
        <button type="button" class="site-btn" data-action="add-todo">update: add todo</button>
        <button type="button" class="site-btn" data-action="toggle-todo">update: toggle first todo</button>
        <button type="button" class="site-btn" data-action="reset">reset()</button>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn" data-action="subscribe" aria-pressed="false">subscribe(listener)</button>
        <button type="button" class="site-btn" data-action="select" aria-pressed="false">select(count, { immediate: true })</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">store.get()</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Subscription log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const subscribeBtn = root.querySelector('[data-action="subscribe"]');
    const selectBtn = root.querySelector('[data-action="select"]');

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
      show({
        state: store.get(),
        subscribed: offSubscribe !== null,
        selectedCount: offSelect !== null,
        notifications,
      });
    };
    const run = (fn) => {
      try {
        fn();
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    };

    try {
      store = createStore({ initial });
    } catch (error) {
      show(`${error.name}: ${error.message}`, true);
      return;
    }

    root.querySelector('[data-action="inc"]').addEventListener("click", () =>
      run(() => {
        store.update((state) => ({ ...state, count: state.count + 1 }));
        log("update((s) => ({ ...s, count: s.count + 1 }))");
      }),
    );
    root.querySelector('[data-action="dec"]').addEventListener("click", () =>
      run(() => {
        store.update((state) => ({ ...state, count: state.count - 1 }));
        log("update((s) => ({ ...s, count: s.count - 1 }))");
      }),
    );
    root.querySelector('[data-action="set"]').addEventListener("click", () =>
      run(() => {
        store.set({ ...store.get(), count: 10 });
        log("set({ ...state, count: 10 })");
      }),
    );
    root.querySelector('[data-action="add-todo"]').addEventListener("click", () =>
      run(() => {
        todoId += 1;
        store.update((state) => ({
          ...state,
          todos: [...state.todos, { id: todoId, text: `Todo ${todoId}`, done: false }],
        }));
        log(`update: added todo #${todoId}`);
      }),
    );
    root.querySelector('[data-action="toggle-todo"]').addEventListener("click", () =>
      run(() => {
        const state = store.get();
        if (state.todos.length === 0) {
          log("no todos yet — add one first", "muted");
          return;
        }
        store.update((current) => ({
          ...current,
          todos: current.todos.map((todo, index) =>
            index === 0 ? { ...todo, done: !todo.done } : todo,
          ),
        }));
        log("update: toggled first todo");
      }),
    );
    root.querySelector('[data-action="reset"]').addEventListener("click", () =>
      run(() => {
        store.reset();
        log("reset() — back to initial value");
      }),
    );

    subscribeBtn.addEventListener("click", () => {
      try {
        if (offSubscribe) {
          offSubscribe();
          offSubscribe = null;
          log("unsubscribed store listener", "muted");
        } else {
          offSubscribe = store.subscribe((value) => {
            notifications += 1;
            log(`listener: ${JSON.stringify(value)}`);
            refresh();
          });
          log("subscribed store listener");
        }
        subscribeBtn.setAttribute("aria-pressed", String(offSubscribe !== null));
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
      }
    });

    selectBtn.addEventListener("click", () => {
      try {
        if (offSelect) {
          offSelect();
          offSelect = null;
          log("unsubscribed select listener", "muted");
        } else {
          offSelect = store.select(
            (state) => state.count,
            (selected, value) => {
              log(`select(count): count=${selected} (todos: ${value.todos.length})`);
            },
            { immediate: true },
          );
          log("subscribed select(state => state.count, { immediate: true })");
        }
        selectBtn.setAttribute("aria-pressed", String(offSelect !== null));
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
      }
    });

    log("store ready — initial { count: 0, todos: [] }", "muted");
    refresh();
    return () => {
      if (offSubscribe) offSubscribe();
      if (offSelect) offSelect();
    };
  },
};

export default demo;
