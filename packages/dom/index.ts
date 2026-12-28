export interface CreateElementOptions {
  attrs?: Record<string, string | number | boolean | null | undefined>;
  text?: string;
  children?: ReadonlyArray<Node | string>;
  document?: Document | null;
}

function resolveRoot(root: ParentNode | null | undefined): ParentNode {
  const scope = root ?? (globalThis.document as unknown as ParentNode | undefined);
  if (!scope || typeof scope.querySelector !== "function") {
    throw new Error("dom: no DOM root is available");
  }
  return scope;
}

function assertSelector(selector: unknown): asserts selector is string {
  if (typeof selector !== "string" || selector.trim() === "") {
    throw new TypeError("dom: selector must be a non-empty string");
  }
}

function resolveDocument(candidate: Document | null | undefined): Document {
  const doc = candidate ?? (globalThis.document as unknown as Document | undefined);
  if (!doc || typeof doc.createElement !== "function") {
    throw new Error("dom: document is not available");
  }
  return doc;
}

export function qs<T extends Element = HTMLElement>(selector: string, root: ParentNode | null = null): T | null {
  assertSelector(selector);
  return resolveRoot(root).querySelector<T>(selector);
}

export function qsa<T extends Element = HTMLElement>(selector: string, root: ParentNode | null = null): T[] {
  assertSelector(selector);
  return Array.from(resolveRoot(root).querySelectorAll<T>(selector));
}

export function on(
  target: EventTarget | null | undefined,
  type: string,
  listener: EventListenerOrEventListenerObject | null,
  options?: AddEventListenerOptions | boolean,
): () => void {
  if (!target || typeof target.addEventListener !== "function" || typeof target.removeEventListener !== "function") {
    throw new TypeError("dom: target must implement EventTarget");
  }
  if (typeof type !== "string" || type.trim() === "") {
    throw new TypeError("dom: event type must be a non-empty string");
  }
  const validListener =
    typeof listener === "function" ||
    (typeof listener === "object" &&
      listener !== null &&
      typeof (listener as EventListenerObject).handleEvent === "function");
  if (!validListener) {
    throw new TypeError("dom: listener must be a function or an object with handleEvent");
  }
  const resolvedListener = listener as EventListenerOrEventListenerObject;
  target.addEventListener(type, resolvedListener, options);
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    target.removeEventListener(type, resolvedListener, options);
  };
}

export function createElement(tag: string, options: CreateElementOptions = {}): HTMLElement {
  if (typeof tag !== "string" || !/^[A-Za-z][A-Za-z0-9-]*$/.test(tag)) {
    throw new TypeError("dom: tag must be a valid element name");
  }
  const doc = resolveDocument(options.document);
  const element = doc.createElement(tag);

  if (options.attrs !== undefined) {
    if (typeof options.attrs !== "object" || options.attrs === null || Array.isArray(options.attrs)) {
      throw new TypeError("dom: attrs must be an object");
    }
    for (const [name, value] of Object.entries(options.attrs)) {
      if (value === false || value === null || value === undefined) continue;
      element.setAttribute(name, value === true ? "" : String(value));
    }
  }

  if (options.text !== undefined) {
    if (typeof options.text !== "string") {
      throw new TypeError("dom: text must be a string");
    }
    element.textContent = options.text;
  }

  if (options.children !== undefined) {
    if (!Array.isArray(options.children)) {
      throw new TypeError("dom: children must be an array of Nodes or strings");
    }
    for (const child of options.children) {
      if (typeof child !== "string" && (typeof child !== "object" || child === null)) {
        throw new TypeError("dom: children must be Nodes or strings");
      }
      element.append(child);
    }
  }

  return element;
}

export function setText(element: Element | null | undefined, text: string): void {
  if (!element || typeof element !== "object") {
    throw new TypeError("dom: element is required");
  }
  if (typeof text !== "string") {
    throw new TypeError("dom: text must be a string");
  }
  element.textContent = text;
}

export function toggleClass(element: Element | null | undefined, className: string, force?: boolean): boolean {
  if (!element || typeof element !== "object" || !element.classList) {
    throw new TypeError("dom: element with classList is required");
  }
  if (typeof className !== "string" || className.trim() === "" || /\s/.test(className)) {
    throw new TypeError("dom: className must be a single non-empty class name");
  }
  if (force === undefined) {
    return element.classList.toggle(className);
  }
  if (typeof force !== "boolean") {
    throw new TypeError("dom: force must be a boolean");
  }
  return element.classList.toggle(className, force);
}
