# hash-router

Pure hash parsing/matching plus a small hash router with an injectable window.

## Usage

```ts
import { createHashRouter, matchPath, parseHash } from "@brickbay/bricks-js-hash-router";

const router = createHashRouter({
  routes: [
    { path: "/", name: "home" },
    { path: "/users", name: "users" },
    { path: "/users/:id", name: "user" },
    { path: "/files/*", name: "files" },
  ],
});

const stop = router.subscribe((match, path) => render(match, path));
router.navigate("/users/42?tab=profile");
router.navigate("/users", { replace: true });
stop();
router.destroy();
```

## Behavior

- `parseHash` strips `#`, normalizes leading/trailing slashes, collapses `//`, and parses query params with `URLSearchParams`.
- `matchPath` supports literal segments, `:param` (decoded with `decodeURIComponent`), and a trailing `*` wildcard stored under `params["*"]` (empty string for no remaining segments). Returns `null` when the shape or a literal does not match.
- `matchRoutes` takes a path or hash (optionally with `?query`) and returns the first match with `pattern`, `params`, and `query`.
- `createHashRouter` listens to `hashchange`; `navigate(path)` sets `location.hash` (the browser fires `hashchange`), while `navigate(path, { replace: true })` calls `history.replaceState` and notifies subscribers directly. `subscribe` returns an idempotent unsubscribe; `destroy` removes the `hashchange` listener and clears subscribers.
- The window is injectable (`window` option) for tests and non-browser hosts.

## Failure modes

- Non-string hash, path, pattern, or listener throws `TypeError`.
- Malformed route patterns (bad or duplicate parameter names, non-final wildcard) throw `SyntaxError`.
- Missing `window` throws `Error`; a window missing `HashWindow` members throws `TypeError`.
- Subscriber exceptions propagate out of notification.
