export interface KeyboardEventLike {
  key: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  metaKey?: boolean;
  target?: { tagName?: string; isContentEditable?: boolean } | null;
  preventDefault(): void;
  stopPropagation?(): void;
}

export interface ShortcutTargetLike {
  addEventListener(type: string, listener: (event: KeyboardEventLike) => void): void;
  removeEventListener(type: string, listener: (event: KeyboardEventLike) => void): void;
}

export interface ShortcutOptions {
  target?: ShortcutTargetLike | null;
  ignoreEditable?: boolean;
}

export interface RegisterOptions {
  preventDefault?: boolean;
  stopPropagation?: boolean;
  allowInInput?: boolean;
  scope?: string | null;
}

export interface ShortcutBinding {
  combo: string;
  handler: (event: KeyboardEventLike) => void;
  options?: RegisterOptions;
}

export interface Shortcuts {
  register(combo: string, handler: (event: KeyboardEventLike) => void, options?: RegisterOptions): () => void;
  setScope(scope: string | null): void;
  getScope(): string | null;
  bindings(): ShortcutBinding[];
  destroy(): void;
}

interface ParsedCombo {
  key: string;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
  mod: boolean;
}

interface Entry {
  combo: string;
  parsed: ParsedCombo;
  handler: (event: KeyboardEventLike) => void;
  options: RegisterOptions;
  scope: string | null;
  active: boolean;
}

const NAMED_KEYS = new Set([
  "space",
  "enter",
  "escape",
  "tab",
  "backspace",
  "delete",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "home",
  "end",
  "pageup",
  "pagedown",
  "insert",
]);

const KEY_ALIASES: Record<string, string> = {
  esc: "escape",
  return: "enter",
  " ": "space",
};

function normalizeKey(raw: string): string {
  const lower = raw.trim().toLowerCase();
  const key = KEY_ALIASES[lower] ?? lower;
  if (key.length === 1 || NAMED_KEYS.has(key) || /^f([1-9]|1[0-2])$/.test(key)) return key;
  throw new RangeError(`shortcuts: unknown key "${raw.trim()}"`);
}

function parseCombo(combo: string): ParsedCombo {
  if (typeof combo !== "string" || combo.trim() === "") {
    throw new TypeError("shortcuts: combo must be a non-empty string");
  }
  const parts = combo.split("+").map((part) => part.trim());
  if (parts.some((part) => part === "")) {
    throw new TypeError(`shortcuts: invalid combo "${combo}"`);
  }
  const parsed: ParsedCombo = {
    key: normalizeKey(parts[parts.length - 1] as string),
    ctrl: false,
    alt: false,
    shift: false,
    meta: false,
    mod: false,
  };
  for (const raw of parts.slice(0, -1)) {
    const modifier = raw.toLowerCase();
    if (modifier === "ctrl" || modifier === "control") parsed.ctrl = true;
    else if (modifier === "alt" || modifier === "option") parsed.alt = true;
    else if (modifier === "shift") parsed.shift = true;
    else if (modifier === "meta" || modifier === "cmd" || modifier === "command") parsed.meta = true;
    else if (modifier === "mod") parsed.mod = true;
    else throw new RangeError(`shortcuts: unknown modifier "${raw}"`);
  }
  return parsed;
}

function eventKey(event: KeyboardEventLike): string {
  if (typeof event.key !== "string" || event.key.length === 0) {
    throw new TypeError("shortcuts: keyboard event must have a non-empty key");
  }
  const lower = event.key.toLowerCase();
  return KEY_ALIASES[lower] ?? lower;
}

function matches(parsed: ParsedCombo, event: KeyboardEventLike): boolean {
  if (eventKey(event) !== parsed.key) return false;
  const ctrl = Boolean(event.ctrlKey);
  const meta = Boolean(event.metaKey);
  const alt = Boolean(event.altKey);
  const shift = Boolean(event.shiftKey);
  if (parsed.mod) {
    if (!ctrl && !meta) return false;
  } else if (ctrl !== parsed.ctrl || meta !== parsed.meta) {
    return false;
  }
  if (alt !== parsed.alt) return false;
  if (parsed.key.length === 1) {
    if (parsed.shift && !shift) return false;
  } else if (shift !== parsed.shift) {
    return false;
  }
  return true;
}

function isEditableTarget(target: KeyboardEventLike["target"]): boolean {
  if (!target) return false;
  if (target.isContentEditable === true) return true;
  const tag = typeof target.tagName === "string" ? target.tagName.toLowerCase() : "";
  return tag === "input" || tag === "textarea" || tag === "select";
}

export function createShortcuts(options: ShortcutOptions = {}): Shortcuts {
  const target =
    options.target === undefined
      ? (globalThis.document as unknown as ShortcutTargetLike | undefined)
      : options.target;
  if (
    !target ||
    typeof target.addEventListener !== "function" ||
    typeof target.removeEventListener !== "function"
  ) {
    throw new Error("shortcuts: target is not available");
  }
  if (options.ignoreEditable !== undefined && typeof options.ignoreEditable !== "boolean") {
    throw new TypeError("shortcuts: ignoreEditable must be a boolean");
  }
  const ignoreEditable = options.ignoreEditable !== false;
  const entries = new Set<Entry>();
  let scope: string | null = null;

  const onKeyDown = (event: KeyboardEventLike): void => {
    const editable = ignoreEditable && isEditableTarget(event.target);
    for (const entry of Array.from(entries)) {
      if (!entry.active) continue;
      if (entry.scope !== null && entry.scope !== scope) continue;
      if (editable && entry.options.allowInInput !== true) continue;
      if (!matches(entry.parsed, event)) continue;
      if (entry.options.preventDefault !== false) event.preventDefault();
      if (entry.options.stopPropagation === true) event.stopPropagation?.();
      entry.handler(event);
    }
  };
  target.addEventListener("keydown", onKeyDown);

  return {
    register(
      combo: string,
      handler: (event: KeyboardEventLike) => void,
      registerOptions: RegisterOptions = {},
    ): () => void {
      if (typeof handler !== "function") {
        throw new TypeError("shortcuts: handler must be a function");
      }
      if (typeof registerOptions !== "object" || registerOptions === null) {
        throw new TypeError("shortcuts: options must be an object");
      }
      if (
        registerOptions.scope !== undefined &&
        registerOptions.scope !== null &&
        (typeof registerOptions.scope !== "string" || registerOptions.scope.trim() === "")
      ) {
        throw new TypeError("shortcuts: scope must be a non-empty string or null");
      }
      const entry: Entry = {
        combo,
        parsed: parseCombo(combo),
        handler,
        options: { ...registerOptions },
        scope: registerOptions.scope ?? null,
        active: true,
      };
      entries.add(entry);
      return () => {
        if (!entry.active) return;
        entry.active = false;
        entries.delete(entry);
      };
    },
    setScope(next: string | null): void {
      if (next !== null && (typeof next !== "string" || next.trim() === "")) {
        throw new TypeError("shortcuts: scope must be a non-empty string or null");
      }
      scope = next;
    },
    getScope(): string | null {
      return scope;
    },
    bindings(): ShortcutBinding[] {
      return Array.from(entries).map((entry) => ({
        combo: entry.combo,
        handler: entry.handler,
        options: { ...entry.options },
      }));
    },
    destroy(): void {
      target.removeEventListener("keydown", onKeyDown);
      entries.clear();
    },
  };
}
