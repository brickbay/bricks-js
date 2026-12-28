import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import { createShortcuts, type KeyboardEventLike, type ShortcutOptions } from "./index.ts";

function fakeTarget() {
  const listeners = new Map<string, Set<(event: KeyboardEventLike) => void>>();
  const target = {
    addEventListener(type: string, listener: (event: KeyboardEventLike) => void) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener(type: string, listener: (event: KeyboardEventLike) => void) {
      listeners.get(type)?.delete(listener);
    },
  };
  return {
    target,
    listeners,
    dispatch(key: string, overrides: Partial<KeyboardEventLike> = {}) {
      let prevented = 0;
      let stopped = 0;
      const event: KeyboardEventLike = {
        key,
        preventDefault() {
          prevented += 1;
        },
        stopPropagation() {
          stopped += 1;
        },
        ...overrides,
      };
      for (const listener of Array.from(listeners.get("keydown") ?? [])) listener(event);
      return { prevented, stopped };
    },
  };
}

test("shortcuts matches mod combos, shift combos, and named keys", () => {
  const env = fakeTarget();
  const shortcuts = createShortcuts({ target: env.target });
  const calls: string[] = [];
  shortcuts.register("mod+k", () => calls.push("mod+k"));
  shortcuts.register("shift+?", () => calls.push("shift+?"));
  shortcuts.register("escape", () => calls.push("escape"));
  shortcuts.register("f2", () => calls.push("f2"));

  env.dispatch("k", { ctrlKey: true });
  env.dispatch("K", { metaKey: true });
  env.dispatch("k");
  env.dispatch("?", { shiftKey: true });
  env.dispatch("Escape");
  env.dispatch("F2");
  assert.deepEqual(calls, ["mod+k", "mod+k", "shift+?", "escape", "f2"]);
});

test("shortcuts respects scopes, editable targets, and per-binding options", () => {
  const env = fakeTarget();
  const shortcuts = createShortcuts({ target: env.target });
  const calls: string[] = [];
  shortcuts.register("s", () => calls.push("global"));
  shortcuts.register("s", () => calls.push("scoped"), { scope: "editor" });
  shortcuts.register("ctrl+p", () => calls.push("input-ok"), { allowInInput: true });
  shortcuts.register("x", () => calls.push("no-prevent"), { preventDefault: false, stopPropagation: true });

  env.dispatch("s");
  shortcuts.setScope("editor");
  assert.equal(shortcuts.getScope(), "editor");
  env.dispatch("s");
  shortcuts.setScope("other");
  env.dispatch("s");

  const input = { tagName: "INPUT" };
  env.dispatch("s", { target: input });
  env.dispatch("p", { target: input, ctrlKey: true });
  const result = env.dispatch("x", { stopPropagation: undefined });
  assert.equal(result.prevented, 0);
  assert.deepEqual(calls, ["global", "global", "scoped", "global", "input-ok", "no-prevent"]);
});

test("shortcuts unregister, bindings list, destroy, and validation", () => {
  const env = fakeTarget();
  const shortcuts = createShortcuts({ target: env.target });
  const calls: string[] = [];
  const off = shortcuts.register("a", () => calls.push("a"));
  assert.equal(shortcuts.bindings().length, 1);
  assert.equal(shortcuts.bindings()[0]?.combo, "a");
  env.dispatch("a");
  off();
  off();
  assert.equal(shortcuts.bindings().length, 0);
  env.dispatch("a");
  assert.deepEqual(calls, ["a"]);

  shortcuts.register("b", () => calls.push("b"));
  shortcuts.destroy();
  env.dispatch("b");
  assert.deepEqual(calls, ["a"]);
  assert.equal(env.listeners.get("keydown")?.size, 0);

  assert.throws(() => createShortcuts(cast<ShortcutOptions>({ target: {} })), Error);
  assert.throws(() => createShortcuts({ target: env.target, ignoreEditable: "no" as never }), TypeError);
  const fresh = createShortcuts({ target: env.target });
  assert.throws(() => fresh.register("", () => {}), TypeError);
  assert.throws(() => fresh.register("hyper+k", () => {}), RangeError);
  assert.throws(() => fresh.register("ctrl+", () => {}), TypeError);
  assert.throws(() => fresh.register("ctrl+nope", () => {}), RangeError);
  assert.throws(() => fresh.register("a", cast(1 as never)), TypeError);
  assert.throws(() => fresh.register("a", () => {}, cast(null as never)), TypeError);
  assert.throws(() => fresh.register("a", () => {}, { scope: " " }), TypeError);
  assert.throws(() => fresh.setScope(" "), TypeError);
});
