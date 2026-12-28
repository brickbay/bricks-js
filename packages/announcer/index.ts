export type AnnouncePoliteness = "polite" | "assertive";

export interface AnnouncerState {
  polite: string;
  assertive: string;
}

export interface AnnouncerOptions {
  politeness?: AnnouncePoliteness;
}

export interface AnnounceOptions {
  politeness?: AnnouncePoliteness;
}

export interface AnnouncerController {
  announce(message: string, options?: AnnounceOptions): void;
  current(): AnnouncerState;
  clear(politeness?: AnnouncePoliteness): void;
  subscribe(listener: (state: AnnouncerState) => void): () => void;
}

function assertPoliteness(value: unknown, label: string): asserts value is AnnouncePoliteness {
  if (typeof value !== "string") {
    throw new TypeError(`announcer: ${label} must be "polite" or "assertive"`);
  }
  if (value !== "polite" && value !== "assertive") {
    throw new RangeError(`announcer: unknown politeness "${value}"`);
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

export function createAnnouncer(options: AnnouncerOptions = {}): AnnouncerController {
  if (!isPlainObject(options)) {
    throw new TypeError("announcer: options must be an object");
  }
  const rawDefaultPoliteness: unknown = (options as { politeness?: unknown }).politeness;
  const defaultPoliteness: AnnouncePoliteness =
    rawDefaultPoliteness === undefined ? "polite" : (rawDefaultPoliteness as AnnouncePoliteness);
  assertPoliteness(defaultPoliteness, "politeness");

  let politeMessage = "";
  let assertiveMessage = "";
  const listeners = new Set<(state: AnnouncerState) => void>();

  function snapshot(): AnnouncerState {
    return { polite: politeMessage, assertive: assertiveMessage };
  }

  function notify(): void {
    const snapPolite = politeMessage;
    const snapAssertive = assertiveMessage;
    runAll(
      Array.from(listeners).map(
        (listener) => () => listener({ polite: snapPolite, assertive: snapAssertive }),
      ),
    );
  }

  function announce(message: string, announceOptions: AnnounceOptions = {}): void {
    if (typeof message !== "string" || message.trim() === "") {
      throw new TypeError("announcer: message must be a non-empty string");
    }
    if (!isPlainObject(announceOptions)) {
      throw new TypeError("announcer: announce options must be an object");
    }
    const rawPoliteness: unknown = (announceOptions as { politeness?: unknown }).politeness;
    const politeness: AnnouncePoliteness =
      rawPoliteness === undefined
        ? defaultPoliteness
        : (rawPoliteness as AnnouncePoliteness);
    assertPoliteness(politeness, "politeness");
    if (politeness === "assertive") {
      assertiveMessage = message;
    } else {
      politeMessage = message;
    }
    notify();
  }

  function clear(politeness?: AnnouncePoliteness): void {
    let changed = false;
    if (politeness === undefined) {
      if (politeMessage !== "") {
        politeMessage = "";
        changed = true;
      }
      if (assertiveMessage !== "") {
        assertiveMessage = "";
        changed = true;
      }
    } else {
      assertPoliteness(politeness, "politeness");
      if (politeness === "assertive") {
        if (assertiveMessage !== "") {
          assertiveMessage = "";
          changed = true;
        }
      } else if (politeMessage !== "") {
        politeMessage = "";
        changed = true;
      }
    }
    if (changed) notify();
  }

  return {
    announce,
    current(): AnnouncerState {
      return snapshot();
    },
    clear,
    subscribe(listener: (state: AnnouncerState) => void): () => void {
      if (typeof listener !== "function") {
        throw new TypeError("announcer: listener must be a function");
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
