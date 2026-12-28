const demo = {
  name: "websocket",
  title: "Reconnecting WebSocket",
  family: "network-browser",
  packageName: "@brickbay/bricks-js-websocket",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Browser or Node apps that need a resilient WebSocket connection with bounded retries, exponential backoff and jitter, status events, and an injectable socket factory.",
  description:
    "A reconnecting WebSocket client with an injectable socket factory: status transitions (idle, connecting, open, reconnecting, closed), deterministic exponential backoff with jitter, bounded retries, and callbacks for open/message/close/error.",
  capabilities: {
    offline: false,
    network: true,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "missing url or bad option types throw TypeError",
    "out-of-range backoff or retry numbers throw RangeError",
    "no WebSocket implementation and no create factory throws Error at creation",
    "constructor failures and socket errors call onError and follow the retry policy",
    "send of a non-string throws TypeError; send while closed returns false",
  ],
  exports: ["createWebSocket"],
  api: [
    {
      name: "createWebSocket",
      kind: "function",
      signature: "createWebSocket(options: ReconnectingWebSocketOptions): ReconnectingWebSocket",
      description:
        "Validates options synchronously and returns the controller. create defaults to globalThis.WebSocket; missing implementation throws Error when createWebSocket is called.",
    },
    {
      name: "ReconnectingWebSocket",
      kind: "interface",
      signature:
        "status(): ReconnectStatus\nconnect(): void\nsend(data: string): boolean\nclose(code?: number, reason?: string): void",
      description:
        "connect() is a no-op while connecting/open/reconnecting; send() accepts strings only and returns false unless open; close() is manual and clears pending retry timers.",
    },
    {
      name: "ReconnectingWebSocketOptions",
      kind: "interface",
      signature:
        "interface ReconnectingWebSocketOptions {\n  url: string\n  create?: (url: string) => WebSocketLike\n  reconnect?: boolean\n  minDelayMs?: number\n  maxDelayMs?: number\n  factor?: number\n  jitter?: number\n  random?: () => number\n  maxRetries?: number | null\n  setTimeout?: (callback: () => void, ms: number) => unknown\n  clearTimeout?: (handle: unknown) => void\n  onOpen?: () => void\n  onMessage?: (data: unknown) => void\n  onClose?: (info: CloseInfo) => void\n  onError?: (error: unknown) => void\n  onStatus?: (status: ReconnectStatus) => void\n}",
      description:
        "Defaults: reconnect true, minDelayMs 500, maxDelayMs 10000, factor 2, jitter 0.2, maxRetries null (unlimited). Delay is min(maxDelayMs, minDelayMs * factor^(retry-1)) times (1 - jitter + random() * 2 * jitter), rounded.",
    },
    {
      name: "WebSocketLike",
      kind: "interface",
      signature:
        "interface WebSocketLike { readonly readyState: number; send(data: string): void; close(code?: number, reason?: string): void; onopen: ((event: unknown) => void) | null; onmessage: ((event: unknown) => void) | null; onclose: ((event: unknown) => void) | null; onerror: ((event: unknown) => void) | null }",
      description: "Minimal socket shape returned by create(url); the demo supplies a mock implementation.",
    },
    {
      name: "ReconnectStatus",
      kind: "type",
      signature: 'type ReconnectStatus = "idle" | "connecting" | "open" | "reconnecting" | "closed"',
      description: "Connection status reported by status() and onStatus.",
    },
    {
      name: "CloseInfo",
      kind: "interface",
      signature: "interface CloseInfo { code: number | null; reason: string }",
      description: "Close information passed to onClose.",
    },
  ],
  examples: [
    {
      title: "Connect and send with reconnects",
      language: "ts",
      code: `import { createWebSocket } from "@brickbay/bricks-js-websocket";

const ws = createWebSocket({
  url: "wss://example.test/ws",
  minDelayMs: 500,
  maxDelayMs: 10_000,
  maxRetries: 5,
  onStatus: (status) => setIndicator(status),
  onMessage: (data) => handle(JSON.parse(String(data))),
  onClose: (info) => console.log("closed", info.code, info.reason),
});

ws.connect();
ws.status(); // "connecting"
ws.send(JSON.stringify({ type: "ping" })); // false until open
ws.close(1000, "done"); // manual close — no reconnect`,
    },
    {
      title: "Deterministic backoff in tests",
      language: "ts",
      code: `import { createWebSocket } from "@brickbay/bricks-js-websocket";

const timers: Array<{ callback: () => void; ms: number }> = [];
const ws = createWebSocket({
  url: "wss://example.test/ws",
  create: () => fakeSocket,
  random: () => 0.5,
  setTimeout: (callback, ms) => {
    timers.push({ callback, ms });
    return timers.length;
  },
  clearTimeout: () => {},
});
ws.connect();
fakeSocket.onclose?.({ code: 1006 });
timers[0]?.ms; // 500 — first retry uses minDelayMs`,
    },
  ],
  mount(root, { module }) {
    const { createWebSocket } = module;
    let ws = null;
    let generation = 0;
    let activeTimers = new Set();
    let activeSocket = null;
    let socketSeq = 0;
    const sentMessages = [];
    const receivedMessages = [];

    root.innerHTML = `
      <div class="site-controls" style="padding:0;">
        <div class="site-control">
          <label class="site-control-label" for="ws-message">Message</label>
          <input class="site-input" id="ws-message" data-message value="hello" autocomplete="off">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="ws-min">minDelayMs</label>
          <input class="site-input" id="ws-min" data-opt="minDelayMs" type="number" value="500">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="ws-max">maxDelayMs</label>
          <input class="site-input" id="ws-max" data-opt="maxDelayMs" type="number" value="10000">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="ws-factor">factor</label>
          <input class="site-input" id="ws-factor" data-opt="factor" type="number" step="0.1" value="2">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="ws-jitter">jitter (0–1)</label>
          <input class="site-input" id="ws-jitter" data-opt="jitter" type="number" step="0.05" value="0.2">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="ws-retries">maxRetries</label>
          <select class="site-input" id="ws-retries" data-opt="maxRetries">
            <option value="">null (unlimited)</option>
            <option value="0">0</option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
          </select>
        </div>
        <label class="site-control site-control-check">
          <input type="checkbox" data-opt="reconnect" checked>
          <span class="site-control-label">reconnect (default true)</span>
        </label>
        <div class="site-control">
          <span class="site-control-label">random()</span>
          <span class="site-pill" style="width:max-content;">fixed at 0.5 for deterministic delays</span>
        </div>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn" data-action="rebuild">Apply settings &amp; rebuild</button>
        <button type="button" class="site-btn site-btn-primary" data-action="connect">connect()</button>
        <button type="button" class="site-btn" data-action="send">send(message)</button>
        <button type="button" class="site-btn site-btn-danger" data-action="close">close(1000, "bye")</button>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn" data-mock="open">mock socket → open</button>
        <button type="button" class="site-btn" data-mock="message">mock socket → message</button>
        <button type="button" class="site-btn" data-mock="error">mock socket → error</button>
        <button type="button" class="site-btn" data-mock="drop">mock socket → close 1006</button>
        <button type="button" class="site-btn" data-action="timer">fire reconnect timer</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Status &amp; state</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Event log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const messageEl = root.querySelector("[data-message]");
    const readoutEl = root.querySelector("[data-readout]");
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
    const currentOptions = () => {
      const value = (name) => root.querySelector(`[data-opt="${name}"]`);
      return {
        minDelayMs: Number(value("minDelayMs").value),
        maxDelayMs: Number(value("maxDelayMs").value),
        factor: Number(value("factor").value),
        jitter: Number(value("jitter").value),
        maxRetries: value("maxRetries").value === "" ? null : Number(value("maxRetries").value),
        reconnect: value("reconnect").checked,
      };
    };
    const refresh = () => {
      const options = currentOptions();
      show({
        status: ws ? ws.status() : "n/a",
        activeSocket: activeSocket ? `mock#${activeSocket.id}` : null,
        pendingTimersMs: Array.from(activeTimers).map((timer) => timer.ms),
        sent: sentMessages,
        received: receivedMessages,
        options: { ...options, random: 0.5 },
      });
    };

    const build = () => {
      const gen = (generation += 1);
      activeSocket = null;
      if (ws) {
        try {
          ws.close(1000, "rebuild");
        } catch {
          /* ignore */
        }
      }
      ws = null;
      const options = currentOptions();
      const timers = new Set();
      activeTimers = timers;
      const guard = (fn) => (value) => {
        if (gen !== generation) return;
        fn(value);
      };
      const makeSocket = (url) => {
        socketSeq += 1;
        const id = socketSeq;
        const socket = {
          id,
          readyState: 0,
          sent: [],
          send(data) {
            if (socket.readyState === 3) throw new Error("mock socket is closed");
            socket.sent.push(data);
            log(`mock#${id}.send(${JSON.stringify(data)})`);
          },
          close(code, reason) {
            socket.readyState = 3;
            log(`mock#${id}.close(${code ?? "undefined"}, ${JSON.stringify(reason ?? "")})`);
          },
          onopen: null,
          onmessage: null,
          onclose: null,
          onerror: null,
        };
        activeSocket = socket;
        log(`create("${url}") → mock#${id}`);
        refresh();
        return socket;
      };
      ws = createWebSocket({
        url: "wss://demo.test/ws",
        create: makeSocket,
        reconnect: options.reconnect,
        minDelayMs: options.minDelayMs,
        maxDelayMs: options.maxDelayMs,
        factor: options.factor,
        jitter: options.jitter,
        maxRetries: options.maxRetries,
        random: () => 0.5,
        setTimeout: (callback, ms) => {
          const handle = { callback, ms };
          timers.add(handle);
          log(`setTimeout(reconnect, ${ms}ms)`);
          refresh();
          return handle;
        },
        clearTimeout: (handle) => {
          if (handle) timers.delete(handle);
        },
        onOpen: guard(() => {
          log("onOpen");
          refresh();
        }),
        onMessage: guard((data) => {
          receivedMessages.push(data);
          log(`onMessage(${JSON.stringify(data)})`);
          refresh();
        }),
        onClose: guard((info) => {
          log(`onClose(code=${info.code}, reason=${JSON.stringify(info.reason)})`);
          refresh();
        }),
        onError: guard((error) => {
          log(`onError(${error && error.message ? error.message : String(error)})`, "error");
          refresh();
        }),
        onStatus: guard((status) => {
          log(`onStatus("${status}")`);
          refresh();
        }),
      });
      log(
        `controller ready — reconnect=${options.reconnect}, retries=${options.maxRetries ?? "null"}, ` +
          `min=${options.minDelayMs}, max=${options.maxDelayMs}, factor=${options.factor}, jitter=${options.jitter}`,
        "muted",
      );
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

    root.querySelector('[data-action="rebuild"]').addEventListener("click", () => {
      try {
        build();
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    });
    root.querySelector('[data-action="connect"]').addEventListener("click", () =>
      attempt(() => {
        ws.connect();
        log("connect()");
      }),
    );
    root.querySelector('[data-action="send"]').addEventListener("click", () =>
      attempt(() => {
        const ok = ws.send(messageEl.value);
        if (ok) sentMessages.push(messageEl.value);
        log(`send(${JSON.stringify(messageEl.value)}) -> ${ok}${ok ? "" : " (socket not open)"}`);
      }),
    );
    root.querySelector('[data-action="close"]').addEventListener("click", () =>
      attempt(() => {
        ws.close(1000, "bye");
        activeSocket = null;
        log('close(1000, "bye") — manual close stops reconnecting');
      }),
    );
    root.querySelector('[data-action="timer"]').addEventListener("click", () =>
      attempt(() => {
        const next = activeTimers.values().next().value;
        if (!next) {
          log("no pending reconnect timer", "muted");
          return;
        }
        activeTimers.delete(next);
        log(`fire reconnect timer (${next.ms}ms)`);
        next.callback();
      }),
    );
    root.querySelector('[data-mock="open"]').addEventListener("click", () =>
      attempt(() => {
        if (!activeSocket) {
          log("no mock socket yet — click connect() first", "muted");
          return;
        }
        activeSocket.readyState = 1;
        log(`mock#${activeSocket.id}.onopen({})`);
        activeSocket.onopen?.({});
      }),
    );
    root.querySelector('[data-mock="message"]').addEventListener("click", () =>
      attempt(() => {
        if (!activeSocket) {
          log("no mock socket yet — click connect() and open it first", "muted");
          return;
        }
        const data = messageEl.value;
        log(`mock#${activeSocket.id}.onmessage({ data: ${JSON.stringify(data)} })`);
        activeSocket.onmessage?.({ data });
      }),
    );
    root.querySelector('[data-mock="error"]').addEventListener("click", () =>
      attempt(() => {
        if (!activeSocket) {
          log("no mock socket yet — click connect() first", "muted");
          return;
        }
        log(`mock#${activeSocket.id}.onerror(Error("socket error"))`);
        activeSocket.onerror?.(new Error("socket error"));
      }),
    );
    root.querySelector('[data-mock="drop"]').addEventListener("click", () =>
      attempt(() => {
        if (!activeSocket) {
          log("no mock socket yet — click connect() first", "muted");
          return;
        }
        const socket = activeSocket;
        activeSocket = null;
        socket.readyState = 3;
        log(`mock#${socket.id}.onclose({ code: 1006, reason: "network drop" })`);
        socket.onclose?.({ code: 1006, reason: "network drop" });
      }),
    );

    try {
      build();
      refresh();
    } catch (error) {
      show(`${error.name}: ${error.message}`, true);
      log(`${error.name}: ${error.message}`, "error");
    }

    log("try connect → open → send → drop, then fire the reconnect timer", "muted");
    return () => {
      generation += 1;
      if (ws) {
        try {
          ws.close(1000, "unmount");
        } catch {
          /* ignore */
        }
      }
    };
  },
};

export default demo;
