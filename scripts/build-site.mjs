#!/usr/bin/env node
/**
 * Build the bricks-js GitHub Pages site.
 *
 *   node scripts/build-site.mjs [--out <dir>]
 *
 * - Compiles every packages/<brick>/index.ts to browser-ready ESM JavaScript
 *   at <out>/assets/build/<brick>/index.js using the TypeScript compiler API.
 *   Test files are never compiled and no bare/relative runtime imports are
 *   allowed (each brick is standalone).
 * - Copies site/ to <out>/.
 * - Copies assets/logo.svg to <out>/assets/logo.svg.
 *
 * No dependencies beyond the repo's existing `typescript` devDependency.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(SCRIPT_PATH), "..");
const SITE_DIR = path.join(REPO_ROOT, "site");
const PACKAGES_DIR = path.join(REPO_ROOT, "packages");
const LOGO_FILE = path.join(REPO_ROOT, "assets", "logo.svg");

/** Sorted package directory names that contain an index.ts module. */
export function listBricks() {
  return readdirSync(PACKAGES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => existsSync(path.join(PACKAGES_DIR, name, "index.ts")))
    .sort();
}

/** Recursively copy `source` into `destination` (creating parent directories). */
function copyTree(source, destination) {
  mkdirSync(path.dirname(destination), { recursive: true });
  cpSync(source, destination, { recursive: true, force: true });
}

/** Recursively collect files ending with `extension` under `directory`, sorted. */
function collectFiles(directory, extension, files = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    const current = path.join(directory, entry.name);
    if (entry.isDirectory()) collectFiles(current, extension, files);
    else if (entry.name.endsWith(extension)) files.push(current);
  }
  return files;
}

function formatDiagnostic(diagnostic) {
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
  if (diagnostic.file && typeof diagnostic.start === "number") {
    const { line, character } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
    return `${path.relative(REPO_ROOT, diagnostic.file.fileName)}:${line + 1}:${character + 1} ${message}`;
  }
  return message;
}

/**
 * Compile all brick modules to browser-loadable ESM in one TypeScript program.
 * rootDir is `packages/` and outDir is `<out>/assets/build/`, so each
 * `packages/<brick>/index.ts` lands at `<out>/assets/build/<brick>/index.js`.
 * Only `index.ts` files are root names: `*.test.ts` files are never compiled.
 */
function compileModules(buildDir, bricks) {
  const rootNames = bricks.map((name) => path.join(PACKAGES_DIR, name, "index.ts"));
  const options = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ["lib.es2023.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
    types: [],
    strict: true,
    noUncheckedIndexedAccess: true,
    skipLibCheck: true,
    verbatimModuleSyntax: false,
    erasableSyntaxOnly: true,
    declaration: false,
    sourceMap: false,
    noEmit: false,
    noEmitOnError: true,
    outDir: buildDir,
    rootDir: PACKAGES_DIR,
    newLine: ts.NewLineKind.LineFeed,
  };

  const program = ts.createProgram({ rootNames, options });
  const emitResult = program.emit();
  const errors = [...ts.getPreEmitDiagnostics(program), ...emitResult.diagnostics].filter(
    (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error,
  );
  if (errors.length > 0) {
    throw new Error(
      `build-site: TypeScript compilation failed with ${errors.length} error(s):\n` +
        errors.map((diagnostic) => `  ${formatDiagnostic(diagnostic)}`).join("\n"),
    );
  }
  if (emitResult.emitSkipped) {
    throw new Error("build-site: TypeScript emit was skipped");
  }

  verifyCompiledModules(buildDir, bricks);
}

/**
 * Guard against emitting modules a browser cannot load: every expected module
 * must exist and be non-empty, test files must not be emitted, and no module
 * may contain a bare, node:, or unresolved relative import.
 */
function verifyCompiledModules(buildDir, bricks) {
  for (const brick of bricks) {
    const file = path.join(buildDir, brick, "index.js");
    if (!existsSync(file) || statSync(file).size === 0) {
      throw new Error(`build-site: missing compiled module ${path.relative(buildDir, file)}`);
    }
  }

  const compiled = collectFiles(buildDir, ".js");
  for (const file of compiled) {
    const relative = path.relative(buildDir, file);
    if (relative.endsWith(".test.js") || relative.includes(".test.")) {
      throw new Error(`build-site: test file was compiled into output (${relative})`);
    }
    const source = readFileSync(file, "utf8");
    const importPattern = /(?:from\s+|import\s*\(\s*|import\s+)["']([^"']+)["']/g;
    for (const match of source.matchAll(importPattern)) {
      const specifier = match[1] ?? "";
      if (!specifier.startsWith(".")) {
        throw new Error(
          `build-site: ${relative} imports non-relative specifier "${specifier}" (bricks must be browser standalone)`,
        );
      }
      if (!specifier.endsWith(".js")) {
        throw new Error(
          `build-site: ${relative} imports "${specifier}" (expected a .js specifier)`,
        );
      }
      const resolved = path.resolve(path.dirname(file), specifier);
      if (!resolved.startsWith(buildDir + path.sep) || !existsSync(resolved)) {
        throw new Error(
          `build-site: ${relative} imports missing module "${specifier}"`,
        );
      }
    }
    if (/\brequire\s*\(/.test(source) || /\bfrom\s+["']node:/.test(source)) {
      throw new Error(`build-site: ${relative} contains CommonJS or Node-only module syntax`);
    }
  }
}

/**
 * Build the static site into `outDir`.
 * @param {{ outDir?: string }} [options]
 */
export function buildSite({ outDir = path.join(REPO_ROOT, "_site") } = {}) {
  const out = path.resolve(outDir);
  const forbidden = [REPO_ROOT, path.dirname(REPO_ROOT), path.parse(out).root];
  if (forbidden.includes(out) || REPO_ROOT.startsWith(out + path.sep)) {
    throw new Error(`build-site: refusing to use unsafe output directory "${out}"`);
  }
  if (!existsSync(SITE_DIR)) {
    throw new Error(`build-site: site source directory is missing: ${SITE_DIR}`);
  }
  if (!existsSync(LOGO_FILE)) {
    throw new Error(`build-site: missing ${LOGO_FILE}`);
  }

  const bricks = listBricks();
  if (bricks.length === 0) {
    throw new Error(`build-site: no brick packages found under ${PACKAGES_DIR}`);
  }

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  // 1. Compile every brick to browser ESM at <out>/assets/build/<brick>/index.js.
  compileModules(path.join(out, "assets", "build"), bricks);

  // 2. Copy the hand-written site source (HTML shell, CSS, app.js, demos).
  copyTree(SITE_DIR, out);

  // 3. Copy the repo logo into the site assets alongside the favicon mark.
  mkdirSync(path.join(out, "assets"), { recursive: true });
  cpSync(LOGO_FILE, path.join(out, "assets", "logo.svg"));

  // 4. Sanity-check the essential pages and assets.
  for (const relative of [
    "index.html",
    "docs/index.html",
    "assets/site.css",
    "assets/app.js",
    "assets/mark.svg",
    "assets/logo.svg",
    ...bricks.map((brick) => `assets/demos/${brick}.js`),
  ]) {
    const file = path.join(out, relative);
    if (!existsSync(file) || statSync(file).size === 0) {
      throw new Error(`build-site: expected output file missing or empty: ${relative}`);
    }
  }

  return { outDir: out, bricks };
}

function parseArgs(argv) {
  let outDir = path.join(REPO_ROOT, "_site");
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--out") {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error("build-site: --out requires a directory argument");
      }
      outDir = path.resolve(process.cwd(), value);
      index += 1;
      continue;
    }
    if (arg.startsWith("--out=")) {
      const value = arg.slice("--out=".length);
      if (!value) throw new Error("build-site: --out requires a directory argument");
      outDir = path.resolve(process.cwd(), value);
      continue;
    }
    if (arg === "--help" || arg === "-h") {
      return { help: true, outDir };
    }
    throw new Error(`build-site: unknown argument "${arg}"`);
  }
  return { help: false, outDir };
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  pathToFileURL(path.resolve(process.argv[1])).href === pathToFileURL(SCRIPT_PATH).href;

if (invokedDirectly) {
  try {
    const { help, outDir } = parseArgs(process.argv.slice(2));
    if (help) {
      console.log("Usage: node scripts/build-site.mjs [--out <dir>]");
    } else {
      const result = buildSite({ outDir });
      console.log(
        `Built bricks-js site into ${path.relative(process.cwd(), result.outDir) || "."} ` +
          `(${result.bricks.length} bricks compiled)`,
      );
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
