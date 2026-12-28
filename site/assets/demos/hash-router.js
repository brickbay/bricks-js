const demo = {
  name: "hash-router",
  title: "Hash router",
  family: "network-browser",
  packageName: "@brickbay/bricks-js-hash-router",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Single-page browser apps that need dependency-free hash routing with parameter, wildcard, and query parsing.",
  description:
    "Pure hash parsing and path matching helpers plus a small hash router with an injectable window: :param segments, a trailing * wildcard, query parsing, navigate with replaceState, and subscriptions.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "non-string hash, path, pattern, or listener throws TypeError",
    "malformed patterns (bad parameter, duplicate parameter, non-final wildcard) throw SyntaxError",
    "missing window throws Error; a window missing HashWindow members throws TypeError",
    "subscriber exceptions propagate out of notification",
  ],
  exports: ["parseHash", "matchPath", "matchRoutes", "createHashRouter"],
  api: [
    {
      name: "createHashRouter",
      kind: "function",
      signature: "createHashRouter(options?: HashRouterOptions): HashRouter",
      description:
        "Listens to hashchange on the injected (or global) window; navigate(path) sets location.hash while navigate(path, { replace: true }) calls history.replaceState and notifies directly.",
    },
    {
      name: "HashRouter",
      kind: "interface",
      signature:
        "current(): string\nmatch(path?: string): RouteMatch | null\nnavigate(path: string, options?: { replace?: boolean }): void\nsubscribe(listener: RouterListener): () => void\ndestroy(): void",
      description:
        "match with no argument matches the current hash; subscribe returns an idempotent unsubscribe; destroy removes the hashchange listener and clears subscribers.",
    },
    {
      name: "HashRouterOptions",
      kind: "interface",
      signature: "interface HashRouterOptions { routes?: RouteDefinition[]; window?: HashWindow | null }",
      description: "routes default to []; window defaults to globalThis.window and must implement HashWindow.",
    },
    {
      name: "RouteDefinition",
      kind: "interface",
      signature: "interface RouteDefinition { path: string; name?: string }",
      description: "Route pattern with an optional name used in RouteMatch.",
    },
    {
      name: "RouteMatch",
      kind: "interface",
      signature:
        "interface RouteMatch { path: string; name?: string; pattern: string; params: Record<string, string>; query: Record<string, string> }",
      description: "Match returned by the router and matchRoutes.",
    },
    {
      name: "parseHash",
      kind: "function",
      signature: "parseHash(hash: string): ParsedHash",
      description:
        "Strips #, normalizes leading/trailing slashes, collapses //, and parses the query with URLSearchParams.",
    },
    {
      name: "ParsedHash",
      kind: "interface",
      signature: "interface ParsedHash { path: string; query: Record<string, string> }",
      description: "Result of parseHash.",
    },
    {
      name: "matchPath",
      kind: "function",
      signature: "matchPath(pattern: string, path: string): Record<string, string> | null",
      description:
        "Matches literal segments, :param (URI-decoded), and a trailing * wildcard stored under params[\"*\"]. Throws SyntaxError for malformed patterns and TypeError when pattern/path do not start with /.",
    },
    {
      name: "matchRoutes",
      kind: "function",
      signature: "matchRoutes(routes: RouteDefinition[], path: string): RouteMatch | null",
      description: "Matches a path or hash (optionally with ?query) against routes and returns the first match with params and query.",
    },
    {
      name: "HashWindow",
      kind: "interface",
      signature:
        "interface HashWindow {\n  location: { hash: string }\n  history: { replaceState(data: unknown, unused: string, url?: string | URL | null): void }\n  addEventListener(type: \"hashchange\", listener: () => void): void\n  removeEventListener(type: \"hashchange\", listener: () => void): void\n}",
      description: "Minimal window shape accepted by createHashRouter; the demo injects a fake window.",
    },
    {
      name: "RouterListener",
      kind: "type",
      signature: "type RouterListener = (match: RouteMatch | null, path: string) => void",
      description: "Listener called with the current match (or null) and parsed path.",
    },
  ],
  examples: [
    {
      title: "Route with params, wildcard, and query",
      language: "ts",
      code: `import { createHashRouter, matchPath, parseHash } from "@brickbay/bricks-js-hash-router";

const router = createHashRouter({
  routes: [
    { path: "/", name: "home" },
    { path: "/users", name: "users" },
    { path: "/users/:id", name: "user" },
    { path: "/files/*", name: "files" },
  ],
});

const stop = router.subscribe((match, path) => render(match, path));
router.navigate("/users/42?tab=profile");
router.navigate("/users", { replace: true });
stop();
router.destroy();`,
    },
    {
      title: "Pure parsing and matching helpers",
      language: "ts",
      code: `import { matchPath, matchRoutes, parseHash } from "@brickbay/bricks-js-hash-router";

parseHash("#/users/42?tab=profile");
// { path: "/users/42", query: { tab: "profile" } }

matchPath("/users/:id", "/users/42"); // { id: "42" }
matchPath("/files/*", "/files/a/b.txt"); // { "*": "a/b.txt" }
matchPath("/users", "/users/42"); // null

matchRoutes([{ path: "/colors/:name", name: "color" }], "#/colors/teal?shade=dark");
// { path: "/colors/teal", name: "color", pattern: "/colors/:name", params: { name: "teal" }, query: { shade: "dark" } }`,
    },
  ],
  mount(root, { module }) {
    const { createHashRouter, parseHash, matchPath, matchRoutes } = module;
    const routes = [
      { path: "/", name: "home" },
      { path: "/users", name: "users" },
      { path: "/users/:id", name: "user" },
      { path: "/files/*", name: "files" },
    ];
    let router = null;
    let offSub = null;
    const hashListeners = new Set();
    let hash = "#/";
    let lastSubscriberCall = null;

    root.innerHTML = `
      <div class="site-controls" style="padding:0;">
        <div class="site-control site-control-wide">
          <label class="site-control-label" for="hr-path">path or hash (for navigate / match preview)</label>
          <input class="site-input" id="hr-path" data-path value="/users/42?tab=profile" autocomplete="off" spellcheck="false">
        </div>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn site-btn-primary" data-action="navigate">navigate(path)</button>
        <button type="button" class="site-btn" data-action="replace">navigate(path, { replace: true })</button>
      </div>
      <div class="site-action-row">
        <span class="site-demo-label" style="margin:0;">Presets:</span>
        <button type="button" class="site-btn" data-preset="/">/</button>
        <button type="button" class="site-btn" data-preset="/users">/users</button>
        <button type="button" class="site-btn" data-preset="/users/7?tab=billing">/users/7?tab=billing</button>
        <button type="button" class="site-btn" data-preset="/files/a/b.txt">/files/a/b.txt</button>
        <button type="button" class="site-btn" data-preset="/unknown">/unknown</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Router state (fake window)</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Subscriber / hashchange log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const pathEl = root.querySelector("[data-path]");
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");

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

    const fakeWindow = {
      get location() {
        return {
          get hash() {
            return hash;
          },
          set hash(value) {
            hash = String(value);
            log(`location.hash = ${JSON.stringify(hash)} → hashchange`);
            for (const listener of Array.from(hashListeners)) listener();
          },
        };
      },
      history: {
        replaceState(_data, _unused, url) {
          if (typeof url === "string") {
            const index = url.indexOf("#");
            hash = index >= 0 ? url.slice(index) : url;
            log(`history.replaceState → ${JSON.stringify(hash)} (no hashchange)`);
          }
        },
      },
      addEventListener(type, listener) {
        if (type === "hashchange") hashListeners.add(listener);
      },
      removeEventListener(type, listener) {
        if (type === "hashchange") hashListeners.delete(listener);
      },
    };

    const preview = () => {
      const input = pathEl.value;
      let parsed = null;
      let match = null;
      let matchError = null;
      try {
        parsed = parseHash(input);
        match = matchRoutes(routes, input);
      } catch (error) {
        matchError = `${error.name}: ${error.message}`;
      }
      return { input, parsed, match, matchError };
    };

    const refresh = () => {
      show({
        windowHash: fakeWindow.location.hash,
        current: router ? router.current() : null,
        match: router ? router.match() : null,
        preview: preview(),
        matchPath: {
          "/users/:id vs /users/42": matchPath("/users/:id", "/users/42"),
          "/files/* vs /files/a/b.txt": matchPath("/files/*", "/files/a/b.txt"),
          "/users vs /users/42": matchPath("/users", "/users/42"),
        },
        subscribed: offSub !== null,
        hashListeners: hashListeners.size,
        lastSubscriberCall,
      });
    };

    const attempt = (fn) => {
      try {
        fn();
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    };

    const doNavigate = (value, replace) => {
      attempt(() => {
        if (replace) {
          router.navigate(value, { replace: true });
          log(`navigate(${JSON.stringify(value)}, { replace: true })`);
        } else {
          router.navigate(value);
          log(`navigate(${JSON.stringify(value)})`);
        }
      });
    };

    root.querySelector('[data-action="navigate"]').addEventListener("click", () =>
      doNavigate(pathEl.value, false),
    );
    root.querySelector('[data-action="replace"]').addEventListener("click", () =>
      doNavigate(pathEl.value, true),
    );
    for (const button of root.querySelectorAll("[data-preset]")) {
      button.addEventListener("click", () => {
        pathEl.value = button.dataset.preset;
        doNavigate(button.dataset.preset, false);
      });
    }
    pathEl.addEventListener("input", refresh);

    try {
      router = createHashRouter({ routes, window: fakeWindow });
      offSub = router.subscribe((match, path) => {
        lastSubscriberCall = { path, name: match ? match.name ?? null : null };
        log(`subscriber: path=${JSON.stringify(path)}, match=${match ? match.name ?? "(unnamed)" : "null"}`);
        log(`  params=${JSON.stringify(match ? match.params : {})}, query=${JSON.stringify(match ? match.query : {})}`);
        refresh();
      });
      log("router ready — fake window starts at #/", "muted");
      log("navigate(path) sets location.hash (hashchange); replace uses history.replaceState + direct notify", "muted");
      refresh();
    } catch (error) {
      show(`${error.name}: ${error.message}`, true);
      log(`${error.name}: ${error.message}`, "error");
    }

    return () => {
      if (offSub) offSub();
      if (router) router.destroy();
    };
  },
};

export default demo;
