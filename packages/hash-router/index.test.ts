import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import {
  createHashRouter,
  matchPath,
  matchRoutes,
  parseHash,
  type HashWindow,
  type RouteDefinition,
} from "./index.ts";

function fakeWindow(initial = "#/") {
  const listeners = new Set<() => void>();
  let hashValue = initial;
  return {
    location: {
      get hash() {
        return hashValue;
      },
      set hash(value: string) {
        hashValue = value;
        for (const listener of Array.from(listeners)) listener();
      },
    },
    history: {
      replaceState(_data: unknown, _unused: string, url?: string | URL | null) {
        if (typeof url === "string") hashValue = url;
      },
    },
    addEventListener(type: string, listener: () => void) {
      if (type === "hashchange") listeners.add(listener);
    },
    removeEventListener(type: string, listener: () => void) {
      if (type === "hashchange") listeners.delete(listener);
    },
    listenerCount() {
      return listeners.size;
    },
  };
}

const routes: RouteDefinition[] = [
  { path: "/", name: "home" },
  { path: "/users", name: "users" },
  { path: "/users/:id", name: "user" },
  { path: "/files/*", name: "files" },
];

test("parseHash normalizes path and decodes query parameters", () => {
  assert.deepEqual(parseHash("#/users/42?tab=profile&empty="), {
    path: "/users/42",
    query: { tab: "profile", empty: "" },
  });
  assert.deepEqual(parseHash(""), { path: "/", query: {} });
  assert.deepEqual(parseHash("#"), { path: "/", query: {} });
  assert.deepEqual(parseHash("#/users/?q=a"), { path: "/users", query: { q: "a" } });
  assert.deepEqual(parseHash("#users/42"), { path: "/users/42", query: {} });
  assert.throws(() => parseHash(cast<string>(1)), TypeError);
});

test("matchPath matches literals, parameters, and trailing wildcards", () => {
  assert.deepEqual(matchPath("/users/:id", "/users/42"), { id: "42" });
  assert.deepEqual(matchPath("/users/:id", "/users/Ada%20Lovelace"), { id: "Ada Lovelace" });
  assert.deepEqual(matchPath("/files/*", "/files/a/b/c.txt"), { "*": "a/b/c.txt" });
  assert.deepEqual(matchPath("/files/*", "/files"), { "*": "" });
  assert.equal(matchPath("/users/:id", "/users"), null);
  assert.equal(matchPath("/users/:id", "/users/42/edit"), null);
  assert.equal(matchPath("/users", "/admin"), null);
  assert.throws(() => matchPath("users", "/users"), TypeError);
  assert.throws(() => matchPath("/users", "users"), TypeError);
  assert.throws(() => matchPath("/files/*/tail", "/files/a/tail"), SyntaxError);
  assert.throws(() => matchPath("/users/:1bad", "/users/1"), SyntaxError);
  assert.throws(() => matchPath("/users/:id/:id", "/users/1/2"), SyntaxError);
});

test("matchRoutes returns the first matching route with params and query", () => {
  const match = matchRoutes(routes, "/users/42?tab=profile");
  assert.deepEqual(match, {
    path: "/users/42",
    name: "user",
    pattern: "/users/:id",
    params: { id: "42" },
    query: { tab: "profile" },
  });
  assert.deepEqual(matchRoutes(routes, "/files/docs/readme.md")?.name, "files");
  assert.equal(matchRoutes(routes, "/missing"), null);
  assert.throws(() => matchRoutes(cast<RouteDefinition[]>({}), "/"), TypeError);
  assert.throws(() => matchRoutes(routes, cast<string>(1)), TypeError);
});

test("router reads current path, matches, and notifies subscribers on hashchange", () => {
  const win = fakeWindow("#/users/42?tab=profile");
  const router = createHashRouter({ routes, window: win as unknown as HashWindow });
  assert.equal(router.current(), "/users/42");
  assert.deepEqual(router.match()?.params, { id: "42" });
  assert.deepEqual(router.match()?.query, { tab: "profile" });

  const events: Array<{ name: string | undefined; path: string }> = [];
  const unsubscribe = router.subscribe((match, path) => {
    events.push({ name: match?.name, path });
  });

  router.navigate("/users");
  assert.deepEqual(events, [{ name: "users", path: "/users" }]);

  router.navigate("/users/7", { replace: true });
  assert.deepEqual(events, [
    { name: "users", path: "/users" },
    { name: "user", path: "/users/7" },
  ]);
  assert.equal(win.location.hash, "#/users/7");

  unsubscribe();
  router.navigate("/");
  assert.equal(events.length, 2);
  router.destroy();
  assert.equal(win.listenerCount(), 0);
});

test("router validates input and window availability", () => {
  assert.throws(() => createHashRouter({ window: null }), /window is not available/);
  assert.throws(
    () => createHashRouter({ window: cast<HashWindow>({}) }),
    /does not implement|window must implement/,
  );
  const router = createHashRouter({ routes, window: fakeWindow() as unknown as HashWindow });
  assert.throws(() => router.navigate(""), TypeError);
  assert.throws(() => router.navigate(cast<string>(1)), TypeError);
  assert.throws(() => router.subscribe(cast<() => void>(1)), TypeError);
  router.destroy();
});
