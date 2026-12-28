export type EventMap = Record<string, unknown>;

export type Listener<Payload> = (payload: Payload) => void;

export interface EventEmitter<Events extends object = EventMap> {
  on<Key extends keyof Events & string>(event: Key, listener: Listener<Events[Key]>): () => void;
  once<Key extends keyof Events & string>(event: Key, listener: Listener<Events[Key]>): () => void;
  off<Key extends keyof Events & string>(event: Key, listener: Listener<Events[Key]>): void;
  emit<Key extends keyof Events & string>(
    event: Key,
    ...payload: Events[Key] extends void ? [] : [payload: Events[Key]]
  ): number;
  listenerCount(event: keyof Events & string): number;
  clear(event?: keyof Events & string): void;
}

type AnyListener = (payload: unknown) => void;

interface Entry {
  listener: AnyListener;
  once: boolean;
  active: boolean;
}

function assertEvent(event: unknown): asserts event is string {
  if (typeof event !== "string" || event.length === 0) {
    throw new TypeError("event-emitter: event name must be a non-empty string");
  }
}

function assertListener(listener: unknown): asserts listener is AnyListener {
  if (typeof listener !== "function") {
    throw new TypeError("event-emitter: listener must be a function");
  }
}

export function createEmitter<Events extends object = EventMap>(): EventEmitter<Events> {
  const buckets = new Map<string, Set<Entry>>();

  function remove(event: string, entry: Entry): void {
    if (!entry.active) return;
    entry.active = false;
    const bucket = buckets.get(event);
    if (!bucket) return;
    bucket.delete(entry);
    if (bucket.size === 0) buckets.delete(event);
  }

  function subscribe(event: string, listener: AnyListener, once: boolean): () => void {
    assertEvent(event);
    assertListener(listener);
    let bucket = buckets.get(event);
    if (!bucket) {
      bucket = new Set<Entry>();
      buckets.set(event, bucket);
    }
    const entry: Entry = { listener, once, active: true };
    const currentBucket = bucket;
    currentBucket.add(entry);
    return () => remove(event, entry);
  }

  const emitter = {
    on(event: string, listener: AnyListener): () => void {
      return subscribe(event, listener, false);
    },

    once(event: string, listener: AnyListener): () => void {
      return subscribe(event, listener, true);
    },

    off(event: string, listener: AnyListener): void {
      assertEvent(event);
      assertListener(listener);
      const bucket = buckets.get(event);
      if (!bucket) return;
      for (const entry of Array.from(bucket)) {
        if (entry.listener === listener) remove(event, entry);
      }
    },

    emit(event: string, ...payload: unknown[]): number {
      assertEvent(event);
      const bucket = buckets.get(event);
      if (!bucket || bucket.size === 0) return 0;
      const snapshot = Array.from(bucket);
      let called = 0;
      for (const entry of snapshot) {
        if (!entry.active) continue;
        if (entry.once) remove(event, entry);
        called += 1;
        entry.listener(payload[0]);
      }
      return called;
    },

    listenerCount(event: string): number {
      assertEvent(event);
      return buckets.get(event)?.size ?? 0;
    },

    clear(event?: string): void {
      if (event === undefined) {
        for (const bucket of buckets.values()) {
          for (const entry of bucket) entry.active = false;
        }
        buckets.clear();
        return;
      }
      assertEvent(event);
      const bucket = buckets.get(event);
      if (!bucket) return;
      for (const entry of bucket) entry.active = false;
      buckets.delete(event);
    },
  };

  return emitter as EventEmitter<Events>;
}
