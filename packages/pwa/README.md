# pwa

PWA helpers: service worker registration, deferred install prompt capture, and standalone display detection. Network brick: service worker registration fetches the worker script.

## Usage

```ts
import { createInstallPrompt, isStandalone, registerServiceWorker } from "@brickbay/bricks-js-pwa";

await registerServiceWorker("/sw.js", { scope: "/", type: "module" });

const install = createInstallPrompt();
installButton.addEventListener("click", async () => {
  const outcome = await install.prompt(); // "accepted" | "dismissed" | "unavailable"
});

if (isStandalone()) {
  document.documentElement.dataset.displayMode = "standalone";
}
```

## Behavior

- `registerServiceWorker(url, options)` validates input, returns `null` when `navigator.serviceWorker` is unsupported (or `navigator: null`), and otherwise awaits `register` with `scope`, `type`, and `updateViaCache` passed through. `navigator` is injectable.
- `createInstallPrompt({ window })` listens for `beforeinstallprompt`, calls `preventDefault()`, and stores the event. `canInstall()` reports whether one is deferred; `prompt()` uses it once, returns `"unavailable"` when nothing is deferred, and resolves `"accepted"`/`"dismissed"` from `userChoice`. `dispose()` removes the listener and clears the deferred event.
- `isStandalone({ matchMedia, navigator })` returns true for standalone display mode or iOS's `navigator.standalone`, `false` when no window is available.

## Failure modes

- Invalid service worker URL/scope rejects with `TypeError`; invalid `type` or `updateViaCache` rejects with `RangeError`.
- `createInstallPrompt` without a usable window throws `Error` (missing) or `TypeError` (not an EventTarget).
- `prompt()` rejections propagate; missing `navigator.serviceWorker` resolves `registerServiceWorker` to `null`.
- `isStandalone` returns `false` when unavailable and falls back to the navigator flag if `matchMedia` throws.
