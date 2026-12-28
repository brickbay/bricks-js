const demo = {
  name: "theme",
  title: "Theme",
  family: "platform",
  packageName: "@brickbay/bricks-js-theme",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Web apps that need a light/dark/system theme preference applied to the root element (for example bricks-ui data-bb-theme tokens) with persistence and OS preference tracking.",
  description:
    "A light/dark/system theme controller that applies data-bb-theme to a root element (removed for system), follows prefers-color-scheme via matchMedia, persists the preference in storage, and notifies subscribers.",
  capabilities: {
    offline: true,
    network: false,
    durable: true,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "non-object options, empty storageKey, invalid storage, or non-function matchMedia throws TypeError",
    "missing root element throws Error",
    "unknown preference throws RangeError and non-function subscriber throws TypeError",
    "storage read or write errors are ignored and the theme still applies in memory",
  ],
  exports: ["createTheme"],
  api: [
    {
      name: "createTheme",
      kind: "function",
      signature: "createTheme(options?: ThemeOptions): ThemeController",
      description:
        "All collaborators are injectable; defaults are document.documentElement, localStorage, and globalThis.matchMedia. Applies data-bb-theme immediately and reads any stored preference.",
    },
    {
      name: "ThemeController",
      kind: "interface",
      signature:
        "get(): ThemeState\nset(preference: ThemePreference): void\ntoggle(): void\nsubscribe(listener: (state: ThemeState) => void): () => void\ndestroy(): void",
      description:
        "set applies the attribute (removed for system), stores the preference best-effort, and notifies; toggle flips the resolved theme; destroy removes the media listener and clears subscribers.",
    },
    {
      name: "ThemeState",
      kind: "interface",
      signature: "interface ThemeState { preference: ThemePreference; resolved: ResolvedTheme }",
      description: "preference is light, dark, or system; resolved is the effective light or dark mode.",
    },
    {
      name: "ThemePreference",
      kind: "type",
      signature: 'type ThemePreference = "light" | "dark" | "system"',
      description: "Preference accepted by set() and stored under storageKey (default bb-theme).",
    },
    {
      name: "ResolvedTheme",
      kind: "type",
      signature: 'type ResolvedTheme = "light" | "dark"',
      description: "Effective theme after resolving system against matchMedia.",
    },
    {
      name: "ThemeOptions",
      kind: "interface",
      signature:
        "interface ThemeOptions { storageKey?: string; storage?: ThemeStorageLike | null; root?: ThemeRootLike | null; matchMedia?: ((query: string) => MediaQueryListLike) | null }",
      description: "Injectable collaborators; pass null to disable storage or matchMedia.",
    },
    {
      name: "ThemeStorageLike",
      kind: "interface",
      signature: "interface ThemeStorageLike { getItem(key: string): string | null; setItem(key: string, value: string): void }",
      description: "Storage shape used to persist the preference; read/write errors are ignored.",
    },
    {
      name: "ThemeRootLike",
      kind: "interface",
      signature: "interface ThemeRootLike { setAttribute(name: string, value: string): void; removeAttribute(name: string): void; getAttribute(name: string): string | null }",
      description: "Root element shape that receives data-bb-theme.",
    },
    {
      name: "MediaQueryListLike",
      kind: "interface",
      signature:
        "interface MediaQueryListLike { matches: boolean; addEventListener?(type: \"change\", listener: (event: { matches: boolean }) => void): void; removeEventListener?(...): void; addListener?(...): void; removeListener?(...): void }",
      description: "Minimal MediaQueryList shape; supports both addEventListener and legacy addListener.",
    },
  ],
  examples: [
    {
      title: "Apply the preference to document.documentElement",
      language: "ts",
      code: `import { createTheme } from "@brickbay/bricks-js-theme";

const theme = createTheme(); // document.documentElement, localStorage, matchMedia
theme.set("dark");           // <html data-bb-theme="dark">, stored under "bb-theme"
theme.set("system");         // attribute removed; CSS light-dark() follows the OS
theme.toggle();              // resolves dark -> light, anything else -> dark
theme.subscribe(({ preference, resolved }) => renderIcon(preference, resolved));
theme.destroy();`,
    },
    {
      title: "Inject root, storage, and matchMedia for a scoped preview",
      language: "ts",
      code: `import { createTheme } from "@brickbay/bricks-js-theme";

const media = { matches: false };
const theme = createTheme({
  root: previewElement,
  storage: window.localStorage,
  matchMedia: () => media,
});

theme.set("system"); // data-bb-theme removed from previewElement
theme.get();         // { preference: "system", resolved: "light" }`,
    },
  ],
  mount(root, { module }) {
    const { createTheme } = module;
    let theme = null;
    let off = null;

    root.innerHTML = `
      <div class="site-demo-stage">
        <div class="site-theme-preview" data-theme-root>
          <p class="site-demo-label">Themed root element</p>
          <p style="margin:0 0 10px;font-size:15px;font-weight:650;">createTheme() writes <code>data-bb-theme</code> here.</p>
          <div class="site-theme-preview-swatch"><span>Sample surface</span></div>
        </div>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn site-btn-primary" data-set="light">set("light")</button>
        <button type="button" class="site-btn site-btn-primary" data-set="dark">set("dark")</button>
        <button type="button" class="site-btn" data-set="system">set("system")</button>
        <button type="button" class="site-btn" data-action="toggle">toggle()</button>
        <button type="button" class="site-btn" data-action="os">simulate OS prefers-color-scheme change</button>
        <button type="button" class="site-btn" data-action="recreate">destroy + recreate (reads storage)</button>
        <button type="button" class="site-btn site-btn-danger" data-action="invalid">set("sepia") → error</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">Theme state</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">State log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const preview = root.querySelector("[data-theme-root]");
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const mediaListeners = new Set();
    const media = {
      matches: false,
      addEventListener(type, listener) {
        if (type === "change") mediaListeners.add(listener);
      },
      removeEventListener(type, listener) {
        if (type === "change") mediaListeners.delete(listener);
      },
    };
    const storage = {
      data: {},
      getItem(key) {
        return Object.prototype.hasOwnProperty.call(this.data, key) ? this.data[key] : null;
      },
      setItem(key, value) {
        this.data[key] = value;
      },
    };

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
    const refresh = () => {
      if (!theme) return;
      const state = theme.get();
      preview.dataset.resolved = state.resolved;
      show({
        state,
        rootAttribute: preview.getAttribute("data-bb-theme"),
        storedValue: storage.getItem("demo-theme"),
        osPrefersDark: media.matches,
        mediaListeners: mediaListeners.size,
      });
    };

    const build = () => {
      if (theme) theme.destroy();
      theme = createTheme({
        root: preview,
        storage,
        storageKey: "demo-theme",
        matchMedia: (query) => media,
      });
      off = theme.subscribe((state) => {
        log(`subscriber: preference=${state.preference}, resolved=${state.resolved}`);
        refresh();
      });
      log(
        `created — stored=${JSON.stringify(storage.getItem("demo-theme"))}, attribute=${JSON.stringify(preview.getAttribute("data-bb-theme"))}`,
        "muted",
      );
      refresh();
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

    for (const button of root.querySelectorAll("[data-set]")) {
      button.addEventListener("click", () =>
        attempt(() => {
          theme.set(button.dataset.set);
          log(`set("${button.dataset.set}")`);
        }),
      );
    }
    root.querySelector('[data-action="toggle"]').addEventListener("click", () =>
      attempt(() => {
        theme.toggle();
        log("toggle()");
      }),
    );
    root.querySelector('[data-action="os"]').addEventListener("click", () =>
      attempt(() => {
        media.matches = !media.matches;
        log(`OS prefers-color-scheme: dark = ${media.matches} (firing change)`);
        for (const listener of Array.from(mediaListeners)) listener({ matches: media.matches });
      }),
    );
    root.querySelector('[data-action="recreate"]').addEventListener("click", () =>
      attempt(() => {
        if (off) off();
        log("destroy() + createTheme() again — stored preference is read back", "muted");
        build();
      }),
    );
    root.querySelector('[data-action="invalid"]').addEventListener("click", () =>
      attempt(() => {
        theme.set("sepia");
      }),
    );

    try {
      build();
    } catch (error) {
      show(`${error.name}: ${error.message}`, true);
      log(`${error.name}: ${error.message}`, "error");
    }
    log("system mode removes data-bb-theme; OS changes only notify when the resolved theme changes", "muted");
    return () => {
      if (off) off();
      if (theme) theme.destroy();
    };
  },
};

export default demo;
