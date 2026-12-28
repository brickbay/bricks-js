# announcer

Pure announcer controller for polite and assertive live-region message state, with a default politeness, repeated-announcement notifications, and snapshot-safe subscriptions.

## When to use

Use to back `aria-live="polite"` and `aria-live="assertive"` regions in plain pages or framework hooks: call `announce(message, { politeness? })` and render `current().polite` / `current().assertive` into your live regions.

## Not for

Toast or visual notification UI: the HTML or React toast brick owns markup and timing. Screen reader support itself lives in the DOM live regions; this brick only tracks the messages.

## Install

Link `@brickbay/bricks-js-announcer` (or copy `packages/announcer/`).

```ts
import { createAnnouncer } from "@brickbay/bricks-js-announcer";

const announcer = createAnnouncer(); // default politeness "polite"

announcer.subscribe(({ polite, assertive }) => {
  politeRegion.textContent = polite;
  assertiveRegion.textContent = assertive;
});

announcer.announce("Saved");                                // polite region
announcer.announce("Connection lost", { politeness: "assertive" });
announcer.clear("polite");                                  // clear one region
announcer.clear();                                          // clear both regions
```

## API

```ts
type AnnouncePoliteness = "polite" | "assertive";

interface AnnouncerState { polite: string; assertive: string }
interface AnnouncerOptions { politeness?: AnnouncePoliteness } // default "polite"

interface AnnouncerController {
  announce(message: string, options?: { politeness?: AnnouncePoliteness }): void;
  current(): AnnouncerState;
  clear(politeness?: AnnouncePoliteness): void;
  subscribe(listener: (state: AnnouncerState) => void): () => void;
}

function createAnnouncer(options?: AnnouncerOptions): AnnouncerController;
```

| Method | Behavior |
| --- | --- |
| `announce(message, { politeness? })` | Stores `message` in the chosen region (default: the controller's configured politeness) and notifies subscribers. |
| `current()` | Returns a fresh `{ polite, assertive }` snapshot. |
| `clear(politeness?)` | Clears one region, or both regions when called without an argument; notifies only if a non-empty region changed. |
| `subscribe(listener)` | Registers a listener called with a fresh state snapshot and returns an idempotent unsubscribe. |

## Behavior

- Both regions start as `""`. The configured `politeness` (default `"polite"`) selects the region for `announce` calls that omit `politeness`.
- `announce` always notifies subscribers, even when the same message is announced again, so a live-region host can clear and re-set the text to trigger a repeat announcement.
- `current()` and each subscriber receive their own snapshot object; mutating them does not affect controller state.
- Callbacks run outside iteration over a snapshot of listeners: listeners added or removed during notification do not affect the current dispatch. If any listener throws, the remaining listeners still run, then the first error is rethrown after the state change.

## Failure modes

- Non-object options or announce options, non-function listeners, and empty, whitespace-only, or non-string messages throw `TypeError`.
- Unknown politeness strings throw `RangeError`; non-string politeness values throw `TypeError`.
- `clear` notifies only when a targeted non-empty region actually changes; `announce` always notifies.
- Listener errors propagate from `announce`/`clear` after the state change and after every listener has run; the first error wins.

## Capabilities

| offline | network | durable | single-writer | needs-admin |
| --- | --- | --- | --- | --- |
| ✓ | | | | |

Offline, no network, in-memory only (not durable), safe to call concurrently, no admin.
