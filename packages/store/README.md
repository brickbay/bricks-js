# store

Typed observable state store with atomic updates, snapshot-safe subscriptions, and selector subscriptions.

## When to use

Use for app or feature state shared between components: `get`, `set`, `update`, `subscribe`, `select`, `reset`.

## Not for

Server cache with request deduplication: pair `fetch` with your own cache. Persistent storage: pass values to `storage` from a subscription.

## Install

Link `@brickbay/bricks-js-store` (or copy `packages/store/` into the app).

```ts
import { createStore } from "@brickbay/bricks-js-store";

const store = createStore({ initial: { count: 0 } });
const off = store.select((s) => s.count, (count) => console.log(count), { immediate: true });
store.update((s) => ({ ...s, count: s.count + 1 }));
off();
```

## API

- `createStore({ initial, equals? })` -> `Store<T>`. Validates options at creation.
- `store.get()` returns the current value.
- `store.set(next)` replaces the value and notifies listeners when `equals(current, next)` is false (default `Object.is`).
- `store.update(fn)` computes the next value from the current one.
- `store.subscribe(listener)` returns an idempotent unsubscribe. Dispatch is snapshot-safe: listeners added or removed during notify do not change the current dispatch.
- `store.select(selector, listener, { equals?, immediate? })` subscribes to a derived value and calls `listener(selected, value)` only when the selected value changes.
- `store.reset()` sets the value back to `initial`.

## Behavior

Listener errors do not stop other listeners: every listener runs, then the first error is rethrown. Selector subscriptions compute `selector(value)` at subscribe time and on every change; a throwing selector propagates from the store publish call.

## Failure modes

- Missing `options` or `initial` throws `TypeError`; non-function `equals`, `listener`, `updater`, or `selector` throws `TypeError`.
- Listener or selector errors propagate out of `set`/`update` after the state has changed.

## Capabilities

Offline, no network, in-memory only (not durable), safe to call concurrently, no admin.
