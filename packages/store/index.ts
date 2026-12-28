export type StoreListener<T> = (value: T) => void;

export interface SelectOptions<S> {
  equals?: (a: S, b: S) => boolean;
  immediate?: boolean;
}

export interface StoreOptions<T> {
  initial: T;
  equals?: (a: T, b: T) => boolean;
}

export interface Store<T> {
  get(): T;
  set(next: T): void;
  update(updater: (current: T) => T): void;
  subscribe(listener: StoreListener<T>): () => void;
  select<S>(
    selector: (value: T) => S,
    listener: (selected: S, value: T) => void,
    options?: SelectOptions<S>,
  ): () => void;
  reset(): void;
}

function assertListener(value: unknown, label: string): asserts value is (...args: never[]) => void {
  if (typeof value !== "function") {
    throw new TypeError(`store: ${label} must be a function`);
  }
}

function notifyAll<T>(listeners: Set<StoreListener<T>>, value: T): void {
  let firstError: unknown = null;
  let failed = false;
  for (const listener of Array.from(listeners)) {
    try {
      listener(value);
    } catch (error) {
      if (!failed) {
        failed = true;
        firstError = error;
      }
    }
  }
  if (failed) throw firstError;
}

export function createStore<T>(options: StoreOptions<T>): Store<T> {
  if (typeof options !== "object" || options === null || !("initial" in options)) {
    throw new TypeError("store: options with an initial value are required");
  }
  if (options.equals !== undefined && typeof options.equals !== "function") {
    throw new TypeError("store: equals must be a function when provided");
  }

  const initial = options.initial;
  const equals = options.equals ?? Object.is;
  let value = initial;
  const listeners = new Set<StoreListener<T>>();

  function set(next: T): void {
    if (equals(value, next)) return;
    value = next;
    notifyAll(listeners, value);
  }

  return {
    get(): T {
      return value;
    },
    set,
    update(updater: (current: T) => T): void {
      assertListener(updater, "updater");
      set(updater(value));
    },
    subscribe(listener: StoreListener<T>): () => void {
      assertListener(listener, "listener");
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    select<S>(
      selector: (value: T) => S,
      listener: (selected: S, value: T) => void,
      selectOptions: SelectOptions<S> = {},
    ): () => void {
      assertListener(selector, "selector");
      assertListener(listener, "listener");
      if (selectOptions.equals !== undefined && typeof selectOptions.equals !== "function") {
        throw new TypeError("store: select equals must be a function when provided");
      }
      const selectedEquals = selectOptions.equals ?? Object.is;
      let selected = selector(value);
      const onStoreChange = (nextValue: T): void => {
        const nextSelected = selector(nextValue);
        if (selectedEquals(selected, nextSelected)) return;
        selected = nextSelected;
        listener(nextSelected, nextValue);
      };
      const unsubscribe = this.subscribe(onStoreChange);
      if (selectOptions.immediate) listener(selected, value);
      return unsubscribe;
    },
    reset(): void {
      set(initial);
    },
  };
}
