const demo = {
  name: "announcer",
  title: "Announcer",
  family: "ui-behavior",
  packageName: "@brickbay/bricks-js-announcer",
  kind: "linked",
  concurrency: "safe",
  port: null,
  spec: "1.x",
  whenToUse:
    "ARIA live-region announcements in plain pages or framework hooks that need polite and assertive message state, a default politeness, repeated-announcement notifications, and snapshot-safe subscriptions.",
  description:
    "A pure announcer controller for polite and assertive live regions: keep separate message state for each politeness, pick a default politeness, always notify on announce (even repeated messages), clear one or both regions, and subscribe safely.",
  capabilities: {
    offline: true,
    network: false,
    durable: false,
    "single-writer": false,
    "needs-admin": false,
  },
  failureModes: [
    "non-object options or announce options, non-function listeners, and empty or non-string messages throw TypeError",
    "unknown politeness strings throw RangeError; non-string politeness values throw TypeError",
    "clear only notifies subscribers when a non-empty region actually changes, while announce always notifies",
    "listener errors propagate after the state change, with remaining listeners still notified",
  ],
  exports: ["createAnnouncer"],
  api: [
    {
      name: "createAnnouncer",
      kind: "function",
      signature: "createAnnouncer(options?: AnnouncerOptions): AnnouncerController",
      description:
        'Validates options at creation; politeness defaults to "polite". Both regions start as "".',
    },
    {
      name: "AnnouncerController",
      kind: "interface",
      signature:
        "announce(message: string, options?: { politeness?: AnnouncePoliteness }): void\ncurrent(): AnnouncerState\nclear(politeness?: AnnouncePoliteness): void\nsubscribe(listener: (state: AnnouncerState) => void): () => void",
      description:
        "announce stores the message in the chosen (or default) region and always notifies; current returns a fresh snapshot; clear clears one region or both and notifies only if a non-empty region changed; subscribe returns an idempotent unsubscribe.",
    },
    {
      name: "AnnouncerState",
      kind: "interface",
      signature: "interface AnnouncerState { polite: string; assertive: string }",
      description: "Snapshot of both live-region messages.",
    },
    {
      name: "AnnouncerOptions",
      kind: "interface",
      signature: "interface AnnouncerOptions { politeness?: AnnouncePoliteness }",
      description: 'Default politeness for announce calls without options; defaults to "polite".',
    },
    {
      name: "AnnounceOptions",
      kind: "interface",
      signature: "interface AnnounceOptions { politeness?: AnnouncePoliteness }",
      description: "Per-call politeness override.",
    },
    {
      name: "AnnouncePoliteness",
      kind: "type",
      signature: 'type AnnouncePoliteness = "polite" | "assertive"',
      description: "Politeness region name; unknown strings throw RangeError.",
    },
  ],
  examples: [
    {
      title: "Drive polite and assertive live regions",
      language: "ts",
      code: `import { createAnnouncer } from "@brickbay/bricks-js-announcer";

const announcer = createAnnouncer(); // default politeness "polite"

announcer.subscribe(({ polite, assertive }) => {
  politeRegion.textContent = polite;
  assertiveRegion.textContent = assertive;
});

announcer.announce("Saved");                                 // polite region
announcer.announce("Connection lost", { politeness: "assertive" });
announcer.clear("polite");                                   // clear one region
announcer.clear();                                           // clear both regions`,
    },
    {
      title: "Default politeness and snapshots",
      language: "ts",
      code: `import { createAnnouncer } from "@brickbay/bricks-js-announcer";

const announcer = createAnnouncer({ politeness: "assertive" });
announcer.announce("Saved"); // assertive region, since default is assertive
announcer.current();         // { polite: "", assertive: "Saved" }
announcer.clear("assertive"); // notifies — region changed
announcer.clear("assertive"); // no notification — region already empty`,
    },
  ],
  mount(root, { module }) {
    const { createAnnouncer } = module;
    let controller = null;
    let off = null;

    root.innerHTML = `
      <div class="site-controls" style="padding:0;">
        <div class="site-control">
          <label class="site-control-label" for="ann-default">default politeness</label>
          <select class="site-input" id="ann-default" data-config="default">
            <option value="polite">polite</option>
            <option value="assertive">assertive</option>
          </select>
        </div>
        <div class="site-control">
          <label class="site-control-label" for="ann-message">message</label>
          <input class="site-input" id="ann-message" data-message value="Saved" autocomplete="off">
        </div>
        <div class="site-control">
          <label class="site-control-label" for="ann-politeness">announce politeness</label>
          <select class="site-input" id="ann-politeness" data-politeness>
            <option value="">default (controller politeness)</option>
            <option value="polite">polite</option>
            <option value="assertive">assertive</option>
          </select>
        </div>
      </div>
      <div class="site-demo-stage">
        <div class="site-announcer-grid">
          <div class="site-announcer-region">
            <p class="site-demo-label">aria-live="polite"</p>
            <div class="site-announcer-text" data-region="polite" aria-live="polite"></div>
          </div>
          <div class="site-announcer-region">
            <p class="site-demo-label">aria-live="assertive"</p>
            <div class="site-announcer-text" data-region="assertive" aria-live="assertive"></div>
          </div>
        </div>
      </div>
      <div class="site-action-row">
        <button type="button" class="site-btn site-btn-primary" data-action="announce">announce(message, { politeness? })</button>
        <button type="button" class="site-btn" data-action="announce-polite">announce polite</button>
        <button type="button" class="site-btn" data-action="announce-assertive">announce assertive</button>
        <button type="button" class="site-btn" data-action="clear-polite">clear("polite")</button>
        <button type="button" class="site-btn" data-action="clear-assertive">clear("assertive")</button>
        <button type="button" class="site-btn" data-action="clear">clear()</button>
      </div>
      <div class="site-action-row">
        <span class="site-demo-label" style="margin:0;">Simulated keys:</span>
        <button type="button" class="site-kbd-btn" data-key="Enter">Enter → announce</button>
        <button type="button" class="site-kbd-btn" data-key="Space">Space → clear()</button>
      </div>
      <div class="site-demo-output">
        <div class="site-demo-pane">
          <p class="site-demo-label">current()</p>
          <pre class="site-readout" data-readout></pre>
        </div>
        <div class="site-demo-pane">
          <p class="site-demo-label">Announcement log</p>
          <ol class="site-log" data-log></ol>
        </div>
      </div>`;

    const messageEl = root.querySelector("[data-message]");
    const politenessEl = root.querySelector("[data-politeness]");
    const defaultEl = root.querySelector('[data-config="default"]');
    const readoutEl = root.querySelector("[data-readout]");
    const logEl = root.querySelector("[data-log]");
    const regionEls = {
      polite: root.querySelector('[data-region="polite"]'),
      assertive: root.querySelector('[data-region="assertive"]'),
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
    const paint = (state) => {
      regionEls.polite.textContent = state.polite;
      regionEls.assertive.textContent = state.assertive;
      show({
        current: state,
        defaultPoliteness: defaultEl.value,
        message: messageEl.value,
        announcePoliteness: politenessEl.value === "" ? "default" : politenessEl.value,
      });
    };
    const refresh = () => paint(controller.current());

    const attempt = (fn) => {
      try {
        fn();
        refresh();
      } catch (error) {
        show(`${error.name}: ${error.message}`, true);
        log(`${error.name}: ${error.message}`, "error");
      }
    };

    const build = () => {
      if (off) off();
      controller = createAnnouncer({ politeness: defaultEl.value });
      off = controller.subscribe((state) => paint(state));
      refresh();
    };

    const announce = (politeness) => {
      attempt(() => {
        const message = messageEl.value;
        if (politeness) {
          controller.announce(message, { politeness });
          log(`announce(${JSON.stringify(message)}, { politeness: "${politeness}" })`);
        } else {
          controller.announce(message);
          log(`announce(${JSON.stringify(message)}) — default "${defaultEl.value}"`);
        }
      });
    };

    root.querySelector('[data-action="announce"]').addEventListener("click", () =>
      announce(politenessEl.value === "" ? undefined : politenessEl.value),
    );
    root.querySelector('[data-action="announce-polite"]').addEventListener("click", () =>
      announce("polite"),
    );
    root.querySelector('[data-action="announce-assertive"]').addEventListener("click", () =>
      announce("assertive"),
    );
    root.querySelector('[data-action="clear-polite"]').addEventListener("click", () =>
      attempt(() => {
        controller.clear("polite");
        log('clear("polite")');
      }),
    );
    root.querySelector('[data-action="clear-assertive"]').addEventListener("click", () =>
      attempt(() => {
        controller.clear("assertive");
        log('clear("assertive")');
      }),
    );
    root.querySelector('[data-action="clear"]').addEventListener("click", () =>
      attempt(() => {
        controller.clear();
        log("clear()");
      }),
    );
    root.querySelector('[data-key="Enter"]').addEventListener("click", () => {
      log('simulated Enter -> announce("' + messageEl.value + '")', "muted");
      announce(politenessEl.value === "" ? undefined : politenessEl.value);
    });
    root.querySelector('[data-key="Space"]').addEventListener("click", () =>
      attempt(() => {
        log("simulated Space -> clear()", "muted");
        controller.clear();
      }),
    );
    defaultEl.addEventListener("change", () =>
      attempt(() => {
        log(`rebuilt with default politeness "${defaultEl.value}"`, "muted");
        build();
      }),
    );

    try {
      build();
      log("announcer ready — announce messages and clear regions", "muted");
      log("announce always notifies, even for a repeated message; clear notifies only when a region changes", "muted");
    } catch (error) {
      show(`${error.name}: ${error.message}`, true);
      log(`${error.name}: ${error.message}`, "error");
    }
    return () => {
      if (off) off();
    };
  },
};

export default demo;
