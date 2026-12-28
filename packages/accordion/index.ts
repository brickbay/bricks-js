export interface AccordionOptions {
  items: readonly string[];
  open?: readonly string[];
  multiple?: boolean;
  collapsible?: boolean;
  onChange?: (open: readonly string[]) => void;
}

export interface AccordionController {
  open(): readonly string[];
  isOpen(id: string): boolean;
  toggle(id: string): boolean;
  setOpen(id: string, open: boolean): void;
  nextId(current: string): string | null;
  prevId(current: string): string | null;
  firstId(): string | null;
  lastId(): string | null;
  handleKey(current: string, key: string): string | null;
  subscribe(listener: (open: readonly string[]) => void): () => void;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function assertId(value: unknown, label: string): asserts value is string {
  if (!isNonEmptyString(value)) {
    throw new TypeError(`accordion: ${label} must be a non-empty string`);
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

export function createAccordion(options: AccordionOptions): AccordionController {
  if (typeof options !== "object" || options === null || Array.isArray(options)) {
    throw new TypeError("accordion: options must be an object with items");
  }

  const rawItems: unknown = options.items;
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new TypeError("accordion: items must be a non-empty array of non-empty strings");
  }
  const items: string[] = [];
  const itemSet = new Set<string>();
  for (const raw of rawItems) {
    if (!isNonEmptyString(raw)) {
      throw new TypeError("accordion: every item must be a non-empty string");
    }
    if (itemSet.has(raw)) {
      throw new RangeError(`accordion: duplicate item id "${raw}"`);
    }
    itemSet.add(raw);
    items.push(raw);
  }

  const multiple: boolean = options.multiple === undefined ? false : options.multiple;
  if (typeof multiple !== "boolean") {
    throw new TypeError("accordion: multiple must be a boolean when provided");
  }
  const collapsible: boolean =
    options.collapsible === undefined ? true : options.collapsible;
  if (typeof collapsible !== "boolean") {
    throw new TypeError("accordion: collapsible must be a boolean when provided");
  }
  if (options.onChange !== undefined && typeof options.onChange !== "function") {
    throw new TypeError("accordion: onChange must be a function when provided");
  }
  const onChange = options.onChange;

  let openIds: string[] = [];
  if (options.open !== undefined) {
    if (!Array.isArray(options.open)) {
      throw new TypeError("accordion: open must be an array of item ids");
    }
    const seen = new Set<string>();
    for (const raw of options.open as readonly unknown[]) {
      assertId(raw, "open entry");
      if (!itemSet.has(raw)) {
        throw new RangeError(`accordion: open item "${raw}" is not a known item`);
      }
      if (seen.has(raw)) {
        throw new RangeError(`accordion: duplicate open item "${raw}"`);
      }
      seen.add(raw);
      openIds.push(raw);
    }
    if (!multiple && openIds.length > 1) {
      throw new RangeError(
        "accordion: only one item may be open when multiple is false",
      );
    }
  }

  const listeners = new Set<(open: readonly string[]) => void>();

  function commit(): void {
    const snapshot = openIds.slice();
    const tasks: Array<() => void> = Array.from(listeners).map(
      (listener) => () => listener(snapshot.slice()),
    );
    if (onChange) tasks.push(() => onChange(snapshot.slice()));
    runAll(tasks);
  }

  function assertKnownId(id: unknown): asserts id is string {
    assertId(id, "id");
    if (!itemSet.has(id)) {
      throw new RangeError(`accordion: unknown item id "${id}"`);
    }
  }

  function firstId(): string | null {
    return items[0] ?? null;
  }

  function lastId(): string | null {
    return items[items.length - 1] ?? null;
  }

  function nextId(current: string): string | null {
    assertId(current, "current id");
    const index = items.indexOf(current);
    if (index < 0) return null;
    return items[index + 1] ?? null;
  }

  function prevId(current: string): string | null {
    assertId(current, "current id");
    const index = items.indexOf(current);
    if (index < 0) return null;
    return items[index - 1] ?? null;
  }

  function applySetOpen(id: string, next: boolean): boolean {
    const isCurrentlyOpen = openIds.includes(id);
    if (next) {
      if (isCurrentlyOpen) return false;
      if (multiple) {
        openIds = [...openIds, id];
      } else {
        openIds = [id];
      }
      return true;
    }
    if (!isCurrentlyOpen) return false;
    if (!collapsible && openIds.length === 1) return false;
    openIds = openIds.filter((openId) => openId !== id);
    return true;
  }

  function setOpen(id: string, next: boolean): void {
    assertKnownId(id);
    if (typeof next !== "boolean") {
      throw new TypeError("accordion: open state must be a boolean");
    }
    if (applySetOpen(id, next)) commit();
  }

  function toggle(id: string): boolean {
    assertKnownId(id);
    if (openIds.includes(id)) {
      if (applySetOpen(id, false)) commit();
      return openIds.includes(id);
    }
    applySetOpen(id, true);
    commit();
    return true;
  }

  function handleKey(current: string, key: string): string | null {
    assertId(current, "current id");
    if (typeof key !== "string" || key.length === 0) {
      throw new TypeError("accordion: key must be a non-empty string");
    }
    const normalized = normalizeKey(key);
    if (normalized === "arrowdown") return nextId(current);
    if (normalized === "arrowup") return prevId(current);
    if (normalized === "home") return firstId();
    if (normalized === "end") return lastId();
    return null;
  }

  return {
    open(): readonly string[] {
      return openIds.slice();
    },
    isOpen(id: string): boolean {
      assertId(id, "id");
      return openIds.includes(id);
    },
    toggle,
    setOpen,
    nextId,
    prevId,
    firstId,
    lastId,
    handleKey,
    subscribe(listener: (open: readonly string[]) => void): () => void {
      if (typeof listener !== "function") {
        throw new TypeError("accordion: listener must be a function");
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
