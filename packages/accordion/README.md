# accordion

Pure accordion controller: single or multiple open panels, optional collapse locking, pure keyboard navigation helpers, and snapshot-safe subscriptions.

## When to use

Use with the `data-bb-accordion` / `data-bb-accordion-toggle` / `data-bb-accordion-panel` hooks from the HTML accordion brick, or in a framework hook, to track which panels are open without a DOM.

## Not for

Rendering accordion markup or ARIA attributes: the HTML or React brick owns markup. Tabs selection state: use `tabs`.

## Install

Link `@brickbay/bricks-js-accordion` (or copy `packages/accordion/`).

```ts
import { createAccordion } from "@brickbay/bricks-js-accordion";

const accordion = createAccordion({
  items: ["shipping", "returns", "warranty"],
  open: ["shipping"],
  multiple: false,
  collapsible: true,
  onChange: (open) => renderPanels(open),
});

const off = accordion.subscribe((open) => paint(open));
accordion.toggle("returns"); // ["returns"]
const next = accordion.handleKey("returns", "ArrowDown"); // "warranty"
off();
```

## API

```ts
interface AccordionOptions {
  items: readonly string[];
  open?: readonly string[];
  multiple?: boolean;     // default false
  collapsible?: boolean;  // default true
  onChange?: (open: readonly string[]) => void;
}

interface AccordionController {
  open(): readonly string[];
  isOpen(id: string): boolean;
  toggle(id: string): boolean;
  setOpen(id: string, open: boolean): void;
  nextId(current: string): string | null;
  prevId(current: string): string | null;
  firstId(): string | null;
  lastId(): string | null;
  handleKey(current: string, key: string): string | null;
  subscribe(listener: (open: readonly string[]) => void): () => void;
}

function createAccordion(options: AccordionOptions): AccordionController;
```

| Method | Behavior |
| --- | --- |
| `open()` | Snapshot copy of the open item ids in open order. |
| `isOpen(id)` | Whether the item is open; returns `false` for an unknown id. |
| `toggle(id)` | Toggles the item and returns the resulting open state; throws `RangeError` for an unknown id. |
| `setOpen(id, open)` | Sets one item open or closed; throws `RangeError` for an unknown id. |
| `nextId(current)` / `prevId(current)` | Adjacent item id, or `null` at the ends. |
| `firstId()` / `lastId()` | First/last item id. |
| `handleKey(current, key)` | `ArrowDown`, `ArrowUp`, `Home`, `End` -> focus id; any other key -> `null`. Does not change open state. |
| `subscribe(listener)` | Registers a listener and returns an idempotent unsubscribe. |

## Behavior

- `open` defaults to `[]`; initial open ids must be known items (and at most one when `multiple` is false).
- Single mode (`multiple: false`): opening an item closes the previously open one.
- Multiple mode (`multiple: true`): opening adds to the open set; closing removes only that item.
- When `collapsible` is `false`, closing the last remaining open item is ignored (`toggle` returns `true` and no callback fires). Closing one of several open items in multiple mode is still allowed.
- `onChange` and subscribers fire only when the open set actually changes. `onChange` receives a fresh snapshot array; each subscriber receives its own snapshot copy.
- `toggle`, `setOpen`, and subscribers run before the state-changing call returns. Listener errors do not stop other listeners or `onChange`; after all run, the first error is rethrown.
- Subscription dispatch iterates over a snapshot: listeners added or removed during notification do not affect the current dispatch.

## Failure modes

- Non-object options, non-array or empty `items`, non-string or empty/whitespace item ids, non-array `open`, non-boolean `multiple`/`collapsible`, non-boolean `setOpen` state, non-function `onChange`/listeners, and non-string id/key arguments throw `TypeError`.
- Duplicate item ids, duplicate `open` ids, unknown `open` ids, more than one initial open item in single mode, and unknown ids passed to `toggle`/`setOpen` throw `RangeError`.
- Listener or `onChange` errors propagate from `toggle`/`setOpen` after the state change and after every callback has run; the first error wins.

## Capabilities

| offline | network | durable | single-writer | needs-admin |
| --- | --- | --- | --- | --- |
| ✓ | | | | |

Offline, no network, in-memory only (not durable), safe to call concurrently, no admin.
