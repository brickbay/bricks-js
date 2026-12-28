/**
 * bricks-js docs SPA: theme toggle, hash router, per-brick pages, live
 * playgrounds, API reference, capabilities/failure-mode data, and examples.
 *
 * Each brick demo lives in ./demos/<brick>.js and mounts against the compiled
 * browser ESM module at ../assets/build/<brick>/index.js (relative to this file,
 * which is assets/app.js; the docs page reaches it at the same ../assets/build
 * path), loaded with a dynamic import.
 */
import eventEmitterDemo from "./demos/event-emitter.js";
import storeDemo from "./demos/store.js";
import validationDemo from "./demos/validation.js";
import formStateDemo from "./demos/form-state.js";
import focusTrapDemo from "./demos/focus-trap.js";
import shortcutsDemo from "./demos/shortcuts.js";
import tabsDemo from "./demos/tabs.js";
import accordionDemo from "./demos/accordion.js";
import menuDemo from "./demos/menu.js";
import overlayDemo from "./demos/overlay.js";
import announcerDemo from "./demos/announcer.js";
import fetchDemo from "./demos/fetch.js";
import hashRouterDemo from "./demos/hash-router.js";
import pwaDemo from "./demos/pwa.js";
import websocketDemo from "./demos/websocket.js";
import storageDemo from "./demos/storage.js";
import domDemo from "./demos/dom.js";
import themeDemo from "./demos/theme.js";

const FAMILIES = [
  { id: "state", label: "State" },
  { id: "forms", label: "Forms" },
  { id: "input-focus", label: "Input & focus" },
  { id: "ui-behavior", label: "UI behavior" },
  { id: "network-browser", label: "Network & browser" },
  { id: "platform", label: "Platform helpers" },
];

const DEMOS = [
  eventEmitterDemo,
  storeDemo,
  validationDemo,
  formStateDemo,
  focusTrapDemo,
  shortcutsDemo,
  tabsDemo,
  accordionDemo,
  menuDemo,
  overlayDemo,
  announcerDemo,
  fetchDemo,
  hashRouterDemo,
  pwaDemo,
  websocketDemo,
  storageDemo,
  domDemo,
  themeDemo,
];

const DEMOS_BY_NAME = Object.fromEntries(DEMOS.map((demo) => [demo.name, demo]));
const DEFAULT_BRICK = "event-emitter";
const STORAGE_THEME = "bb-theme";
const GITHUB_REPO = "https://github.com/brickbay/bricks-js";

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (value) => String(value).replace(/[&<>"']/g, (character) => ESCAPES[character] ?? character);

const SUN_ICON =
  '<svg class="site-icon site-icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
const MOON_ICON =
  '<svg class="site-icon site-icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';

const media =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;

/* ------------------------------------------------------------------ */
/* storage + theme                                                     */
/* ------------------------------------------------------------------ */

function readStored(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable — ignore */
  }
}

function effectiveTheme() {
  const attribute = document.documentElement.getAttribute("data-bb-theme");
  if (attribute === "light" || attribute === "dark") return attribute;
  return media && media.matches ? "dark" : "light";
}

function updateThemeControls() {
  const dark = effectiveTheme() === "dark";
  const toggle = $("#theme-toggle");
  if (toggle) {
    toggle.dataset.themeState = dark ? "dark" : "light";
    toggle.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    toggle.setAttribute("title", dark ? "Switch to light theme" : "Switch to dark theme");
  }
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#111418" : "#faf9f7");
}

function setTheme(value, { persist = true } = {}) {
  const root = document.documentElement;
  const theme = value === "dark" ? "dark" : "light";
  root.setAttribute("data-bb-theme", theme);
  if (persist) writeStored(STORAGE_THEME, theme);
  updateThemeControls();
}

function initThemeControls() {
  const storedTheme = readStored(STORAGE_THEME);
  if (storedTheme === "light" || storedTheme === "dark") {
    setTheme(storedTheme, { persist: false });
  } else {
    updateThemeControls();
  }
  const toggle = $("#theme-toggle");
  if (toggle) {
    toggle.innerHTML = `${SUN_ICON}${MOON_ICON}`;
    toggle.addEventListener("click", () => setTheme(effectiveTheme() === "dark" ? "light" : "dark"));
  }
  if (media && typeof media.addEventListener === "function") {
    media.addEventListener("change", () => updateThemeControls());
  }
}

/* ------------------------------------------------------------------ */
/* clipboard + code blocks                                             */
/* ------------------------------------------------------------------ */

function flashCopied(button) {
  const original = button.dataset.label ?? button.textContent;
  button.dataset.label = original;
  button.textContent = "Copied";
  button.classList.add("is-copied");
  window.clearTimeout(Number(button.dataset.timer ?? 0));
  const timer = window.setTimeout(() => {
    button.textContent = original;
    button.classList.remove("is-copied");
    delete button.dataset.timer;
  }, 1600);
  button.dataset.timer = String(timer);
}

function fallbackCopy(text) {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  try {
    document.execCommand("copy");
  } finally {
    area.remove();
  }
}

async function copyText(text, button) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      fallbackCopy(text);
    }
    flashCopied(button);
  } catch {
    try {
      fallbackCopy(text);
      flashCopied(button);
    } catch {
      /* nothing else we can do */
    }
  }
}

function codeBlock(language, code) {
  return `<div class="site-code site-code-dark">
    <div class="site-code-head"><span class="site-code-lang">${esc(language)}</span><button type="button" class="site-copy" data-copy>Copy</button></div>
    <pre><code>${esc(code)}</code></pre>
  </div>`;
}

function errorBox(error) {
  const name = error && error.name ? error.name : "Error";
  const message = error && error.message ? error.message : String(error);
  return `<pre class="site-readout is-error" role="alert">${esc(`${name}: ${message}`)}</pre>`;
}

/* ------------------------------------------------------------------ */
/* sidebar, search, mobile nav                                         */
/* ------------------------------------------------------------------ */

function buildSidebar() {
  const nav = $("#sidebar-nav");
  if (!nav) return;
  const overview = `<div class="site-nav-group" data-nav-group="overview">
    <p class="site-nav-heading">Overview</p>
    <a class="site-nav-link" data-route="getting-started" href="#/getting-started">Getting started</a>
    <a class="site-nav-link" data-route="concepts" href="#/concepts">Concepts</a>
  </div>`;
  const groups = FAMILIES.map((family) => {
    const items = DEMOS.filter((demo) => demo.family === family.id);
    const links = items
      .map(
        (demo) =>
          `<a class="site-nav-link" data-route="brick" data-brick="${esc(demo.name)}" href="#/bricks/${esc(demo.name)}">${esc(demo.title)}</a>`,
      )
      .join("");
    return `<div class="site-nav-group" data-family-group="${esc(family.id)}">
      <p class="site-nav-heading">${esc(family.label)}</p>
      ${links}
    </div>`;
  }).join("");
  nav.innerHTML = overview + groups;
}

function initSidebarSearch() {
  const input = $("#component-search");
  if (!input) return;
  const apply = () => {
    const query = input.value.trim().toLowerCase();
    for (const link of $$('.site-nav-link[data-route="brick"]')) {
      const demo = DEMOS_BY_NAME[link.dataset.brick];
      const haystack = `${demo.name} ${demo.title} ${demo.family} ${demo.whenToUse} ${demo.description}`.toLowerCase();
      link.hidden = query.length > 0 && !haystack.includes(query);
    }
    for (const group of $$("[data-family-group]")) {
      const anyVisible = $$(".site-nav-link", group).some((link) => !link.hidden);
      group.hidden = !anyVisible;
    }
  };
  input.addEventListener("input", apply);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && input.value) {
      input.value = "";
      apply();
    }
  });
}

function initMobileNav() {
  const toggle = $("#nav-toggle");
  const sidebar = $("#sidebar");
  if (!toggle || !sidebar) return;
  const setOpen = (open) => {
    document.body.classList.toggle("nav-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    if (open) {
      const focusable = sidebar.querySelector("input, a");
      if (focusable) focusable.focus();
    }
  };
  toggle.addEventListener("click", () => setOpen(!document.body.classList.contains("nav-open")));
  sidebar.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("nav-open")) {
      setOpen(false);
      toggle.focus();
    }
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 900 && document.body.classList.contains("nav-open")) setOpen(false);
  });
}

/* ------------------------------------------------------------------ */
/* routing                                                             */
/* ------------------------------------------------------------------ */

function parseRoute() {
  const hash = window.location.hash || "";
  if (!hash || hash === "#" || hash === "#/") {
    return { name: "brick", brick: DEFAULT_BRICK, isDefault: true };
  }
  if (hash === "#/getting-started") return { name: "getting-started" };
  if (hash === "#/concepts") return { name: "concepts" };
  const brickMatch = hash.match(/^#\/bricks\/([a-z0-9-]+)\/?$/);
  if (brickMatch) {
    const brick = brickMatch[1];
    if (DEMOS_BY_NAME[brick]) return { name: "brick", brick };
    return { name: "not-found", attempted: `bricks/${brick}` };
  }
  return { name: "not-found", attempted: hash.replace(/^#\/?/, "") };
}

function updateActiveNav(route) {
  for (const link of $$(".site-nav-link")) {
    const isBrick = link.dataset.route === "brick";
    const active =
      (route.name === "brick" && isBrick && link.dataset.brick === route.brick) ||
      (route.name !== "brick" && link.dataset.route === route.name);
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const activeLink = $(".site-nav-link.is-active");
  if (activeLink && typeof activeLink.scrollIntoView === "function") {
    activeLink.scrollIntoView({ block: "nearest" });
  }
}

function setBreadcrumb(parts) {
  const breadcrumb = $("#breadcrumb");
  if (!breadcrumb) return;
  breadcrumb.innerHTML = parts
    .map((part, index) => {
      const separator = index > 0 ? '<span class="site-crumb-sep" aria-hidden="true">/</span>' : "";
      if (part.href) return `${separator}<a class="site-crumb-link" href="${esc(part.href)}">${esc(part.label)}</a>`;
      return `${separator}<span class="site-crumb-current" aria-current="page">${esc(part.label)}</span>`;
    })
    .join("");
}

function focusMainHeading() {
  const heading = $("#doc-content h1");
  if (!heading) return;
  heading.setAttribute("tabindex", "-1");
  try {
    heading.focus({ preventScroll: true });
  } catch {
    heading.focus();
  }
}

/* ------------------------------------------------------------------ */
/* playground lifecycle                                                */
/* ------------------------------------------------------------------ */

let activeCleanup = null;

function teardownDemo() {
  if (typeof activeCleanup === "function") {
    try {
      activeCleanup();
    } catch {
      /* ignore */
    }
  }
  activeCleanup = null;
}

/* ------------------------------------------------------------------ */
/* brick page                                                          */
/* ------------------------------------------------------------------ */

function capabilityRow(label, value) {
  if (typeof value === "boolean") {
    return `<tr>
      <td><code class="site-code-inline">${esc(label)}</code></td>
      <td><span class="${value ? "site-cap-yes" : "site-cap-no"}">${value ? "✓ yes" : "✗ no"}</span></td>
    </tr>`;
  }
  const display = value === null || value === undefined ? "—" : String(value);
  return `<tr>
    <td><code class="site-code-inline">${esc(label)}</code></td>
    <td>${value === null || value === undefined ? `<span class="site-muted">${esc(display)}</span>` : `<code class="site-code-inline">${esc(display)}</code>`}</td>
  </tr>`;
}

function importSnippet(demo) {
  if (demo.exports.length > 4) {
    return `import {\n  ${demo.exports.join(",\n  ")},\n} from "${demo.packageName}";`;
  }
  return `import { ${demo.exports.join(", ")} } from "${demo.packageName}";`;
}

function brickPageHtml(demo) {
  const familyLabel = FAMILIES.find((family) => family.id === demo.family)?.label ?? demo.family;
  const installSnippet = `npm install ${demo.packageName}`;
  const apiRows = demo.api
    .map(
      (entry) => `<tr>
        <td><code class="site-code-inline">${esc(entry.name)}</code></td>
        <td><span class="site-tag">${esc(entry.kind)}</span></td>
        <td><code class="site-sig">${esc(entry.signature)}</code></td>
        <td>${esc(entry.description)}</td>
      </tr>`,
    )
    .join("");
  const capabilities = demo.capabilities ?? {};
  const capabilityRows = [
    capabilityRow("offline", capabilities.offline),
    capabilityRow("network", capabilities.network),
    capabilityRow("durable", capabilities.durable),
    capabilityRow("single-writer", capabilities["single-writer"]),
    capabilityRow("needs-admin", capabilities["needs-admin"]),
    capabilityRow("kind", demo.kind),
    capabilityRow("concurrency", demo.concurrency),
    capabilityRow("port", demo.port),
    capabilityRow("spec", demo.spec),
  ].join("");
  const failureItems = demo.failureModes.map((mode) => `<li>${esc(mode)}</li>`).join("");
  const examples = demo.examples
    .map((example) => `<h3 class="site-subsection-title">${esc(example.title)}</h3>${codeBlock(example.language, example.code)}`)
    .join("");

  return `<header class="site-doc-header">
      <div class="site-doc-meta">
        <span class="site-tag">${esc(familyLabel)}</span>
        <span class="site-tag">kind: ${esc(demo.kind)}</span>
        <span class="site-tag">concurrency: ${esc(demo.concurrency)}</span>
        <code class="site-export">${esc(demo.packageName)}</code>
      </div>
      <h1 class="site-doc-title">${esc(demo.title)}</h1>
      <p class="site-doc-lede">${esc(demo.whenToUse)}</p>
      <p class="site-prose" style="margin-top:10px;">${esc(demo.description)}</p>
    </header>

    <section class="site-card site-install-card" aria-labelledby="install-title">
      <div class="site-card-head">
        <h2 class="site-card-title" id="install-title">Install &amp; import</h2>
        <span class="site-card-hint">${esc(demo.name)} · ${esc(demo.spec)}</span>
      </div>
      ${codeBlock("bash", installSnippet)}
      ${codeBlock("ts", importSnippet(demo))}
    </section>

    <section class="site-card site-playground-card" aria-labelledby="playground-title">
      <div class="site-card-head">
        <h2 class="site-card-title" id="playground-title">Live playground</h2>
        <button type="button" class="site-btn site-btn-ghost" id="playground-reset">Reset</button>
      </div>
      <div class="site-demo" id="playground-root" data-brick="${esc(demo.name)}"></div>
    </section>

    <section class="site-section" aria-labelledby="api-title">
      <h2 class="site-section-title" id="api-title">API reference</h2>
      <p class="site-prose">Exported functions, classes, interfaces, and types from <a class="site-link" href="${GITHUB_REPO}/tree/main/packages/${esc(demo.name)}"><code class="site-code-inline">packages/${esc(demo.name)}/index.ts</code></a>.</p>
      <div class="site-table-wrap">
        <table class="site-table">
          <thead><tr><th scope="col">Name</th><th scope="col">Kind</th><th scope="col">Signature</th><th scope="col">Description</th></tr></thead>
          <tbody>${apiRows}</tbody>
        </table>
      </div>
    </section>

    <section class="site-section" aria-labelledby="capabilities-title">
      <h2 class="site-section-title" id="capabilities-title">Capabilities</h2>
      <p class="site-prose">From <code class="site-code-inline">packages/${esc(demo.name)}/brick.json</code>.</p>
      <div class="site-table-wrap">
        <table class="site-table">
          <thead><tr><th scope="col">Field</th><th scope="col">Value</th></tr></thead>
          <tbody>${capabilityRows}</tbody>
        </table>
      </div>
    </section>

    <section class="site-section" aria-labelledby="failures-title">
      <h2 class="site-section-title" id="failures-title">Failure modes</h2>
      <ul class="site-failure-list">${failureItems}</ul>
    </section>

    <section class="site-section" aria-labelledby="examples-title">
      <h2 class="site-section-title" id="examples-title">Code examples</h2>
      ${examples}
    </section>`;
}

async function renderBrickPage(content, demo, token) {
  content.innerHTML = brickPageHtml(demo);
  const root = $("#playground-root", content);
  const reset = $("#playground-reset", content);
  if (!root) return;

  let module;
  try {
    const url = new URL(`../assets/build/${demo.name}/index.js`, import.meta.url).href;
    module = await import(url);
  } catch (error) {
    root.innerHTML = errorBox(error);
    return;
  }
  if (token !== routeToken) return;

  const mount = () => {
    if (token !== routeToken) return;
    teardownDemo();
    root.innerHTML = "";
    try {
      const cleanup = demo.mount(root, { module, esc });
      activeCleanup = typeof cleanup === "function" ? cleanup : null;
    } catch (error) {
      root.innerHTML = errorBox(error);
    }
  };
  if (reset) reset.addEventListener("click", mount);
  mount();
}

/* ------------------------------------------------------------------ */
/* static docs pages                                                   */
/* ------------------------------------------------------------------ */

function renderGettingStarted(content) {
  content.innerHTML = `<header class="site-doc-header">
    <p class="site-eyebrow">Docs</p>
    <h1 class="site-doc-title">Getting started</h1>
    <p class="site-doc-lede">bricks-js is a set of 18 dependency-free, typed TypeScript behavior bricks for plain pages and SPAs. Install only the seams you use, or copy the source directly into your app.</p>
  </header>

  <section class="site-section">
    <h2 class="site-section-title">1. Install per-seam packages</h2>
    <p class="site-prose">Every brick is its own ESM package under <code class="site-code-inline">@brickbay/bricks-js-&lt;name&gt;</code> with compiled JavaScript and <code class="site-code-inline">.d.ts</code> declarations. There is no monolithic bundle and no runtime dependency.</p>
    ${codeBlock(
      "bash",
      `npm install @brickbay/bricks-js-storage @brickbay/bricks-js-fetch
npm install @brickbay/bricks-js-tabs @brickbay/bricks-js-accordion`,
    )}
    ${codeBlock(
      "ts",
      `import { createStorage } from "@brickbay/bricks-js-storage";
import { createClient, HttpError } from "@brickbay/bricks-js-fetch";
import { createTabs } from "@brickbay/bricks-js-tabs";

const storage = createStorage({ namespace: "app" });
const client = createClient({ baseUrl: "/api", timeoutMs: 5000, retries: 2 });`,
    )}
  </section>

  <section class="site-section">
    <h2 class="site-section-title">2. Or copy the TypeScript source</h2>
    <p class="site-prose">Each package is a single <code class="site-code-inline">index.ts</code> with no imports of other bricks, apps, or Node builtins. Repo sources use explicit <code class="site-code-inline">.ts</code> import extensions; enable <code class="site-code-inline">allowImportingTsExtensions</code> when consuming sources in TypeScript.</p>
    ${codeBlock(
      "text",
      `app/
  packages/
    storage/      index.ts  brick.json  README.md
    fetch/        index.ts  brick.json  README.md
    hash-router/  index.ts  brick.json  README.md
    tabs/         index.ts  brick.json  README.md
    ...`,
    )}
    <p class="site-prose">Published packages ship <code class="site-code-inline">dist/index.js</code> (ES2022 ESM, zero imports) plus <code class="site-code-inline">dist/index.d.ts</code>. This docs site compiles each <code class="site-code-inline">packages/&lt;name&gt;/index.ts</code> to browser ESM and dynamically imports it for the live playgrounds.</p>
  </section>

  <section class="site-section">
    <h2 class="site-section-title">3. Inject browser collaborators</h2>
    <p class="site-prose">Storage backends, <code class="site-code-inline">fetchImpl</code>, <code class="site-code-inline">window</code>, <code class="site-code-inline">navigator</code>, <code class="site-code-inline">document</code>, roots, matchMedia, timers, random, and socket factories are all injectable. Tests and non-browser hosts pass fakes — no jsdom required.</p>
    ${codeBlock(
      "ts",
      `import { createStorage } from "@brickbay/bricks-js-storage";
import { createHashRouter } from "@brickbay/bricks-js-hash-router";

const storage = createStorage({ namespace: "app", storage: fakeStorage });
const router = createHashRouter({
  routes: [{ path: "/users/:id", name: "user" }],
  window: fakeWindow,
});`,
    )}
  </section>

  <section class="site-section">
    <h2 class="site-section-title">4. Try a brick</h2>
    <p class="site-prose">Controllers expose plain methods and snapshot-safe subscriptions. Wire them to your own markup; every brick page has a live playground using the real compiled module.</p>
    ${codeBlock(
      "ts",
      `import { createStore } from "@brickbay/bricks-js-store";
import { createTabs } from "@brickbay/bricks-js-tabs";

const store = createStore({ initial: { count: 0 } });
const off = store.select((state) => state.count, (count) => paint(count), { immediate: true });
store.update((state) => ({ ...state, count: state.count + 1 }));

const tabs = createTabs({ items: ["account", "billing"], disabled: ["billing"] });
tabs.select("account");
tabs.handleKey("account", "ArrowRight"); // { focus: "account", select: "account" }
off();`,
    )}
  </section>

  <section class="site-section">
    <h2 class="site-section-title">5. What is in a brick</h2>
    <p class="site-prose">Every <code class="site-code-inline">packages/&lt;name&gt;/</code> folder contains <code class="site-code-inline">index.ts</code> (the brick), <code class="site-code-inline">index.test.ts</code>, <code class="site-code-inline">brick.json</code> (capabilities, failure modes, when to use), <code class="site-code-inline">README.md</code>, and <code class="site-code-inline">package.json</code>. The registry catalog lives in <code class="site-code-inline">registry/index.json</code>.</p>
    <div class="site-link-grid">
      <a class="site-link-card" href="#/bricks/${DEFAULT_BRICK}"><strong>Browse the 18 bricks</strong><span>Filter by family in the sidebar; every page has a live playground, API reference, capabilities, failure modes, and examples.</span></a>
      <a class="site-link-card" href="#/concepts"><strong>Concepts</strong><span>One seam per brick, injectable collaborators, snapshot-safe dispatch, and the capabilities manifest.</span></a>
      <a class="site-link-card" href="https://brickbay.github.io/bricks-html/"><strong>bricks-html</strong><span>Copy-in HTML-string UI bricks that pair with these behavior controllers.</span></a>
      <a class="site-link-card" href="https://brickbay.github.io/bricks-react/"><strong>bricks-react</strong><span>React mirror of the UI bricks, built on bricks-js.</span></a>
    </div>
  </section>`;
}

function renderConcepts(content) {
  content.innerHTML = `<header class="site-doc-header">
    <p class="site-eyebrow">Docs</p>
    <h1 class="site-doc-title">Concepts</h1>
    <p class="site-doc-lede">How bricks-js is put together: one narrow seam per brick, typed contracts with documented failure modes, injectable browser collaborators, snapshot-safe subscriptions, and capabilities manifests for tools and agents.</p>
  </header>

  <section class="site-section">
    <h2 class="site-section-title">One seam per brick</h2>
    <p class="site-prose">Each of the 18 bricks does one job. Bricks never import each other or an application; compositions live in the app. That keeps every package small, tree-shakeable, and testable on its own — you install or copy only the seams you use.</p>
    <div class="site-link-grid">
      <div class="site-link-card"><strong>State</strong><span><a class="site-link" href="#/bricks/event-emitter">event-emitter</a>, <a class="site-link" href="#/bricks/store">store</a> — typed events and observable state with snapshot-safe dispatch.</span></div>
      <div class="site-link-card"><strong>Forms</strong><span><a class="site-link" href="#/bricks/validation">validation</a>, <a class="site-link" href="#/bricks/form-state">form-state</a> — rule factories plus values/touched/errors/dirty and submit orchestration.</span></div>
      <div class="site-link-card"><strong>Input &amp; focus</strong><span><a class="site-link" href="#/bricks/focus-trap">focus-trap</a>, <a class="site-link" href="#/bricks/shortcuts">shortcuts</a> — focus trapping, Tab wrapping, Escape, and scoped shortcuts.</span></div>
      <div class="site-link-card"><strong>UI behavior</strong><span><a class="site-link" href="#/bricks/tabs">tabs</a>, <a class="site-link" href="#/bricks/accordion">accordion</a>, <a class="site-link" href="#/bricks/menu">menu</a>, <a class="site-link" href="#/bricks/overlay">overlay</a>, <a class="site-link" href="#/bricks/announcer">announcer</a> — pure controllers with keyboard transitions and callbacks.</span></div>
      <div class="site-link-card"><strong>Network &amp; browser</strong><span><a class="site-link" href="#/bricks/fetch">fetch</a>, <a class="site-link" href="#/bricks/websocket">websocket</a>, <a class="site-link" href="#/bricks/hash-router">hash-router</a>, <a class="site-link" href="#/bricks/pwa">pwa</a> — HTTP, reconnecting sockets, hash routing, and installable-app helpers.</span></div>
      <div class="site-link-card"><strong>Platform helpers</strong><span><a class="site-link" href="#/bricks/storage">storage</a>, <a class="site-link" href="#/bricks/dom">dom</a>, <a class="site-link" href="#/bricks/theme">theme</a> — namespaced JSON storage, tiny DOM helpers, light/dark/system theme.</span></div>
    </div>
  </section>

  <section class="site-section">
    <h2 class="site-section-title">Injectable browser collaborators</h2>
    <p class="site-prose">Every browser global a brick touches can be replaced through options: <code class="site-code-inline">storage</code> backends, <code class="site-code-inline">fetchImpl</code>, <code class="site-code-inline">window</code>, <code class="site-code-inline">navigator</code>, <code class="site-code-inline">document</code>, <code class="site-code-inline">root</code>, <code class="site-code-inline">matchMedia</code>, timers, <code class="site-code-inline">random</code>, and the WebSocket <code class="site-code-inline">create</code> factory. The docs playgrounds use the same seams to run every brick against fakes in the page.</p>
    ${codeBlock(
      "ts",
      `import { createClient } from "@brickbay/bricks-js-fetch";
import { createWebSocket } from "@brickbay/bricks-js-websocket";

const client = createClient({
  baseUrl: "/api",
  fetchImpl: async (input, init) => fakeResponse, // injectable
  retries: 2,
  timeoutMs: 5000,
});

const ws = createWebSocket({
  url: "wss://example.test/ws",
  create: (url) => new MockSocket(url),
  random: () => 0.5,          // deterministic jitter
  setTimeout: (cb, ms) => queue.push({ cb, ms }),
});`,
    )}
  </section>

  <section class="site-section">
    <h2 class="site-section-title">Snapshot-safe dispatch and the error contract</h2>
    <p class="site-prose">State changes before callbacks run. Listener dispatch iterates over a snapshot, so listeners added or removed during notification do not disturb the current pass. If a listener throws, remaining listeners and callbacks still run, then the first error is rethrown from the calling method. Streams of test cases in each package pin these behavior details down.</p>
    ${codeBlock(
      "ts",
      `import { createStore } from "@brickbay/bricks-js-store";

const store = createStore({ initial: 0 });
const off = store.subscribe((value) => {
  if (value === 1) off(); // safe during dispatch
  throw new Error("listener failed");
});
store.subscribe((value) => log(value)); // still runs

try {
  store.set(1); // state is 1; second listener ran; error rethrown after
} catch (error) {
  console.log(store.get()); // 1
}`,
    )}
  </section>

  <section class="site-section">
    <h2 class="site-section-title">Capabilities manifests (<code class="site-code-inline">brick.json</code>)</h2>
    <p class="site-prose">Each package carries a <code class="site-code-inline">brick.json</code> manifest and a matching entry in <code class="site-code-inline">registry/index.json</code>. The brick pages on this site render their capability tables and failure-mode lists directly from the same data.</p>
    <div class="site-table-wrap">
      <table class="site-table">
        <thead><tr><th scope="col">Field</th><th scope="col">Meaning</th></tr></thead>
        <tbody>
          <tr><td><code class="site-code-inline">offline</code></td><td>Works without a network connection.</td></tr>
          <tr><td><code class="site-code-inline">network</code></td><td>Performs network requests (fetch, WebSocket, service worker, install prompt).</td></tr>
          <tr><td><code class="site-code-inline">durable</code></td><td>Persists state across reloads (storage, theme preference).</td></tr>
          <tr><td><code class="site-code-inline">single-writer</code></td><td>Requires exclusive write ownership; all bricks here are safe multi-caller.</td></tr>
          <tr><td><code class="site-code-inline">needs-admin</code></td><td>Requires elevated privileges; none of these bricks do.</td></tr>
          <tr><td><code class="site-code-inline">kind</code></td><td>Brick packaging kind — all bricks are <code class="site-code-inline">linked</code> packages.</td></tr>
          <tr><td><code class="site-code-inline">concurrency</code></td><td>Concurrency safety class — all bricks are <code class="site-code-inline">safe</code>.</td></tr>
          <tr><td><code class="site-code-inline">port</code></td><td>Listening port for server bricks — <code class="site-code-inline">null</code> for browser bricks.</td></tr>
          <tr><td><code class="site-code-inline">spec</code></td><td>Brick contract version (<code class="site-code-inline">1.x</code>).</td></tr>
          <tr><td><code class="site-code-inline">failure_modes</code></td><td>Documented throw/reject and edge-case behavior for agents and reviewers.</td></tr>
        </tbody>
      </table>
    </div>
    ${codeBlock(
      "json",
      `{
  "name": "store",
  "type": "brick",
  "language": "ts",
  "kind": "linked",
  "port": null,
  "concurrency": "safe",
  "capabilities": {
    "offline": true,
    "network": false,
    "durable": false,
    "single-writer": false,
    "needs-admin": false
  },
  "module": "@brickbay/bricks-js-store",
  "spec": "1.x",
  "when_to_use": "...",
  "failure_modes": ["missing options or initial throws TypeError", "..."]
}`,
    )}
  </section>

  <section class="site-section">
    <h2 class="site-section-title">Pairs with the other Brickbay repos</h2>
    <div class="site-link-grid">
      <a class="site-link-card" href="https://brickbay.github.io/bricks-css/"><strong>bricks-css</strong><span>Tokens, base reset, four skins, component CSS, and icons.</span></a>
      <a class="site-link-card" href="https://brickbay.github.io/bricks-html/"><strong>bricks-html</strong><span>Copy-in HTML-string UI bricks wired with bricks-js controllers.</span></a>
      <a class="site-link-card" href="https://brickbay.github.io/bricks-react/"><strong>bricks-react</strong><span>React components and hooks over bricks-js.</span></a>
      <a class="site-link-card" href="${GITHUB_REPO}"><strong>GitHub</strong><span>Source, tests, and the generated registry catalog.</span></a>
    </div>
  </section>`;
}

function renderNotFound(content, attempted) {
  const brickLinks = DEMOS.map(
    (demo) => `<a class="site-link" href="#/bricks/${esc(demo.name)}">${esc(demo.title)}</a>`,
  ).join(" · ");
  content.innerHTML = `<div class="site-not-found">
    <p class="site-eyebrow">404</p>
    <h1 class="site-doc-title">Route not found</h1>
    <p class="site-doc-lede">No docs page matches <code class="site-code-inline">${esc(attempted || "(empty)")}</code>. Use the sidebar or pick a page below.</p>
    <div class="site-action-row" style="margin-top:14px;">
      <a class="site-btn site-btn-primary" href="#/bricks/${DEFAULT_BRICK}">Open ${esc(DEMOS_BY_NAME[DEFAULT_BRICK].title)}</a>
      <a class="site-btn" href="#/getting-started">Getting started</a>
      <a class="site-btn" href="#/concepts">Concepts</a>
    </div>
    <p class="site-prose" style="margin-top:16px;">All 18 bricks: ${brickLinks}.</p>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* route rendering                                                     */
/* ------------------------------------------------------------------ */

let routeToken = 0;
let hasRendered = false;

async function renderRoute() {
  const content = $("#doc-content");
  if (!content) return;
  const rawHash = window.location.hash || "";

  // Plain in-page anchors (for example the skip link "#main") are not docs
  // routes; keep the current page instead of routing to not-found.
  if (rawHash && !rawHash.startsWith("#/") && hasRendered) return;

  let route = parseRoute();
  hasRendered = true;

  if (route.isDefault) {
    try {
      window.history.replaceState(null, "", `#/bricks/${DEFAULT_BRICK}`);
    } catch {
      /* ignore */
    }
    route = { name: "brick", brick: DEFAULT_BRICK };
  }

  const token = (routeToken += 1);
  teardownDemo();
  updateActiveNav(route);

  if (route.name === "getting-started") {
    document.title = "Getting started · bricks-js";
    setBreadcrumb([{ label: "Docs" }, { label: "Getting started" }]);
    renderGettingStarted(content);
  } else if (route.name === "concepts") {
    document.title = "Concepts · bricks-js";
    setBreadcrumb([{ label: "Docs", href: "#/getting-started" }, { label: "Concepts" }]);
    renderConcepts(content);
  } else if (route.name === "brick") {
    const demo = DEMOS_BY_NAME[route.brick];
    document.title = `${demo.title} · bricks-js`;
    setBreadcrumb([
      { label: "Docs", href: "#/getting-started" },
      { label: "Bricks", href: `#/bricks/${DEFAULT_BRICK}` },
      { label: demo.title },
    ]);
    await renderBrickPage(content, demo, token);
  } else {
    document.title = "Not found · bricks-js";
    setBreadcrumb([{ label: "Docs", href: "#/getting-started" }, { label: "Not found" }]);
    renderNotFound(content, route.attempted);
  }

  if (token !== routeToken) return;
  window.scrollTo({ top: 0, behavior: "auto" });
  focusMainHeading();
}

/* ------------------------------------------------------------------ */
/* boot                                                                */
/* ------------------------------------------------------------------ */

function initCopyButtons() {
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target ? target.closest("[data-copy]") : null;
    if (!button) return;
    const scope = button.closest(".site-code") || document;
    const source = scope.querySelector("pre code") || scope.querySelector("pre");
    if (!source) return;
    copyText(source.textContent || "", button);
  });
}

initThemeControls();
buildSidebar();
initSidebarSearch();
initMobileNav();
initCopyButtons();
window.addEventListener("hashchange", () => {
  renderRoute();
});
renderRoute();
