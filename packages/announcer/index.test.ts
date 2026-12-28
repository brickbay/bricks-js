import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import {
  createAnnouncer,
  type AnnouncePoliteness,
  type AnnouncerOptions,
  type AnnouncerState,
} from "./index.ts";

test("announcer starts empty and defaults to the polite region", () => {
  const announcer = createAnnouncer();
  assert.deepEqual(announcer.current(), { polite: "", assertive: "" });
  announcer.announce("Saved");
  assert.deepEqual(announcer.current(), { polite: "Saved", assertive: "" });
  announcer.announce("Failed", { politeness: "assertive" });
  assert.deepEqual(announcer.current(), { polite: "Saved", assertive: "Failed" });
});

test("announcer honours the default politeness option", () => {
  const announcer = createAnnouncer({ politeness: "assertive" });
  announcer.announce("Error");
  assert.deepEqual(announcer.current(), { polite: "", assertive: "Error" });
  announcer.announce("Info", { politeness: "polite" });
  assert.deepEqual(announcer.current(), { polite: "Info", assertive: "Error" });
  announcer.announce("Again");
  assert.deepEqual(announcer.current(), { polite: "Info", assertive: "Again" });
});

test("announcer notifies on every announce including repeats, and snapshots are copies", () => {
  const announcer = createAnnouncer();
  const seen: AnnouncerState[] = [];
  announcer.subscribe((state) => seen.push(state));
  announcer.announce("Saved");
  announcer.announce("Saved");
  announcer.announce("Done", { politeness: "assertive" });
  assert.deepEqual(seen, [
    { polite: "Saved", assertive: "" },
    { polite: "Saved", assertive: "" },
    { polite: "Saved", assertive: "Done" },
  ]);
  seen[0]!.polite = "mutated";
  assert.equal(announcer.current().polite, "Saved");
  const current = announcer.current();
  current.assertive = "mutated";
  assert.equal(announcer.current().assertive, "Done");
  assert.notEqual(announcer.current(), announcer.current());
});

test("announcer keeps polite and assertive messages independent", () => {
  const announcer = createAnnouncer();
  announcer.announce("Polite one");
  announcer.announce("Assertive one", { politeness: "assertive" });
  announcer.announce("Polite two");
  assert.deepEqual(announcer.current(), {
    polite: "Polite two",
    assertive: "Assertive one",
  });
  announcer.clear("polite");
  assert.deepEqual(announcer.current(), { polite: "", assertive: "Assertive one" });
  announcer.clear("assertive");
  assert.deepEqual(announcer.current(), { polite: "", assertive: "" });
});

test("announcer clear with no argument clears both regions and only notifies on change", () => {
  const announcer = createAnnouncer();
  const seen: AnnouncerState[] = [];
  announcer.subscribe((state) => seen.push(state));
  announcer.clear();
  announcer.clear("polite");
  announcer.clear("assertive");
  assert.deepEqual(seen, []);

  announcer.announce("a");
  announcer.announce("b", { politeness: "assertive" });
  seen.length = 0;
  announcer.clear("polite");
  announcer.clear("polite");
  assert.deepEqual(seen, [{ polite: "", assertive: "b" }]);
  seen.length = 0;
  announcer.clear();
  assert.deepEqual(seen, [{ polite: "", assertive: "" }]);
  seen.length = 0;
  announcer.clear();
  assert.deepEqual(seen, []);
});

test("announcer validates messages, options, politeness, and listeners", () => {
  const announcer = createAnnouncer();
  assert.throws(() => announcer.announce(""), TypeError);
  assert.throws(() => announcer.announce("   "), TypeError);
  assert.throws(() => announcer.announce(cast<string>(null)), TypeError);
  assert.throws(() => announcer.announce(cast<string>(1)), TypeError);
  assert.throws(
    () => announcer.announce("ok", cast<{ politeness?: AnnouncePoliteness }>(null)),
    TypeError,
  );
  assert.throws(
    () => announcer.announce("ok", cast<{ politeness?: AnnouncePoliteness }>([])),
    TypeError,
  );
  assert.throws(
    () => announcer.announce("ok", cast<{ politeness?: AnnouncePoliteness }>({ politeness: "loud" })),
    RangeError,
  );
  assert.throws(
    () => announcer.announce("ok", cast<{ politeness?: AnnouncePoliteness }>({ politeness: 1 })),
    TypeError,
  );
  assert.throws(
    () => announcer.clear(cast<AnnouncePoliteness>("loud")),
    RangeError,
  );
  assert.throws(
    () => announcer.clear(cast<AnnouncePoliteness>(1)),
    TypeError,
  );
  assert.throws(
    () => announcer.subscribe(cast<(state: AnnouncerState) => void>(null)),
    TypeError,
  );
  assert.deepEqual(announcer.current(), { polite: "", assertive: "" });

  assert.throws(() => createAnnouncer(cast<AnnouncerOptions>(null)), TypeError);
  assert.throws(() => createAnnouncer(cast<AnnouncerOptions>([])), TypeError);
  assert.throws(() => createAnnouncer(cast<AnnouncerOptions>(1)), TypeError);
  assert.throws(
    () => createAnnouncer(cast<AnnouncerOptions>({ politeness: "loud" })),
    RangeError,
  );
  assert.throws(
    () => createAnnouncer(cast<AnnouncerOptions>({ politeness: 1 })),
    TypeError,
  );
});

test("announcer subscriptions are snapshot-safe, idempotent, and isolate errors", () => {
  const announcer = createAnnouncer();
  const calls: string[] = [];
  let offB: () => void = () => {};
  const offA = announcer.subscribe((state) => {
    calls.push(`a:${state.polite}:${state.assertive}`);
    offB();
  });
  offB = announcer.subscribe((state) => calls.push(`b:${state.polite}:${state.assertive}`));
  announcer.announce("one");
  announcer.announce("two");
  offA();
  offA();
  assert.deepEqual(calls, ["a:one:", "b:one:", "a:two:"]);

  const failing = createAnnouncer();
  const seen: string[] = [];
  let offThrow: () => void = () => {};
  offThrow = failing.subscribe(() => {
    seen.push("first");
    offThrow();
    throw new Error("boom-1");
  });
  failing.subscribe(() => {
    seen.push("second");
    throw new Error("boom-2");
  });
  assert.throws(() => failing.announce("hi"), /boom-1/);
  assert.equal(failing.current().polite, "hi");
  assert.deepEqual(seen, ["first", "second"]);
  assert.throws(() => failing.announce("again"), /boom-2/);
  assert.equal(failing.current().polite, "again");
  assert.deepEqual(seen, ["first", "second", "second"]);
});
