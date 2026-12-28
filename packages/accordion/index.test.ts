import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import { createAccordion, type AccordionOptions } from "./index.ts";

test("accordion defaults to closed, single, collapsible", () => {
  const acc = createAccordion({ items: ["a", "b", "c"] });
  assert.deepEqual(acc.open(), []);
  assert.equal(acc.isOpen("a"), false);
  assert.equal(acc.firstId(), "a");
  assert.equal(acc.lastId(), "c");
  assert.equal(acc.toggle("a"), true);
  assert.deepEqual(acc.open(), ["a"]);
  assert.equal(acc.isOpen("a"), true);
  assert.equal(acc.isOpen("missing"), false);
  assert.equal(acc.toggle("b"), true);
  assert.deepEqual(acc.open(), ["b"]);
  assert.equal(acc.isOpen("a"), false);
  assert.equal(acc.toggle("b"), false);
  assert.deepEqual(acc.open(), []);
});

test("accordion supports initial open items and validates options", () => {
  const single = createAccordion({ items: ["a", "b", "c"], open: ["b"] });
  assert.deepEqual(single.open(), ["b"]);
  assert.equal(single.isOpen("b"), true);

  const multi = createAccordion({
    items: ["a", "b", "c"],
    open: ["c", "a"],
    multiple: true,
  });
  assert.deepEqual(multi.open(), ["c", "a"]);

  assert.throws(
    () => createAccordion({ items: ["a", "b"], open: ["missing"] }),
    RangeError,
  );
  assert.throws(
    () => createAccordion({ items: ["a"], open: ["a", "a"] }),
    RangeError,
  );
  assert.throws(
    () => createAccordion({ items: ["a", "b"], open: ["a", "b"] }),
    RangeError,
  );
  assert.throws(
    () => createAccordion(cast<AccordionOptions>({ items: ["a"], open: "a" })),
    TypeError,
  );
  assert.throws(
    () => createAccordion(cast<AccordionOptions>({ items: ["a"], open: [1] })),
    TypeError,
  );
  assert.throws(
    () => createAccordion(cast<AccordionOptions>({ items: ["a"], open: [""] })),
    TypeError,
  );
});

test("accordion validates items and flags", () => {
  assert.throws(() => createAccordion(cast<AccordionOptions>(null)), TypeError);
  assert.throws(() => createAccordion(cast<AccordionOptions>([])), TypeError);
  assert.throws(() => createAccordion(cast<AccordionOptions>({})), TypeError);
  assert.throws(() => createAccordion(cast<AccordionOptions>({ items: [] })), TypeError);
  assert.throws(() => createAccordion(cast<AccordionOptions>({ items: "a" })), TypeError);
  assert.throws(() => createAccordion(cast<AccordionOptions>({ items: ["a", ""] })), TypeError);
  assert.throws(() => createAccordion(cast<AccordionOptions>({ items: ["a", "  "] })), TypeError);
  assert.throws(() => createAccordion(cast<AccordionOptions>({ items: ["a", 1] })), TypeError);
  assert.throws(
    () => createAccordion(cast<AccordionOptions>({ items: ["a", "a"] })),
    RangeError,
  );
  assert.throws(
    () => createAccordion(cast<AccordionOptions>({ items: ["a"], multiple: 1 })),
    TypeError,
  );
  assert.throws(
    () => createAccordion(cast<AccordionOptions>({ items: ["a"], collapsible: "no" })),
    TypeError,
  );
  assert.throws(
    () => createAccordion(cast<AccordionOptions>({ items: ["a"], onChange: 1 })),
    TypeError,
  );
});

test("accordion single non-collapsible keeps one panel open and ignores closing it", () => {
  const changes: Array<readonly string[]> = [];
  const acc = createAccordion({
    items: ["a", "b", "c"],
    collapsible: false,
    onChange: (open) => changes.push(open),
  });
  assert.equal(acc.toggle("a"), true);
  assert.equal(acc.toggle("a"), true);
  assert.deepEqual(acc.open(), ["a"]);
  acc.setOpen("a", false);
  assert.deepEqual(acc.open(), ["a"]);
  assert.deepEqual(changes, [["a"]]);

  acc.setOpen("b", true);
  assert.deepEqual(acc.open(), ["b"]);
  assert.deepEqual(changes, [["a"], ["b"]]);

  acc.setOpen("b", false);
  assert.deepEqual(acc.open(), ["b"]);
  assert.deepEqual(changes, [["a"], ["b"]]);
});

test("accordion multiple mode allows several open and honours collapsible=false", () => {
  const changes: Array<readonly string[]> = [];
  const acc = createAccordion({
    items: ["a", "b", "c"],
    multiple: true,
    collapsible: false,
    onChange: (open) => changes.push(open),
  });
  assert.equal(acc.toggle("a"), true);
  acc.setOpen("c", true);
  assert.deepEqual(acc.open(), ["a", "c"]);
  acc.setOpen("a", false);
  assert.deepEqual(acc.open(), ["c"]);
  assert.equal(acc.toggle("c"), true);
  assert.deepEqual(acc.open(), ["c"]);
  acc.setOpen("c", false);
  assert.deepEqual(acc.open(), ["c"]);
  assert.deepEqual(changes, [["a"], ["a", "c"], ["c"]]);

  const free = createAccordion({ items: ["a", "b"], multiple: true });
  free.setOpen("a", true);
  free.setOpen("b", true);
  free.setOpen("a", false);
  assert.deepEqual(free.open(), ["b"]);
  free.setOpen("b", false);
  free.setOpen("b", false);
  free.setOpen("a", false);
  assert.deepEqual(free.open(), []);
});

test("accordion toggle and setOpen validate ids and state changes", () => {
  const changes: Array<readonly string[]> = [];
  const acc = createAccordion({
    items: ["a", "b"],
    onChange: (open) => changes.push(open),
  });
  assert.throws(() => acc.toggle("missing"), RangeError);
  assert.throws(() => acc.toggle(""), TypeError);
  assert.throws(() => acc.toggle(cast<string>(1)), TypeError);
  assert.throws(() => acc.setOpen("missing", true), RangeError);
  assert.throws(() => acc.setOpen("a", cast<boolean>("yes")), TypeError);
  acc.setOpen("a", false);
  assert.deepEqual(changes, []);
  acc.setOpen("a", true);
  acc.setOpen("a", true);
  assert.deepEqual(changes, [["a"]]);
  acc.setOpen("a", false);
  assert.deepEqual(changes, [["a"], []]);
  assert.equal(acc.isOpen("a"), false);
  assert.throws(() => acc.isOpen(""), TypeError);
  assert.throws(() => acc.isOpen(cast<string>(null)), TypeError);
  assert.throws(
    () => acc.subscribe(cast<(open: readonly string[]) => void>(null)),
    TypeError,
  );
});

test("accordion navigation helpers and handleKey", () => {
  const acc = createAccordion({ items: ["a", "b", "c"] });
  assert.equal(acc.firstId(), "a");
  assert.equal(acc.lastId(), "c");
  assert.equal(acc.nextId("a"), "b");
  assert.equal(acc.nextId("c"), null);
  assert.equal(acc.prevId("c"), "b");
  assert.equal(acc.prevId("a"), null);
  assert.equal(acc.nextId("missing"), null);
  assert.equal(acc.prevId("missing"), null);
  assert.throws(() => acc.nextId(""), TypeError);
  assert.throws(() => acc.prevId(cast<string>(1)), TypeError);

  assert.equal(acc.handleKey("a", "ArrowDown"), "b");
  assert.equal(acc.handleKey("c", "ArrowDown"), null);
  assert.equal(acc.handleKey("c", "ArrowUp"), "b");
  assert.equal(acc.handleKey("a", "ArrowUp"), null);
  assert.equal(acc.handleKey("b", "Home"), "a");
  assert.equal(acc.handleKey("b", "End"), "c");
  assert.equal(acc.handleKey("missing", "ArrowDown"), null);
  assert.equal(acc.handleKey("missing", "Home"), "a");
  assert.equal(acc.handleKey("a", "ArrowRight"), null);
  assert.equal(acc.handleKey("a", "Enter"), null);
  assert.equal(acc.handleKey("a", " "), null);
  assert.equal(acc.handleKey("a", "Tab"), null);
  assert.equal(acc.handleKey("a", "Escape"), null);
  assert.throws(() => acc.handleKey("", "ArrowDown"), TypeError);
  assert.throws(() => acc.handleKey("a", ""), TypeError);
  assert.throws(() => acc.handleKey("a", cast<string>(null)), TypeError);
  assert.deepEqual(acc.open(), []);
});

test("accordion snapshots are copies and listeners are snapshot-safe", () => {
  const acc = createAccordion({ items: ["a", "b", "c"], multiple: true });
  const leaked = acc.open() as string[];
  leaked.push("b");
  assert.deepEqual(acc.open(), []);
  const current = acc.open();
  assert.notEqual(current, acc.open());

  const calls: string[] = [];
  let offB: () => void = () => {};
  const offA = acc.subscribe((open) => {
    calls.push(`a:${open.join(",")}`);
    (open as string[]).push("mutated");
    offB();
  });
  offB = acc.subscribe((open) => calls.push(`b:${open.join(",")}`));
  acc.setOpen("a", true);
  acc.setOpen("b", true);
  offA();
  offA();
  assert.deepEqual(calls, ["a:a", "b:a", "a:a,b"]);
  assert.deepEqual(acc.open(), ["a", "b"]);
});

test("accordion isolates listener and onChange errors and rethrows the first", () => {
  const calls: string[] = [];
  const acc = createAccordion({
    items: ["a", "b"],
    onChange: (open) => calls.push(`change:${open.join(",")}`),
  });
  let offThrow: () => void = () => {};
  offThrow = acc.subscribe(() => {
    calls.push("first");
    offThrow();
    throw new Error("boom-1");
  });
  acc.subscribe(() => {
    calls.push("second");
    throw new Error("boom-2");
  });
  assert.throws(() => acc.toggle("a"), /boom-1/);
  assert.deepEqual(acc.open(), ["a"]);
  assert.deepEqual(calls, ["first", "second", "change:a"]);
  assert.throws(() => acc.toggle("b"), /boom-2/);
  assert.deepEqual(calls, ["first", "second", "change:a", "second", "change:b"]);
  assert.throws(() => acc.subscribe(cast(1 as never)), TypeError);
});
