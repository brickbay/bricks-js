export interface FocusTrapOptions {
  document?: Document | null;
  initialFocus?: HTMLElement | string | null;
  returnFocus?: boolean;
  escapeDeactivates?: boolean;
  onEscape?: (() => void) | null;
}

export interface FocusTrap {
  activate(): void;
  deactivate(): void;
  isActive(): boolean;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type=hidden])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

function focusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) =>
      typeof element.focus === "function" &&
      typeof element.hasAttribute === "function" &&
      !element.hasAttribute("hidden") &&
      element.getAttribute("aria-hidden") !== "true" &&
      element.getAttribute("disabled") === null,
  );
}

function moveFocus(element: HTMLElement | null): void {
  if (element && typeof element.focus === "function") element.focus();
}

export function createFocusTrap(container: HTMLElement, options: FocusTrapOptions = {}): FocusTrap {
  if (
    !container ||
    typeof container !== "object" ||
    typeof container.querySelectorAll !== "function" ||
    typeof container.contains !== "function"
  ) {
    throw new TypeError("focus-trap: container must be an HTMLElement with querySelectorAll and contains");
  }
  if (options.onEscape !== undefined && options.onEscape !== null && typeof options.onEscape !== "function") {
    throw new TypeError("focus-trap: onEscape must be a function when provided");
  }

  let active = false;
  let previouslyFocused: HTMLElement | null = null;
  let addedTabIndex = false;
  let documentRef: Document | null = null;
  let keydownListener: ((event: KeyboardEvent) => void) | null = null;

  function resolveDocument(): Document {
    const doc =
      options.document ??
      container.ownerDocument ??
      (globalThis.document as Document | undefined);
    if (
      !doc ||
      typeof doc.addEventListener !== "function" ||
      typeof doc.removeEventListener !== "function"
    ) {
      throw new Error("focus-trap: document is not available");
    }
    return doc;
  }

  function deactivate(): void {
    if (!active) return;
    active = false;
    if (documentRef && keydownListener) {
      documentRef.removeEventListener("keydown", keydownListener, true);
    }
    keydownListener = null;
    if (addedTabIndex) {
      container.removeAttribute("tabindex");
      addedTabIndex = false;
    }
    if (options.returnFocus !== false && previouslyFocused) {
      moveFocus(previouslyFocused);
    }
    previouslyFocused = null;
  }

  function activate(): void {
    if (active) return;
    const doc = resolveDocument();
    documentRef = doc;
    previouslyFocused =
      (doc.activeElement as HTMLElement | null) ??
      null;

    keydownListener = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        if (options.onEscape) options.onEscape();
        if (options.escapeDeactivates !== false) deactivate();
        return;
      }
      if (event.key !== "Tab") return;
      const focusables = focusableElements(container);
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0] as HTMLElement;
      const last = focusables[focusables.length - 1] as HTMLElement;
      const current = doc.activeElement as HTMLElement | null;
      const inside = current ? container.contains(current) : false;
      if (event.shiftKey) {
        if (!inside || current === first) {
          event.preventDefault();
          moveFocus(last);
        }
        return;
      }
      if (!inside || current === last) {
        event.preventDefault();
        moveFocus(first);
      }
    };
    doc.addEventListener("keydown", keydownListener, true);
    active = true;

    let target: HTMLElement | null = null;
    if (typeof options.initialFocus === "string") {
      target = doc.querySelector<HTMLElement>(options.initialFocus);
    } else if (options.initialFocus) {
      target = options.initialFocus;
    }
    if (!target) {
      const focusables = focusableElements(container);
      target = focusables[0] ?? null;
    }
    if (!target) {
      if (typeof container.setAttribute === "function" && container.getAttribute("tabindex") === null) {
        container.setAttribute("tabindex", "-1");
        addedTabIndex = true;
      }
      target = container;
    }
    moveFocus(target);
  }

  return {
    activate,
    deactivate,
    isActive(): boolean {
      return active;
    },
  };
}
