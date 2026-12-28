# fetch

JSON fetch client with baseUrl/query composition, typed errors, timeouts, and bounded idempotent retries. Network brick: performs HTTP requests.

## Usage

```ts
import { createClient, HttpError } from "@brickbay/bricks-js-fetch";

const client = createClient({ baseUrl: "https://api.example.com", timeoutMs: 5000, retries: 2 });
const user = await client.get<{ id: number }>("/users/42", { query: { expand: "profile" } });
await client.post("/items", { name: "Bolt" });
```

## Behavior

- `buildUrl` joins `baseUrl` + `path` (absolute `http(s)://` paths bypass the base) and appends `query`, skipping `undefined` and `null` values.
- Object bodies are JSON-serialized with `content-type: application/json`; string bodies pass through untouched. Header names are merged case-insensitively: defaults, then per-request overrides.
- Success responses resolve to parsed JSON (by content-type), plain text otherwise, and `undefined` for `204`/`205` or empty bodies.
- Retries apply only to idempotent methods (`GET`, `HEAD`, `OPTIONS`) on network errors, `429`, and `5xx`, up to `retries` attempts with `retryDelayMs` between attempts.
- Timeouts abort the request via `AbortController` and reject with an `Error` named `TimeoutError`; caller-provided `signal` aborts reject with `AbortError`.
- `fetchImpl` is injectable for tests; when omitted it uses `globalThis.fetch`, and `fetchImpl: null` fails at creation.

## Failure modes

- Non-OK responses reject with `HttpError` (`status`, `statusText`, parsed body; error bodies parse non-strict).
- Invalid `path`, headers, body, `timeoutMs`, or retry options reject with `TypeError`/`RangeError` before any request; non-serializable bodies reject with `TypeError`.
- Malformed JSON success bodies reject with `SyntaxError`.
- Missing fetch implementation throws `Error` at `createClient` (synchronously).
