export interface WebSocketLike {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: unknown) => void) | null;
  onclose: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export type ReconnectStatus = "idle" | "connecting" | "open" | "reconnecting" | "closed";

export interface CloseInfo {
  code: number | null;
  reason: string;
}

export interface ReconnectingWebSocketOptions {
  url: string;
  create?: (url: string) => WebSocketLike;
  reconnect?: boolean;
  minDelayMs?: number;
  maxDelayMs?: number;
  factor?: number;
  jitter?: number;
  random?: () => number;
  maxRetries?: number | null;
  setTimeout?: (callback: () => void, ms: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
  onOpen?: () => void;
  onMessage?: (data: unknown) => void;
  onClose?: (info: CloseInfo) => void;
  onError?: (error: unknown) => void;
  onStatus?: (status: ReconnectStatus) => void;
}

export interface ReconnectingWebSocket {
  status(): ReconnectStatus;
  connect(): void;
  send(data: string): boolean;
  close(code?: number, reason?: string): void;
}

function defaultCreate(): (url: string) => WebSocketLike {
  const Constructor = (globalThis as { WebSocket?: new (url: string) => WebSocketLike }).WebSocket;
  if (typeof Constructor !== "function") {
    throw new Error("websocket: no WebSocket implementation is available; pass create");
  }
  return (url: string) => new Constructor(url);
}

function extractMessageData(event: unknown): unknown {
  if (typeof event === "object" && event !== null && "data" in event) {
    return (event as { data: unknown }).data;
  }
  return event;
}

function extractCloseInfo(event: unknown): CloseInfo {
  if (typeof event === "object" && event !== null) {
    const code = "code" in event && typeof (event as { code: unknown }).code === "number"
      ? (event as { code: number }).code
      : null;
    const reason = "reason" in event && typeof (event as { reason: unknown }).reason === "string"
      ? (event as { reason: string }).reason
      : "";
    return { code, reason };
  }
  return { code: null, reason: "" };
}

function assertNumber(value: unknown, name: string, check: (value: number) => boolean, message: string): asserts value is number {
  if (typeof value !== "number" || !Number.isFinite(value) || !check(value)) {
    throw new RangeError(`websocket: ${name} ${message}`);
  }
}

export function createWebSocket(options: ReconnectingWebSocketOptions): ReconnectingWebSocket {
  if (typeof options !== "object" || options === null) {
    throw new TypeError("websocket: options are required");
  }
  if (typeof options.url !== "string" || options.url.trim() === "") {
    throw new TypeError("websocket: url must be a non-empty string");
  }
  if (options.create !== undefined && typeof options.create !== "function") {
    throw new TypeError("websocket: create must be a function when provided");
  }
  const create = options.create ?? defaultCreate();
  if (options.reconnect !== undefined && typeof options.reconnect !== "boolean") {
    throw new TypeError("websocket: reconnect must be a boolean");
  }
  const reconnect = options.reconnect !== false;
  const minDelayMs = options.minDelayMs ?? 500;
  const maxDelayMs = options.maxDelayMs ?? 10_000;
  const factor = options.factor ?? 2;
  const jitter = options.jitter ?? 0.2;
  assertNumber(minDelayMs, "minDelayMs", (value) => value >= 0, "must be a non-negative number");
  assertNumber(maxDelayMs, "maxDelayMs", (value) => value >= minDelayMs, "must be >= minDelayMs");
  assertNumber(factor, "factor", (value) => value >= 1, "must be >= 1");
  assertNumber(jitter, "jitter", (value) => value >= 0 && value <= 1, "must be between 0 and 1");
  if (options.maxRetries !== undefined && options.maxRetries !== null) {
    if (!Number.isInteger(options.maxRetries) || options.maxRetries < 0) {
      throw new RangeError("websocket: maxRetries must be a non-negative integer or null");
    }
  }
  const maxRetries = options.maxRetries ?? null;
  if (options.random !== undefined && typeof options.random !== "function") {
    throw new TypeError("websocket: random must be a function when provided");
  }
  const random = options.random ?? Math.random;
  const setTimeoutFn = options.setTimeout ?? ((callback: () => void, ms: number) => globalThis.setTimeout(callback, ms));
  const clearTimeoutFn = options.clearTimeout ?? ((handle: unknown) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>));
  for (const [name, value] of [
    ["setTimeout", setTimeoutFn],
    ["clearTimeout", clearTimeoutFn],
  ] as const) {
    if (typeof value !== "function") throw new TypeError(`websocket: ${name} must be a function`);
  }
  for (const name of ["onOpen", "onMessage", "onClose", "onError", "onStatus"] as const) {
    if (options[name] !== undefined && typeof options[name] !== "function") {
      throw new TypeError(`websocket: ${name} must be a function when provided`);
    }
  }

  let socket: WebSocketLike | null = null;
  let currentStatus: ReconnectStatus = "idle";
  let manualClose = false;
  let retries = 0;
  let timer: unknown = null;
  let hasTimer = false;

  function setStatus(next: ReconnectStatus): void {
    if (currentStatus === next) return;
    currentStatus = next;
    options.onStatus?.(next);
  }

  function clearTimer(): void {
    if (!hasTimer) return;
    hasTimer = false;
    clearTimeoutFn(timer);
    timer = null;
  }

  function scheduleReconnect(): void {
    if (manualClose) {
      setStatus("closed");
      return;
    }
    if (!reconnect || (maxRetries !== null && retries >= maxRetries)) {
      setStatus("closed");
      return;
    }
    retries += 1;
    const base = Math.min(maxDelayMs, minDelayMs * Math.pow(factor, retries - 1));
    const jittered = base * (1 - jitter + random() * jitter * 2);
    const delay = Math.max(0, Math.round(jittered));
    setStatus("reconnecting");
    hasTimer = true;
    timer = setTimeoutFn(() => {
      hasTimer = false;
      timer = null;
      if (manualClose) return;
      openSocket();
    }, delay);
  }

  function openSocket(): void {
    let created: WebSocketLike;
    try {
      created = create(options.url);
    } catch (error) {
      options.onError?.(error);
      scheduleReconnect();
      return;
    }
    socket = created;
    created.onopen = () => {
      if (socket !== created) return;
      retries = 0;
      setStatus("open");
      options.onOpen?.();
    };
    created.onmessage = (event) => {
      if (socket !== created) return;
      options.onMessage?.(extractMessageData(event));
    };
    created.onerror = (event) => {
      if (socket !== created) return;
      options.onError?.(event);
    };
    created.onclose = (event) => {
      if (socket !== created) return;
      socket = null;
      const info = extractCloseInfo(event);
      options.onClose?.(info);
      scheduleReconnect();
    };
  }

  return {
    status(): ReconnectStatus {
      return currentStatus;
    },
    connect(): void {
      if (currentStatus === "connecting" || currentStatus === "open" || currentStatus === "reconnecting") {
        return;
      }
      manualClose = false;
      retries = 0;
      clearTimer();
      setStatus("connecting");
      openSocket();
    },
    send(data: string): boolean {
      if (typeof data !== "string") {
        throw new TypeError("websocket: send data must be a string");
      }
      if (currentStatus !== "open" || !socket) return false;
      try {
        socket.send(data);
        return true;
      } catch (error) {
        options.onError?.(error);
        return false;
      }
    },
    close(code?: number, reason?: string): void {
      manualClose = true;
      clearTimer();
      const current = socket;
      socket = null;
      if (current) {
        try {
          current.close(code, reason);
        } catch (error) {
          options.onError?.(error);
        }
      }
      setStatus("closed");
      options.onClose?.({
        code: typeof code === "number" ? code : 1000,
        reason: typeof reason === "string" ? reason : "",
      });
    },
  };
}
