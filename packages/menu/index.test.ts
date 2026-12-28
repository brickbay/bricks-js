import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import { createMenu, type MenuOptions, type MenuState } from "./index.ts";

test("menu starts closed with no active item and opens onto selected or first enabled", () => {
  const plain = createMenu({ items: ["a", "b", "c"] });
  assert.equal(plain.isOpen(), false);
  assert.equal(plain.active(), null);
  plain.open();
  assert.equal(plain.isOpen(), true);
  assert.equal(plain.active(), "a");

  const withSelected = createMenu({ items: ["a", "b", "c"], selected: "c" });
  withSelected.open();
  assert.equal(withSelected.active(), "c");

  const withDisabled = createMenu({ items: ["a", "b", "c"], disabled: ["a", "b"], selected: "c" });
  withDisabled.open();
  assert.equal(withDisabled.active(), "c");

  const skipping = createMenu({ items: ["a", "b", "c"], disabled: ["a"] });
  skipping.open();
  assert.equal(skipping.active(), "b");
});

test("menu open is idempotent and onOpenChange fires only on real changes", () => {
  const changes: boolean[] = [];
  const menu = createMenu({
    items: ["a", "b"],
    onOpenChange: (open) => changes.push(open),
  });
  menu.close();
  assert.deepEqual(changes, []);
  menu.open();
  menu.open();
  assert.deepEqual(changes, [true]);
  assert.equal(menu.isOpen(), true);
  menu.close();
  menu.close();
  assert.deepEqual(changes, [true, false]);
  assert.equal(menu.isOpen(), false);
  assert.equal(menu.active(), null);
  menu.toggle();
  assert.deepEqual(changes, [true, false, true]);
  menu.toggle();
  assert.deepEqual(changes, [true, false, true, false]);
  assert.equal(menu.active(), null);
});

test("menu open with every item disabled keeps a null active item", () => {
  const menu = createMenu({ items: ["a", "b"], disabled: ["a", "b"] });
  menu.open();
  assert.equal(menu.isOpen(), true);
  assert.equal(menu.active(), null);
  assert.equal(menu.select(), false);
  assert.equal(menu.handleKey("ArrowDown"), true);
  assert.equal(menu.active(), null);
});

test("menu setActive validates ids and updates snapshots", () => {
  const seen: Array<MenuState> = [];
  const menu = createMenu({ items: ["a", "b", "c"], disabled: ["b"] });
  menu.subscribe((state) => seen.push(state));
  assert.equal(menu.setActive("a"), true);
  assert.equal(menu.active(), "a");
  assert.equal(menu.setActive("a"), true);
  assert.equal(menu.setActive("b"), false);
  assert.equal(menu.setActive("missing"), false);
  assert.equal(menu.active(), "a");
  assert.equal(menu.setActive(null), true);
  assert.equal(menu.active(), null);
  assert.equal(menu.setActive(null), true);
  assert.deepEqual(seen, [
    { open: false, active: "a" },
    { open: false, active: null },
  ]);
  assert.throws(() => menu.setActive(""), TypeError);
  assert.throws(() => menu.setActive(cast<string>(1)), TypeError);
});

test("menu next/prev/first/last skip disabled items and wrap when loop is true", () => {
  const seen: Array<string | null> = [];
  const menu = createMenu({
    items: ["a", "b", "c", "d"],
    disabled: ["b"],
    onOpenChange: () => {},
  });
  menu.subscribe((state) => seen.push(state.active));
  menu.open();
  seen.length = 0;
  assert.equal(menu.active(), "a");
  menu.next();
  assert.equal(menu.active(), "c");
  menu.next();
  assert.equal(menu.active(), "d");
  menu.next();
  assert.equal(menu.active(), "a");
  menu.prev();
  assert.equal(menu.active(), "d");
  menu.prev();
  assert.equal(menu.active(), "c");
  menu.first();
  assert.equal(menu.active(), "a");
  menu.first();
  menu.last();
  assert.equal(menu.active(), "d");
  menu.last();
  assert.equal(menu.active(), "d");
  assert.deepEqual(seen, ["c", "d", "a", "d", "c", "a", "d"]);
});

test("menu next/prev without loop stops at the ends and starts from first/last", () => {
  const menu = createMenu({ items: ["a", "b", "c"], loop: false });
  menu.next();
  assert.equal(menu.active(), "a");
  menu.prev();
  assert.equal(menu.active(), "a");
  menu.open();
  menu.last();
  assert.equal(menu.active(), "c");
  menu.next();
  assert.equal(menu.active(), "c");
  menu.first();
  assert.equal(menu.active(), "a");
  menu.prev();
  assert.equal(menu.active(), "a");

  const fresh = createMenu({ items: ["a", "b", "c"], loop: false });
  fresh.prev();
  assert.equal(fresh.active(), "c");
  const empty = createMenu({ items: ["a"], disabled: ["a"] });
  empty.next();
  assert.equal(empty.active(), null);
});

test("menu select selects active or a given id, calls onSelect, and closes", () => {
  const selectedIds: string[] = [];
  const openChanges: boolean[] = [];
  const menu = createMenu({
    items: ["a", "b", "c"],
    disabled: ["b"],
    selected: "c",
    onSelect: (id) => selectedIds.push(id),
    onOpenChange: (open) => openChanges.push(open),
  });
  menu.open();
  assert.equal(menu.select(), true);
  assert.deepEqual(selectedIds, ["c"]);
  assert.equal(menu.isOpen(), false);
  assert.equal(menu.active(), null);
  assert.deepEqual(openChanges, [true, false]);

  menu.open();
  assert.equal(menu.active(), "c");
  assert.equal(menu.select("a"), true);
  assert.deepEqual(selectedIds, ["c", "a"]);
  assert.equal(menu.isOpen(), false);

  menu.open();
  assert.equal(menu.select("b"), false);
  assert.equal(menu.select("missing"), false);
  assert.equal(menu.isOpen(), true);
  assert.equal(menu.active(), "c");
  assert.deepEqual(selectedIds, ["c", "a"]);
  assert.throws(() => menu.select(""), TypeError);
  assert.throws(() => menu.select(cast<string>(1)), TypeError);

  const idle = createMenu({ items: ["a"] });
  assert.equal(idle.select(), false);
  assert.equal(idle.select("a"), true);
  assert.equal(idle.select("a"), true);
});

test("menu select still closes when onSelect throws and rethrows the error", () => {
  const menu = createMenu({
    items: ["a", "b"],
    onOpenChange: (open) => {
      if (!open) throw new Error("open-change-boom");
    },
  });
  menu.open();
  assert.equal(menu.isOpen(), true);
  assert.throws(() => menu.select("b"), /open-change-boom/);
  assert.equal(menu.isOpen(), false);
  assert.equal(menu.active(), null);

  const throwing = createMenu({
    items: ["a"],
    onSelect: () => {
      throw new Error("select-boom");
    },
  });
  throwing.open();
  assert.throws(() => throwing.select(), /select-boom/);
  assert.equal(throwing.isOpen(), false);
  assert.equal(throwing.active(), null);
});

test("menu handleKey drives navigation, selection, Escape, and Tab", () => {
  const selectedIds: string[] = [];
  const openChanges: boolean[] = [];
  const menu = createMenu({
    items: ["a", "b", "c", "d"],
    disabled: ["b"],
    onSelect: (id) => selectedIds.push(id),
    onOpenChange: (open) => openChanges.push(open),
  });
  // Closed menu ignores every key.
  for (const key of ["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "Escape", "Tab", "x"]) {
    assert.equal(menu.handleKey(key), false, key);
  }
  assert.equal(menu.isOpen(), false);
  assert.deepEqual(openChanges, []);

  menu.open();
  assert.equal(menu.active(), "a");
  assert.equal(menu.handleKey("ArrowDown"), true);
  assert.equal(menu.active(), "c");
  assert.equal(menu.handleKey("ArrowDown"), true);
  assert.equal(menu.active(), "d");
  assert.equal(menu.handleKey("ArrowDown"), true);
  assert.equal(menu.active(), "a");
  assert.equal(menu.handleKey("ArrowUp"), true);
  assert.equal(menu.active(), "d");
  assert.equal(menu.handleKey("Home"), true);
  assert.equal(menu.active(), "a");
  assert.equal(menu.handleKey("End"), true);
  assert.equal(menu.active(), "d");
  assert.equal(menu.handleKey("x"), false);
  assert.equal(menu.handleKey("ArrowRight"), false);

  assert.equal(menu.handleKey("Enter"), true);
  assert.deepEqual(selectedIds, ["d"]);
  assert.equal(menu.isOpen(), false);
  assert.deepEqual(openChanges, [true, false]);

  menu.open();
  menu.setActive("c");
  assert.equal(menu.handleKey(" "), true);
  assert.deepEqual(selectedIds, ["d", "c"]);
  assert.equal(menu.isOpen(), false);

  menu.open();
  menu.setActive("c");
  assert.equal(menu.handleKey("Space"), true);
  assert.deepEqual(selectedIds, ["d", "c", "c"]);
  assert.equal(menu.isOpen(), false);

  menu.open();
  assert.equal(menu.handleKey("Escape"), true);
  assert.equal(menu.isOpen(), false);
  assert.equal(menu.active(), null);

  menu.open();
  assert.equal(menu.handleKey("Tab"), false);
  assert.equal(menu.isOpen(), false);
  assert.equal(menu.handleKey("Escape"), false);
  assert.equal(menu.handleKey("Tab"), false);

  assert.throws(() => menu.handleKey(""), TypeError);
  assert.throws(() => menu.handleKey(cast<string>(1)), TypeError);
});

test("menu handleKey Enter does nothing when no item can be active", () => {
  const menu = createMenu({ items: ["a", "b"], disabled: ["a", "b"] });
  menu.open();
  assert.equal(menu.handleKey("Enter"), false);
  assert.equal(menu.handleKey(" "), false);
  assert.equal(menu.isOpen(), true);
});

test("menu subscribes with snapshot-safe dispatch and isolated listener errors", () => {
  const menu = createMenu({ items: ["a", "b", "c"] });
  const calls: string[] = [];
  let offB: () => void = () => {};
  const offA = menu.subscribe((state) => {
    calls.push(`a:${String(state.open)}:${String(state.active)}`);
    state.active = "mutated";
    offB();
  });
  offB = menu.subscribe((state) =>
    calls.push(`b:${String(state.open)}:${String(state.active)}`),
  );
  menu.open();
  menu.next();
  offA();
  offA();
  assert.deepEqual(calls, [
    "a:true:a",
    "b:true:a",
    "a:true:b",
  ]);
  assert.equal(menu.active(), "b");
  assert.throws(() => menu.subscribe(cast(1 as never)), TypeError);

  const openChanges: string[] = [];
  const failing = createMenu({
    items: ["a", "b"],
    onOpenChange: (open) => {
      openChanges.push(`open:${String(open)}`);
      throw new Error("open-boom");
    },
  });
  assert.throws(() => failing.open(), /open-boom/);
  assert.equal(failing.isOpen(), true);
  assert.throws(() => failing.close(), /open-boom/);
  assert.equal(failing.isOpen(), false);
  assert.deepEqual(openChanges, ["open:true", "open:false"]);

  const errors: string[] = [];
  const isolated = createMenu({
    items: ["a", "b"],
    onOpenChange: () => errors.push("open-change"),
  });
  let offThrow: () => void = () => {};
  offThrow = isolated.subscribe(() => {
    errors.push("first");
    offThrow();
    throw new Error("boom-1");
  });
  isolated.subscribe(() => {
    errors.push("second");
    throw new Error("boom-2");
  });
  assert.throws(() => isolated.open(), /boom-1/);
  assert.equal(isolated.isOpen(), true);
  assert.deepEqual(errors, ["first", "second", "open-change"]);
  assert.throws(() => isolated.close(), /boom-2/);
  assert.equal(isolated.isOpen(), false);
  assert.deepEqual(errors, [
    "first",
    "second",
    "open-change",
    "second",
    "open-change",
  ]);
});

test("menu validates options", () => {
  assert.throws(() => createMenu(cast<MenuOptions>(null)), TypeError);
  assert.throws(() => createMenu(cast<MenuOptions>([])), TypeError);
  assert.throws(() => createMenu(cast<MenuOptions>({})), TypeError);
  assert.throws(() => createMenu(cast<MenuOptions>({ items: [] })), TypeError);
  assert.throws(() => createMenu(cast<MenuOptions>({ items: "a" })), TypeError);
  assert.throws(() => createMenu(cast<MenuOptions>({ items: ["a", ""] })), TypeError);
  assert.throws(() => createMenu(cast<MenuOptions>({ items: ["a", " "] })), TypeError);
  assert.throws(() => createMenu(cast<MenuOptions>({ items: ["a", 2] })), TypeError);
  assert.throws(() => createMenu(cast<MenuOptions>({ items: ["a", "a"] })), RangeError);
  assert.throws(
    () => createMenu(cast<MenuOptions>({ items: ["a"], disabled: "a" })),
    TypeError,
  );
  assert.throws(
    () => createMenu(cast<MenuOptions>({ items: ["a"], disabled: [1] })),
    TypeError,
  );
  assert.throws(
    () => createMenu({ items: ["a"], disabled: ["missing"] }),
    RangeError,
  );
  assert.throws(
    () => createMenu({ items: ["a"], selected: "missing" }),
    RangeError,
  );
  assert.throws(
    () => createMenu({ items: ["a"], disabled: ["a"], selected: "a" }),
    RangeError,
  );
  assert.throws(
    () => createMenu(cast<MenuOptions>({ items: ["a"], selected: "" })),
    TypeError,
  );
  assert.throws(
    () => createMenu(cast<MenuOptions>({ items: ["a"], loop: "yes" })),
    TypeError,
  );
  assert.throws(
    () => createMenu(cast<MenuOptions>({ items: ["a"], onSelect: 1 })),
    TypeError,
  );
  assert.throws(
    () => createMenu(cast<MenuOptions>({ items: ["a"], onOpenChange: 1 })),
    TypeError,
  );
});
