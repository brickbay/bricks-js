export interface FetchResponseLike {
  ok: boolean;
  status: number;
  statusText: string;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}

export interface FetchRequestInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

export type FetchImpl = (input: string, init: FetchRequestInit) => Promise<FetchResponseLike>;

export type QueryValue = string | number | boolean | null | undefined;
export type Query = Record<string, QueryValue>;

export interface FetchClientOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetchImpl?: FetchImpl | null;
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}

export interface RequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
  query?: Query;
  timeoutMs?: number;
  retries?: number;
  signal?: AbortSignal;
}

export class HttpError extends Error {
  readonly status: number;
  readonly statusText: string;
  readonly body: unknown;

  constructor(status: number, statusText: string, body: unknown) {
    super(statusText ? `fetch: HTTP ${status} ${statusText}` : `fetch: HTTP ${status}`);
    this.name = "HttpError";
    this.status = status;
    this.statusText = statusText;
    this.body = body;
  }
}

export interface FetchClient {
  request<T = unknown>(path: string, options?: RequestOptions): Promise<T>;
  get<T = unknown>(path: string, options?: Omit<RequestOptions, "method" | "body">): Promise<T>;
  post<T = unknown>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">): Promise<T>;
}

const RETRYABLE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const DEFAULT_METHOD = "GET";

function defaultFetch(): FetchImpl | null {
  const impl = globalThis.fetch;
  if (typeof impl !== "function") return null;
  return (input, init) => impl(input, init) as unknown as Promise<FetchResponseLike>;
}

function assertPositiveNumber(name: string, value: unknown): asserts value is number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`fetch: ${name} must be a positive number`);
  }
}

function assertRetryConfig(name: string, value: unknown): asserts value is number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new RangeError(`fetch: ${name} must be a non-negative integer`);
  }
}

function assertHeaderRecord(name: string, value: unknown): asserts value is Record<string, string> | undefined {
  if (value === undefined) return;
  if (typeof value !== "object" || value === null) {
    throw new TypeError(`fetch: ${name} must be an object of header names and values`);
  }
}

function normalizeHeaders(...sources: Array<Record<string, string> | undefined>): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const source of sources) {
    if (!source) continue;
    for (const [name, value] of Object.entries(source)) {
      if (typeof name !== "string" || typeof value !== "string") {
        throw new TypeError("fetch: header names and values must be strings");
      }
      headers[name.toLowerCase()] = value;
    }
  }
  return headers;
}

export function buildUrl(baseUrl: string, path: string, query?: Query): string {
  if (typeof path !== "string" || path.length === 0) {
    throw new TypeError("fetch: path must be a non-empty string");
  }
  let url: string;
  if (/^https?:\/\//i.test(path)) {
    url = path;
  } else if (baseUrl) {
    const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
    const suffix = path.startsWith("/") ? path : `/${path}`;
    url = `${base}${suffix}`;
  } else {
    url = path;
  }
  if (query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        params.append(key, String(value));
      }
    }
    const encoded = params.toString();
    if (encoded) {
      url += (url.includes("?") ? "&" : "?") + encoded;
    }
  }
  return url;
}

async function readBody(response: FetchResponseLike, strictJson: boolean): Promise<unknown> {
  const status = response.status;
  if (status === 204 || status === 205) return undefined;
  const text = await response.text();
  if (text === "") return undefined;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("json")) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (strictJson) {
      throw new SyntaxError("fetch: response is not valid JSON");
    }
    return text;
  }
}

function abortError(): Error {
  const error = new Error("fetch: request aborted");
  error.name = "AbortError";
  return error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createClient(options: FetchClientOptions = {}): FetchClient {
  if (options.baseUrl !== undefined && (typeof options.baseUrl !== "string" || options.baseUrl.length === 0)) {
    throw new TypeError("fetch: baseUrl must be a non-empty string");
  }
  assertHeaderRecord("headers", options.headers);
  if (options.timeoutMs !== undefined) assertPositiveNumber("timeoutMs", options.timeoutMs);
  if (options.retries !== undefined) assertRetryConfig("retries", options.retries);
  if (options.retryDelayMs !== undefined) assertRetryConfig("retryDelayMs", options.retryDelayMs);

  const resolvedFetch = options.fetchImpl !== undefined ? options.fetchImpl : defaultFetch();
  if (!resolvedFetch) {
    throw new Error("fetch: no fetch implementation is available");
  }
  const clientFetch: FetchImpl = resolvedFetch;

  async function execute<T>(
    path: string,
    requestOptions: RequestOptions,
    fallbackMethod: string,
    fallbackBody?: unknown,
  ): Promise<T> {
    const method = (requestOptions.method ?? fallbackMethod).toUpperCase();
    const body = requestOptions.body ?? fallbackBody;
    assertHeaderRecord("headers", requestOptions.headers);
    const timeoutMs = requestOptions.timeoutMs ?? options.timeoutMs ?? 0;
    if (requestOptions.timeoutMs !== undefined) assertPositiveNumber("timeoutMs", timeoutMs);
    const retries = requestOptions.retries ?? options.retries ?? 0;
    if (requestOptions.retries !== undefined) assertRetryConfig("retries", retries);
    const retryDelayMs = options.retryDelayMs ?? 0;
    if (options.retryDelayMs !== undefined) assertRetryConfig("retryDelayMs", retryDelayMs);

    const url = buildUrl(options.baseUrl ?? "", path, requestOptions.query);
    const headers = normalizeHeaders(options.headers, requestOptions.headers);

    let serializedBody: string | undefined;
    if (body !== undefined && body !== null) {
      if (typeof body === "string") {
        serializedBody = body;
      } else {
        try {
          serializedBody = JSON.stringify(body);
        } catch {
          throw new TypeError("fetch: body must be JSON-serializable");
        }
        if (serializedBody === undefined) {
          throw new TypeError("fetch: body must be JSON-serializable");
        }
        if (!Object.hasOwn(headers, "content-type")) {
          headers["content-type"] = "application/json";
        }
      }
    }

    let attempt = 0;
    for (;;) {
      const external = requestOptions.signal;
      if (external?.aborted) throw abortError();
      const controller = new AbortController();
      let timedOut = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const onAbort = () => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (timeoutMs > 0) {
        timer = setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs);
      }
      try {
        let response: FetchResponseLike;
        try {
          response = await clientFetch(url, {
            method,
            headers,
            body: serializedBody,
            signal: controller.signal,
          });
        } catch (error) {
          if (timedOut) {
            const timeoutError = new Error("fetch: request timed out");
            timeoutError.name = "TimeoutError";
            throw timeoutError;
          }
          if (external?.aborted) throw abortError();
          if (attempt < retries) {
            attempt += 1;
            await sleep(retryDelayMs);
            continue;
          }
          throw error;
        }
        if (!response.ok) {
          const errorBody = await readBody(response, false);
          if (attempt < retries && RETRYABLE_METHODS.has(method) && (response.status === 429 || response.status >= 500)) {
            attempt += 1;
            await sleep(retryDelayMs);
            continue;
          }
          throw new HttpError(response.status, response.statusText, errorBody);
        }
        return (await readBody(response, true)) as T;
      } finally {
        if (timer !== undefined) clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }

  return {
    request<T = unknown>(path: string, requestOptions: RequestOptions = {}): Promise<T> {
      return execute<T>(path, requestOptions, requestOptions.method ?? DEFAULT_METHOD);
    },
    get<T = unknown>(path: string, requestOptions: Omit<RequestOptions, "method" | "body"> = {}): Promise<T> {
      return execute<T>(path, requestOptions, DEFAULT_METHOD);
    },
    post<T = unknown>(path: string, body?: unknown, requestOptions: Omit<RequestOptions, "method" | "body"> = {}): Promise<T> {
      return execute<T>(path, { ...requestOptions, body }, "POST");
    },
  };
}
