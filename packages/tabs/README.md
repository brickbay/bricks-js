# tabs

Pure tabs controller: selection state, disabled-item skipping, orientation-aware arrow keys, automatic or manual activation, Home/End, optional looping, and snapshot-safe subscriptions.

## When to use

Use with the `data-bb-tabs` / `data-bb-tab` / `data-bb-tab-panel` hooks from the HTML tabs brick, or in a framework hook, to compute selection and keyboard transitions without a DOM.

## Not for

Rendering tab markup or ARIA attributes: the HTML or React brick owns markup. Accordion expand/collapse: use `accordion`.

## Install

Link `@brickbay/bricks-js-tabs` (or copy `packages/tabs/`).

```ts
import { createTabs } from "@brickbay/bricks-js-tabs";

const tabs = createTabs({
  items: ["account", "billing", "security"],
  disabled: ["security"],
  onChange: (selected, previous) => render(selected, previous),
});

const off = tabs.subscribe((selected) => paintPanels(selected));
tabs.select("billing");
const result = tabs.handleKey("billing", "ArrowRight"); // { focus: "account", select: "account" }
off();
```

## API

```ts
type TabsActivation = "automatic" | "manual";
type TabsOrientation = "horizontal" | "vertical";

interface TabsOptions {
  items: readonly string[];
  disabled?: readonly string[];
  selected?: string;
  activation?: TabsActivation;   // default "automatic"
  orientation?: TabsOrientation; // default "horizontal"
  loop?: boolean;                // default true
  onChange?: (selected: string, previous: string | null) => void;
}

interface TabsKeyResult { focus: string | null; select: string | null }

interface TabsController {
  selected(): string | null;
  select(id: string): boolean;
  nextId(current: string): string | null;
  prevId(current: string): string | null;
  firstId(): string | null;
  lastId(): string | null;
  handleKey(current: string, key: string): TabsKeyResult;
  subscribe(listener: (selected: string | null) => void): () => void;
}

function createTabs(options: TabsOptions): TabsController;
```

| Method | Behavior |
| --- | --- |
| `selected()` | Current selected id, or `null` when every item is disabled. |
| `select(id)` | Selects an enabled item and returns `true`; returns `false` for unknown or disabled ids; selecting the current id is a no-op returning `true`. |
| `nextId(current)` / `prevId(current)` | Next/previous enabled id, wrapping when `loop` is true and returning `null` at the ends when `loop` is false. |
| `firstId()` / `lastId()` | First/last enabled id, or `null`. |
| `handleKey(current, key)` | Maps a keyboard key to `{ focus, select }` actions (see Behavior). |
| `subscribe(listener)` | Registers a listener and returns an idempotent unsubscribe. |

## Behavior

- `selected` defaults to the first enabled item; an explicit `selected` must be a known, enabled id.
- Keyboard mapping: `ArrowRight`/`ArrowLeft` in horizontal orientation, `ArrowDown`/`ArrowUp` in vertical orientation (the other axis is ignored); `Home`/`End` move to the first/last enabled item; `Enter`/`Space` (also `Spacebar`) select the current item in manual mode only. Other keys, including `Escape` and `Tab`, return `{ focus: null, select: null }`.
- With `activation: "automatic"`, arrow/Home/End moves return `select` equal to the focus id; with `"manual"` they return `select: null` and `Enter`/`Space` return `{ focus: null, select: current }` for an enabled current id.
- `handleKey` is pure: it computes the actions and does not change state. Call `select(result.select)` when `result.select` is non-null to apply automatic activation, then focus the `result.focus` tab.
- Disabled items are skipped by navigation, selection, and defaults.
- State, the `onChange` callback, and subscribers run before `select` returns. Listener errors do not stop other listeners or `onChange`; after all run, the first error is rethrown.
- Subscription dispatch iterates over a snapshot: listeners added or removed during notification do not affect the current dispatch.

## Failure modes

- Non-object options, non-array or empty `items`, non-string or empty/whitespace item ids, non-array `disabled`, non-boolean `loop`, non-function `onChange`/listeners, and non-string `select`/navigation/key arguments throw `TypeError`.
- Duplicate item ids, unknown `disabled` ids, unknown or disabled explicit `selected`, and unknown `activation`/`orientation` values throw `RangeError`.
- `select` returns `false` for unknown or disabled ids instead of throwing.
- Listener or `onChange` errors propagate from `select` after the state change and after every callback has run; the first error wins.

## Capabilities

| offline | network | durable | single-writer | needs-admin |
| --- | --- | --- | --- | --- |
| ✓ | | | | |

Offline, no network, in-memory only (not durable), safe to call concurrently, no admin.
