export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export interface ThemeStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ThemeRootLike {
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  getAttribute(name: string): string | null;
}

export interface MediaQueryListLike {
  matches: boolean;
  addEventListener?(type: "change", listener: (event: { matches: boolean }) => void): void;
  removeEventListener?(type: "change", listener: (event: { matches: boolean }) => void): void;
  addListener?(listener: (event: { matches: boolean }) => void): void;
  removeListener?(listener: (event: { matches: boolean }) => void): void;
}

export interface ThemeOptions {
  storageKey?: string;
  storage?: ThemeStorageLike | null;
  root?: ThemeRootLike | null;
  matchMedia?: ((query: string) => MediaQueryListLike) | null;
}

export interface ThemeState {
  preference: ThemePreference;
  resolved: ResolvedTheme;
}

export interface ThemeController {
  get(): ThemeState;
  set(preference: ThemePreference): void;
  toggle(): void;
  subscribe(listener: (state: ThemeState) => void): () => void;
  destroy(): void;
}

const ROOT_ATTRIBUTE = "data-bb-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function isPreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

function defaultStorage(): ThemeStorageLike | null {
  try {
    const candidate = (globalThis as { localStorage?: ThemeStorageLike }).localStorage;
    if (
      candidate &&
      typeof candidate.getItem === "function" &&
      typeof candidate.setItem === "function"
    ) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
}

export function createTheme(options: ThemeOptions = {}): ThemeController {
  if (typeof options !== "object" || options === null) {
    throw new TypeError("theme: options must be an object");
  }
  const storageKey = options.storageKey ?? "bb-theme";
  if (typeof storageKey !== "string" || storageKey.trim() === "") {
    throw new TypeError("theme: storageKey must be a non-empty string");
  }

  const root =
    options.root === undefined
      ? ((globalThis.document?.documentElement as unknown as ThemeRootLike | undefined) ?? null)
      : options.root;
  if (
    !root ||
    typeof root.setAttribute !== "function" ||
    typeof root.removeAttribute !== "function" ||
    typeof root.getAttribute !== "function"
  ) {
    throw new Error("theme: root element is not available");
  }
  const rootElement: ThemeRootLike = root;

  const storage = options.storage === undefined ? defaultStorage() : options.storage;
  if (
    storage !== null &&
    (typeof storage !== "object" ||
      typeof storage.getItem !== "function" ||
      typeof storage.setItem !== "function")
  ) {
    throw new TypeError("theme: storage must implement getItem and setItem or be null");
  }

  const matchMedia =
    options.matchMedia === undefined
      ? typeof (globalThis as { matchMedia?: unknown }).matchMedia === "function"
        ? (query: string) => (globalThis as unknown as { matchMedia(q: string): MediaQueryListLike }).matchMedia(query)
        : null
      : options.matchMedia;
  if (matchMedia !== null && typeof matchMedia !== "function") {
    throw new TypeError("theme: matchMedia must be a function or null");
  }

  let stored: string | null = null;
  if (storage) {
    try {
      stored = storage.getItem(storageKey);
    } catch {
      stored = null;
    }
  }
  let preference: ThemePreference = isPreference(stored) ? stored : "system";

  let media: MediaQueryListLike | null = null;
  if (matchMedia) {
    try {
      const candidate = matchMedia(DARK_QUERY);
      if (candidate && typeof candidate === "object") media = candidate;
    } catch {
      media = null;
    }
  }

  const listeners = new Set<(state: ThemeState) => void>();
  let lastResolved: ResolvedTheme = "light";

  function resolved(): ResolvedTheme {
    if (preference === "light" || preference === "dark") return preference;
    return media?.matches ? "dark" : "light";
  }

  function apply(): void {
    if (preference === "system") {
      rootElement.removeAttribute(ROOT_ATTRIBUTE);
    } else {
      rootElement.setAttribute(ROOT_ATTRIBUTE, preference);
    }
  }

  function state(): ThemeState {
    return { preference, resolved: resolved() };
  }

  function notify(): void {
    const current = state();
    lastResolved = current.resolved;
    for (const listener of Array.from(listeners)) listener(current);
  }

  const onMediaChange = (event: { matches: boolean }): void => {
    if (media && typeof event?.matches === "boolean") media.matches = event.matches;
    if (preference !== "system") return;
    apply();
    if (resolved() !== lastResolved) notify();
  };

  if (media) {
    if (typeof media.addEventListener === "function") media.addEventListener("change", onMediaChange);
    else if (typeof media.addListener === "function") media.addListener(onMediaChange);
  }

  apply();
  lastResolved = resolved();

  return {
    get: state,
    set(next: ThemePreference): void {
      if (!isPreference(next)) {
        throw new RangeError('theme: preference must be "light", "dark", or "system"');
      }
      preference = next;
      apply();
      if (storage) {
        try {
          storage.setItem(storageKey, preference);
        } catch {
          // Storage is best-effort; the theme still applies in memory.
        }
      }
      notify();
    },
    toggle(): void {
      this.set(resolved() === "dark" ? "light" : "dark");
    },
    subscribe(listener: (state: ThemeState) => void): () => void {
      if (typeof listener !== "function") {
        throw new TypeError("theme: listener must be a function");
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    destroy(): void {
      if (media) {
        if (typeof media.removeEventListener === "function") media.removeEventListener("change", onMediaChange);
        else if (typeof media.removeListener === "function") media.removeListener(onMediaChange);
      }
      listeners.clear();
    },
  };
}
