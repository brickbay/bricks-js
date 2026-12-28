import { mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGES_ROOT = path.join(ROOT, "packages");

const BASE_OPTIONS = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.NodeNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  lib: ["lib.es2023.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
  declaration: true,
  strict: true,
  noUncheckedIndexedAccess: true,
  verbatimModuleSyntax: true,
  skipLibCheck: true,
  types: [],
};

function packageNames() {
  const requested = process.argv.slice(2);
  const available = readdirSync(PACKAGES_ROOT)
    .filter((entry) => statSync(path.join(PACKAGES_ROOT, entry)).isDirectory())
    .sort();
  if (requested.length === 0) return available;
  for (const name of requested) {
    if (!available.includes(name)) {
      throw new Error(`build: unknown package "${name}"`);
    }
  }
  return requested;
}

function emitPackage(name) {
  const packageDir = path.join(PACKAGES_ROOT, name);
  const outDir = path.join(packageDir, "dist");
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const program = ts.createProgram([path.join(packageDir, "index.ts")], {
    ...BASE_OPTIONS,
    outDir,
    rootDir: packageDir,
  });
  const emitResult = program.emit();
  const diagnostics = [...ts.getPreEmitDiagnostics(program), ...emitResult.diagnostics];
  if (diagnostics.length > 0 || emitResult.emitSkipped) {
    const host = {
      getCanonicalFileName: (fileName) => fileName,
      getCurrentDirectory: () => ROOT,
      getNewLine: () => "\n",
    };
    const formatted = ts.formatDiagnosticsWithColorAndContext(diagnostics, host);
    process.stderr.write(formatted);
    throw new Error(`build: ${name} failed with ${diagnostics.length} diagnostic(s)`);
  }
  for (const file of ["index.js", "index.d.ts"]) {
    if (!statSync(path.join(outDir, file)).isFile()) {
      throw new Error(`build: ${name} did not emit dist/${file}`);
    }
  }
}

const names = packageNames();
for (const name of names) emitPackage(name);
console.log(`built ${names.length} package${names.length === 1 ? "" : "s"}`);
