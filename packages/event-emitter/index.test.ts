import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import { createEmitter } from "./index.ts";

interface Events {
  save: { id: string };
  reset: void;
}

test("on delivers typed payloads and returns an idempotent unsubscribe", () => {
  const emitter = createEmitter<Events>();
  const seen: string[] = [];
  const unsubscribe = emitter.on("save", (payload) => seen.push(payload.id));

  assert.equal(emitter.emit("save", { id: "a" }), 1);
  assert.equal(emitter.emit("save", { id: "b" }), 1);
  unsubscribe();
  unsubscribe();
  assert.equal(emitter.emit("save", { id: "c" }), 0);
  assert.deepEqual(seen, ["a", "b"]);
});

test("void events emit without a payload", () => {
  const emitter = createEmitter<Events>();
  let resets = 0;
  emitter.on("reset", () => {
    resets += 1;
  });
  assert.equal(emitter.emit("reset"), 1);
  assert.equal(resets, 1);
});

test("once runs a single time and off removes original listeners", () => {
  const emitter = createEmitter<Events>();
  const seen: string[] = [];
  const listener = (payload: { id: string }) => seen.push(payload.id);
  emitter.once("save", listener);
  assert.equal(emitter.listenerCount("save"), 1);
  emitter.emit("save", { id: "1" });
  emitter.emit("save", { id: "2" });
  assert.deepEqual(seen, ["1"]);
  assert.equal(emitter.listenerCount("save"), 0);

  emitter.once("save", listener);
  emitter.off("save", listener);
  assert.equal(emitter.emit("save", { id: "3" }), 0);
});

test("emit uses a snapshot so mutations during dispatch are safe", () => {
  const emitter = createEmitter<Events>();
  const seen: string[] = [];
  const second = (payload: { id: string }) => seen.push(`second:${payload.id}`);
  emitter.on("save", (payload) => {
    seen.push(`first:${payload.id}`);
    emitter.on("save", (later) => seen.push(`added:${later.id}`));
    emitter.off("save", second);
  });
  emitter.on("save", second);
  assert.equal(emitter.emit("save", { id: "1" }), 1);
  assert.deepEqual(seen, ["first:1"]);
  assert.equal(emitter.emit("save", { id: "2" }), 2);
  assert.deepEqual(seen, ["first:1", "first:2", "added:2"]);
});

test("clear removes one event or all events", () => {
  const emitter = createEmitter<Events>();
  emitter.on("save", () => {});
  emitter.on("reset", () => {});
  emitter.clear("save");
  assert.equal(emitter.listenerCount("save"), 0);
  assert.equal(emitter.listenerCount("reset"), 1);
  emitter.clear();
  assert.equal(emitter.listenerCount("reset"), 0);
});

test("listener exceptions propagate and once listeners are still removed", () => {
  const emitter = createEmitter<Events>();
  emitter.once("save", () => {
    throw new Error("boom");
  });
  assert.throws(() => emitter.emit("save", { id: "1" }), /boom/);
  assert.equal(emitter.listenerCount("save"), 0);
});

test("invalid event names and listeners throw TypeError", () => {
  const emitter = createEmitter<Events>();
  assert.throws(() => emitter.on(cast<"save">(""), () => {}), TypeError);
  assert.throws(() => emitter.on(cast<"save">(1), () => {}), TypeError);
  assert.throws(() => emitter.on("save", cast<(payload: { id: string }) => void>(1)), TypeError);
  assert.throws(() => emitter.emit(cast<"reset">("")), TypeError);
  assert.throws(() => emitter.listenerCount(cast<"save">("")), TypeError);
});
