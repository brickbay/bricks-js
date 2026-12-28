import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { after, before, test } from "node:test";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGES_ROOT = path.join(REPO_ROOT, "packages");
const REGISTRY_FILE = path.join(REPO_ROOT, "registry", "index.json");
const EXPECTED_BRICKS = 18;

const EXPECTED_BRICK_NAMES = [
  "accordion",
  "announcer",
  "dom",
  "event-emitter",
  "fetch",
  "focus-trap",
  "form-state",
  "hash-router",
  "menu",
  "overlay",
  "pwa",
  "shortcuts",
  "storage",
  "store",
  "tabs",
  "theme",
  "validation",
  "websocket",
];

const EXPECTED_FAMILIES = [
  "state",
  "forms",
  "input-focus",
  "ui-behavior",
  "network-browser",
  "platform",
];

const KEY_EXPORTS: Record<string, string[]> = {
  accordion: ["createAccordion"],
  announcer: ["createAnnouncer"],
  dom: ["qs", "qsa", "on", "createElement", "setText", "toggleClass"],
  "event-emitter": ["createEmitter"],
  fetch: ["createClient", "HttpError", "buildUrl"],
  "focus-trap": ["createFocusTrap"],
  "form-state": ["createForm"],
  "hash-router": ["createHashRouter", "parseHash", "matchPath", "matchRoutes"],
  menu: ["createMenu"],
  overlay: ["createOverlay"],
  pwa: ["registerServiceWorker", "createInstallPrompt", "isStandalone"],
  shortcuts: ["createShortcuts"],
  storage: ["createStorage", "memoryStorage"],
  store: ["createStore"],
  tabs: ["createTabs"],
  theme: ["createTheme"],
  validation: [
    "required",
    "email",
    "minLength",
    "maxLength",
    "pattern",
    "minValue",
    "maxValue",
    "oneOf",
    "equalsField",
    "custom",
    "validateField",
    "validateFields",
  ],
  websocket: ["createWebSocket"],
};

interface DemoApiEntry {
  name: string;
  kind: string;
  signature: string;
  description: string;
}

interface DemoExample {
  title: string;
  language: string;
  code: string;
}

interface Demo {
  name: string;
  title: string;
  family: string;
  packageName: string;
  kind: string;
  concurrency: string;
  port: number | null;
  spec: string;
  whenToUse: string;
  description: string;
  capabilities: Record<string, boolean>;
  failureModes: string[];
  exports: string[];
  api: DemoApiEntry[];
  examples: DemoExample[];
  mount: unknown;
}

interface BrickManifest {
  name: string;
  type: string;
  language: string;
  kind: string;
  port: number | null;
  concurrency: string;
  capabilities: Record<string, boolean>;
  module: string;
  package: string;
  spec: string;
  when_to_use: string;
  failure_modes: string[];
}

interface RegistryEntry {
  id: string;
  repo: string;
  path: string;
  name: string;
  kind: string;
  port: number | null;
  concurrency: string;
  capabilities: Record<string, boolean>;
  module: string;
  package: string;
  spec: string;
  when_to_use: string;
  failure_modes: string[];
}

interface Registry {
  bricks: RegistryEntry[];
}

const CAPABILITY_KEYS = ["offline", "network", "durable", "single-writer", "needs-admin"];

function packageDirs(): string[] {
  return readdirSync(PACKAGES_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => existsSync(path.join(PACKAGES_ROOT, name, "index.ts")))
    .sort();
}

function walk(directory: string, extension: string, files: string[] = []): string[] {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const current = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(current, extension, files);
    else if (entry.name.endsWith(extension)) files.push(current);
  }
  return files;
}

function readManifest(brick: string): BrickManifest {
  return JSON.parse(
    readFileSync(path.join(PACKAGES_ROOT, brick, "brick.json"), "utf8"),
  ) as BrickManifest;
}

const bricks = packageDirs();
let outDir = "";
let buildDir = "";
let appSource = "";
let landingHtml = "";
let docsHtml = "";
let siteCss = "";
let registry: Registry;
let demos: Demo[] = [];
let demosByName: Record<string, Demo> = {};

before(async () => {
  outDir = mkdtempSync(path.join(os.tmpdir(), "bricks-js-site-"));
  execFileSync(process.execPath, [path.join(REPO_ROOT, "scripts", "build-site.mjs"), "--out", outDir], {
    cwd: REPO_ROOT,
    stdio: "pipe",
  });
  buildDir = path.join(outDir, "assets", "build");
  appSource = readFileSync(path.join(outDir, "assets", "app.js"), "utf8");
  landingHtml = readFileSync(path.join(outDir, "index.html"), "utf8");
  docsHtml = readFileSync(path.join(outDir, "docs", "index.html"), "utf8");
  siteCss = readFileSync(path.join(outDir, "assets", "site.css"), "utf8");
  registry = JSON.parse(readFileSync(REGISTRY_FILE, "utf8")) as Registry;

  demos = [];
  for (const brick of bricks) {
    const modulePath = path.join(outDir, "assets", "demos", `${brick}.js`);
    const loaded = (await import(pathToFileURL(modulePath).href)) as { default: Demo };
    demos.push(loaded.default);
  }
  demosByName = Object.fromEntries(demos.map((demo) => [demo.name, demo]));
});

after(() => {
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

test("build:site emits the landing page, docs shell, assets, logo, and all 18 demos", () => {
  assert.equal(bricks.length, EXPECTED_BRICKS);
  assert.deepEqual(bricks, EXPECTED_BRICK_NAMES);

  for (const relative of [
    "index.html",
    "docs/index.html",
    "assets/site.css",
    "assets/app.js",
    "assets/mark.svg",
    "assets/logo.svg",
    "assets/build/store/index.js",
    "assets/build/tabs/index.js",
  ]) {
    const file = path.join(outDir, relative);
    assert.ok(existsSync(file), `${relative} missing from build output`);
    assert.ok(statSync(file).size > 0, `${relative} is empty`);
  }

  for (const brick of bricks) {
    for (const relative of [`assets/demos/${brick}.js`, `assets/build/${brick}/index.js`]) {
      const file = path.join(outDir, relative);
      assert.ok(existsSync(file), `${relative} missing from build output`);
      assert.ok(statSync(file).size > 0, `${relative} is empty`);
    }
  }

  const compiled = walk(buildDir, ".js").map((file) => path.relative(buildDir, file));
  assert.equal(compiled.length, EXPECTED_BRICKS, "exactly one compiled module per brick");
  assert.ok(
    !compiled.some((file) => file.includes(".test.") || !file.endsWith("/index.js")),
    "compiled output must only contain <brick>/index.js (no tests)",
  );
});

test("every compiled brick is standalone browser ESM with real function exports", async () => {
  for (const brick of bricks) {
    const file = path.join(buildDir, brick, "index.js");
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /^\s*import\s/m, `${brick} must not import other modules`);
    assert.doesNotMatch(source, /\brequire\s*\(/, `${brick} must not use require()`);
    assert.doesNotMatch(source, /["']node:/, `${brick} must not reference node: modules`);

    const loaded = (await import(pathToFileURL(file).href)) as Record<string, unknown>;
    const exportedNames = Object.keys(loaded);
    assert.ok(exportedNames.length >= 1, `${brick} must export at least one member`);
    const functions = exportedNames.filter((name) => typeof loaded[name] === "function");
    assert.ok(functions.length >= 1, `${brick} must export at least one function`);

    for (const keyName of KEY_EXPORTS[brick] ?? []) {
      assert.equal(typeof loaded[keyName], "function", `${brick} must export ${keyName} as a function`);
    }

    const demo = demosByName[brick];
    assert.ok(demo, `${brick}: demo module missing`);
    assert.deepEqual(
      [...(demo.exports ?? [])].sort(),
      [...exportedNames].sort(),
      `${brick}: demo.exports must match the compiled module exports`,
    );
  }
});

test("app.js references all 18 demos and demos cover all 18 bricks and families", () => {
  assert.equal(demos.length, EXPECTED_BRICKS);
  assert.deepEqual(
    demos.map((demo) => demo.name).sort(),
    [...EXPECTED_BRICK_NAMES].sort(),
    "demo modules must cover every brick",
  );

  const families = new Set<string>();
  for (const demo of demos) {
    assert.ok(demo.title.trim().length > 0, `${demo.name}: title`);
    assert.ok(demo.description.trim().length > 20, `${demo.name}: description`);
    assert.equal(typeof demo.mount, "function", `${demo.name}: mount function`);
    assert.ok(EXPECTED_FAMILIES.includes(demo.family), `${demo.name}: unknown family ${demo.family}`);
    families.add(demo.family);

    assert.ok(
      appSource.includes(`./demos/${demo.name}.js`),
      `app.js must import ./demos/${demo.name}.js`,
    );
    assert.ok(
      appSource.includes(`#/bricks/`),
      "app.js must define brick routes",
    );
  }
  assert.deepEqual([...families].sort(), [...EXPECTED_FAMILIES].sort(), "all six families are used");
  assert.ok(
    appSource.includes("../assets/build/${demo.name}/index.js"),
    "app.js must dynamically import compiled bricks from ../assets/build/<brick>/index.js",
  );
  assert.ok(appSource.includes("#/getting-started"), "app.js must route to getting started");
  assert.ok(appSource.includes("#/concepts"), "app.js must route to concepts");
  assert.ok(appSource.includes("not-found"), "app.js must handle unknown routes");
  assert.ok(appSource.includes("data-copy"), "app.js must wire copy buttons");
  assert.ok(/playground-reset/.test(appSource), "app.js must wire the playground reset control");
});

test("every brick page's names, descriptions, capabilities, and failure modes come from brick.json and registry", () => {
  const registryNames = registry.bricks.map((entry) => entry.name).sort();
  assert.deepEqual(registryNames, [...EXPECTED_BRICK_NAMES].sort(), "registry/index.json must match packages");

  for (const brick of bricks) {
    const manifest = readManifest(brick);
    const entry = registry.bricks.find((candidate) => candidate.name === brick);
    assert.ok(entry, `${brick}: missing from registry/index.json`);
    const demo = demosByName[brick];
    assert.ok(demo, `${brick}: missing demo`);

    assert.equal(manifest.name, brick);
    assert.equal(demo.name, brick);
    assert.equal(demo.packageName, manifest.package, `${brick}: packageName`);
    assert.equal(demo.packageName, manifest.module, `${brick}: module`);
    assert.equal(demo.whenToUse, manifest.when_to_use, `${brick}: whenToUse must match brick.json`);
    assert.equal(demo.kind, manifest.kind, `${brick}: kind`);
    assert.equal(demo.concurrency, manifest.concurrency, `${brick}: concurrency`);
    assert.equal(demo.port, manifest.port, `${brick}: port`);
    assert.equal(demo.spec, manifest.spec, `${brick}: spec`);

    assert.deepEqual(
      Object.keys(demo.capabilities).sort(),
      [...CAPABILITY_KEYS].sort(),
      `${brick}: capability keys`,
    );
    assert.deepEqual(demo.capabilities, manifest.capabilities, `${brick}: capabilities must match brick.json`);
    assert.deepEqual(demo.failureModes, manifest.failure_modes, `${brick}: failureModes must match brick.json`);

    assert.equal(entry.module, manifest.module, `${brick}: registry module`);
    assert.equal(entry.kind, manifest.kind, `${brick}: registry kind`);
    assert.equal(entry.concurrency, manifest.concurrency, `${brick}: registry concurrency`);
    assert.equal(entry.port, manifest.port, `${brick}: registry port`);
    assert.equal(entry.spec, manifest.spec, `${brick}: registry spec`);
    assert.equal(entry.when_to_use, manifest.when_to_use, `${brick}: registry when_to_use`);
    assert.deepEqual(entry.capabilities, manifest.capabilities, `${brick}: registry capabilities`);
    assert.deepEqual(entry.failure_modes, manifest.failure_modes, `${brick}: registry failure_modes`);
  }
});

test("demos carry accurate API reference, examples, and key API names", () => {
  for (const brick of bricks) {
    const demo = demosByName[brick];
    assert.ok(demo, `${brick}: missing demo`);
    assert.ok(Array.isArray(demo.api) && demo.api.length > 0, `${brick}: api reference entries`);
    assert.ok(Array.isArray(demo.examples) && demo.examples.length > 0, `${brick}: code examples`);

    const apiNames = new Set(demo.api.map((entry) => entry.name));
    for (const entry of demo.api) {
      assert.ok(entry.name.trim().length > 0, `${brick}: api entry name`);
      assert.ok(entry.kind.trim().length > 0, `${brick}: api entry kind for ${entry.name}`);
      assert.ok(entry.signature.trim().length > 0, `${brick}: api signature for ${entry.name}`);
      assert.ok(entry.description.trim().length > 0, `${brick}: api description for ${entry.name}`);
    }
    for (const keyName of KEY_EXPORTS[brick] ?? []) {
      assert.ok(apiNames.has(keyName), `${brick}: API reference must document ${keyName}`);
    }

    for (const example of demo.examples) {
      assert.ok(example.title.trim().length > 0, `${brick}: example title`);
      assert.ok(example.language.trim().length > 0, `${brick}: example language`);
      assert.ok(example.code.length > 20, `${brick}: example code for ${example.title}`);
      assert.ok(example.code.includes("import"), `${brick}: example must show an import`);
      assert.ok(
        example.code.includes(`@brickbay/bricks-js-${brick}`),
        `${brick}: example must import @brickbay/bricks-js-${brick}`,
      );
    }

    const demoSource = readFileSync(path.join(outDir, "assets", "demos", `${brick}.js`), "utf8");
    for (const keyName of KEY_EXPORTS[brick] ?? []) {
      assert.ok(
        demoSource.includes(keyName),
        `${brick}: demo source must reference ${keyName}`,
      );
    }
  }

  // Representative API names that must be present across app/demos.
  for (const keyName of [
    "createStore",
    "createTabs",
    "createAccordion",
    "createMenu",
    "createOverlay",
    "createAnnouncer",
    "createStorage",
    "createClient",
    "createHashRouter",
    "createForm",
    "createFocusTrap",
    "createShortcuts",
    "createWebSocket",
    "createTheme",
    "createEmitter",
    "registerServiceWorker",
    "createInstallPrompt",
    "validateFields",
    "createElement",
    "toggleClass",
    "parseHash",
    "buildUrl",
    "HttpError",
  ]) {
    const demo = demos.find((candidate) =>
      (KEY_EXPORTS[candidate.name] ?? []).includes(keyName),
    );
    assert.ok(demo, `${keyName} must be covered by a demo's key exports`);
  }
});

test("landing and docs pages contain no external http(s) asset URLs", () => {
  const assetTag = /<(?:link|script|img|source|iframe|video|audio|embed|object)\b[^>]*>/gi;
  const externalUrl = /\b(?:href|src)\s*=\s*["']\s*(?:https?:)?\/\//i;
  for (const [label, html] of [
    ["index.html", landingHtml],
    ["docs/index.html", docsHtml],
  ] as const) {
    for (const tag of html.match(assetTag) ?? []) {
      assert.doesNotMatch(tag, externalUrl, `${label} loads an external asset: ${tag}`);
    }
    assert.doesNotMatch(html, /url\(\s*["']?\s*(?:https?:)?\/\//i, `${label} references an external CSS url()`);
    assert.doesNotMatch(html, /@import\s+(?:url\()?\s*["']?https?:/i, `${label} imports an external stylesheet`);
  }
  assert.doesNotMatch(siteCss, /url\(\s*["']?\s*(?:https?:)?\/\//i, "site.css references an external url()");
  assert.doesNotMatch(siteCss, /@import\s+(?:url\()?\s*["']?https?:/i, "site.css imports an external stylesheet");

  assert.ok(landingHtml.includes("assets/site.css"), "landing must load assets/site.css");
  assert.ok(landingHtml.includes("assets/mark.svg"), "landing must use the local favicon mark");
  assert.ok(landingHtml.includes("docs/"), "landing must link to the docs app");
  assert.ok(landingHtml.includes("npm install @brickbay/bricks-js-tabs"), "landing quick install");
  for (const chip of [
    "18 bricks",
    "zero runtime deps",
    "injectable collaborators",
    "capabilities manifests",
    "123+ tests",
  ]) {
    assert.ok(landingHtml.includes(chip), `landing feature chip missing: ${chip}`);
  }
  for (const link of [
    "https://brickbay.github.io/bricks-css/",
    "https://brickbay.github.io/bricks-html/",
    "https://brickbay.github.io/bricks-react/",
    "https://github.com/brickbay/bricks-js",
  ]) {
    assert.ok(landingHtml.includes(link), `landing must link to ${link}`);
  }

  assert.ok(docsHtml.includes("../assets/site.css"), "docs must load ../assets/site.css");
  assert.ok(docsHtml.includes("../assets/app.js"), "docs must load ../assets/app.js");
  assert.ok(docsHtml.includes("../assets/mark.svg"), "docs must use the local favicon mark");
  assert.ok(docsHtml.includes("https://github.com/brickbay/bricks-js"), "docs top bar GitHub link");
  assert.ok(docsHtml.includes("https://github.com/brickbay/bricks-js/tree/main/packages"), "docs top bar API link");
  assert.ok(docsHtml.includes('id="component-search"'), "docs sidebar search filter");
  assert.ok(docsHtml.includes('id="theme-toggle"'), "docs light/dark toggle");
  assert.ok(docsHtml.includes('id="breadcrumb"'), "docs breadcrumb");
  assert.ok(docsHtml.includes('id="nav-toggle"'), "docs mobile nav toggle");
  assert.ok(docsHtml.includes('class="site-skip"'), "docs skip link");
});
