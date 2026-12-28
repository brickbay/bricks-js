# overlay

Pure overlay open-state controller with Escape and backdrop handling, close reasons, and snapshot-safe subscriptions.

## When to use

Use with the `data-bb-popover` / `data-bb-popover-trigger` / `data-bb-popover-content` hooks from the HTML popover brick, with dialog/drawer app-level state, or in a framework hook, to track whether an overlay is open without a DOM.

## Not for

Rendering overlay markup, positioning, focus trapping, or scroll locking: the HTML or React brick, `focus-trap`, and CSS own those. Dropdown active-item navigation: use `menu`.

## Install

Link `@brickbay/bricks-js-overlay` (or copy `packages/overlay/`).

```ts
import { createOverlay } from "@brickbay/bricks-js-overlay";

const overlay = createOverlay({
  onOpenChange: (open, reason) => {
    // reason: "escape" | "backdrop" | "close" | "programmatic"
    renderContent(open);
  },
});

overlay.open();
overlay.handleKey("Escape"); // closes with reason "escape"
overlay.backdropClick();     // no-op while already closed
```

## API

```ts
type OverlayReason = "escape" | "backdrop" | "close" | "programmatic";

interface OverlayOptions {
  open?: boolean;    // default false
  modal?: boolean;   // default true
  onOpenChange?: (open: boolean, reason: OverlayReason) => void;
}

interface OverlayController {
  isOpen(): boolean;
  open(): void;
  close(reason?: OverlayReason): void; // default "programmatic"
  toggle(): void;
  handleKey(key: string): boolean;     // Escape closes with "escape" when open
  backdropClick(): void;               // closes with "backdrop" when open
  subscribe(listener: (open: boolean) => void): () => void;
}

function createOverlay(options?: OverlayOptions): OverlayController;
```

| Method | Behavior |
| --- | --- |
| `isOpen()` | Current open state. |
| `open()` | Opens with reason `"programmatic"`; no-op when already open. |
| `close(reason?)` | Closes with the given reason (default `"programmatic"`); validates the reason even when already closed; no-op on state when already closed. |
| `toggle()` | Opens or closes with reason `"programmatic"`. |
| `handleKey(key)` | Returns `true` and closes with reason `"escape"` for `Escape` (case-insensitive) while open; returns `false` otherwise or while closed. |
| `backdropClick()` | Closes with reason `"backdrop"` while open; no-op while closed. |
| `subscribe(listener)` | Registers a listener called with the new open state and returns an idempotent unsubscribe. |

## Behavior

- `open` defaults to `false` and `modal` defaults to `true`. `modal` is validated and stored conceptually for hosts (focus trap, backdrop, scroll lock); this controller closes on Escape and backdrop in both modal and non-modal mode.
- `onOpenChange(open, reason)` fires only on an actual state change. `open()` and `toggle()` opening use `"programmatic"`; `close()` uses its reason argument; Escape and backdrop clicks use `"escape"` and `"backdrop"`.
- Subscribers receive the new boolean open state and are notified only on actual changes.
- Callbacks run outside iteration over a snapshot of listeners: listeners added or removed during notification do not affect the current dispatch. If any listener or `onOpenChange` throws, the remaining ones still run, then the first error is rethrown.
- The state is updated before callbacks run, so the new state is visible even when a callback throws.

## Failure modes

- Non-object options, non-boolean `open`/`modal`, non-function `onOpenChange`/listeners, and non-string or empty keys throw `TypeError`.
- Unknown close reason strings throw `RangeError`, including when the overlay is already closed; non-string reasons throw `TypeError`.
- `close`, `backdropClick`, and Escape are no-ops when already closed; `handleKey` returns `false`.
- Listener or `onOpenChange` errors propagate from the calling method after the state change and after every callback has run; the first error wins.

## Capabilities

| offline | network | durable | single-writer | needs-admin |
| --- | --- | --- | --- | --- |
| ✓ | | | | |

Offline, no network, in-memory only (not durable), safe to call concurrently, no admin.
