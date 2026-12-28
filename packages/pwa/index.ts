export interface ServiceWorkerContainerLike {
  register(scriptURL: string | URL, options?: RegistrationOptions): Promise<ServiceWorkerRegistration>;
}

export interface PwaNavigatorLike {
  serviceWorker?: ServiceWorkerContainerLike | null;
  standalone?: boolean;
}

export interface RegisterServiceWorkerOptions {
  navigator?: PwaNavigatorLike | null;
  scope?: string;
  type?: "classic" | "module";
  updateViaCache?: "imports" | "all" | "none";
}

export async function registerServiceWorker(
  url: string,
  options: RegisterServiceWorkerOptions = {},
): Promise<ServiceWorkerRegistration | null> {
  if (typeof url !== "string" || url.trim() === "") {
    throw new TypeError("pwa: service worker URL must be a non-empty string");
  }
  if (options.scope !== undefined && (typeof options.scope !== "string" || options.scope.trim() === "")) {
    throw new TypeError("pwa: scope must be a non-empty string");
  }
  if (options.type !== undefined && options.type !== "classic" && options.type !== "module") {
    throw new RangeError('pwa: type must be "classic" or "module"');
  }
  if (options.updateViaCache !== undefined && !["imports", "all", "none"].includes(options.updateViaCache)) {
    throw new RangeError('pwa: updateViaCache must be "imports", "all", or "none"');
  }

  const navigatorLike =
    options.navigator === undefined
      ? (globalThis.navigator as unknown as PwaNavigatorLike | undefined)
      : options.navigator;
  if (!navigatorLike?.serviceWorker || typeof navigatorLike.serviceWorker.register !== "function") {
    return null;
  }

  const registrationOptions: RegistrationOptions = {};
  if (options.scope !== undefined) registrationOptions.scope = options.scope;
  if (options.type !== undefined) registrationOptions.type = options.type;
  if (options.updateViaCache !== undefined) registrationOptions.updateViaCache = options.updateViaCache;
  return navigatorLike.serviceWorker.register(url, registrationOptions);
}

export interface BeforeInstallPromptEventLike extends Event {
  prompt(): Promise<void>;
  userChoice?: Promise<{ outcome: "accepted" | "dismissed"; platform?: string }>;
}

export interface InstallPromptOptions {
  window?: EventTarget | null;
}

export type InstallPromptOutcome = "accepted" | "dismissed" | "unavailable";

export interface InstallPromptController {
  canInstall(): boolean;
  prompt(): Promise<InstallPromptOutcome>;
  dispose(): void;
}

export function createInstallPrompt(options: InstallPromptOptions = {}): InstallPromptController {
  const target =
    options.window === undefined
      ? (globalThis.window as unknown as EventTarget | undefined)
      : options.window;
  if (!target) {
    throw new Error("pwa: window is not available");
  }
  if (typeof target.addEventListener !== "function" || typeof target.removeEventListener !== "function") {
    throw new TypeError("pwa: window must implement EventTarget");
  }

  let deferred: BeforeInstallPromptEventLike | null = null;

  const onBeforeInstallPrompt = (event: Event): void => {
    const promptEvent = event as BeforeInstallPromptEventLike;
    if (typeof promptEvent.prompt !== "function") return;
    event.preventDefault?.();
    deferred = promptEvent;
  };

  target.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);

  return {
    canInstall(): boolean {
      return deferred !== null;
    },

    async prompt(): Promise<InstallPromptOutcome> {
      if (!deferred) return "unavailable";
      const current = deferred;
      deferred = null;
      await current.prompt();
      if (!current.userChoice) return "dismissed";
      const choice = await current.userChoice;
      return choice.outcome === "accepted" ? "accepted" : "dismissed";
    },

    dispose(): void {
      deferred = null;
      target.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    },
  };
}

export interface StandaloneWindowLike {
  matchMedia?(query: string): { matches: boolean };
  navigator?: PwaNavigatorLike;
}

export function isStandalone(win?: StandaloneWindowLike | null): boolean {
  const target = win === undefined ? (globalThis.window as unknown as StandaloneWindowLike | undefined) : win;
  if (!target) return false;
  try {
    if (typeof target.matchMedia === "function" && target.matchMedia("(display-mode: standalone)").matches) {
      return true;
    }
  } catch {
    // Fall through to the iOS navigator flag.
  }
  return target.navigator?.standalone === true;
}
