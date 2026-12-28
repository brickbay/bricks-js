import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGES_ROOT = path.join(REPO_ROOT, "packages");

const CAPABILITY_KEYS = ["offline", "network", "durable", "single-writer", "needs-admin"];

function packageDirs(): string[] {
  return readdirSync(PACKAGES_ROOT)
    .filter((entry) => statSync(path.join(PACKAGES_ROOT, entry)).isDirectory())
    .sort();
}

test("every package directory follows the brick contract", () => {
  const bricks = packageDirs();
  assert.deepEqual(bricks, [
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
  ]);
  for (const brick of bricks) {
    const dir = path.join(PACKAGES_ROOT, brick);
    for (const file of ["brick.json", "README.md", "index.ts", "index.test.ts", "package.json"]) {
      assert.ok(statSync(path.join(dir, file)).isFile(), `${brick}/${file} missing`);
    }
    const manifest = JSON.parse(readFileSync(path.join(dir, "brick.json"), "utf8"));
    assert.equal(manifest.name, brick);
    assert.equal(manifest.type, "brick");
    assert.equal(manifest.language, "ts");
    assert.equal(manifest.kind, "linked");
    assert.equal(manifest.port, null);
    assert.equal(manifest.concurrency, "safe");
    assert.equal(manifest.module, `@brickbay/bricks-js-${brick}`);
    assert.equal(manifest.package, `@brickbay/bricks-js-${brick}`);
    assert.match(manifest.spec, /^\d+\.(x|\d+)$/);
    assert.deepEqual(Object.keys(manifest.capabilities ?? {}).sort(), [...CAPABILITY_KEYS].sort());
    for (const key of CAPABILITY_KEYS) {
      assert.equal(typeof manifest.capabilities[key], "boolean", `${brick} capability ${key} must be boolean`);
    }
    assert.ok(Array.isArray(manifest.failure_modes) && manifest.failure_modes.length >= 1);
    assert.ok(typeof manifest.when_to_use === "string" && manifest.when_to_use.length > 0);

    const pkg = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
    assert.equal(pkg.name, manifest.module);
    assert.equal(pkg.type, "module");
    assert.equal(pkg.private, undefined, `${brick} must be publishable`);
    assert.deepEqual(pkg.publishConfig, {
      access: "public",
      registry: "https://npm.pkg.github.com",
    });
    assert.deepEqual(pkg.exports, {
      ".": {
        types: "./dist/index.d.ts",
        import: "./dist/index.js",
        default: "./dist/index.js",
      },
    });
    assert.equal(pkg.main, "./dist/index.js");
    assert.equal(pkg.types, "./dist/index.d.ts");
    assert.deepEqual(pkg.files, ["dist", "README.md", "brick.json"]);
  }
});

test("brick modules never import another brick, app, or node builtin", () => {
  for (const brick of packageDirs()) {
    const source = readFileSync(path.join(PACKAGES_ROOT, brick, "index.ts"), "utf8");
    for (const match of source.matchAll(/from\s+"([^"]+)"/g)) {
      const imported = match[1] ?? "";
      assert.ok(
        imported.startsWith("./"),
        `${brick}/index.ts must not import "${imported}" (bricks are standalone)`,
      );
    }
  }
});

test("brick tests import only node builtins, test helpers, or their own module", () => {
  for (const brick of packageDirs()) {
    const source = readFileSync(path.join(PACKAGES_ROOT, brick, "index.test.ts"), "utf8");
    for (const match of source.matchAll(/from\s+"([^"]+)"/g)) {
      const imported = match[1] ?? "";
      const allowed =
        imported.startsWith("node:") ||
        imported.startsWith("../../tests/") ||
        imported === "./index.ts";
      assert.ok(allowed, `${brick}/index.test.ts must not import "${imported}"`);
    }
  }
});
