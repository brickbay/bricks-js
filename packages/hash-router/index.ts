export interface RouteDefinition {
  path: string;
  name?: string;
}

export interface RouteMatch {
  path: string;
  name?: string;
  pattern: string;
  params: Record<string, string>;
  query: Record<string, string>;
}

export interface ParsedHash {
  path: string;
  query: Record<string, string>;
}

export interface HashWindow {
  location: { hash: string };
  history: { replaceState(data: unknown, unused: string, url?: string | URL | null): void };
  addEventListener(type: "hashchange", listener: () => void): void;
  removeEventListener(type: "hashchange", listener: () => void): void;
}

export interface HashRouterOptions {
  routes?: RouteDefinition[];
  window?: HashWindow | null;
}

export type RouterListener = (match: RouteMatch | null, path: string) => void;

export interface HashRouter {
  current(): string;
  match(path?: string): RouteMatch | null;
  navigate(path: string, options?: { replace?: boolean }): void;
  subscribe(listener: RouterListener): () => void;
  destroy(): void;
}

const PARAM_PATTERN = /^:([A-Za-z_][A-Za-z0-9_]*)$/;

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function normalizePath(path: string): string {
  let normalized = path.startsWith("/") ? path : `/${path}`;
  normalized = normalized.replace(/\/{2,}/g, "/");
  if (normalized.length > 1 && normalized.endsWith("/")) {
    normalized = normalized.slice(0, -1);
  }
  return normalized;
}

function pathSegments(path: string): string[] {
  const normalized = normalizePath(path);
  return normalized === "/" ? [] : normalized.slice(1).split("/");
}

export function parseHash(hash: string): ParsedHash {
  if (typeof hash !== "string") {
    throw new TypeError("hash-router: hash must be a string");
  }
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const queryIndex = raw.indexOf("?");
  const rawPath = queryIndex === -1 ? raw : raw.slice(0, queryIndex);
  const rawQuery = queryIndex === -1 ? "" : raw.slice(queryIndex + 1);
  const query: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(rawQuery)) {
    query[key] = value;
  }
  return { path: normalizePath(rawPath), query };
}

export function matchPath(pattern: string, path: string): Record<string, string> | null {
  if (typeof pattern !== "string" || !pattern.startsWith("/")) {
    throw new TypeError('hash-router: pattern must start with "/"');
  }
  if (typeof path !== "string" || !path.startsWith("/")) {
    throw new TypeError('hash-router: path must start with "/"');
  }
  const patternParts = pathSegments(pattern);
  const pathParts = pathSegments(path).map(decodeSegment);
  const params: Record<string, string> = {};
  const seen = new Set<string>();

  for (let index = 0; index < patternParts.length; index += 1) {
    const part = patternParts[index] ?? "";
    const value = pathParts[index];
    if (part === "*") {
      if (index !== patternParts.length - 1) {
        throw new SyntaxError("hash-router: wildcard must be the last pattern segment");
      }
      params["*"] = pathParts.slice(index).join("/");
      return params;
    }
    if (value === undefined) return null;
    if (part.startsWith(":")) {
      const match = PARAM_PATTERN.exec(part);
      if (!match || !match[1]) {
        throw new SyntaxError(`hash-router: invalid parameter segment "${part}"`);
      }
      const name = match[1];
      if (seen.has(name)) {
        throw new SyntaxError(`hash-router: duplicate parameter "${name}"`);
      }
      seen.add(name);
      params[name] = value;
      continue;
    }
    if (part !== value) return null;
  }

  return pathParts.length === patternParts.length ? params : null;
}

function matchParsed(routes: RouteDefinition[], parsed: ParsedHash): RouteMatch | null {
  for (const route of routes) {
    if (!route || typeof route.path !== "string") {
      throw new TypeError("hash-router: each route needs a string path");
    }
    const params = matchPath(route.path, parsed.path);
    if (params) {
      return {
        path: parsed.path,
        ...(route.name !== undefined ? { name: route.name } : {}),
        pattern: route.path,
        params,
        query: parsed.query,
      };
    }
  }
  return null;
}

export function matchRoutes(routes: RouteDefinition[], path: string): RouteMatch | null {
  if (!Array.isArray(routes)) {
    throw new TypeError("hash-router: routes must be an array");
  }
  if (typeof path !== "string") {
    throw new TypeError("hash-router: path must be a string");
  }
  const input = path.startsWith("#") ? path : `#${path.startsWith("/") ? path : `/${path}`}`;
  return matchParsed(routes, parseHash(input));
}

function resolveWindow(candidate: HashWindow | null | undefined): HashWindow {
  const win = candidate === undefined ? (globalThis.window as unknown as HashWindow | undefined) : candidate;
  if (!win || typeof win !== "object") {
    throw new Error("hash-router: window is not available");
  }
  if (
    typeof win.location?.hash !== "string" ||
    typeof win.history?.replaceState !== "function" ||
    typeof win.addEventListener !== "function" ||
    typeof win.removeEventListener !== "function"
  ) {
    throw new TypeError("hash-router: window must implement HashWindow");
  }
  return win;
}

export function createHashRouter(options: HashRouterOptions = {}): HashRouter {
  const routes = options.routes ?? [];
  if (!Array.isArray(routes)) {
    throw new TypeError("hash-router: routes must be an array");
  }
  const win = resolveWindow(options.window);
  const listeners = new Set<RouterListener>();

  function notify(): void {
    const path = parseHash(win.location.hash).path;
    const match = matchParsed(routes, parseHash(win.location.hash));
    for (const listener of Array.from(listeners)) {
      if (listeners.has(listener)) listener(match, path);
    }
  }

  const onHashChange = () => notify();
  win.addEventListener("hashchange", onHashChange);

  return {
    current(): string {
      return parseHash(win.location.hash).path;
    },

    match(path?: string): RouteMatch | null {
      if (path === undefined) {
        return matchParsed(routes, parseHash(win.location.hash));
      }
      if (typeof path !== "string") {
        throw new TypeError("hash-router: path must be a string");
      }
      const input = path.startsWith("#") ? path : `#${path.startsWith("/") ? path : `/${path}`}`;
      return matchParsed(routes, parseHash(input));
    },

    navigate(path: string, navigateOptions: { replace?: boolean } = {}): void {
      if (typeof path !== "string" || path.trim() === "") {
        throw new TypeError("hash-router: path must be a non-empty string");
      }
      const raw = path.startsWith("#") ? path.slice(1) : path;
      const hash = `#${normalizePath(raw)}`;
      if (navigateOptions.replace) {
        win.history.replaceState(null, "", hash);
        notify();
      } else {
        win.location.hash = hash;
      }
    },

    subscribe(listener: RouterListener): () => void {
      if (typeof listener !== "function") {
        throw new TypeError("hash-router: listener must be a function");
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    destroy(): void {
      win.removeEventListener("hashchange", onHashChange);
      listeners.clear();
    },
  };
}
