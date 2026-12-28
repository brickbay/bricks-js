# bricks-js

<img src="assets/logo.svg" width="72" height="72" alt="Brickbay">

[![CI](https://github.com/brickbay/bricks-js/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/brickbay/bricks-js/actions/workflows/ci.yml)
![bricks count](assets/badge-bricks.svg)
![typescript](assets/badge-typescript.svg)
![distribution](assets/badge-esm.svg)
![node version](assets/badge-node.svg)

Standalone TypeScript browser bricks for plain pages and SPAs: storage, HTTP, hash routing, validation, events, DOM helpers, and PWA support. Every brick is self-contained, dependency-free, typed, and validated against [`bricks-spec`](../bricks-spec) (`brick.json`, README, tests).

## Bricks

| Brick | Package / import | What it does |
| --- | --- | --- |
| [`storage`](packages/storage/README.md) | `@brickbay/bricks-js-storage` | Namespaced JSON Web Storage wrapper with injectable backend and memory fallback |
| [`fetch`](packages/fetch/README.md) | `@brickbay/bricks-js-fetch` | JSON fetch client: baseUrl/query, bodies, headers, timeouts, bounded retries, `HttpError` |
| [`hash-router`](packages/hash-router/README.md) | `@brickbay/bricks-js-hash-router` | Hash parsing, path patterns (`:param`, `*`), query parsing, router with injectable window |
| [`validation`](packages/validation/README.md) | `@brickbay/bricks-js-validation` | Form validation rules and field/object validators with cross-field rules |
| [`event-emitter`](packages/event-emitter/README.md) | `@brickbay/bricks-js-event-emitter` | Typed emit/on/once/off emitter with snapshot-safe dispatch |
| [`dom`](packages/dom/README.md) | `@brickbay/bricks-js-dom` | Query, event subscription, element creation, text, and class helpers |
| [`pwa`](packages/pwa/README.md) | `@brickbay/bricks-js-pwa` | Service worker registration, install prompt capture, standalone detection |

Bricks never import each other or an app. Compositions (for example a router view using fetch, storage, and validation) live in the app.

## Capabilities

| Brick | offline | network | durable | single-writer | needs-admin |
| --- | --- | --- | --- | --- | --- |
| storage | ✓ | | ✓ | | |
| fetch | | ✓ | | | |
| hash-router | ✓ | | | | |
| validation | ✓ | | | | |
| event-emitter | ✓ | | | | |
| dom | ✓ | | | | |
| pwa | | ✓ | | | |

All bricks are `kind: "linked"` and `concurrency: "safe"`.

## Install

Each brick lives in `packages/<name>/` with its own `package.json` (`@brickbay/bricks-js-<name>`, ESM, TypeScript source). Link it as a workspace package or copy the folder into a TypeScript app:

```text
app/
  packages/
    storage/      index.ts, package.json, README.md, brick.json
    fetch/
    hash-router/
```

```ts
import { createStorage } from "@brickbay/bricks-js-storage";
import { createClient } from "@brickbay/bricks-js-fetch";
import { createHashRouter } from "@brickbay/bricks-js-hash-router";
import { required, email, validateFields } from "@brickbay/bricks-js-validation";

const storage = createStorage({ namespace: "app" });
const client = createClient({ baseUrl: "/api", timeoutMs: 5000, retries: 2 });
const router = createHashRouter({ routes: [{ path: "/", name: "home" }, { path: "/users/:id", name: "user" }] });
const result = validateFields({ email: [required(), email()] }, { email: form.email });
```

Bricks accept injectable browser collaborators (`storage`, `fetchImpl`, `window`, `navigator`, `document`) so tests and non-browser hosts can substitute fakes without a DOM environment. Relative imports inside source use explicit `.ts` extensions; app TypeScript configs need `allowImportingTsExtensions`.

## Layout

```text
bricks-js/
  .github/workflows/ci.yml   Node 24 matrix: npm install, typecheck, node --test
  package.json               repo scripts and dev tooling (typescript, @types/node)
  tsconfig.json              strict, noUncheckedIndexedAccess, erasableSyntaxOnly
  packages/
    storage/                 index.ts, index.test.ts, brick.json, package.json, README.md
    fetch/
    hash-router/
    validation/
    event-emitter/
    dom/
    pwa/
  registry/index.json        generated catalog for tools
  tests/                     contract tests and shared test helpers
  assets/                    logo and SVG badges
```

## Comparison with other JS libraries

Qualitative comparison of common alternatives; no version numbers claimed.

### Why these bricks

No mainstream browser utility library ships this combination in small, dependency-free per-seam packages:

1. **One seam per brick, zero runtime dependencies.** Every brick is a standalone TypeScript module with no transitive packages; you link or copy only the seams you use (no monolithic utility bundle).
2. **Browser globals are injectable.** `storage` backends, `fetchImpl`, `window`, `navigator`, and `document` can all be replaced, so every brick is testable in plain Node without jsdom or a service worker environment.
3. **Typed contracts and honest failure modes.** Options, results, and literal unions are typed; throwing vs rejecting behavior is documented per brick, and each `brick.json` records capabilities and failure modes for tooling and agents.
4. **Deliberately narrow scope.** Each brick does one job with no hidden features: no interceptors, no schema inference, no history API, no caching strategies, no selector engine. Apps compose bricks rather than inheriting a framework.

### Closest libraries by brick

| Brick | Closest libraries | What they add / when to use them instead |
| --- | --- | --- |
| `storage` | localforage, idb-keyval, store.js | Async IndexedDB drivers for large or structured data (localforage, idb-keyval), legacy browser shims (store.js). Use them for big datasets; this brick is a synchronous namespace over Web Storage. |
| `fetch` | axios, ky, wretch, ofetch | Interceptors, request/response transformers, upload/download progress, built-in hooks (ky), retry/backoff plugins. Use them when HTTP needs interceptors or progress streams; this brick covers baseUrl/query, JSON bodies, timeouts, and idempotent retries. |
| `hash-router` | Navigo, page.js, vanilla router | History API routing, route lifecycle hooks, redirects, nested layouts (Navigo, page.js). Use them for full-featured SPA routing; this brick is hash-only and exposes pure parse/match helpers. |
| `validation` | zod, valibot, yup, joi, validator.js | Schema parsing with inferred types, coercion, nested schemas (zod, valibot, yup, joi), or single-string validators (validator.js). Use them for schema-first data models; this brick is field-rule validation returning first-error strings, including `equalsField` cross-field checks. |
| `event-emitter` | mitt, nanoevents, eventemitter3 | Wildcards, async iteration, or Node `EventEmitter` API compatibility (eventemitter3); ultra-minimal size (mitt, nanoevents). Use them if you need those specific APIs; this brick adds typed event maps, `once`, listener counts, and snapshot-safe dispatch. |
| `dom` | jQuery, cash-dom, umbrellajs | Selector engines, chaining, browser-normalized events, animation, AJAX, plugin ecosystems. Use them for legacy support or plugin needs; this brick is a handful of typed helpers (query, on/off, createElement, setText, toggleClass) with no selector engine. |
| `pwa` | Workbox, vite-plugin-pwa | Precaching, runtime caching strategies, manifest generation, build integration. Use them when you need offline caching; this brick only registers a service worker, captures install prompts, and detects standalone mode. |

### Feature matrix

Legend: `✓` built in · `◐` partial, opt-in, or needs a qualifier · `✗` not built in

| Capability | bricks-js | axios | ky | mitt / nanoevents | zod / yup | Navigo / page.js | Workbox | localforage / idb-keyval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Zero runtime dependencies | ✓ | ✗ | ✓ | ✓ / ✓ | ✓ / ✗ | ✓ / ✓ | ✗ | ✓ / ✓ |
| Built-in TypeScript types | ✓ strict | ✓ | ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ◐ | ✓ | ✓ / ✓ |
| Framework-agnostic (no React/Vue) | ✓ | ✓ | ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ | ✓ / ✓ |
| Runnable in tests without a DOM | ✓ | ◐ adapter | ✗ | ✓ / ✓ | ✓ / ✓ | ◐ | ✗ | ◐ fake driver |
| Per-seam package (install only what you use) | ✓ | ✗ | ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ◐ modules | ✓ / ✓ |
| Typed error contract and injectable collaborators | ✓ | ◐ `validateStatus` | ✗ global fetch | ✓ / ✓ | ✓ / ✓ | ◐ | ✗ | ◐ |
| Breadth beyond one seam | ✗ by design | ✓ interceptors, progress | ◐ hooks, retry | ✗ by design | ✓ schema inference, coercion | ✓ history, guards, lifecycle | ✓ caching, build plugins | ◐ async IndexedDB |

Notes on qualifiers:

- **axios:** browser adapter can be injected, so pure tests are possible, but the package brings transitive dependencies; retries and hooks are not built in.
- **ky:** hook-based retries and prefixUrl, but it calls global `fetch`, so tests mock globals rather than injecting a fetch function.
- **mitt / nanoevents:** excellent tiny emitters; mitt is untyped by default, nanoevents is typed but neither has `brick.json` or documented failure modes.
- **zod / valibot / yup / joi:** schema-first validation with parsing and type inference; `yup` carries dependencies, and none expose first-error field-rule helpers with cross-field `equalsField`.
- **Navigo / page.js:** full routers, but they rely on a browser window/history (tests usually need jsdom); page.js types come from external `@types`.
- **Workbox:** service worker tooling (precache/runtime strategies) and build plugins; it needs a service worker environment, not plain Node tests.
- **localforage / idb-keyval:** async IndexedDB APIs for large or structured data; pure testing needs a fake driver, and neither is a synchronous localStorage namespace wrapper.

### When to reach for the others

- **axios, ky:** you need interceptors, progress events, hooks, or richer HTTP features.
- **zod, valibot, yup, joi:** validation is schema-first with inferred types, nested objects, or coercion.
- **mitt, nanoevents, eventemitter3:** you want a specific tiny-emitter API or Node EventEmitter compatibility.
- **Navigo, page.js, React Router, Vue Router:** you need History API routing, nested routes, guards, or framework integration.
- **Workbox, vite-plugin-pwa:** you need precaching, runtime caching, or manifest/build generation.
- **localforage, idb-keyval:** you are storing large or structured data asynchronously in IndexedDB.
- **jQuery, cash-dom:** you need a selector engine, chaining, animations, or legacy browser support.

Also considered: wretch and ofetch (fetch wrappers with plugins), validator.js (string predicates, not form orchestration), eventemitter3 (Node-like API), react-router / vue-router (framework-bound), and jQuery (full DOM toolkit).

## Registry

- `registry/index.json` is this repo's generated catalog, built from every `brick.json` by [`bricks-registry`](../bricks-registry).
- The central [`bricks-registry`](../bricks-registry) catalogs these bricks into `catalog.json` alongside the Go, UI, and future bricks.

## Development

Requires Node.js 22.18+ (Node 24 in CI). Tests run directly on TypeScript sources via Node type stripping; `npm install` is only needed for typechecking.

```text
npm install      # dev tooling: typescript, @types/node
npm run check    # typecheck (strict) + node --test
npm test         # node --test
npm run typecheck
```

Test suites: per-brick unit tests with fake backends/windows/navigators (no jsdom), plus `tests/contract.test.ts` (required files, `brick.json` fields, package metadata, import rules: bricks import no other brick, app, or node builtin; tests import only node builtins, helpers, or their own module).

## Adding a brick

Add `packages/<name>/` with `index.ts`, `index.test.ts`, `package.json`, `README.md`, and `brick.json` (`"language": "ts"`, `"kind": "linked"`), then add it to the table above. Interactive or DOM-dependent seams must remain injectable so tests run without a DOM.
