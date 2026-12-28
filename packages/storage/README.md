# storage

Namespaced JSON wrapper over Web Storage with an injectable backend and a memory fallback.

## Usage

```ts
import { createStorage } from "@brickbay/bricks-js-storage";

const storage = createStorage({ namespace: "app" });
storage.set("theme", { mode: "dark" });
const theme = storage.get<{ mode: string }>("theme", { mode: "light" });
```

## Behavior

- Keys are stored as `<namespace>:<key>`; `keys()`, `clear()`, and `remove()` stay inside the namespace.
- Values are JSON-encoded on `set` and decoded on `get`. Missing, corrupt, or unreadable entries return the fallback instead of throwing.
- The backend defaults to `localStorage`, falling back to an in-memory `StorageLike` when Web Storage is unavailable (privacy modes, Node). Pass `storage` to inject another backend, or `storage: null, fallbackToMemory: false` to fail fast.
- `has`, `remove`, and `keys` report only what the backend can read; `set` and `remove`/`clear` propagate backend write errors (such as quota exceeded).
- No imports of other bricks or apps.

## Failure modes

- Invalid namespace (empty or containing `:`), empty key, or a backend without `StorageLike` methods throws `TypeError`.
- Non-JSON-serializable values (circular objects, functions, `undefined`) throw `TypeError`.
- Missing Web Storage throws `Error` when `fallbackToMemory` is `false`.
- Backend write errors propagate; backend read errors, corrupt JSON, and missing entries resolve to the fallback.
