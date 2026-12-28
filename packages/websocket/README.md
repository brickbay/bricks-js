# websocket

Reconnecting WebSocket client with injectable socket factory, deterministic backoff/jitter, status transitions, and bounded retries.

## When to use

Use for browser or Node apps that need a resilient WebSocket connection (chat, live updates, multiplayer) without bespoke reconnect logic.

## Not for

Server-sent events: use an SSE client. Plain request/response: use `fetch`.

## Install

Link `@brickbay/bricks-js-websocket` (or copy `packages/websocket/`).

```ts
import { createWebSocket } from "@brickbay/bricks-js-websocket";

const ws = createWebSocket({
  url: "wss://example.test/ws",
  onMessage: (data) => handle(JSON.parse(String(data))),
  onStatus: (status) => setIndicator(status),
});
ws.connect();
ws.send(JSON.stringify({ type: "ping" }));
```

## API

- `createWebSocket({ url, create?, reconnect?, minDelayMs?, maxDelayMs?, factor?, jitter?, random?, maxRetries?, setTimeout?, clearTimeout?, onOpen?, onMessage?, onClose?, onError?, onStatus? })` -> `{ status, connect, send, close }`.
- `create` defaults to `globalThis.WebSocket`; when missing, creation throws.
- Delays: `min(maxDelayMs, minDelayMs * factor^(retry-1))`, multiplied by `(1 - jitter + random() * 2 * jitter)`, rounded; defaults 500 ms, 10 s, factor 2, jitter 0.2.
- `maxRetries` defaults to `null` (unlimited); `reconnect` defaults to `true`.
- Statuses: `idle`, `connecting`, `open`, `reconnecting`, `closed`.

## Behavior

`connect()` is a no-op while connecting, open, or reconnecting. On open, retries reset. On close, `onClose` runs and a reconnect is scheduled unless manual or retries are exhausted. `connect()` after a manual close starts fresh. `send(data)` accepts strings only and returns `false` unless open; socket send errors go to `onError` and return `false`. `close()` clears pending timers, closes the socket, sets `closed`, and calls `onClose`. Listeners from stale sockets are ignored.

## Failure modes

- Missing `url`, non-function `create`/`random`/timer/callback options, or non-boolean `reconnect` throws `TypeError`.
- Out-of-range `minDelayMs`, `maxDelayMs`, `factor`, `jitter`, or `maxRetries` throws `RangeError`.
- No `create` and no global `WebSocket` throws `Error` at creation.
- Constructor failures and socket errors call `onError`; constructor failures still follow the retry policy. Non-string `send` throws `TypeError`.

## Capabilities

Requires network (`offline: false`, `network: true`), no persistence, safe to call concurrently, no admin.
