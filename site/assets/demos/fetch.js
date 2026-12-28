const demo = {
  name: "fetch",
  title: "Fetch client",
  family: "network-browser",
  packageName: "@brickbay/bricks-js-fetch",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Browser code that calls JSON APIs and needs baseUrl/query composition, JSON bodies, timeouts, and bounded retries.",
  description:
    "A JSON fetch client with baseUrl and query composition, case-insensitive header merging, JSON bodies, typed HttpError failures, timeouts via AbortController, and bounded retries for idempotent methods on network errors, 429, and 5xx. fetchImpl is injectable.",
  capabilities: {
    offline: false,
    network: true,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "non-ok responses reject with HttpError carrying the status and parsed body",
    "timeouts reject with a TimeoutError and aborted requests reject with an AbortError",
    "invalid path, headers, body, timeout, or retry options reject with TypeError or RangeError",
    "malformed JSON success bodies reject with SyntaxError; missing fetch implementation throws Error",
  ],
  exports: ["HttpError", "buildUrl", "createClient"],
  api: [
    {
      name: "createClient",
      kind: "function",
      signature: "createClient(options?: FetchClientOptions): FetchClient",
      description:
        "Validates baseUrl/headers/timeoutMs/retries/retryDelayMs synchronously and throws Error when no fetch implementation is available (fetchImpl: null also fails).",
    },
    {
      name: "FetchClient",
      kind: "interface",
      signature:
        "request<T = unknown>(path: string, options?: RequestOptions): Promise<T>\nget<T = unknown>(path: string, options?: Omit<RequestOptions, \"method\" | \"body\">): Promise<T>\npost<T = unknown>(path: string, body?: unknown, options?: Omit<RequestOptions, \"method\" | \"body\">): Promise<T>",
      description:
        "Success responses resolve to parsed JSON by content-type, plain text otherwise, and undefined for 204/205 or empty bodies. Retries apply only to GET/HEAD/OPTIONS on network errors, 429, and 5xx.",
    },
    {
      name: "HttpError",
      kind: "class",
      signature:
        "class HttpError extends Error {\n  readonly status: number\n  readonly statusText: string\n  readonly body: unknown\n}",
      description:
        "Rejection for non-ok responses; body is parsed non-strict (JSON when content-type includes json, otherwise text).",
    },
    {
      name: "buildUrl",
      kind: "function",
      signature: "buildUrl(baseUrl: string, path: string, query?: Query): string",
      description:
        "Joins baseUrl and path (absolute http(s) paths bypass the base) and appends query params, skipping undefined and null values.",
    },
    {
      name: "FetchClientOptions",
      kind: "interface",
      signature:
        "interface FetchClientOptions { baseUrl?: string; headers?: Record<string, string>; fetchImpl?: FetchImpl | null; timeoutMs?: number; retries?: number; retryDelayMs?: number }",
      description:
        "timeoutMs must be positive; retries and retryDelayMs must be non-negative integers; fetchImpl defaults to globalThis.fetch.",
    },
    {
      name: "RequestOptions",
      kind: "interface",
      signature:
        "interface RequestOptions { method?: string; headers?: Record<string, string>; body?: unknown; query?: Query; timeoutMs?: number; retries?: number; signal?: AbortSignal }",
      description:
        "Per-request overrides; header names are merged case-insensitively (defaults, then request headers).",
    },
    {
      name: "Query",
      kind: "type",
      signature: "type Query = Record<string, QueryValue>",
      description: "Query values may be string, number, boolean, null, or undefined (null/undefined are skipped).",
    },
    {
      name: "QueryValue",
      kind: "type",
      signature: "type QueryValue = string | number | boolean | null | undefined",
      description: "Allowed query parameter value types.",
    },
    {
      name: "FetchImpl",
      kind: "type",
      signature: "type FetchImpl = (input: string, init: FetchRequestInit) => Promise<FetchResponseLike>",
      description: "Injectable fetch implementation shape used for tests and demos.",
    },
    {
      name: "FetchRequestInit",
      kind: "interface",
      signature: "interface FetchRequestInit { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }",
      description: "Request init passed to fetchImpl.",
    },
    {
      name: "FetchResponseLike",
      kind: "interface",
      signature:
        "interface FetchResponseLike { ok: boolean; status: number; statusText: string; headers: { get(name: string): string | null }; text(): Promise<string> }",
      description: "Minimal response shape returned by fetchImpl.",
    },
  ],
  examples: [
    {
      title: "GET and POST JSON with retries",
      language: "ts",
      code: `import { createClient, HttpError } from "@brickbay/bricks-js-fetch";

const client = createClient({
  baseUrl: "https://api.example.com",
  timeoutMs: 5000,
  retries: 2,
});

const user = await client.get<{ id: number }>("/users/42", { query: { expand: "profile" } });
await client.post("/items", { name: "Bolt" });

try {
  await client.get("/missing");
} catch (error) {
  if (error instanceof HttpError) {
    console.log(error.status, error.body);
  }
}`,
    },
    {
      title: "Inject fetchImpl and build URLs",
      language: "ts",
      code: `import { buildUrl, createClient } from "@brickbay/bricks-js-fetch";

const url = buildUrl("/api", "/users/42", { expand: "profile", page: 2, skip: undefined });
// "/api/users/42?expand=profile&page=2"

const client = createClient({
  baseUrl: "/api",
  fetchImpl: async (input, init) => ({
    ok: true,
    status: 200,
    statusText: "OK",
    headers: { get: (name) => (name === "content-type" ? "application/json" : null) },
    text: async () => JSON.stringify({ url: input, method: init.method }),
  }),
});

await client.get("/users/42"); // { url: "/api/users/42", method: "GET" }`,
    },
  ],
  mount(root, { module, esc }) {
    const { createClient, HttpError, buildUrl } = module;
    const SCRIPTS = {
      ok: {
        steps: [
          {
            status: 200,
            statusText: "OK",
            contentType: "application/json",
            body: '{"id":42,"name":"Ada","roles":["admin"]}',
          },
        ],
      },
      notFound: {
        steps: [
          {
            status: 404,
            statusText: "Not Found",
            contentType: "application/json",
            body: '{"error":"user not found"}',
          },
        ],
      },
      retry: {
        steps: [
          {
            status: 500,
            statusText: "Internal Server Error",
            contentType: "application/json",
            body: '{"error":"flaky upstream"}',
          },
          {
            status: 200,
            statusText: "OK",
            contentType: "application/json",
            body: '{"id":42,"name":"Ada","recovered":true}',
          },
        ],
      },
      noContent: {
        steps: [{ status: 204, statusText: "No Content", contentType: "", body: "" }],
      },
      badJson: {
        steps: [{ status: 200, statusText: "OK", contentType: "application/json", body: "{not json" }],
      },
      network: { steps: [] },
      timeout: { steps: [] },
    };

    let calls = [];
    let lastRequest = null;
    let lastResponse = null;
    let lastError = null;
    let running = false;

    root.innerHTML = `
      <div class="site-controls" style="padding:0;">
        <div class="site-control">
          <label class="site-control-label" for="fe-base">baseUrl</label>
          <input class="site-input" id="fe-base" data-base value="/api" autocomplete="off" spellcheck="false">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="fe-path">path</label>
          <input class="site-input" id="fe-path" data-path value="/users/42" autocomplete="off" spellcheck="false">
        </div>
        <div class="site-control site-control-wide">
          <label class="site-control-label" for="fe-query">query (a=b&amp;c=d)</label>
          <input class="site-input" id="fe-query" data-query value="expand=profile&amp;page=2" autocomplete="off" spellcheck="false">
        </div>
        <div class="site-control site-control-wide">
          <label class="site-control-label" for="fe-headers">headers (JSON object; invalid JSON is passed through to fail validation)</label>
          <input class="site-input" id="fe-headers" data-headers value='{"x-demo":"1"}' autocomplete="off" spellcheck="false">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="fe-method">method</label>
          <select class="site-input" id="fe-method" data-method>
            <option value="GET">GET</option>
            <option value="POST">POST</option>
          </select>
        </div>
        <div class="site-control">
          <label class="site-control-label" for="fe-script">scripted fetchImpl response</label>
          <select class="site-input" id="fe-script" data-script>
            <option value="ok">200 JSON</option>
            <option value="notFound">404 JSON error</option>
            <option value="retry">500 then 200 (retry)</option>
            <option value="noContent">204 no content</option>
            <option value="badJson">200 invalid JSON</option>
            <option value="network">network error</option>
            <option value="timeout">timeout (abort)</option>
          </select>
        </div>
        <div class="site-control">
          <label class="site-control-label" for="fe-body">body (POST, JSON or text)</label>
          <textarea class="site-input site-textarea" id="fe-body" data-body rows="2" spellcheck="false">{"name":"Bolt"}</textarea>
        </div>
        <div class="site-control">
          <label class="site-control-label" for="fe-retries">retries</label>
          <input class="site-input" id="fe-retries" data-retries type="number" min="0" max="5" value="1">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="fe-delay">retryDelayMs</label>
          <input class="site-input" id="fe-delay" data-delay type="number" min="0" value="0">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="fe-timeout">timeoutMs (0 = none; timeout script uses 120)</label>
          <input class="site-input" id="fe-timeout" data-timeout type="number" min="0" value="0">
        </div>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn site-btn-primary" data-action="run">Run request</button>
        <span class="site-pill" data-status>ready</span>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Request / response readout</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">fake fetchImpl log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const els = {
      base: root.querySelector("[data-base]"),
      path: root.querySelector("[data-path]"),
      query: root.querySelector("[data-query]"),
      headers: root.querySelector("[data-headers]"),
      method: root.querySelector("[data-method]"),
      script: root.querySelector("[data-script]"),
      body: root.querySelector("[data-body]"),
      retries: root.querySelector("[data-retries]"),
      delay: root.querySelector("[data-delay]"),
      timeout: root.querySelector("[data-timeout]"),
    };
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const statusEl = root.querySelector("[data-status]");
    const runBtn = root.querySelector('[data-action="run"]');

    const show = (value, isError = false) => {
      readoutEl.classList.toggle("is-error", isError);
      readoutEl.textContent =
        typeof value === "string" ? value : JSON.stringify(value, null, 2);
    };
    const log = (message, tone = "") => {
      const item = document.createElement("li");
      item.textContent = message;
      if (tone) item.className = `is-${tone}`;
      logEl.append(item);
      logEl.scrollTop = logEl.scrollHeight;
    };
    const parseQuery = () => {
      const raw = els.query.value.trim();
      if (!raw) return {};
      return Object.fromEntries(new URLSearchParams(raw));
    };
    const parseHeaders = () => {
      const raw = els.headers.value.trim();
      if (!raw) return {};
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
        return raw;
      } catch {
        return raw;
      }
    };
    const parseBody = () => {
      const raw = els.body.value;
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    };
    const previewUrl = () => {
      try {
        return buildUrl(els.base.value, els.path.value, parseQuery());
      } catch (error) {
        return `${error.name}: ${error.message}`;
      }
    };
    const refresh = () => {
      const method = els.method.value;
      show(
        {
          url: previewUrl(),
          request: lastRequest,
          calls: calls.map((call) => ({
            method: call.method,
            url: call.input,
            headers: call.headers,
            body: call.body,
          })),
          response: lastResponse === undefined && calls.length > 0 ? "(undefined — 204/empty body)" : lastResponse,
          error: lastError,
        },
        Boolean(lastError),
      );
    };

    const makeFetch = (script) => {
      let step = 0;
      const plan = SCRIPTS[script];
      return async (input, init) => {
        const index = calls.length + 1;
        const record = { input, method: init.method, headers: { ...init.headers }, body: init.body };
        calls.push(record);
        if (script === "network") {
          log(`fake fetch #${index}: ${init.method} ${input} → throws TypeError("Failed to fetch")`);
          throw new TypeError("Failed to fetch");
        }
        if (script === "timeout") {
          log(`fake fetch #${index}: ${init.method} ${input} → hangs until aborted`);
          return await new Promise((_resolve, reject) => {
            const signal = init.signal;
            if (!signal) return;
            const abort = () => {
              const error = new Error("aborted");
              error.name = "AbortError";
              reject(error);
            };
            if (signal.aborted) abort();
            else signal.addEventListener("abort", abort, { once: true });
          });
        }
        const stepDef = plan.steps[Math.min(step, plan.steps.length - 1)];
        step += 1;
        log(
          `fake fetch #${index}: ${init.method} ${input} → ${stepDef.status} ${stepDef.statusText} (${stepDef.contentType || "no content-type"})`,
        );
        return {
          ok: stepDef.status >= 200 && stepDef.status < 300,
          status: stepDef.status,
          statusText: stepDef.statusText,
          headers: {
            get(name) {
              return name.toLowerCase() === "content-type" ? stepDef.contentType : null;
            },
          },
          text: async () => stepDef.body,
        };
      };
    };

    const run = async () => {
      if (running) return;
      running = true;
      runBtn.disabled = true;
      calls = [];
      lastResponse = null;
      lastError = null;
      const script = els.script.value;
      const method = els.method.value;
      const timeoutInput = Number(els.timeout.value);
      const effectiveTimeout = script === "timeout" && !(timeoutInput > 0) ? 120 : timeoutInput;
      const retries = Number(els.retries.value);
      const retryDelayMs = Number(els.delay.value);
      const query = parseQuery();
      const headers = parseHeaders();
      const body = parseBody();
      lastRequest = {
        script,
        method,
        baseUrl: els.base.value,
        path: els.path.value,
        query,
        headers,
        body: method === "POST" ? body : undefined,
        retries,
        retryDelayMs,
        timeoutMs: effectiveTimeout,
      };
      statusEl.textContent = "running…";
      statusEl.className = "site-pill site-pill-warn";
      refresh();
      try {
        const clientOptions = {
          baseUrl: els.base.value,
          fetchImpl: makeFetch(script),
          retries,
          retryDelayMs,
        };
        const requestOptions = { query, headers, retries };
        // timeoutMs must be a positive number when present; 0 means "no timeout",
        // so omit the option instead of passing 0.
        if (effectiveTimeout > 0) {
          clientOptions.timeoutMs = effectiveTimeout;
          requestOptions.timeoutMs = effectiveTimeout;
        }
        const client = createClient(clientOptions);
        if (method === "POST") {
          lastResponse = await client.post(els.path.value, body, requestOptions);
        } else {
          lastResponse = await client.get(els.path.value, requestOptions);
        }
        statusEl.textContent = `ok · ${calls.length} call${calls.length === 1 ? "" : "s"}`;
        statusEl.className = "site-pill site-pill-ok";
        log(`resolved after ${calls.length} fetch call${calls.length === 1 ? "" : "s"}`);
      } catch (error) {
        lastError = { name: error.name, message: error.message };
        if (error instanceof HttpError) {
          lastError.status = error.status;
          lastError.statusText = error.statusText;
          lastError.body = error.body;
        }
        statusEl.textContent = `${error.name}`;
        statusEl.className = "site-pill site-pill-danger";
        log(`rejected with ${error.name}: ${error.message}`, "error");
      } finally {
        running = false;
        runBtn.disabled = false;
        refresh();
      }
    };

    runBtn.addEventListener("click", () => {
      run();
    });
    for (const input of [els.base, els.path, els.query, els.headers, els.method, els.script, els.body, els.retries, els.delay, els.timeout]) {
      input.addEventListener("input", refresh);
      input.addEventListener("change", refresh);
    }

    log("fake fetchImpl is injected — no network requests leave this page", "muted");
    log('try script "500 then 200" with GET vs POST, or "timeout" and "200 invalid JSON"', "muted");
    void esc;
    refresh();
  },
};

export default demo;
