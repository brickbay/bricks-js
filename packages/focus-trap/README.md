# focus-trap

Keyboard focus trap for dialogs and drawers: moves focus in, cycles Tab/Shift+Tab, handles Escape, and restores focus on deactivate.

## When to use

Use with custom modal elements (drawers, popovers, non-native dialogs) to keep keyboard focus inside while open.

## Not for

Native `<dialog>` opened with `showModal()`: the browser already traps focus.

## Install

Link `@brickbay/bricks-js-focus-trap` (or copy `packages/focus-trap/`).

```ts
import { createFocusTrap } from "@brickbay/bricks-js-focus-trap";

const trap = createFocusTrap(dialogElement, { onEscape: () => close() });
trap.activate();
// later
trap.deactivate();
```

## API

- `createFocusTrap(container, { document?, initialFocus?, returnFocus?, escapeDeactivates?, onEscape? })` -> `{ activate, deactivate, isActive }`.
- `initialFocus` may be an element, a selector string, or null (first focusable, then the container with a temporary `tabindex="-1"`).
- `returnFocus` defaults to `true`, restoring focus to the element active before activation.
- Escape calls `onEscape` (if provided) and deactivates unless `escapeDeactivates` is `false`.

## Behavior

The keydown listener is attached to the document in the capture phase only while active. Focusable candidates are `a[href]`, enabled `button`/`input`/`select`/`textarea`, and elements with `tabindex` other than `-1`, filtered by `hidden`, `aria-hidden="true"`, and `disabled`. Tab past the last focusable wraps to the first; Shift+Tab before the first wraps to the last.

## Failure modes

- A container without `querySelectorAll`/`contains` throws `TypeError`.
- Non-function `onEscape` throws `TypeError`.
- Missing document throws `Error` from `activate()` (`"focus-trap: document is not available"`).

## Capabilities

Offline, no network, no persistence, safe to call concurrently, no admin.
