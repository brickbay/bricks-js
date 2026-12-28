# shortcuts

Keyboard shortcut registry with combo parsing, modifier matching, scopes, editable-target skipping, and preventDefault/stopPropagation controls.

## When to use

Use in SPAs, editors, and dashboards to bind global and scoped keyboard shortcuts from one listener.

## Not for

Text input handling inside a field: use the field's own events. Focus trapping: use `focus-trap`.

## Install

Link `@brickbay/bricks-js-shortcuts` (or copy `packages/shortcuts/`).

```ts
import { createShortcuts } from "@brickbay/bricks-js-shortcuts";

const shortcuts = createShortcuts({ target: document });
const off = shortcuts.register("mod+k", () => openPalette());
shortcuts.setScope("editor");
shortcuts.register("mod+s", save, { scope: "editor", allowInInput: true });
```

## API

- `createShortcuts({ target?, ignoreEditable? })` -> shortcut manager. `target` defaults to `globalThis.document`; a keydown listener is attached until `destroy()`.
- `register(combo, handler, { preventDefault?, stopPropagation?, allowInInput?, scope? })` returns an idempotent unregister. `preventDefault` defaults to `true`.
- Combos: modifiers `ctrl` (`control`), `alt` (`option`), `shift`, `meta` (`cmd`, `command`), `mod` (Ctrl or Meta), then one key: a single character, `space`, `enter`, `escape`, `tab`, `backspace`, `delete`, arrow keys, `home`, `end`, `pageup`, `pagedown`, `insert`, `f1`-`f12`.
- `setScope(scope | null)` / `getScope()`: bindings with a scope fire only while that scope is active; bindings without a scope stay global.
- `bindings()` returns registered bindings; `destroy()` removes the listener and clears bindings.

## Behavior

Modifiers are matched exactly (`ctrl+k` requires Meta to be up; `mod+k` matches Ctrl or Meta). Shift is required only when named in the combo for single-character keys; named keys require the exact shift state. Editable targets (`input`, `textarea`, `select`, `contentEditable`) are skipped unless `ignoreEditable: false` or the binding sets `allowInInput: true`. All matching bindings run.

## Failure modes

- No available target or a target without `addEventListener`/`removeEventListener` throws `Error`.
- Empty/non-string combo, malformed combo (`"ctrl+"`), or non-function handler throws `TypeError`.
- Unknown key or modifier throws `RangeError`; invalid scope throws `TypeError`.

## Capabilities

Offline, no network, no persistence, safe to call concurrently, no admin.
