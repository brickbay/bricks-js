import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import { createFocusTrap } from "./index.ts";

interface FakeElement {
  id: string;
  attrs: Map<string, string>;
  focused: number;
  focus(): void;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  hasAttribute(name: string): boolean;
}

function element(id: string, attrs: Record<string, string> = {}): FakeElement {
  return {
    id,
    attrs: new Map(Object.entries(attrs)),
    focused: 0,
    focus() {
      this.focused += 1;
      documentRef.activeElement = this as unknown as Element;
    },
    getAttribute(name) {
      return this.attrs.get(name) ?? null;
    },
    setAttribute(name, value) {
      this.attrs.set(name, value);
    },
    removeAttribute(name) {
      this.attrs.delete(name);
    },
    hasAttribute(name) {
      return this.attrs.has(name);
    },
  };
}

const documentRef: { activeElement: Element | null } = { activeElement: null };

function fakeEnvironment() {
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  const first = element("first");
  const last = element("last");
  const container = {
    ownerDocument: null as unknown as Document,
    querySelectorAll() {
      return [first, last];
    },
    contains(node: Node) {
      return node === (first as unknown as Node) || node === (last as unknown as Node);
    },
    getAttribute(name: string) {
      return this.attrs.get(name) ?? null;
    },
    setAttribute(name: string, value: string) {
      this.attrs.set(name, value);
    },
    removeAttribute(name: string) {
      this.attrs.delete(name);
    },
    attrs: new Map<string, string>(),
    focused: 0,
    focus() {
      this.focused += 1;
    },
  };
  const doc = {
    get activeElement() {
      return documentRef.activeElement;
    },
    set activeElement(value: Element | null) {
      documentRef.activeElement = value;
    },
    addEventListener(type: string, listener: EventListenerOrEventListenerObject, capture?: boolean) {
      assert.equal(capture, true);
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
    querySelector() {
      return null;
    },
  };
  container.ownerDocument = doc as unknown as Document;
  const dispatch = (event: Record<string, unknown>) => {
    for (const listener of Array.from(listeners.get("keydown") ?? [])) {
      (listener as unknown as (event: Record<string, unknown>) => void)(event);
    }
  };
  return { first, last, container, doc, listeners, dispatch };
}

function key(keyName: string, shiftKey = false) {
  return {
    key: keyName,
    shiftKey,
    prevented: false,
    preventDefault() {
      this.prevented = true;
    },
  };
}

test("focus-trap moves focus in, cycles Tab and Shift+Tab, and restores focus", () => {
  const env = fakeEnvironment();
  const outside = element("outside");
  documentRef.activeElement = outside as unknown as Element;
  const trap = createFocusTrap(env.container as unknown as HTMLElement, {
    document: env.doc as unknown as Document,
  });
  trap.activate();
  assert.equal(trap.isActive(), true);
  assert.equal(env.first.focused, 1);
  assert.equal(env.listeners.get("keydown")?.size, 1);

  const forward = key("Tab");
  documentRef.activeElement = env.last as unknown as Element;
  env.dispatch(forward);
  assert.equal(forward.prevented, true);
  assert.equal(env.first.focused, 2);

  const backward = key("Tab", true);
  documentRef.activeElement = env.first as unknown as Element;
  env.dispatch(backward);
  assert.equal(backward.prevented, true);
  assert.equal(env.last.focused, 1);

  const middle = key("Tab");
  documentRef.activeElement = env.first as unknown as Element;
  env.dispatch(middle);
  assert.equal(middle.prevented, false);

  trap.deactivate();
  trap.deactivate();
  assert.equal(trap.isActive(), false);
  assert.equal(outside.focused, 1);
  assert.equal(env.listeners.get("keydown")?.size, 0);
});

test("focus-trap handles Escape, ignores other keys, and honours returnFocus=false", () => {
  const env = fakeEnvironment();
  const outside = element("outside");
  documentRef.activeElement = outside as unknown as Element;
  let escapes = 0;
  const trap = createFocusTrap(env.container as unknown as HTMLElement, {
    document: env.doc as unknown as Document,
    returnFocus: false,
    onEscape: () => {
      escapes += 1;
    },
  });
  trap.activate();
  env.dispatch(key("Enter"));
  assert.equal(escapes, 0);
  assert.equal(trap.isActive(), true);
  env.dispatch(key("Escape"));
  assert.equal(escapes, 1);
  assert.equal(trap.isActive(), false);
  assert.equal(outside.focused, 0);
});

test("focus-trap validates its inputs", () => {
  const env = fakeEnvironment();
  assert.throws(() => createFocusTrap(cast<HTMLElement>({})), TypeError);
  assert.throws(
    () => createFocusTrap(cast<HTMLElement>(env.container), cast({ onEscape: 1 })),
    TypeError,
  );
  const noDoc = createFocusTrap(cast<HTMLElement>({ ...env.container, ownerDocument: null }));
  assert.throws(() => noDoc.activate(), /document is not available/);
});
