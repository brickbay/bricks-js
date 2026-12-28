export type OverlayReason = "escape" | "backdrop" | "close" | "programmatic";

export interface OverlayOptions {
  open?: boolean;
  modal?: boolean;
  onOpenChange?: (open: boolean, reason: OverlayReason) => void;
}

export interface OverlayController {
  isOpen(): boolean;
  open(): void;
  close(reason?: OverlayReason): void;
  toggle(): void;
  handleKey(key: string): boolean;
  backdropClick(): void;
  subscribe(listener: (open: boolean) => void): () => void;
}

const REASONS: readonly OverlayReason[] = ["escape", "backdrop", "close", "programmatic"];

function assertReason(value: unknown, label: string): asserts value is OverlayReason {
  if (typeof value !== "string") {
    throw new TypeError(`overlay: ${label} must be a string`);
  }
  if (!REASONS.includes(value as OverlayReason)) {
    throw new RangeError(`overlay: unknown reason "${value}"`);
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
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

export function createOverlay(options: OverlayOptions = {}): OverlayController {
  if (typeof options !== "object" || options === null || Array.isArray(options)) {
    throw new TypeError("overlay: options must be an object");
  }
  const initialOpen = options.open === undefined ? false : options.open;
  if (typeof initialOpen !== "boolean") {
    throw new TypeError("overlay: open must be a boolean when provided");
  }
  if (options.modal !== undefined && typeof options.modal !== "boolean") {
    throw new TypeError("overlay: modal must be a boolean when provided");
  }
  if (options.onOpenChange !== undefined && typeof options.onOpenChange !== "function") {
    throw new TypeError("overlay: onOpenChange must be a function when provided");
  }
  const onOpenChange = options.onOpenChange;

  let opened = initialOpen;
  const listeners = new Set<(open: boolean) => void>();

  function setOpen(next: boolean, reason: OverlayReason): boolean {
    if (next === opened) return false;
    opened = next;
    const snapshot = opened;
    const tasks: Array<() => void> = Array.from(listeners).map(
      (listener) => () => listener(snapshot),
    );
    if (onOpenChange) tasks.push(() => onOpenChange(snapshot, reason));
    runAll(tasks);
    return true;
  }

  function open(): void {
    setOpen(true, "programmatic");
  }

  function close(reason: OverlayReason = "programmatic"): void {
    assertReason(reason, "reason");
    setOpen(false, reason);
  }

  function toggle(): void {
    setOpen(!opened, "programmatic");
  }

  function handleKey(key: string): boolean {
    if (typeof key !== "string" || key.length === 0) {
      throw new TypeError("overlay: key must be a non-empty string");
    }
    const normalized = normalizeKey(key);
    if (normalized !== "escape") return false;
    if (!opened) return false;
    close("escape");
    return true;
  }

  function backdropClick(): void {
    if (!opened) return;
    close("backdrop");
  }

  return {
    isOpen(): boolean {
      return opened;
    },
    open,
    close,
    toggle,
    handleKey,
    backdropClick,
    subscribe(listener: (open: boolean) => void): () => void {
      if (typeof listener !== "function") {
        throw new TypeError("overlay: listener must be a function");
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
