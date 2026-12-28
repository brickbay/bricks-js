# menu

Pure menu controller: open state, active-item tracking with disabled skipping, keyboard handling for arrows/Home/End/Enter/Space/Escape/Tab, selection callbacks, and snapshot-safe subscriptions.

## When to use

Use with the `data-bb-dropdown` / `data-bb-dropdown-trigger` / `data-bb-dropdown-item` hooks from the HTML dropdown brick, or in a framework hook, to track open state and the active menu item without a DOM.

## Not for

Rendering menu markup, positioning, or outside-click detection: the HTML or React brick and `overlay` own those. Popover dialogs: use `overlay`.

## Install

Link `@brickbay/bricks-js-menu` (or copy `packages/menu/`).

```ts
import { createMenu } from "@brickbay/bricks-js-menu";

const menu = createMenu({
  items: ["edit", "duplicate", "delete"],
  disabled: ["duplicate"],
  selected: "edit",
  onSelect: (id) => runAction(id),
  onOpenChange: (open) => renderMenu(open),
});

menu.open();                 // active = "edit" (selected item)
menu.handleKey("ArrowDown"); // active = "delete"
menu.handleKey("Enter");     // onSelect("delete"), closes
```

## API

```ts
interface MenuOptions {
  items: readonly string[];
  disabled?: readonly string[];
  selected?: string;
  loop?: boolean;          // default true
  onSelect?: (id: string) => void;
  onOpenChange?: (open: boolean) => void;
}

interface MenuState { open: boolean; active: string | null }

interface MenuController {
  isOpen(): boolean;
  open(): void;
  close(): void;
  toggle(): void;
  active(): string | null;
  setActive(id: string | null): boolean;
  next(): void;
  prev(): void;
  first(): void;
  last(): void;
  select(id?: string): boolean;
  handleKey(key: string): boolean;
  subscribe(listener: (state: MenuState) => void): () => void;
}

function createMenu(options: MenuOptions): MenuController;
```

| Method | Behavior |
| --- | --- |
| `isOpen()` | Current open state. |
| `open()` / `close()` / `toggle()` | Open sets active to `selected` or the first enabled item; close clears active; both are idempotent and fire `onOpenChange` only on an actual change. |
| `active()` | Current active id, or `null`. |
| `setActive(id)` | Sets the active item; returns `false` for unknown or disabled ids; `null` clears it. |
| `next()` / `prev()` | Move active to the next/previous enabled item, wrapping when `loop` is true; starting from `null` goes to the first/last enabled item. |
| `first()` / `last()` | Move active to the first/last enabled item. |
| `select(id?)` | Selects the given enabled id or the active item, calls `onSelect(id)`, closes the menu, and returns `true`; returns `false` when nothing valid is selected. |
| `handleKey(key)` | Returns whether the key was handled (see Behavior). |
| `subscribe(listener)` | Registers a state listener and returns an idempotent unsubscribe. |

## Behavior

- Initial state is `{ open: false, active: null }`. Opening sets active to `selected` (must be enabled) or the first enabled item; with every item disabled active stays `null`.
- Keyboard mapping: `ArrowDown`/`ArrowUp` call `next`/`prev`, `Home`/`End` call `first`/`last`, `Enter`/`Space` (also `Spacebar`) call `select()`, `Escape` closes, and `Tab` closes and returns `false` (so focus is not trapped). Arrow/Home/End/Enter/Space/Escape return `false` and do nothing while the menu is closed. Any other key returns `false`.
- Disabled items are skipped by navigation, activation defaults, and selection; `setActive` and `select` return `false` for unknown or disabled ids.
- `select` calls `onSelect` and closes the menu even if `onSelect` throws; the error is rethrown after closing.
- `next`/`prev`/`first`/`last` update `active` whether the menu is open or closed; `handleKey` only applies them while open.
- `onOpenChange` and subscribers fire only on an actual state change. Subscribers receive a fresh `{ open, active }` snapshot object.
- Callbacks run outside iteration over a snapshot of listeners: listeners added or removed during notification do not affect the current dispatch. If any listener or callback throws, the remaining ones still run, then the first error is rethrown.

## Failure modes

- Non-object options, non-array or empty `items`, non-string or empty/whitespace item ids, non-array `disabled`, non-boolean `loop`, non-function `onSelect`/`onOpenChange`/listeners, and non-string ids/keys throw `TypeError`.
- Duplicate item ids, unknown `disabled` ids, and unknown or disabled `selected` ids throw `RangeError`.
- `setActive` and `select` return `false` for unknown or disabled ids; `select()` with no active item returns `false`.
- `onSelect`, `onOpenChange`, and listener errors propagate from the calling method after the state change and after every callback has run; the first error wins.

## Capabilities

| offline | network | durable | single-writer | needs-admin |
| --- | --- | --- | --- | --- |
| ✓ | | | | |

Offline, no network, in-memory only (not durable), safe to call concurrently, no admin.
