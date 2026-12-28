import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import {
  createClient,
  HttpError,
  type FetchClientOptions,
  type FetchImpl,
  type FetchRequestInit,
  type FetchResponseLike,
} from "./index.ts";

function fakeResponse(status: number, body: unknown, headers: Record<string, string> = {}): FetchResponseLike {
  const allHeaders: Record<string, string> = { ...headers };
  if (body !== undefined && body !== "" && !Object.hasOwn(allHeaders, "content-type")) {
    allHeaders["content-type"] = typeof body === "string" ? "text/plain" : "application/json";
  }
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: "",
    headers: {
      get(name: string) {
        return allHeaders[name.toLowerCase()] ?? null;
      },
    },
    text: async () => {
      if (body === undefined) return "";
      return typeof body === "string" ? body : JSON.stringify(body);
    },
  };
}

function recordingFetch(responses: Array<FetchResponseLike | Error>): { impl: FetchImpl; calls: Array<{ url: string; init: FetchRequestInit }> } {
  const calls: Array<{ url: string; init: FetchRequestInit }> = [];
  let index = 0;
  return {
    calls,
    impl: (url, init) => {
      calls.push({ url, init });
      const next = responses[index];
      index += 1;
      if (!next) return Promise.reject(new Error("no fake response configured"));
      if (next instanceof Error) return Promise.reject(next);
      return Promise.resolve(next);
    },
  };
}

test("joins base url, path, and query while skipping empty query values", async () => {
  const { impl, calls } = recordingFetch([fakeResponse(200, { ok: true })]);
  const client = createClient({ baseUrl: "https://api.example.com/", fetchImpl: impl });
  const result = await client.get<{ ok: boolean }>("/users/42", {
    query: { page: 2, active: true, missing: undefined, empty: null },
  });
  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.url, "https://api.example.com/users/42?page=2&active=true");
  assert.equal(calls[0]?.init.method, "GET");
});

test("serializes JSON bodies and merges headers without overriding content-type", async () => {
  const { impl, calls } = recordingFetch([fakeResponse(200, { id: 1 })]);
  const client = createClient({ fetchImpl: impl, headers: { authorization: "Bearer token" } });
  await client.post("/items", { name: "Bolt" }, { headers: { "X-Trace": "t1" } });
  assert.equal(calls[0]?.init.method, "POST");
  assert.equal(calls[0]?.init.body, '{"name":"Bolt"}');
  assert.deepEqual(calls[0]?.init.headers, {
    authorization: "Bearer token",
    "x-trace": "t1",
    "content-type": "application/json",
  });
});

test("passes string bodies through untouched", async () => {
  const { impl, calls } = recordingFetch([fakeResponse(200, "created")]);
  const client = createClient({ fetchImpl: impl });
  const body = await client.post<string>("/echo", "raw text");
  assert.equal(body, "created");
  assert.equal(calls[0]?.init.body, "raw text");
  assert.equal((calls[0]?.init.headers ?? {})["content-type"], undefined);
});

test("parses JSON, plain text, and empty responses", async () => {
  const { impl } = recordingFetch([
    fakeResponse(200, { a: 1 }, { "content-type": "application/json" }),
    fakeResponse(200, "plain"),
    fakeResponse(204, undefined),
  ]);
  const client = createClient({ fetchImpl: impl });
  assert.deepEqual(await client.get("/json"), { a: 1 });
  assert.equal(await client.get("/text"), "plain");
  assert.equal(await client.get("/empty"), undefined);
});

test("throws HttpError with parsed body for non-ok responses", async () => {
  const { impl } = recordingFetch([fakeResponse(404, { message: "not found" })]);
  const client = createClient({ fetchImpl: impl });
  await assert.rejects(
    client.get("/missing"),
    (error: unknown) => {
      assert.ok(error instanceof HttpError);
      assert.equal(error.status, 404);
      assert.deepEqual(error.body, { message: "not found" });
      assert.match(error.message, /HTTP 404/);
      return true;
    },
  );
});

test("retries idempotent requests on 5xx and network errors but not 4xx", async () => {
  const { impl, calls } = recordingFetch([
    fakeResponse(500, undefined),
    new Error("network down"),
    fakeResponse(200, { ok: true }),
    fakeResponse(404, undefined),
    fakeResponse(200, { ok: true }),
  ]);
  const client = createClient({ fetchImpl: impl, retries: 2, retryDelayMs: 0 });
  assert.deepEqual(await client.get("/flaky"), { ok: true });
  assert.equal(calls.length, 3);
  await assert.rejects(client.get("/missing"), (error: unknown) => error instanceof HttpError);
  assert.equal(calls.length, 4);
});

test("does not retry POST by default", async () => {
  const { impl, calls } = recordingFetch([fakeResponse(500, undefined), fakeResponse(200, { ok: true })]);
  const client = createClient({ fetchImpl: impl, retries: 2, retryDelayMs: 0 });
  await assert.rejects(client.post("/items", { x: 1 }), (error: unknown) => error instanceof HttpError);
  assert.equal(calls.length, 1);
});

test("maps timeouts and external aborts to typed errors", async () => {
  const hangingFetch: FetchImpl = (_url, init) =>
    new Promise((_, reject) => {
      init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    });
  const client = createClient({ fetchImpl: hangingFetch, timeoutMs: 10 });
  await assert.rejects(
    client.get("/slow"),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.equal(error.name, "TimeoutError");
      return true;
    },
  );

  const external = new AbortController();
  external.abort();
  const eager = createClient({ fetchImpl: hangingFetch });
  await assert.rejects(
    eager.get("/abort", { signal: external.signal }),
    (error: unknown) => error instanceof Error && error.name === "AbortError",
  );
});

test("rejects misconfiguration and non-serializable bodies without calling fetch", async () => {
  assert.throws(() => createClient({ fetchImpl: null }), /no fetch implementation/);
  assert.throws(() => createClient(cast<FetchClientOptions>({ baseUrl: "" })), TypeError);
  assert.throws(() => createClient({ timeoutMs: 0 }), RangeError);
  assert.throws(() => createClient({ retries: -1 }), RangeError);

  const { impl, calls } = recordingFetch([]);
  const client = createClient({ fetchImpl: impl });
  await assert.rejects(() => client.get(""), TypeError);
  await assert.rejects(() => client.get("/x", { timeoutMs: 0 }), RangeError);
  const circular: Record<string, unknown> = {};
  circular.self = circular;
  await assert.rejects(() => client.post("/x", circular), TypeError);
  assert.equal(calls.length, 0);
});

test("strict JSON parsing throws SyntaxError on malformed success bodies", async () => {
  const { impl } = recordingFetch([fakeResponse(200, "{bad json", { "content-type": "application/json" })]);
  const client = createClient({ fetchImpl: impl });
  await assert.rejects(client.get("/bad"), SyntaxError);
});
