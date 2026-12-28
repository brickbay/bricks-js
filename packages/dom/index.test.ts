import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import { createElement, on, qs, qsa, setText, toggleClass } from "./index.ts";

test("qs and qsa delegate to the provided root and validate selectors", () => {
  const child = { id: "a" };
  const seen: string[] = [];
  const root = {
    querySelector(selector: string) {
      seen.push(`qs:${selector}`);
      return child;
    },
    querySelectorAll(selector: string) {
      seen.push(`qsa:${selector}`);
      return [child, child];
    },
  };
  assert.equal(qs(".item", root as unknown as ParentNode), child);
  assert.deepEqual(qsa(".item", root as unknown as ParentNode), [child, child]);
  assert.deepEqual(seen, ["qs:.item", "qsa:.item"]);
  assert.throws(() => qs(""), TypeError);
  assert.throws(() => qsa("   "), TypeError);
  assert.throws(() => qs(".item", null), /no DOM root is available/);
});

test("on subscribes, returns an idempotent unsubscribe, and validates arguments", () => {
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  const target = {
    addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
      listeners.get(type)?.delete(listener);
    },
  };
  const handler = () => {};
  const off = on(target as unknown as EventTarget, "click", handler);
  assert.equal(listeners.get("click")?.size, 1);
  off();
  off();
  assert.equal(listeners.get("click")?.size, 0);

  const objectListener = { handleEvent: () => {} };
  on(target as unknown as EventTarget, "keydown", objectListener);
  assert.equal(listeners.get("keydown")?.size, 1);

  assert.throws(() => on(cast<EventTarget>({}), "click", handler), TypeError);
  assert.throws(() => on(target as unknown as EventTarget, "", handler), TypeError);
  assert.throws(() => on(target as unknown as EventTarget, "click", cast<EventListener>({})), TypeError);
});

test("createElement sets attributes, text, and children", () => {
  const created: string[] = [];
  const element = {
    tag: "",
    attributes: {} as Record<string, string>,
    textContent: "",
    appended: [] as unknown[],
    setAttribute(name: string, value: string) {
      this.attributes[name] = value;
    },
    append(...nodes: unknown[]) {
      this.appended.push(...nodes);
    },
  };
  const document = {
    createElement(tag: string) {
      created.push(tag);
      element.tag = tag;
      return element;
    },
  };
  const childNode = { nodeType: 1 };
  const result = createElement("button", {
    document: document as unknown as Document,
    attrs: { type: "button", disabled: true, hidden: false, "data-count": 2, title: null },
    text: "Save",
    children: ["!", childNode as unknown as Node],
  });
  assert.equal(result, element as unknown as HTMLElement);
  assert.deepEqual(created, ["button"]);
  assert.deepEqual(element.attributes, { type: "button", disabled: "", "data-count": "2" });
  assert.equal(element.textContent, "Save");
  assert.deepEqual(element.appended, ["!", childNode]);
});

test("createElement rejects bad input and missing documents", () => {
  const document = { createElement: () => ({}) } as unknown as Document;
  assert.throws(() => createElement("bad tag", { document }), TypeError);
  assert.throws(() => createElement("div", { document: null }), /document is not available/);
  assert.throws(() => createElement("div", { document, attrs: cast<Record<string, string>>([]) }), TypeError);
  assert.throws(() => createElement("div", { document, text: cast<string>(1) }), TypeError);
  assert.throws(() => createElement("div", { document, children: cast<Node[]>({}) }), TypeError);
  assert.throws(() => createElement("div", { document, children: [cast<Node>(1)] }), TypeError);
});

test("setText and toggleClass update DOM objects and validate input", () => {
  const element = {
    textContent: "",
    classes: new Set<string>(),
    classList: {
      toggle(className: string, force?: boolean) {
        const next = force ?? !element.classes.has(className);
        if (next) element.classes.add(className);
        else element.classes.delete(className);
        return next;
      },
    },
  };
  setText(element as unknown as Element, "Hello");
  assert.equal(element.textContent, "Hello");
  assert.equal(toggleClass(element as unknown as Element, "active"), true);
  assert.equal(toggleClass(element as unknown as Element, "active"), false);
  assert.equal(toggleClass(element as unknown as Element, "active", true), true);
  assert.equal(toggleClass(element as unknown as Element, "active", false), false);

  assert.throws(() => setText(null, "x"), TypeError);
  assert.throws(() => setText(element as unknown as Element, cast<string>(1)), TypeError);
  assert.throws(() => toggleClass(null, "x"), TypeError);
  assert.throws(() => toggleClass(element as unknown as Element, "two words"), TypeError);
  assert.throws(() => toggleClass(element as unknown as Element, "x", cast<boolean>("yes")), TypeError);
});
