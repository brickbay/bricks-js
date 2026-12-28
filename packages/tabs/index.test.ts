import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import { createTabs, type TabsOptions } from "./index.ts";

test("tabs defaults selected to the first enabled item and exposes first/last ids", () => {
  const tabs = createTabs({ items: ["a", "b", "c"], disabled: ["a"] });
  assert.equal(tabs.selected(), "b");
  assert.equal(tabs.firstId(), "b");
  assert.equal(tabs.lastId(), "c");

  const plain = createTabs({ items: ["a", "b", "c"] });
  assert.equal(plain.selected(), "a");
  assert.equal(plain.firstId(), "a");
  assert.equal(plain.lastId(), "c");

  const allDisabled = createTabs({ items: ["a", "b"], disabled: ["a", "b"] });
  assert.equal(allDisabled.selected(), null);
  assert.equal(allDisabled.firstId(), null);
  assert.equal(allDisabled.lastId(), null);
});

test("tabs honours explicit selected and validates it", () => {
  const tabs = createTabs({ items: ["a", "b", "c"], selected: "c" });
  assert.equal(tabs.selected(), "c");
  assert.throws(
    () => createTabs({ items: ["a", "b"], selected: "missing" }),
    RangeError,
  );
  assert.throws(
    () => createTabs({ items: ["a", "b"], disabled: ["b"], selected: "b" }),
    RangeError,
  );
  assert.throws(
    () => createTabs({ items: ["a"], selected: "" }),
    TypeError,
  );
  assert.throws(() => createTabs(cast<TabsOptions>(null)), TypeError);
  assert.throws(() => createTabs(cast<TabsOptions>([])), TypeError);
  assert.throws(() => createTabs(cast<TabsOptions>({})), TypeError);
  assert.throws(() => createTabs(cast<TabsOptions>({ items: [] })), TypeError);
  assert.throws(() => createTabs(cast<TabsOptions>({ items: "a" })), TypeError);
  assert.throws(() => createTabs(cast<TabsOptions>({ items: ["a", ""] })), TypeError);
  assert.throws(() => createTabs(cast<TabsOptions>({ items: ["a", "   "] })), TypeError);
  assert.throws(() => createTabs(cast<TabsOptions>({ items: ["a", 1] })), TypeError);
  assert.throws(() => createTabs(cast<TabsOptions>({ items: ["a", "b", "a"] })), RangeError);
  assert.throws(
    () => createTabs(cast<TabsOptions>({ items: ["a"], disabled: "a" })),
    TypeError,
  );
  assert.throws(
    () => createTabs(cast<TabsOptions>({ items: ["a"], disabled: [1] })),
    TypeError,
  );
  assert.throws(
    () => createTabs({ items: ["a"], disabled: ["missing"] }),
    RangeError,
  );
  assert.throws(
    () => createTabs(cast<TabsOptions>({ items: ["a"], activation: "bogus" })),
    RangeError,
  );
  assert.throws(
    () => createTabs(cast<TabsOptions>({ items: ["a"], activation: 1 })),
    TypeError,
  );
  assert.throws(
    () => createTabs(cast<TabsOptions>({ items: ["a"], orientation: "diagonal" })),
    RangeError,
  );
  assert.throws(
    () => createTabs(cast<TabsOptions>({ items: ["a"], orientation: null })),
    TypeError,
  );
  assert.throws(
    () => createTabs(cast<TabsOptions>({ items: ["a"], loop: "yes" })),
    TypeError,
  );
  assert.throws(
    () => createTabs(cast<TabsOptions>({ items: ["a"], onChange: 1 })),
    TypeError,
  );
});

test("tabs select changes state, skips callbacks on same value, and rejects unknown/disabled", () => {
  const changes: Array<[string, string | null]> = [];
  const seen: Array<string | null> = [];
  const tabs = createTabs({
    items: ["a", "b", "c"],
    disabled: ["b"],
    onChange: (selected, previous) => changes.push([selected, previous]),
  });
  tabs.subscribe((selected) => seen.push(selected));
  assert.equal(tabs.select("c"), true);
  assert.equal(tabs.selected(), "c");
  assert.equal(tabs.select("c"), true);
  assert.equal(tabs.select("b"), false);
  assert.equal(tabs.select("missing"), false);
  assert.equal(tabs.selected(), "c");
  assert.deepEqual(changes, [["c", "a"]]);
  assert.deepEqual(seen, ["c"]);
  assert.throws(() => tabs.select(""), TypeError);
  assert.throws(() => tabs.select(cast<string>(1)), TypeError);
});

test("tabs nextId/prevId skip disabled items, wrap when loop is true, stop when false", () => {
  const looped = createTabs({ items: ["a", "b", "c", "d"], disabled: ["b", "d"], selected: "a" });
  assert.equal(looped.nextId("a"), "c");
  assert.equal(looped.nextId("c"), "a");
  assert.equal(looped.prevId("a"), "c");
  assert.equal(looped.prevId("c"), "a");
  assert.equal(looped.nextId("b"), "c");
  assert.equal(looped.prevId("d"), "c");
  assert.equal(looped.nextId("missing"), null);
  assert.equal(looped.prevId("missing"), null);
  assert.throws(() => looped.nextId(""), TypeError);
  assert.throws(() => looped.prevId(cast<string>(null)), TypeError);

  const stopped = createTabs({ items: ["a", "b", "c"], disabled: ["b"], loop: false });
  assert.equal(stopped.nextId("a"), "c");
  assert.equal(stopped.nextId("c"), null);
  assert.equal(stopped.prevId("a"), null);
  assert.equal(stopped.prevId("c"), "a");

  const single = createTabs({ items: ["a"] });
  assert.equal(single.nextId("a"), "a");
  assert.equal(single.prevId("a"), "a");
  const singleStopped = createTabs({ items: ["a"], loop: false });
  assert.equal(singleStopped.nextId("a"), null);
  assert.equal(singleStopped.prevId("a"), null);
});

test("tabs horizontal handleKey maps ArrowRight/ArrowLeft with automatic activation", () => {
  const tabs = createTabs({ items: ["a", "b", "c"], disabled: ["b"], selected: "a" });
  assert.deepEqual(tabs.handleKey("a", "ArrowRight"), { focus: "c", select: "c" });
  assert.deepEqual(tabs.handleKey("c", "ArrowRight"), { focus: "a", select: "a" });
  assert.deepEqual(tabs.handleKey("a", "ArrowLeft"), { focus: "c", select: "c" });
  assert.deepEqual(tabs.handleKey("c", "ArrowLeft"), { focus: "a", select: "a" });
  // Wrong-axis arrows are ignored.
  assert.deepEqual(tabs.handleKey("a", "ArrowDown"), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("a", "ArrowUp"), { focus: null, select: null });
  // handleKey computes actions without mutating state.
  assert.equal(tabs.selected(), "a");
  assert.deepEqual(tabs.handleKey("a", "Home"), { focus: "a", select: "a" });
  assert.deepEqual(tabs.handleKey("a", "End"), { focus: "c", select: "c" });
  assert.deepEqual(tabs.handleKey("a", "Enter"), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("a", " "), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("a", "Escape"), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("a", "Tab"), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("a", "x"), { focus: null, select: null });
});

test("tabs vertical handleKey maps ArrowDown/ArrowUp and ignores horizontal arrows", () => {
  const tabs = createTabs({ items: ["a", "b", "c"], orientation: "vertical", selected: "a" });
  assert.deepEqual(tabs.handleKey("a", "ArrowDown"), { focus: "b", select: "b" });
  assert.deepEqual(tabs.handleKey("b", "ArrowUp"), { focus: "a", select: "a" });
  assert.deepEqual(tabs.handleKey("a", "ArrowRight"), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("a", "ArrowLeft"), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("a", "End"), { focus: "c", select: "c" });
  assert.deepEqual(tabs.handleKey("c", "Home"), { focus: "a", select: "a" });
});

test("tabs manual activation returns focus without select and selects on Enter/Space", () => {
  const changes: Array<[string, string | null]> = [];
  const tabs = createTabs({
    items: ["a", "b", "c"],
    disabled: ["b"],
    selected: "a",
    activation: "manual",
    onChange: (selected, previous) => changes.push([selected, previous]),
  });
  assert.deepEqual(tabs.handleKey("a", "ArrowRight"), { focus: "c", select: null });
  assert.deepEqual(tabs.handleKey("a", "ArrowLeft"), { focus: "c", select: null });
  assert.deepEqual(tabs.handleKey("a", "Home"), { focus: "a", select: null });
  assert.deepEqual(tabs.handleKey("a", "End"), { focus: "c", select: null });
  assert.deepEqual(tabs.handleKey("a", "Enter"), { focus: null, select: "a" });
  assert.deepEqual(tabs.handleKey("c", "Enter"), { focus: null, select: "c" });
  assert.deepEqual(tabs.handleKey("c", " "), { focus: null, select: "c" });
  assert.deepEqual(tabs.handleKey("c", "Space"), { focus: null, select: "c" });
  assert.deepEqual(tabs.handleKey("c", "Spacebar"), { focus: null, select: "c" });
  assert.deepEqual(tabs.handleKey("b", "Enter"), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("missing", "Enter"), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("a", "Escape"), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("a", "Tab"), { focus: null, select: null });
  assert.equal(tabs.selected(), "a");
  assert.deepEqual(changes, []);

  const result = tabs.handleKey("c", "Enter");
  assert.equal(tabs.select(result.select as string), true);
  assert.equal(tabs.selected(), "c");
  assert.deepEqual(changes, [["c", "a"]]);
});

test("tabs handleKey respects loop=false and unknown current ids", () => {
  const tabs = createTabs({ items: ["a", "b"], selected: "a", loop: false });
  assert.deepEqual(tabs.handleKey("b", "ArrowRight"), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("a", "ArrowLeft"), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("a", "End"), { focus: "b", select: "b" });
  assert.deepEqual(tabs.handleKey("b", "Home"), { focus: "a", select: "a" });
  assert.deepEqual(tabs.handleKey("missing", "ArrowRight"), { focus: null, select: null });
  assert.deepEqual(tabs.handleKey("missing", "End"), { focus: "b", select: "b" });
  assert.throws(() => tabs.handleKey("", "ArrowRight"), TypeError);
  assert.throws(() => tabs.handleKey(cast<string>(null), "ArrowRight"), TypeError);
  assert.throws(() => tabs.handleKey("a", ""), TypeError);
  assert.throws(() => tabs.handleKey("a", cast<string>(1)), TypeError);
});

test("tabs handleKey returns fresh result objects", () => {
  const tabs = createTabs({ items: ["a", "b"] });
  const first = tabs.handleKey("a", "Escape");
  first.focus = "b";
  first.select = "b";
  assert.deepEqual(tabs.handleKey("a", "Escape"), { focus: null, select: null });
  const moved = tabs.handleKey("a", "ArrowRight");
  moved.focus = null;
  assert.deepEqual(tabs.handleKey("a", "ArrowRight"), { focus: "b", select: "b" });
});

test("tabs subscriptions are snapshot-safe, idempotent, and isolate listener errors", () => {
  const tabs = createTabs({ items: ["a", "b", "c"] });
  const calls: string[] = [];
  let offB: () => void = () => {};
  const offA = tabs.subscribe((selected) => {
    calls.push(`a:${String(selected)}`);
    offB();
  });
  offB = tabs.subscribe((selected) => calls.push(`b:${String(selected)}`));
  tabs.select("b");
  tabs.select("c");
  offA();
  offA();
  assert.deepEqual(calls, ["a:b", "b:b", "a:c"]);
  assert.throws(() => tabs.subscribe(cast(null as never)), TypeError);

  const errors: string[] = [];
  const failing = createTabs({
    items: ["a", "b"],
    onChange: () => {
      errors.push("change");
    },
  });
  let offThrow: () => void = () => {};
  offThrow = failing.subscribe((selected) => {
    errors.push(`first:${String(selected)}`);
    offThrow();
    throw new Error("boom-1");
  });
  failing.subscribe((selected) => {
    errors.push(`second:${String(selected)}`);
    throw new Error("boom-2");
  });
  assert.throws(() => failing.select("b"), /boom-1/);
  assert.equal(failing.selected(), "b");
  assert.deepEqual(errors, ["first:b", "second:b", "change"]);
  // A later select no longer calls the unsubscribed throwing listener.
  assert.throws(() => failing.select("a"), /boom-2/);
  assert.equal(failing.selected(), "a");
  assert.deepEqual(errors, ["first:b", "second:b", "change", "second:a", "change"]);
});
