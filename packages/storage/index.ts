export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StorageOptions {
  namespace?: string;
  storage?: StorageLike | null;
  fallbackToMemory?: boolean;
}

export interface Storage {
  get<T>(key: string, fallback?: T): T | undefined;
  set<T>(key: string, value: T): void;
  has(key: string): boolean;
  remove(key: string): boolean;
  keys(): string[];
  clear(): void;
}

const NAMESPACE_PATTERN = /^[A-Za-z0-9._-]+$/;

export function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
    removeItem(key: string) {
      data.delete(key);
    },
  };
}

function defaultLocalStorage(): StorageLike | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function assertNamespace(value: unknown): asserts value is string {
  if (typeof value !== "string" || !NAMESPACE_PATTERN.test(value)) {
    throw new TypeError("storage: namespace must be a non-empty string of letters, digits, '.', '_' or '-'");
  }
}

function assertKey(value: unknown): asserts value is string {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError("storage: key must be a non-empty string");
  }
}

function isStorageLike(value: unknown): value is StorageLike {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<StorageLike>;
  return (
    typeof candidate.getItem === "function" &&
    typeof candidate.setItem === "function" &&
    typeof candidate.removeItem === "function" &&
    typeof candidate.key === "function" &&
    typeof candidate.length === "number"
  );
}

export function createStorage(options: StorageOptions = {}): Storage {
  const namespace = options.namespace ?? "bb";
  assertNamespace(namespace);
  const fallbackToMemory = options.fallbackToMemory ?? true;

  let backend: StorageLike | null;
  if (options.storage !== undefined) {
    backend = options.storage;
  } else {
    backend = defaultLocalStorage();
  }
  if (backend === null) {
    if (!fallbackToMemory) {
      throw new Error("storage: no Web Storage backend is available");
    }
    backend = memoryStorage();
  } else if (!isStorageLike(backend)) {
    throw new TypeError("storage: storage backend must implement StorageLike");
  }

  const prefix = `${namespace}:`;
  const storage = backend;

  return {
    get<T>(key: string, fallback?: T): T | undefined {
      assertKey(key);
      let raw: string | null;
      try {
        raw = storage.getItem(prefix + key);
      } catch {
        return fallback;
      }
      if (raw === null) return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },

    set<T>(key: string, value: T): void {
      assertKey(key);
      let encoded: string | undefined;
      try {
        encoded = JSON.stringify(value);
      } catch {
        throw new TypeError("storage: value must be JSON-serializable");
      }
      if (typeof encoded !== "string") {
        throw new TypeError("storage: value must be JSON-serializable");
      }
      storage.setItem(prefix + key, encoded);
    },

    has(key: string): boolean {
      assertKey(key);
      try {
        return storage.getItem(prefix + key) !== null;
      } catch {
        return false;
      }
    },

    remove(key: string): boolean {
      assertKey(key);
      const target = prefix + key;
      let existed = false;
      try {
        existed = storage.getItem(target) !== null;
      } catch {
        existed = false;
      }
      storage.removeItem(target);
      return existed;
    },

    keys(): string[] {
      const names: string[] = [];
      try {
        const total = storage.length;
        for (let index = 0; index < total; index += 1) {
          const key = storage.key(index);
          if (key !== null && key.startsWith(prefix)) {
            names.push(key.slice(prefix.length));
          }
        }
      } catch {
        return [];
      }
      return names.sort();
    },

    clear(): void {
      const targets: string[] = [];
      const total = storage.length;
      for (let index = 0; index < total; index += 1) {
        const key = storage.key(index);
        if (key !== null && key.startsWith(prefix)) {
          targets.push(key);
        }
      }
      for (const target of targets) {
        storage.removeItem(target);
      }
    },
  };
}
