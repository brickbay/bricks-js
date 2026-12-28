import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import { createStorage, memoryStorage, type StorageLike, type StorageOptions } from "./index.ts";

test("stores JSON values namespaced and lists only its own keys", () => {
  const backend = memoryStorage();
  backend.setItem("other:key", "keep");
  const storage = createStorage({ namespace: "app", storage: backend });

  storage.set("user", { name: "Ada", roles: ["admin"] });
  storage.set("count", 3);
  assert.deepEqual(storage.get("user"), { name: "Ada", roles: ["admin"] });
  assert.equal(storage.get<number>("count"), 3);
  assert.equal(storage.has("user"), true);
  assert.equal(storage.has("missing"), false);
  assert.deepEqual(storage.keys(), ["count", "user"]);
  assert.equal(backend.getItem("app:user"), '{"name":"Ada","roles":["admin"]}');
  assert.equal(backend.getItem("other:key"), "keep");
});

test("missing entries return the fallback", () => {
  const storage = createStorage({ storage: memoryStorage() });
  assert.equal(storage.get("missing"), undefined);
  assert.equal(storage.get<string>("missing", "default"), "default");
});

test("corrupt JSON and unreadable backends resolve to the fallback", () => {
  const backend = memoryStorage();
  backend.setItem("bb:broken", "{not json");
  const storage = createStorage({ storage: backend });
  assert.equal(storage.get<string>("broken", "fallback"), "fallback");
  assert.equal(storage.has("broken"), true);

  const failingBackend: StorageLike = {
    get length() {
      return 1;
    },
    key: () => "bb:x",
    getItem: () => {
      throw new Error("denied");
    },
    setItem: () => {},
    removeItem: () => {},
  };
  const failing = createStorage({ storage: failingBackend });
  assert.equal(failing.get("x", 9), 9);
  assert.equal(failing.has("x"), false);
  assert.deepEqual(failing.keys(), ["x"]);
});

test("remove and clear stay inside the namespace", () => {
  const backend = memoryStorage();
  backend.setItem("other:key", "keep");
  const storage = createStorage({ namespace: "app", storage: backend });
  storage.set("a", 1);
  storage.set("b", 2);
  assert.equal(storage.remove("a"), true);
  assert.equal(storage.remove("a"), false);
  storage.clear();
  assert.deepEqual(storage.keys(), []);
  assert.equal(backend.getItem("other:key"), "keep");
});

test("falls back to memory when Web Storage is unavailable", () => {
  const storage = createStorage({ storage: null, fallbackToMemory: true });
  storage.set("x", 1);
  assert.equal(storage.get("x"), 1);
  assert.throws(() => createStorage({ storage: null, fallbackToMemory: false }), /no Web Storage backend/);
});

test("rejects invalid configuration and non-serializable values", () => {
  assert.throws(() => createStorage({ namespace: "" }), TypeError);
  assert.throws(() => createStorage({ namespace: "bad:name" }), TypeError);
  assert.throws(() => createStorage(cast<StorageOptions>({ storage: {} })), TypeError);
  const storage = createStorage({ storage: memoryStorage() });
  assert.throws(() => storage.get(cast<string>(1)), TypeError);
  assert.throws(() => storage.set("", 1), TypeError);
  const circular: Record<string, unknown> = {};
  circular.self = circular;
  assert.throws(() => storage.set("circular", circular), TypeError);
  assert.throws(() => storage.set("undefined", undefined), TypeError);
});

test("backend write errors propagate", () => {
  const backend: StorageLike = {
    get length() {
      return 0;
    },
    key: () => null,
    getItem: () => null,
    setItem: () => {
      throw new Error("quota");
    },
    removeItem: () => {},
  };
  const storage = createStorage({ storage: backend });
  assert.throws(() => storage.set("x", 1), /quota/);
});
