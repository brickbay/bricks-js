import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import {
  createInstallPrompt,
  isStandalone,
  registerServiceWorker,
  type BeforeInstallPromptEventLike,
  type PwaNavigatorLike,
  type RegisterServiceWorkerOptions,
  type StandaloneWindowLike,
} from "./index.ts";

test("registerServiceWorker passes options and returns null without support", async () => {
  const calls: Array<{ url: string | URL; options?: RegistrationOptions }> = [];
  const registration = { scope: "/" } as unknown as ServiceWorkerRegistration;
  const navigatorLike: PwaNavigatorLike = {
    serviceWorker: {
      register(url, options) {
        calls.push({ url, options });
        return Promise.resolve(registration);
      },
    },
  };

  const result = await registerServiceWorker("/sw.js", {
    navigator: navigatorLike,
    scope: "/app/",
    type: "module",
    updateViaCache: "none",
  });
  assert.equal(result, registration);
  assert.deepEqual(calls, [{ url: "/sw.js", options: { scope: "/app/", type: "module", updateViaCache: "none" } }]);

  assert.equal(await registerServiceWorker("/sw.js", { navigator: {} }), null);
  assert.equal(await registerServiceWorker("/sw.js", { navigator: null }), null);
});

test("registerServiceWorker rejects invalid input", async () => {
  await assert.rejects(() => registerServiceWorker(""), TypeError);
  await assert.rejects(() => registerServiceWorker("   "), TypeError);
  await assert.rejects(() => registerServiceWorker(cast<string>(1)), TypeError);
  await assert.rejects(() => registerServiceWorker("/sw.js", { scope: "" }), TypeError);
  await assert.rejects(() => registerServiceWorker("/sw.js", cast<RegisterServiceWorkerOptions>({ type: "esm" })), RangeError);
  await assert.rejects(
    () => registerServiceWorker("/sw.js", cast<RegisterServiceWorkerOptions>({ updateViaCache: "never" })),
    RangeError,
  );
});

function fakeWindow() {
  const listeners = new Map<string, Set<(event: Event) => void>>();
  return {
    addEventListener(type: string, listener: (event: Event) => void) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener(type: string, listener: (event: Event) => void) {
      listeners.get(type)?.delete(listener);
    },
    dispatch(type: string, event: Event) {
      for (const listener of Array.from(listeners.get(type) ?? [])) {
        listener(event);
      }
    },
    count(type: string) {
      return listeners.get(type)?.size ?? 0;
    },
  };
}

function promptEvent(outcome: "accepted" | "dismissed", options: { reject?: boolean } = {}) {
  let prompted = 0;
  let prevented = 0;
  const event = {
    prompt() {
      prompted += 1;
      return Promise.resolve();
    },
    userChoice: options.reject
      ? Promise.reject(new Error("prompt failed"))
      : Promise.resolve({ outcome, platform: "web" }),
    preventDefault() {
      prevented += 1;
    },
  };
  return {
    event: event as unknown as BeforeInstallPromptEventLike,
    prompted: () => prompted,
    prevented: () => prevented,
  };
}

test("createInstallPrompt captures deferred prompts and reports outcomes", async () => {
  const win = fakeWindow();
  const controller = createInstallPrompt({ window: win as unknown as EventTarget });
  assert.equal(controller.canInstall(), false);
  assert.equal(await controller.prompt(), "unavailable");

  const accepted = promptEvent("accepted");
  win.dispatch("beforeinstallprompt", accepted.event as unknown as Event);
  assert.equal(accepted.prevented(), 1);
  assert.equal(controller.canInstall(), true);
  assert.equal(await controller.prompt(), "accepted");
  assert.equal(accepted.prompted(), 1);
  assert.equal(controller.canInstall(), false);
  assert.equal(await controller.prompt(), "unavailable");

  win.dispatch("beforeinstallprompt", promptEvent("dismissed").event as unknown as Event);
  assert.equal(await controller.prompt(), "dismissed");

  controller.dispose();
  assert.equal(win.count("beforeinstallprompt"), 0);
  win.dispatch("beforeinstallprompt", promptEvent("accepted").event as unknown as Event);
  assert.equal(controller.canInstall(), false);
});

test("install prompt rejections propagate and unusable windows are rejected", async () => {
  const win = fakeWindow();
  const controller = createInstallPrompt({ window: win as unknown as EventTarget });
  win.dispatch("beforeinstallprompt", promptEvent("accepted", { reject: true }).event as unknown as Event);
  await assert.rejects(controller.prompt(), /prompt failed/);
  assert.equal(controller.canInstall(), false);
  controller.dispose();

  assert.throws(() => createInstallPrompt({ window: null }), /window is not available/);
  assert.throws(() => createInstallPrompt({ window: cast<EventTarget>({}) }), TypeError);
});

test("isStandalone checks display mode and the iOS navigator flag", () => {
  const mediaWindow: StandaloneWindowLike = {
    matchMedia: (query) => ({ matches: query === "(display-mode: standalone)" }),
  };
  assert.equal(isStandalone(mediaWindow), true);
  assert.equal(isStandalone({ matchMedia: () => ({ matches: false }) }), false);
  assert.equal(isStandalone({ navigator: { standalone: true } }), true);
  assert.equal(isStandalone({ navigator: { standalone: false } }), false);
  assert.equal(isStandalone({ matchMedia: () => { throw new Error("denied"); }, navigator: { standalone: true } }), true);
  assert.equal(isStandalone(null), false);
});
