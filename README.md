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
