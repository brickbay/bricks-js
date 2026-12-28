const demo = {
  name: "event-emitter",
  title: "Event emitter",
  family: "state",
  packageName: "@brickbay/bricks-js-event-emitter",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Browser modules that need a small typed event emitter with on, once, off, emit, and snapshot-safe dispatch.",
  description:
    "A tiny typed event emitter. Register listeners with on or once, remove them with off or the returned unsubscribe, emit a payload to a snapshot of listeners, and inspect listener counts.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "invalid event names or non-function listeners throw TypeError",
    "listener exceptions propagate to the emit caller, with once listeners already removed",
  ],
  exports: ["createEmitter"],
  api: [
    {
      name: "createEmitter",
      kind: "function",
      signature: "createEmitter<Events extends object = EventMap>(): EventEmitter<Events>",
      description: "Creates an empty typed emitter. Event names are keys of the Events map.",
    },
    {
      name: "EventEmitter",
      kind: "interface",
      signature:
        "on(event, listener): () => void\nonce(event, listener): () => void\noff(event, listener): void\nemit(event, ...payload): number\nlistenerCount(event): number\nclear(event?): void",
      description:
        "on/once return an idempotent unsubscribe; emit returns the number of listeners called; clear removes one event or all events.",
    },
    {
      name: "EventMap",
      kind: "type",
      signature: "type EventMap = Record<string, unknown>",
      description: "Default event map used when createEmitter is called without a type argument.",
    },
    {
      name: "Listener",
      kind: "type",
      signature: "type Listener<Payload> = (payload: Payload) => void",
      description: "Listener function stored for an event; receives the emitted payload.",
    },
  ],
  examples: [
    {
      title: "Typed events with on, once, and emit",
      language: "ts",
      code: `import { createEmitter } from "@brickbay/bricks-js-event-emitter";

interface Events {
  save: { id: string };
  reset: void;
}

const emitter = createEmitter<Events>();
const unsubscribe = emitter.on("save", (payload) => console.log(payload.id));
emitter.once("reset", () => console.log("reset"));

emitter.emit("save", { id: "a" }); // 1
emitter.emit("reset");             // 1 — once listener removed after firing
unsubscribe();
emitter.clear();`,
    },
    {
      title: "Remove a listener with off",
      language: "ts",
      code: `import { createEmitter } from "@brickbay/bricks-js-event-emitter";

const emitter = createEmitter();
const onTick = (payload: unknown) => console.log("tick", payload);

emitter.on("tick", onTick);
emitter.listenerCount("tick"); // 1
emitter.off("tick", onTick);
emitter.listenerCount("tick"); // 0`,
    },
  ],
  mount(root, { module, esc }) {
    const { createEmitter } = module;
    const emitter = createEmitter();
    let nextId = 0;
    let lastOnListener = null;

    root.innerHTML = `
      <div class="site-controls">
        <div class="site-control">
          <label class="site-control-label" for="ee-event">Event name</label>
          <input class="site-input" id="ee-event" data-event value="save" autocomplete="off" spellcheck="false">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="ee-payload">Payload (JSON or text)</label>
          <input class="site-input" id="ee-payload" data-payload value='{"id":"a"}' autocomplete="off" spellcheck="false">
        </div>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn site-btn-primary" data-action="on">on(event, listener)</button>
        <button type="button" class="site-btn" data-action="once">once(event, listener)</button>
        <button type="button" class="site-btn" data-action="emit">emit(event, payload)</button>
        <button type="button" class="site-btn site-btn-danger" data-action="off">off(event, last on listener)</button>
        <button type="button" class="site-btn" data-action="clear">clear(event)</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">State</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Delivery log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const eventInput = root.querySelector("[data-event]");
    const payloadInput = root.querySelector("[data-payload]");
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const deliveries = [];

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
    const currentEvent = () => eventInput.value.trim() || "save";
    const parsePayload = () => {
      const raw = payloadInput.value;
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    };
    const refresh = () => {
      show({
        event: currentEvent(),
        listenerCount: emitter.listenerCount(currentEvent()),
        deliveries,
        lastOnListener: lastOnListener ? lastOnListener.id : null,
      });
    };
    const addListener = (kind) => {
      const event = currentEvent();
      const id = `${kind}#${(nextId += 1)}`;
      const listener = (payload) => {
        const entry = `${id} on "${event}" received ${JSON.stringify(payload ?? null)}`;
        deliveries.push(entry);
        log(entry);
        refresh();
      };
      listener.id = id;
      try {
        if (kind === "on") {
          emitter.on(event, listener);
          lastOnListener = listener;
        } else {
          emitter.once(event, listener);
        }
        log(`registered ${id}${kind === "once" ? " (once)" : ""} for "${event}"`);
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    };

    root.querySelector('[data-action="on"]').addEventListener("click", () => addListener("on"));
    root.querySelector('[data-action="once"]').addEventListener("click", () => addListener("once"));
    root.querySelector('[data-action="emit"]').addEventListener("click", () => {
      const event = currentEvent();
      const payload = parsePayload();
      try {
        const called = emitter.emit(event, payload);
        log(`emit("${event}") called ${called} listener${called === 1 ? "" : "s"}`);
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`emit threw ${error.name}: ${error.message}`, "error");
      }
    });
    root.querySelector('[data-action="off"]').addEventListener("click", () => {
      const event = currentEvent();
      if (!lastOnListener) {
        log("no on() listener registered yet — nothing to remove", "muted");
        return;
      }
      try {
        emitter.off(event, lastOnListener);
        log(`off("${event}", ${lastOnListener.id}) removed it`);
        lastOnListener = null;
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`off threw ${error.name}: ${error.message}`, "error");
      }
    });
    root.querySelector('[data-action="clear"]').addEventListener("click", () => {
      const event = currentEvent();
      try {
        emitter.clear(event);
        log(`clear("${event}") removed all listeners for that event`);
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`clear threw ${error.name}: ${error.message}`, "error");
      }
    });

    log("emitter ready — add an on/once listener, then emit", "muted");
    refresh();
    return () => {
      try {
        emitter.clear();
      } catch {
        /* ignore */
      }
    };
  },
};

export default demo;
