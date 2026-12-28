# theme

Light/dark/system theme controller that applies `data-bb-theme` to the root element, follows `prefers-color-scheme`, and persists the preference.

## When to use

Use with `bricks-ui` design tokens (`foundation/tokens/tokens.css` reads `data-bb-theme` on `<html>`) or any app with light/dark tokens.

## Not for

Theme token values: those live in CSS. Per-component override without a global preference: use CSS directly.

## Install

Link `@brickbay/bricks-js-theme` (or copy `packages/theme/`).

```ts
import { createTheme } from "@brickbay/bricks-js-theme";

const theme = createTheme(); // document.documentElement, localStorage, matchMedia
theme.set("dark");           // <html data-bb-theme="dark">, stored under "bb-theme"
theme.set("system");         // attribute removed; CSS light-dark() follows the OS
theme.toggle();
theme.subscribe(({ preference, resolved }) => renderIcon(preference, resolved));
```

## API

- `createTheme({ storageKey?, storage?, root?, matchMedia? })` -> `{ get, set, toggle, subscribe, destroy }`. All collaborators are injectable; defaults are `document.documentElement`, `localStorage`, and `globalThis.matchMedia`.
- `get()` -> `{ preference: "light" | "dark" | "system", resolved: "light" | "dark" }`.
- `set(preference)` applies `data-bb-theme` (removed for `"system"`), stores the preference, and notifies listeners.
- `toggle()` switches the resolved theme (`dark` -> `light`, anything else -> `dark`).
- `subscribe(listener)` returns an idempotent unsubscribe; `destroy()` removes the media listener and clears subscribers.

## Behavior

Storage is best-effort: read and write errors are ignored, and the theme still applies in memory. A stored value that is not `light`, `dark`, or `system` falls back to `system`. Without `matchMedia`, `system` resolves to `light`. Media changes notify only when the resolved theme actually changes.

## Failure modes

- Non-object options, empty `storageKey`, invalid `storage`, or non-function `matchMedia` throws `TypeError`.
- No root element (and no `document.documentElement`) throws `Error("theme: root element is not available")`.
- An unknown preference throws `RangeError`; a non-function subscriber throws `TypeError`.

## Capabilities

Offline, no network, persists the preference (`durable: true`), safe to call concurrently, no admin.
