import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import {
  createTheme,
  type MediaQueryListLike,
  type ThemeOptions,
  type ThemeStorageLike,
} from "./index.ts";

function fakeRoot() {
  const attrs = new Map<string, string>();
  return {
    attrs,
    setAttribute(name: string, value: string) {
      attrs.set(name, value);
    },
    removeAttribute(name: string) {
      attrs.delete(name);
    },
    getAttribute(name: string) {
      return attrs.get(name) ?? null;
    },
  };
}

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  let failWrites = false;
  return {
    data,
    failWrites: (value: boolean) => {
      failWrites = value;
    },
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (failWrites) throw new Error("quota");
      data.set(key, value);
    },
  };
}

function fakeMedia(dark: boolean) {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  const media: MediaQueryListLike & { matches: boolean; emit(dark: boolean): void; size(): number } = {
    matches: dark,
    addEventListener(_type, listener) {
      listeners.add(listener);
    },
    removeEventListener(_type, listener) {
      listeners.delete(listener);
    },
    emit(next: boolean) {
      this.matches = next;
      for (const listener of Array.from(listeners)) listener({ matches: next });
    },
    size() {
      return listeners.size;
    },
  };
  return media;
}

function setup(options: Partial<ThemeOptions> = {}) {
  const root = fakeRoot();
  const storage = fakeStorage();
  const media = fakeMedia(false);
  const theme = createTheme({
    root,
    storage,
    matchMedia: (query) => {
      assert.equal(query, "(prefers-color-scheme: dark)");
      return media;
    },
    ...options,
  });
  return { root, storage, media, theme };
}

test("theme defaults to system preference and follows media changes", () => {
  const { root, media, theme } = setup();
  assert.deepEqual(theme.get(), { preference: "system", resolved: "light" });
  assert.equal(root.attrs.size, 0);
  const seen: string[] = [];
  theme.subscribe((state) => seen.push(`${state.preference}:${state.resolved}`));
  media.emit(true);
  assert.deepEqual(theme.get(), { preference: "system", resolved: "dark" });
  media.emit(true);
  assert.deepEqual(seen, ["system:dark"]);
});

test("theme set persists, applies data-bb-theme, and toggle flips the resolved theme", () => {
  const { root, storage, theme } = setup();
  const seen: string[] = [];
  theme.subscribe((state) => seen.push(`${state.preference}:${state.resolved}`));
  theme.set("dark");
  assert.equal(root.getAttribute("data-bb-theme"), "dark");
  assert.equal(storage.data.get("bb-theme"), "dark");
  theme.toggle();
  assert.equal(root.getAttribute("data-bb-theme"), "light");
  assert.equal(storage.data.get("bb-theme"), "light");
  theme.set("system");
  assert.equal(root.getAttribute("data-bb-theme"), null);
  assert.deepEqual(seen, ["dark:dark", "light:light", "system:light"]);
});

test("theme restores a stored preference and ignores storage failures", () => {
  const root = fakeRoot();
  const storage = fakeStorage({ "my-theme": "dark" });
  const theme = createTheme({ root, storage, storageKey: "my-theme", matchMedia: null });
  assert.deepEqual(theme.get(), { preference: "dark", resolved: "dark" });
  assert.equal(root.getAttribute("data-bb-theme"), "dark");
  storage.failWrites(true);
  theme.set("light");
  assert.deepEqual(theme.get(), { preference: "light", resolved: "light" });

  const broken: ThemeStorageLike = {
    getItem() {
      throw new Error("denied");
    },
    setItem() {
      throw new Error("denied");
    },
  };
  const fallback = createTheme({ root: fakeRoot(), storage: broken, matchMedia: null });
  assert.deepEqual(fallback.get(), { preference: "system", resolved: "light" });
});

test("theme destroy removes the media listener and clears subscribers", () => {
  const { media, theme } = setup();
  let calls = 0;
  theme.subscribe(() => {
    calls += 1;
  });
  assert.equal(media.size(), 1);
  theme.destroy();
  assert.equal(media.size(), 0);
  media.emit(true);
  assert.equal(calls, 0);
});

test("theme rejects bad options and preferences", () => {
  const root = fakeRoot();
  assert.throws(() => createTheme(cast<ThemeOptions>(null)), TypeError);
  assert.throws(() => createTheme({ root, matchMedia: null, storageKey: " " }), TypeError);
  assert.throws(() => createTheme({ root: null, matchMedia: null, storage: null }), /root element is not available/);
  assert.throws(() => createTheme({ root, matchMedia: null, storage: cast({}) }), TypeError);
  assert.throws(() => createTheme({ root, matchMedia: cast(1), storage: null }), TypeError);
  const theme = createTheme({ root, matchMedia: null, storage: null });
  assert.throws(() => theme.set("dim" as never), RangeError);
  assert.throws(() => theme.subscribe(cast(null as never)), TypeError);
});
