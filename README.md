# bricks-js

<img src="assets/logo.svg" width="72" height="72" alt="Brickbay">

[![CI](https://github.com/brickbay/bricks-js/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/brickbay/bricks-js/actions/workflows/ci.yml)
![bricks count](assets/badge-bricks.svg)
![typescript](assets/badge-typescript.svg)
![distribution](assets/badge-esm.svg)
![node version](assets/badge-node.svg)

Standalone TypeScript browser bricks for plain pages and SPAs: storage, HTTP, hash routing, validation, events, DOM helpers, PWA support, state stores, form state, focus traps, keyboard shortcuts, reconnecting WebSockets, theme management, and accessible behavior controllers (tabs, accordion, menu, overlay, announcer). Every brick is self-contained, dependency-free, typed, and validated against [`bricks-spec`](../bricks-spec) (`brick.json`, README, tests).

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
| [`store`](packages/store/README.md) | `@brickbay/bricks-js-store` | Typed observable store: get/set/update, snapshot-safe subscriptions, selectors |
| [`form-state`](packages/form-state/README.md) | `@brickbay/bricks-js-form-state` | Form state machine: values, touched, errors, dirty, submit orchestration |
| [`focus-trap`](packages/focus-trap/README.md) | `@brickbay/bricks-js-focus-trap` | Keyboard focus trap with Tab wrapping, Escape handling, focus restore |
| [`shortcuts`](packages/shortcuts/README.md) | `@brickbay/bricks-js-shortcuts` | Scoped keyboard shortcut registry with edit-safe skipping |
| [`websocket`](packages/websocket/README.md) | `@brickbay/bricks-js-websocket` | Reconnecting WebSocket client with backoff, jitter, bounded retries |
| [`theme`](packages/theme/README.md) | `@brickbay/bricks-js-theme` | Light/dark/system theme controller applying `data-bb-theme` with persistence |
| [`tabs`](packages/tabs/README.md) | `@brickbay/bricks-js-tabs` | Pure tabs controller: selection, disabled skipping, orientation-aware keys, automatic/manual activation |
| [`accordion`](packages/accordion/README.md) | `@brickbay/bricks-js-accordion` | Pure accordion controller: single/multiple panels, collapsible lock, keyboard navigation |
| [`menu`](packages/menu/README.md) | `@brickbay/bricks-js-menu` | Pure menu controller: open/active state, keyboard navigation, select/close callbacks |
| [`overlay`](packages/overlay/README.md) | `@brickbay/bricks-js-overlay` | Pure overlay open state with Escape/backdrop close reasons |
| [`announcer`](packages/announcer/README.md) | `@brickbay/bricks-js-announcer` | Pure polite/assertive live-region announcer state |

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
| store | ✓ | | | | |
| form-state | ✓ | | | | |
| focus-trap | ✓ | | | | |
| shortcuts | ✓ | | | | |
| websocket | | ✓ | | | |
| theme | ✓ | | ✓ | | |
| tabs | ✓ | | | | |
| accordion | ✓ | | | | |
| menu | ✓ | | | | |
| overlay | ✓ | | | | |
| announcer | ✓ | | | | |

All bricks are `kind: "linked"` and `concurrency: "safe"`.

## Install

Each brick lives in `packages/<name>/` with its own `package.json` (`@brickbay/bricks-js-<name>`, ESM). Install a published brick from npm:

```text
npm install @brickbay/bricks-js-tabs @brickbay/bricks-js-accordion
```

Published packages ship compiled ESM JavaScript plus `.d.ts` declarations in `dist/`. For local development you can also link a package as a workspace dependency or copy the folder into a TypeScript app (source `index.ts` is included in the repo):

```text
app/
  packages/
    storage/      index.ts, package.json, README.md, brick.json
    fetch/
    hash-router/
    tabs/
    accordion/
    menu/
    overlay/
    announcer/
```

```ts
import { createStorage } from "@brickbay/bricks-js-storage";
import { createClient } from "@brickbay/bricks-js-fetch";
import { createHashRouter } from "@brickbay/bricks-js-hash-router";
import { required, email, validateFields } from "@brickbay/bricks-js-validation";
import { createTabs } from "@brickbay/bricks-js-tabs";
import { createAccordion } from "@brickbay/bricks-js-accordion";
import { createMenu } from "@brickbay/bricks-js-menu";
import { createOverlay } from "@brickbay/bricks-js-overlay";
import { createAnnouncer } from "@brickbay/bricks-js-announcer";

const storage = createStorage({ namespace: "app" });
const client = createClient({ baseUrl: "/api", timeoutMs: 5000, retries: 2 });
const router = createHashRouter({ routes: [{ path: "/", name: "home" }, { path: "/users/:id", name: "user" }] });
const result = validateFields({ email: [required(), email()] }, { email: form.email });
const tabs = createTabs({ items: ["account", "billing"] });
const accordion = createAccordion({ items: ["shipping", "returns"] });
const menu = createMenu({ items: ["edit", "delete"] });
const overlay = createOverlay({ onOpenChange: (open, reason) => render(open, reason) });
const announcer = createAnnouncer();
```

Bricks accept injectable browser collaborators (`storage`, `fetchImpl`, `window`, `navigator`, `document`) so tests and non-browser hosts can substitute fakes without a DOM environment. Repo sources use explicit `.ts` import extensions; app TypeScript configs that consume the sources need `allowImportingTsExtensions`. npm consumers get compiled `.js` + `.d.ts` from `dist/`.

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
    tabs/                    pure tabs selection and keyboard controller
    accordion/               pure accordion open-state controller
    menu/                    pure menu open/active controller
    overlay/                 pure overlay open-state controller
    announcer/               pure polite/assertive live-region controller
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
npm install      # dev tooling: typescript, @types/node, @changesets/cli
npm run check    # typecheck (strict) + node --test + build
npm test         # node --test
npm run typecheck
npm run build    # compile every package to packages/<name>/dist (ESM + d.ts)
```

Test suites: per-brick unit tests with fake backends/windows/navigators (no jsdom), plus `tests/contract.test.ts` (required files, `brick.json` fields, package metadata, import rules: bricks import no other brick, app, or node builtin; tests import only node builtins, helpers, or their own module).

## Site

Docs site: <https://brickbay.github.io/bricks-js/> (GitHub Pages, built by `.github/workflows/pages.yml`).

The site is a static shadcn-style docs SPA with a landing page and a hash-routed docs app. It has no runtime/CDN dependencies; the browser playgrounds dynamically import each brick compiled from `packages/<name>/index.ts`.

```bash
npm run build:site                       # build every brick to ESM and assemble _site/
node scripts/build-site.mjs --out <dir>  # build into another directory (used by tests)
npm run check:site                       # node --test tests/site.test.ts (temp build, <3s)
make site-build                          # same as npm run build:site
make site-serve PORT=8080                # build, then python3 -m http.server --directory _site
make site-test                           # node --test tests/site.test.ts
```

Pages:

- `index.html` — landing: hero, quick install (`npm install @brickbay/bricks-js-tabs ...`), feature chips (18 bricks, zero runtime deps, injectable collaborators, capabilities manifests, 123+ tests), the 18 bricks, and cross-site links to bricks-css, bricks-html, bricks-react, and GitHub.
- `docs/index.html` — docs SPA shell (top bar with mark, breadcrumb, light/dark toggle, GitHub + API links; searchable left sidebar with 18 bricks grouped by family; mobile nav). Hash routes: `#/bricks/<brick>` (default `#/bricks/event-emitter`), `#/getting-started`, `#/concepts`; unknown routes show a not-found page.
- Each brick page (`site/assets/demos/<brick>.js`) shows the title/description, install + import snippets, a live playground driving the real compiled brick with injectable fakes, an API reference, the `brick.json` capabilities table and failure modes, and copyable code examples.

Build layout: `scripts/build-site.mjs` compiles all 18 `packages/<brick>/index.ts` files with the TypeScript compiler API (ES2022 ESM, no declarations, no tests) to `_site/assets/build/<brick>/index.js`, copies `site/` to `_site/`, and copies `assets/logo.svg` to `_site/assets/logo.svg`.

## Publishing

Releases use [Changesets](https://github.com/changesets/changesets). Each brick is an independently versioned npm package (`@brickbay/bricks-js-<name>`, public access).

1. Run `npx changeset` and pick the bricks and semver bump; commit the generated `.changeset/*.md` file.
2. On push to `main`, `.github/workflows/release.yml` runs tests/build and `changesets/action`, which opens or updates a release PR with version bumps and changelogs.
3. Merging the release PR runs `npm run release` (`build` then `changeset publish`), publishing changed packages to GitHub Packages.

While npmjs.com publishing is pending, packages publish to GitHub Packages (`publishConfig.registry: https://npm.pkg.github.com`), authenticated with the workflow's `GITHUB_TOKEN` (`packages: write`). Consumers install with an `.npmrc`:

```text
@brickbay:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

To switch to npmjs.com later, remove `registry` from each `packages/*/package.json` `publishConfig`, point `release.yml` back at `https://registry.npmjs.org`, restore provenance, and configure trusted publishing. The build compiles each `packages/<name>/index.ts` to `packages/<name>/dist/{index.js,index.d.ts}`; `files` ships `dist`, `README.md`, and `brick.json`.

## Adding a brick

Add `packages/<name>/` with `index.ts`, `index.test.ts`, `package.json`, `README.md`, and `brick.json` (`"language": "ts"`, `"kind": "linked"`), then add it to the table above. Interactive or DOM-dependent seams must remain injectable so tests run without a DOM.
