import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import { createWebSocket, type ReconnectingWebSocketOptions, type WebSocketLike } from "./index.ts";

class FakeSocket implements WebSocketLike {
  readyState = 0;
  sent: string[] = [];
  closedWith: { code?: number; reason?: string } | null = null;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: unknown) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;

  readonly url: string;

  constructor(url: string) {
    this.url = url;
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(code?: number, reason?: string): void {
    this.closedWith = { code, reason };
    this.readyState = 3;
  }

  open(): void {
    this.readyState = 1;
    this.onopen?.({});
  }

  message(data: unknown): void {
    this.onmessage?.({ data });
  }

  serverClose(code = 1006, reason = "drop"): void {
    this.readyState = 3;
    this.onclose?.({ code, reason });
  }

  fail(error: unknown): void {
    this.onerror?.(error);
  }
}

function fakeTimers() {
  const timers: Array<{ fn: () => void; ms: number; cleared: boolean }> = [];
  return {
    timers,
    setTimeout(fn: () => void, ms: number) {
      const entry = { fn, ms, cleared: false };
      timers.push(entry);
      return entry;
    },
    clearTimeout(handle: unknown) {
      (handle as { cleared: boolean }).cleared = true;
    },
    runNext() {
      const next = timers.find((entry) => !entry.cleared);
      assert.ok(next, "expected a timer");
      next.cleared = true;
      next.fn();
    },
  };
}

function setup(extra: Partial<ReconnectingWebSocketOptions> = {}) {
  const sockets: FakeSocket[] = [];
  const timers = fakeTimers();
  const events: string[] = [];
  const client = createWebSocket({
    url: "wss://example.test/ws",
    create: (url) => {
      const socket = new FakeSocket(url);
      sockets.push(socket);
      return socket;
    },
    random: () => 0.5,
    jitter: 0,
    minDelayMs: 500,
    maxDelayMs: 5000,
    factor: 2,
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    onOpen: () => events.push("open"),
    onMessage: (data) => events.push(`message:${String(data)}`),
    onClose: (info) => events.push(`close:${info.code}:${info.reason}`),
    onError: (error) => events.push(`error:${String(error)}`),
    onStatus: (status) => events.push(`status:${status}`),
    ...extra,
  });
  return { client, sockets, timers, events };
}

test("websocket connects, opens, receives, and sends", () => {
  const { client, sockets, events } = setup();
  assert.equal(client.status(), "idle");
  assert.equal(client.send("early"), false);
  client.connect();
  client.connect();
  assert.equal(client.status(), "connecting");
  assert.equal(sockets.length, 1);
  sockets[0]?.open();
  assert.equal(client.status(), "open");
  sockets[0]?.message("hello");
  assert.equal(client.send("payload"), true);
  assert.deepEqual(sockets[0]?.sent, ["payload"]);
  assert.deepEqual(events, ["status:connecting", "status:open", "open", "message:hello"]);
});

test("websocket reconnects with exponential backoff and resets after open", () => {
  const { client, sockets, timers, events } = setup();
  client.connect();
  sockets[0]?.open();
  sockets[0]?.serverClose(1006, "drop");
  assert.equal(client.status(), "reconnecting");
  assert.equal(timers.timers[0]?.ms, 500);
  timers.runNext();
  assert.equal(sockets.length, 2);
  sockets[1]?.serverClose(1006, "drop");
  assert.equal(timers.timers[1]?.ms, 1000);
  timers.runNext();
  assert.equal(sockets.length, 3);
  sockets[2]?.open();
  sockets[2]?.serverClose(1006, "drop");
  assert.equal(timers.timers[2]?.ms, 500);
  assert.ok(events.includes("close:1006:drop"));
});

test("websocket stops after maxRetries or when reconnect is false", () => {
  const limited = setup({ maxRetries: 1 });
  limited.client.connect();
  limited.sockets[0]?.serverClose();
  assert.equal(limited.client.status(), "reconnecting");
  limited.timers.runNext();
  assert.equal(limited.sockets.length, 2);
  limited.sockets[1]?.serverClose();
  assert.equal(limited.client.status(), "closed");
  assert.equal(limited.timers.timers.filter((entry) => !entry.cleared).length, 0);

  const noReconnect = setup({ reconnect: false });
  noReconnect.client.connect();
  noReconnect.sockets[0]?.serverClose();
  assert.equal(noReconnect.client.status(), "closed");
  assert.equal(noReconnect.sockets.length, 1);
});

test("websocket close is manual, idempotent, and clears pending retries", () => {
  const openCase = setup();
  openCase.client.connect();
  openCase.sockets[0]?.open();
  openCase.client.close(1000, "bye");
  assert.equal(openCase.client.status(), "closed");
  assert.deepEqual(openCase.sockets[0]?.closedWith, { code: 1000, reason: "bye" });
  assert.ok(openCase.events.includes("close:1000:bye"));
  assert.equal(openCase.timers.timers.length, 0);
  assert.equal(openCase.sockets.length, 1);

  const retryCase = setup();
  retryCase.client.connect();
  retryCase.sockets[0]?.open();
  retryCase.sockets[0]?.serverClose();
  assert.equal(retryCase.client.status(), "reconnecting");
  retryCase.client.close();
  assert.equal(retryCase.client.status(), "closed");
  assert.ok(retryCase.timers.timers.every((entry) => entry.cleared));
  assert.equal(retryCase.sockets.length, 1);
  assert.equal(retryCase.client.status(), "closed");
});

test("websocket reports constructor and error events and validates options", () => {
  let attempts = 0;
  const timers = fakeTimers();
  const errors: unknown[] = [];
  const client = createWebSocket({
    url: "wss://example.test/ws",
    create: () => {
      attempts += 1;
      throw new Error("offline");
    },
    minDelayMs: 100,
    jitter: 0,
    random: () => 0.5,
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    onError: (error) => errors.push(error),
    onStatus: () => {},
  });
  client.connect();
  assert.equal(attempts, 1);
  assert.equal(client.status(), "reconnecting");
  assert.match(String(errors[0]), /offline/);

  assert.throws(() => createWebSocket(cast<ReconnectingWebSocketOptions>(null)), TypeError);
  assert.throws(() => createWebSocket({ url: " " }), TypeError);
  assert.throws(() => createWebSocket(cast<ReconnectingWebSocketOptions>({ url: "wss://x", create: 1 })), TypeError);
  assert.throws(() => createWebSocket({ url: "wss://x", create: () => new FakeSocket("x"), factor: 0.5 }), RangeError);
  assert.throws(() => createWebSocket({ url: "wss://x", create: () => new FakeSocket("x"), jitter: 2 }), RangeError);
  assert.throws(() => createWebSocket({ url: "wss://x", create: () => new FakeSocket("x"), maxRetries: -1 }), RangeError);
  assert.throws(() => createWebSocket({ url: "wss://x", create: () => new FakeSocket("x"), reconnect: "yes" as never }), TypeError);
  const plain = createWebSocket({ url: "wss://x", create: () => new FakeSocket("x") });
  assert.throws(() => plain.send(cast(1 as never)), TypeError);
});
