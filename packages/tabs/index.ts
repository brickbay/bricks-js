export type TabsActivation = "automatic" | "manual";
export type TabsOrientation = "horizontal" | "vertical";

export interface TabsOptions {
  items: readonly string[];
  disabled?: readonly string[];
  selected?: string;
  activation?: TabsActivation;
  orientation?: TabsOrientation;
  loop?: boolean;
  onChange?: (selected: string, previous: string | null) => void;
}

export interface TabsKeyResult {
  focus: string | null;
  select: string | null;
}

export interface TabsController {
  selected(): string | null;
  select(id: string): boolean;
  nextId(current: string): string | null;
  prevId(current: string): string | null;
  firstId(): string | null;
  lastId(): string | null;
  handleKey(current: string, key: string): TabsKeyResult;
  subscribe(listener: (selected: string | null) => void): () => void;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function assertId(value: unknown, label: string): asserts value is string {
  if (!isNonEmptyString(value)) {
    throw new TypeError(`tabs: ${label} must be a non-empty string`);
  }
}

function runAll(tasks: ReadonlyArray<() => void>): void {
  let failed = false;
  let firstError: unknown;
  for (const task of tasks) {
    try {
      task();
    } catch (error) {
      if (!failed) {
        failed = true;
        firstError = error;
      }
    }
  }
  if (failed) throw firstError;
}

function normalizeKey(key: string): string {
  if (key === " " || key === "Spacebar") return "space";
  return key.toLowerCase();
}

function noAction(): TabsKeyResult {
  return { focus: null, select: null };
}

export function createTabs(options: TabsOptions): TabsController {
  if (typeof options !== "object" || options === null || Array.isArray(options)) {
    throw new TypeError("tabs: options must be an object with items");
  }

  const rawItems: unknown = options.items;
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new TypeError("tabs: items must be a non-empty array of non-empty strings");
  }
  const items: string[] = [];
  const itemSet = new Set<string>();
  for (const raw of rawItems) {
    if (!isNonEmptyString(raw)) {
      throw new TypeError("tabs: every item must be a non-empty string");
    }
    if (itemSet.has(raw)) {
      throw new RangeError(`tabs: duplicate item id "${raw}"`);
    }
    itemSet.add(raw);
    items.push(raw);
  }

  const disabledSet = new Set<string>();
  if (options.disabled !== undefined) {
    if (!Array.isArray(options.disabled)) {
      throw new TypeError("tabs: disabled must be an array of item ids");
    }
    for (const raw of options.disabled as readonly unknown[]) {
      assertId(raw, "disabled entry");
      if (!itemSet.has(raw)) {
        throw new RangeError(`tabs: disabled item "${raw}" is not a known item`);
      }
      disabledSet.add(raw);
    }
  }

  const activation: TabsActivation =
    options.activation === undefined ? "automatic" : options.activation;
  if (activation !== "automatic" && activation !== "manual") {
    if (typeof activation !== "string") {
      throw new TypeError("tabs: activation must be \"automatic\" or \"manual\"");
    }
    throw new RangeError(`tabs: unknown activation "${activation}"`);
  }

  const orientation: TabsOrientation =
    options.orientation === undefined ? "horizontal" : options.orientation;
  if (orientation !== "horizontal" && orientation !== "vertical") {
    if (typeof orientation !== "string") {
      throw new TypeError("tabs: orientation must be \"horizontal\" or \"vertical\"");
    }
    throw new RangeError(`tabs: unknown orientation "${orientation}"`);
  }

  const loop: boolean = options.loop === undefined ? true : options.loop;
  if (typeof loop !== "boolean") {
    throw new TypeError("tabs: loop must be a boolean when provided");
  }

  if (options.onChange !== undefined && typeof options.onChange !== "function") {
    throw new TypeError("tabs: onChange must be a function when provided");
  }
  const onChange = options.onChange;

  const enabledItems = items.filter((id) => !disabledSet.has(id));
  let current: string | null;
  if (options.selected === undefined) {
    current = enabledItems[0] ?? null;
  } else {
    assertId(options.selected, "selected");
    if (!itemSet.has(options.selected)) {
      throw new RangeError(`tabs: selected item "${options.selected}" is not a known item`);
    }
    if (disabledSet.has(options.selected)) {
      throw new RangeError(`tabs: selected item "${options.selected}" is disabled`);
    }
    current = options.selected;
  }

  const listeners = new Set<(selected: string | null) => void>();

  function step(from: string, direction: 1 | -1): string | null {
    assertId(from, "current id");
    const index = items.indexOf(from);
    if (index < 0) return null;
    for (let offset = 1; offset <= items.length; offset += 1) {
      let candidateIndex = index + direction * offset;
      if (candidateIndex < 0 || candidateIndex >= items.length) {
        if (!loop) return null;
        candidateIndex = ((candidateIndex % items.length) + items.length) % items.length;
      }
      const candidate = items[candidateIndex] as string;
      if (!disabledSet.has(candidate)) return candidate;
    }
    return null;
  }

  function firstId(): string | null {
    return enabledItems[0] ?? null;
  }

  function lastId(): string | null {
    return enabledItems[enabledItems.length - 1] ?? null;
  }

  function select(id: string): boolean {
    assertId(id, "id");
    if (!itemSet.has(id) || disabledSet.has(id)) return false;
    if (id === current) return true;
    const previous = current;
    current = id;
    const next = id;
    const tasks: Array<() => void> = Array.from(listeners).map(
      (listener) => () => listener(next),
    );
    if (onChange) tasks.push(() => onChange(next, previous));
    runAll(tasks);
    return true;
  }

  function handleKey(currentId: string, key: string): TabsKeyResult {
    assertId(currentId, "current id");
    if (typeof key !== "string" || key.length === 0) {
      throw new TypeError("tabs: key must be a non-empty string");
    }
    const normalized = normalizeKey(key);
    const forward = orientation === "horizontal" ? "arrowright" : "arrowdown";
    const backward = orientation === "horizontal" ? "arrowleft" : "arrowup";

    let target: string | null = null;
    if (normalized === forward) {
      target = step(currentId, 1);
    } else if (normalized === backward) {
      target = step(currentId, -1);
    } else if (normalized === "home") {
      target = firstId();
    } else if (normalized === "end") {
      target = lastId();
    } else if (normalized === "enter" || normalized === "space") {
      if (activation === "manual" && itemSet.has(currentId) && !disabledSet.has(currentId)) {
        return { focus: null, select: currentId };
      }
      return noAction();
    } else {
      return noAction();
    }

    if (target === null) return noAction();
    return {
      focus: target,
      select: activation === "automatic" ? target : null,
    };
  }

  return {
    selected(): string | null {
      return current;
    },
    select,
    nextId(currentId: string): string | null {
      return step(currentId, 1);
    },
    prevId(currentId: string): string | null {
      return step(currentId, -1);
    },
    firstId,
    lastId,
    handleKey,
    subscribe(listener: (selected: string | null) => void): () => void {
      if (typeof listener !== "function") {
        throw new TypeError("tabs: listener must be a function");
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
