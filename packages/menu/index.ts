export interface MenuOptions {
  items: readonly string[];
  disabled?: readonly string[];
  selected?: string;
  loop?: boolean;
  onSelect?: (id: string) => void;
  onOpenChange?: (open: boolean) => void;
}

export interface MenuState {
  open: boolean;
  active: string | null;
}

export interface MenuController {
  isOpen(): boolean;
  open(): void;
  close(): void;
  toggle(): void;
  active(): string | null;
  setActive(id: string | null): boolean;
  next(): void;
  prev(): void;
  first(): void;
  last(): void;
  select(id?: string): boolean;
  handleKey(key: string): boolean;
  subscribe(listener: (state: MenuState) => void): () => void;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function assertId(value: unknown, label: string): asserts value is string {
  if (!isNonEmptyString(value)) {
    throw new TypeError(`menu: ${label} must be a non-empty string`);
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

export function createMenu(options: MenuOptions): MenuController {
  if (typeof options !== "object" || options === null || Array.isArray(options)) {
    throw new TypeError("menu: options must be an object with items");
  }

  const rawItems: unknown = options.items;
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new TypeError("menu: items must be a non-empty array of non-empty strings");
  }
  const items: string[] = [];
  const itemSet = new Set<string>();
  for (const raw of rawItems) {
    if (!isNonEmptyString(raw)) {
      throw new TypeError("menu: every item must be a non-empty string");
    }
    if (itemSet.has(raw)) {
      throw new RangeError(`menu: duplicate item id "${raw}"`);
    }
    itemSet.add(raw);
    items.push(raw);
  }

  const disabledSet = new Set<string>();
  if (options.disabled !== undefined) {
    if (!Array.isArray(options.disabled)) {
      throw new TypeError("menu: disabled must be an array of item ids");
    }
    for (const raw of options.disabled as readonly unknown[]) {
      assertId(raw, "disabled entry");
      if (!itemSet.has(raw)) {
        throw new RangeError(`menu: disabled item "${raw}" is not a known item`);
      }
      disabledSet.add(raw);
    }
  }

  let selected: string | undefined;
  if (options.selected !== undefined) {
    assertId(options.selected, "selected");
    if (!itemSet.has(options.selected)) {
      throw new RangeError(`menu: selected item "${options.selected}" is not a known item`);
    }
    if (disabledSet.has(options.selected)) {
      throw new RangeError(`menu: selected item "${options.selected}" is disabled`);
    }
    selected = options.selected;
  }

  const loop: boolean = options.loop === undefined ? true : options.loop;
  if (typeof loop !== "boolean") {
    throw new TypeError("menu: loop must be a boolean when provided");
  }
  if (options.onSelect !== undefined && typeof options.onSelect !== "function") {
    throw new TypeError("menu: onSelect must be a function when provided");
  }
  if (options.onOpenChange !== undefined && typeof options.onOpenChange !== "function") {
    throw new TypeError("menu: onOpenChange must be a function when provided");
  }
  const onSelect = options.onSelect;
  const onOpenChange = options.onOpenChange;

  const enabledItems = items.filter((id) => !disabledSet.has(id));
  const listeners = new Set<(state: MenuState) => void>();

  let opened = false;
  let currentActive: string | null = null;

  function firstEnabled(): string | null {
    return enabledItems[0] ?? null;
  }

  function lastEnabled(): string | null {
    return enabledItems[enabledItems.length - 1] ?? null;
  }

  function notifyState(): void {
    const snapOpen = opened;
    const snapActive = currentActive;
    runAll(
      Array.from(listeners).map(
        (listener) => () => listener({ open: snapOpen, active: snapActive }),
      ),
    );
  }

  function notifyOpenChange(): void {
    const snapOpen = opened;
    const snapActive = currentActive;
    const tasks: Array<() => void> = Array.from(listeners).map(
      (listener) => () => listener({ open: snapOpen, active: snapActive }),
    );
    if (onOpenChange) tasks.push(() => onOpenChange(snapOpen));
    runAll(tasks);
  }

  function open(): void {
    if (opened) return;
    opened = true;
    if (selected !== undefined && !disabledSet.has(selected)) {
      currentActive = selected;
    } else {
      currentActive = firstEnabled();
    }
    notifyOpenChange();
  }

  function close(): void {
    if (!opened) return;
    opened = false;
    currentActive = null;
    notifyOpenChange();
  }

  function toggle(): void {
    if (opened) close();
    else open();
  }

  function setActive(id: string | null): boolean {
    if (id === null) {
      if (currentActive === null) return true;
      currentActive = null;
      notifyState();
      return true;
    }
    assertId(id, "id");
    if (!itemSet.has(id) || disabledSet.has(id)) return false;
    if (currentActive === id) return true;
    currentActive = id;
    notifyState();
    return true;
  }

  function move(direction: 1 | -1): void {
    if (enabledItems.length === 0) return;
    let target: string;
    if (currentActive === null || !enabledItems.includes(currentActive)) {
      target = (direction === 1 ? firstEnabled() : lastEnabled()) as string;
    } else {
      const index = enabledItems.indexOf(currentActive);
      let found: string | null = null;
      for (let offset = 1; offset <= enabledItems.length; offset += 1) {
        let candidateIndex = index + direction * offset;
        if (candidateIndex < 0 || candidateIndex >= enabledItems.length) {
          if (!loop) break;
          candidateIndex =
            ((candidateIndex % enabledItems.length) + enabledItems.length) %
            enabledItems.length;
        }
        found = enabledItems[candidateIndex] as string;
        break;
      }
      if (found === null) return;
      target = found;
    }
    if (target === currentActive) return;
    currentActive = target;
    notifyState();
  }

  function first(): void {
    const target = firstEnabled();
    if (target === null || target === currentActive) return;
    currentActive = target;
    notifyState();
  }

  function last(): void {
    const target = lastEnabled();
    if (target === null || target === currentActive) return;
    currentActive = target;
    notifyState();
  }

  function select(id?: string): boolean {
    let target: string | null;
    if (id === undefined) {
      target = currentActive;
    } else {
      assertId(id, "id");
      target = id;
    }
    if (target === null) return false;
    if (!itemSet.has(target) || disabledSet.has(target)) return false;
    const chosen = target;
    let failed = false;
    let firstError: unknown;
    if (onSelect) {
      try {
        onSelect(chosen);
      } catch (error) {
        failed = true;
        firstError = error;
      }
    }
    try {
      close();
    } catch (error) {
      if (!failed) {
        failed = true;
        firstError = error;
      }
    }
    if (failed) throw firstError;
    return true;
  }

  function handleKey(key: string): boolean {
    if (typeof key !== "string" || key.length === 0) {
      throw new TypeError("menu: key must be a non-empty string");
    }
    const normalized = normalizeKey(key);
    if (normalized === "arrowdown") {
      if (!opened) return false;
      move(1);
      return true;
    }
    if (normalized === "arrowup") {
      if (!opened) return false;
      move(-1);
      return true;
    }
    if (normalized === "home") {
      if (!opened) return false;
      first();
      return true;
    }
    if (normalized === "end") {
      if (!opened) return false;
      last();
      return true;
    }
    if (normalized === "enter" || normalized === "space") {
      if (!opened) return false;
      return select();
    }
    if (normalized === "escape") {
      if (!opened) return false;
      close();
      return true;
    }
    if (normalized === "tab") {
      if (opened) close();
      return false;
    }
    return false;
  }

  return {
    isOpen(): boolean {
      return opened;
    },
    open,
    close,
    toggle,
    active(): string | null {
      return currentActive;
    },
    setActive,
    next(): void {
      move(1);
    },
    prev(): void {
      move(-1);
    },
    first,
    last,
    select,
    handleKey,
    subscribe(listener: (state: MenuState) => void): () => void {
      if (typeof listener !== "function") {
        throw new TypeError("menu: listener must be a function");
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
