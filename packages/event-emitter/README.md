# event-emitter

Small typed event emitter with `on`, `once`, `off`, `emit`, `listenerCount`, and `clear`.

## Usage

```ts
import { createEmitter } from "@brickbay/bricks-js-event-emitter";

interface Events {
  save: { id: string };
  reset: void;
}

const emitter = createEmitter<Events>();
const unsubscribe = emitter.on("save", (payload) => console.log(payload.id));
emitter.once("reset", () => console.log("reset"));
emitter.emit("save", { id: "a" });
emitter.emit("reset");
unsubscribe();
```

## Behavior

- Event names are typed keys of the event map; listeners receive the typed payload. `void` events can be emitted with no payload.
- `on` and `once` return an idempotent unsubscribe. `off(event, listener)` removes registrations for the original listener, including `once` ones.
- `emit` returns the number of listeners called, uses a snapshot so listeners added or removed during dispatch do not disturb the current pass, and removes `once` listeners before invoking them.
- `listenerCount` reports active listeners; `clear(event)` clears one event and `clear()` clears everything.

## Failure modes

- Empty or non-string event names and non-function listeners throw `TypeError`.
- Listener exceptions propagate to the `emit` caller; `once` listeners are already removed when they throw.
