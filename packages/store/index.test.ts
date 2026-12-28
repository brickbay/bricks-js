import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import { createStore, type SelectOptions, type StoreOptions } from "./index.ts";

test("store gets, sets, updates, and skips equal values", () => {
  const store = createStore({ initial: 1 });
  const seen: number[] = [];
  store.subscribe((value) => seen.push(value));
  store.set(1);
  store.set(2);
  store.update((value) => value + 3);
  store.set(5);
  assert.equal(store.get(), 5);
  assert.deepEqual(seen, [2, 5]);
});

test("store unsubscribe is idempotent and snapshot-safe during notify", () => {
  const store = createStore({ initial: 0 });
  const calls: string[] = [];
  const offA = store.subscribe((value) => {
    calls.push(`a:${value}`);
    offB();
  });
  const offB = store.subscribe((value) => calls.push(`b:${value}`));
  store.set(1);
  store.set(2);
  offA();
  offA();
  assert.deepEqual(calls, ["a:1", "b:1", "a:2"]);
});

test("store select emits only on selected changes and supports immediate", () => {
  const store = createStore({ initial: { count: 0, name: "a" } });
  const counts: number[] = [];
  const names: string[] = [];
  store.select((state) => state.count, (count) => counts.push(count), {
    immediate: true,
  });
  store.select((state) => state.name, (name) => names.push(name), { immediate: true });
  store.set({ count: 0, name: "b" });
  store.set({ count: 1, name: "b" });
  store.update((state) => ({ ...state, count: 1, name: "c" }));
  assert.deepEqual(counts, [0, 1]);
  assert.deepEqual(names, ["a", "b", "c"]);
});

test("store runs every listener even when one throws, then rethrows the first error", () => {
  const store = createStore({ initial: 0 });
  const calls: number[] = [];
  store.subscribe(() => {
    throw new Error("boom");
  });
  store.subscribe((value) => calls.push(value));
  assert.throws(() => store.set(1), /boom/);
  assert.deepEqual(calls, [1]);
  assert.equal(store.get(), 1);
});

test("store reset returns to the initial value and custom equals applies", () => {
  const store = createStore({ initial: { n: 1 }, equals: (a, b) => a.n === b.n });
  const seen: number[] = [];
  store.subscribe((value) => seen.push(value.n));
  store.set({ n: 1 });
  store.set({ n: 2 });
  store.reset();
  assert.deepEqual(seen, [2, 1]);
});

test("store rejects bad options and callbacks", () => {
  assert.throws(() => createStore(cast<StoreOptions<number>>(null)), TypeError);
  assert.throws(() => createStore(cast<StoreOptions<number>>({})), TypeError);
  assert.throws(() => createStore(cast<StoreOptions<number>>({ initial: 1, equals: 1 })), TypeError);
  const store = createStore({ initial: 1 });
  assert.throws(() => store.subscribe(cast(null as never)), TypeError);
  assert.throws(() => store.update(cast(1 as never)), TypeError);
  assert.throws(
    () => store.select<number>(cast(null as never), () => {}),
    TypeError,
  );
  assert.throws(() => store.select((value: number) => value, cast(null as never)), TypeError);
  assert.throws(
    () => store.select((value: number) => value, () => {}, cast<SelectOptions<number>>({ equals: 1 })),
    TypeError,
  );
});
