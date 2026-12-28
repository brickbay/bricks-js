const demo = {
  name: "pwa",
  title: "PWA helpers",
  family: "network-browser",
  packageName: "@brickbay/bricks-js-pwa",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "Installable web apps that need service worker registration, deferred install prompts, and standalone display detection.",
  description:
    "PWA helpers with injectable navigator and window collaborators: register a service worker (or resolve null when unsupported), capture beforeinstallprompt and resolve userChoice, and detect standalone display mode or iOS navigator.standalone.",
  capabilities: {
    offline: false,
    network: true,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "invalid service worker URL or registration options reject with TypeError or RangeError",
    "createInstallPrompt without a usable window throws Error or TypeError",
    "prompt() resolves to unavailable when no prompt was captured; prompt rejections propagate",
  ],
  exports: ["registerServiceWorker", "createInstallPrompt", "isStandalone"],
  api: [
    {
      name: "registerServiceWorker",
      kind: "function",
      signature: "registerServiceWorker(url: string, options?: RegisterServiceWorkerOptions): Promise<ServiceWorkerRegistration | null>",
      description:
        "Validates url/scope/type/updateViaCache, resolves null when navigator.serviceWorker is unsupported (or navigator: null), and otherwise awaits serviceWorker.register with scope/type/updateViaCache passed through.",
    },
    {
      name: "createInstallPrompt",
      kind: "function",
      signature: "createInstallPrompt(options?: InstallPromptOptions): InstallPromptController",
      description:
        "Listens for beforeinstallprompt on the injected (or global) window, calls preventDefault, and stores the event. Throws Error when window is missing and TypeError when it is not an EventTarget.",
    },
    {
      name: "InstallPromptController",
      kind: "interface",
      signature:
        "canInstall(): boolean\nprompt(): Promise<InstallPromptOutcome>\ndispose(): void",
      description:
        "canInstall reports whether an event is deferred; prompt uses it once, resolves unavailable when nothing is deferred, and maps userChoice to accepted/dismissed; dispose removes the listener and clears the deferred event.",
    },
    {
      name: "isStandalone",
      kind: "function",
      signature: "isStandalone(win?: StandaloneWindowLike | null): boolean",
      description:
        "Returns true for matchMedia('(display-mode: standalone)').matches or iOS navigator.standalone; returns false when no window is available and falls back to the navigator flag if matchMedia throws.",
    },
    {
      name: "InstallPromptOutcome",
      kind: "type",
      signature: 'type InstallPromptOutcome = "accepted" | "dismissed" | "unavailable"',
      description: "Outcome resolved by prompt().",
    },
    {
      name: "RegisterServiceWorkerOptions",
      kind: "interface",
      signature:
        "interface RegisterServiceWorkerOptions { navigator?: PwaNavigatorLike | null; scope?: string; type?: \"classic\" | \"module\"; updateViaCache?: \"imports\" | \"all\" | \"none\" }",
      description: "Registration options; navigator is injectable for tests.",
    },
    {
      name: "PwaNavigatorLike",
      kind: "interface",
      signature: "interface PwaNavigatorLike { serviceWorker?: ServiceWorkerContainerLike | null; standalone?: boolean }",
      description: "Minimal navigator shape used by registration and standalone detection.",
    },
    {
      name: "ServiceWorkerContainerLike",
      kind: "interface",
      signature: "interface ServiceWorkerContainerLike { register(scriptURL: string | URL, options?: RegistrationOptions): Promise<ServiceWorkerRegistration> }",
      description: "Shape required on navigator.serviceWorker.",
    },
    {
      name: "InstallPromptOptions",
      kind: "interface",
      signature: "interface InstallPromptOptions { window?: EventTarget | null }",
      description: "Injected window EventTarget for the install prompt listener.",
    },
    {
      name: "BeforeInstallPromptEventLike",
      kind: "interface",
      signature:
        "interface BeforeInstallPromptEventLike extends Event { prompt(): Promise<void>; userChoice?: Promise<{ outcome: \"accepted\" | \"dismissed\"; platform?: string }> }",
      description: "Shape of the beforeinstallprompt event captured by createInstallPrompt.",
    },
    {
      name: "StandaloneWindowLike",
      kind: "interface",
      signature: "interface StandaloneWindowLike { matchMedia?(query: string): { matches: boolean }; navigator?: PwaNavigatorLike }",
      description: "Minimal window shape accepted by isStandalone.",
    },
  ],
  examples: [
    {
      title: "Register a worker and handle install prompts",
      language: "ts",
      code: `import { createInstallPrompt, isStandalone, registerServiceWorker } from "@brickbay/bricks-js-pwa";

await registerServiceWorker("/sw.js", { scope: "/", type: "module" });

const install = createInstallPrompt();
installButton.addEventListener("click", async () => {
  const outcome = await install.prompt(); // "accepted" | "dismissed" | "unavailable"
  renderOutcome(outcome);
});

if (isStandalone()) {
  document.documentElement.dataset.displayMode = "standalone";
}`,
    },
    {
      title: "Inject navigator and window in tests",
      language: "ts",
      code: `import { createInstallPrompt, isStandalone, registerServiceWorker } from "@brickbay/bricks-js-pwa";

// Unsupported environment resolves to null instead of throwing.
await registerServiceWorker("/sw.js", { navigator: null }); // null

const fakeWindow = new EventTarget();
const install = createInstallPrompt({ window: fakeWindow });
install.canInstall(); // false
await install.prompt(); // "unavailable"

isStandalone({ matchMedia: () => ({ matches: true }) }); // true
isStandalone({ navigator: { standalone: true } });       // true`,
    },
  ],
  mount(root, { module }) {
    const { registerServiceWorker, createInstallPrompt, isStandalone } = module;
    let install = null;
    let lastOutcome = null;
    let lastError = null;
    let lastRegistration = null;
    let registrationError = null;
    const windowTarget = new EventTarget();

    class BeforeInstallPromptEvent extends Event {
      constructor(outcome) {
        super("beforeinstallprompt", { cancelable: true });
        this.outcome = outcome;
        this.promptCalls = 0;
        this.userChoice = Promise.resolve({ outcome, platform: "demo" });
      }
      prompt() {
        this.promptCalls += 1;
        log(`beforeinstallprompt.prompt() called (#${this.promptCalls})`);
        return Promise.resolve();
      }
    }

    root.innerHTML = `
      <div class="site-controls" style="padding:0;">
        <div class="site-control">
          <label class="site-control-label" for="pwa-url">service worker URL</label>
          <input class="site-input" id="pwa-url" data-url value="/sw.js" autocomplete="off" spellcheck="false">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="pwa-scope">scope</label>
          <input class="site-input" id="pwa-scope" data-scope value="/" autocomplete="off" spellcheck="false">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="pwa-type">type</label>
          <select class="site-input" id="pwa-type" data-type>
            <option value="classic">classic</option>
            <option value="module">module</option>
          </select>
        </div>
        <div class="site-control">
          <label class="site-control-label" for="pwa-cache">updateViaCache</label>
          <select class="site-input" id="pwa-cache" data-cache>
            <option value="imports">imports</option>
            <option value="all">all</option>
            <option value="none">none</option>
          </select>
        </div>
        <label class="site-control site-control-check">
          <input type="checkbox" data-opt="supported" checked>
          <span class="site-control-label">navigator.serviceWorker supported</span>
        </label>
        <label class="site-control site-control-check">
          <input type="checkbox" data-opt="reject">
          <span class="site-control-label">registration rejects</span>
        </label>
        <div class="site-control">
          <label class="site-control-label" for="pwa-outcome">install prompt userChoice</label>
          <select class="site-input" id="pwa-outcome" data-outcome>
            <option value="accepted">accepted</option>
            <option value="dismissed">dismissed</option>
          </select>
        </div>
        <label class="site-control site-control-check">
          <input type="checkbox" data-opt="standalone-match">
          <span class="site-control-label">matchMedia display-mode: standalone</span>
        </label>
        <label class="site-control site-control-check">
          <input type="checkbox" data-opt="ios-standalone">
          <span class="site-control-label">navigator.standalone (iOS)</span>
        </label>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn site-btn-primary" data-action="register">registerServiceWorker(url, options)</button>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn" data-action="dispatch">dispatch beforeinstallprompt</button>
        <button type="button" class="site-btn" data-action="prompt">install.prompt()</button>
        <button type="button" class="site-btn" data-action="dispose">install.dispose()</button>
        <button type="button" class="site-btn site-btn-danger" data-action="bad-window">createInstallPrompt({ window: null })</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">PWA state</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Mock collaborator log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const els = {
      url: root.querySelector("[data-url]"),
      scope: root.querySelector("[data-scope]"),
      type: root.querySelector("[data-type]"),
      cache: root.querySelector("[data-cache]"),
      supported: root.querySelector('[data-opt="supported"]'),
      reject: root.querySelector('[data-opt="reject"]'),
      outcome: root.querySelector("[data-outcome]"),
      standaloneMatch: root.querySelector('[data-opt="standalone-match"]'),
      iosStandalone: root.querySelector('[data-opt="ios-standalone"]'),
    };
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
    const makeNavigator = () => {
      if (!els.supported.checked) return { serviceWorker: null, standalone: false };
      return {
        serviceWorker: {
          async register(scriptURL, options) {
            log(
              `mock navigator.serviceWorker.register(${JSON.stringify(String(scriptURL))}, ${JSON.stringify(options ?? {})})`,
            );
            if (els.reject.checked) throw new Error("registration failed");
            return {
              scope: options?.scope ?? "/",
              scriptURL: String(scriptURL),
              type: options?.type ?? "classic",
              updateViaCache: options?.updateViaCache ?? "imports",
              installing: null,
            };
          },
        },
      };
    };
    const standaloneWindow = () => ({
      matchMedia: (query) => ({ matches: els.standaloneMatch.checked }),
      navigator: { standalone: els.iosStandalone.checked },
    });
    const refresh = () => {
      show(
        {
          canInstall: install ? install.canInstall() : null,
          lastOutcome,
          registration: lastRegistration,
          registrationError,
          standalone: isStandalone(standaloneWindow()),
          lastError,
        },
        Boolean(registrationError || lastError),
      );
    };

    try {
      install = createInstallPrompt({ window: windowTarget });
    } catch (error) {
      lastError = `${error.name}: ${error.message}`;
      log(lastError, "error");
    }

    root.querySelector('[data-action="register"]').addEventListener("click", async () => {
      lastRegistration = null;
      registrationError = null;
      lastError = null;
      try {
        const result = await registerServiceWorker(els.url.value, {
          navigator: makeNavigator(),
          scope: els.scope.value,
          type: els.type.value,
          updateViaCache: els.cache.value,
        });
        if (result === null) {
          log("registerServiceWorker resolved null — navigator.serviceWorker unsupported");
          lastRegistration = "(null — serviceWorker unsupported)";
        } else {
          lastRegistration = {
            scope: result.scope,
            scriptURL: result.scriptURL,
            type: result.type,
            updateViaCache: result.updateViaCache,
          };
          log("registerServiceWorker resolved with a mock registration");
        }
      } catch (error) {
        registrationError = `${error.name}: ${error.message}`;
        log(`registerServiceWorker rejected: ${registrationError}`, "error");
      }
      refresh();
    });
    root.querySelector('[data-action="dispatch"]').addEventListener("click", () => {
      lastError = null;
      try {
        const outcome = els.outcome.value;
        const event = new BeforeInstallPromptEvent(outcome);
        windowTarget.dispatchEvent(event);
        log(
          `dispatched beforeinstallprompt (userChoice=${outcome}) — preventDefault called: ${event.defaultPrevented}`,
        );
      } catch (error) {
        lastError = `${error.name}: ${error.message}`;
        log(lastError, "error");
      }
      refresh();
    });
    root.querySelector('[data-action="prompt"]').addEventListener("click", async () => {
      lastError = null;
      try {
        if (!install) throw new Error("install prompt controller was not created");
        const outcome = await install.prompt();
        lastOutcome = outcome;
        log(`install.prompt() resolved "${outcome}"`);
      } catch (error) {
        lastError = `${error.name}: ${error.message}`;
        log(`install.prompt() rejected: ${lastError}`, "error");
      }
      refresh();
    });
    root.querySelector('[data-action="dispose"]').addEventListener("click", () => {
      lastError = null;
      try {
        if (!install) throw new Error("install prompt controller was not created");
        install.dispose();
        log("install.dispose() — listener removed and deferred event cleared");
      } catch (error) {
        lastError = `${error.name}: ${error.message}`;
        log(lastError, "error");
      }
      refresh();
    });
    root.querySelector('[data-action="bad-window"]').addEventListener("click", () => {
      try {
        createInstallPrompt({ window: null });
        lastError = null;
        log("createInstallPrompt({ window: null }) did not throw", "muted");
      } catch (error) {
        lastError = `${error.name}: ${error.message}`;
        log(`createInstallPrompt({ window: null }) threw ${lastError}`, "error");
      }
      refresh();
    });
    for (const checkbox of [els.standaloneMatch, els.iosStandalone]) {
      checkbox.addEventListener("change", () => {
        log(
          `isStandalone({ matchMedia: ${els.standaloneMatch.checked}, navigator.standalone: ${els.iosStandalone.checked }) -> ${isStandalone(standaloneWindow())}`,
          "muted",
        );
        refresh();
      });
    }

    log("mocks are injected — navigator, serviceWorker.register, and beforeinstallprompt window", "muted");
    log("dispatch beforeinstallprompt, then call prompt() once (accepted/dismissed) and again (unavailable)", "muted");
    refresh();
    return () => {
      if (install) install.dispose();
    };
  },
};

export default demo;
