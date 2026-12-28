# dom

Small DOM helpers: query, event subscription, element creation, text, and class toggling.

## Usage

```ts
import { createElement, on, qs, qsa, setText, toggleClass } from "@brickbay/bricks-js-dom";

const button = createElement("button", { attrs: { type: "button", disabled: false }, text: "Save" });
qs("#app")?.append(button);
const off = on(button, "click", () => toggleClass(button, "active"));
setText(qs(".status")!, "Saved");
qsa(".row");
```

## Behavior

- `qs`/`qsa` accept a `ParentNode` root (defaults to `document`) and return `null` or an array.
- `on` wraps `addEventListener` and returns an idempotent unsubscribe; listener may be a function or `{ handleEvent }`.
- `createElement` validates the tag, sets attributes (`true` becomes an empty attribute, `false`/`null`/`undefined` are skipped), assigns `textContent`, and appends string or `Node` children. A `document` can be injected for tests.
- `setText` writes `textContent`; `toggleClass` uses `classList.toggle`, with optional forced state.
- No imports of other bricks or apps.

## Failure modes

- Empty/non-string selectors, event types, class names, tags, text, or invalid listeners/attrs/children throw `TypeError`.
- Missing document or DOM root throws `Error`.
- DOM exceptions from invalid CSS selectors or class tokens propagate unchanged.
