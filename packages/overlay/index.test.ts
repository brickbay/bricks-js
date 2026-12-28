import assert from "node:assert/strict";
import { test } from "node:test";

import { cast } from "../../tests/helpers.ts";
import { createOverlay, type OverlayOptions, type OverlayReason } from "./index.ts";

test("overlay defaults to closed and works without options", () => {
  const overlay = createOverlay();
  assert.equal(overlay.isOpen(), false);
  assert.equal(overlay.handleKey("Escape"), false);
  overlay.backdropClick();
  assert.equal(overlay.isOpen(), false);
  overlay.open();
  assert.equal(overlay.isOpen(), true);
});

test("overlay reports open and close reasons only on actual changes", () => {
  const events: Array<[boolean, OverlayReason]> = [];
  const seen: boolean[] = [];
  const overlay = createOverlay({
    onOpenChange: (open, reason) => events.push([open, reason]),
  });
  overlay.subscribe((open) => seen.push(open));

  overlay.close();
  overlay.close("escape");
  assert.deepEqual(events, []);
  assert.deepEqual(seen, []);

  overlay.open();
  overlay.open();
  assert.deepEqual(events, [[true, "programmatic"]]);
  assert.deepEqual(seen, [true]);

  overlay.close();
  overlay.close("close");
  assert.deepEqual(events, [
    [true, "programmatic"],
    [false, "programmatic"],
  ]);
  assert.deepEqual(seen, [true, false]);

  overlay.open();
  overlay.close("close");
  overlay.open();
  overlay.close("escape");
  overlay.open();
  overlay.backdropClick();
  overlay.open();
  overlay.toggle();
  overlay.toggle();
  assert.deepEqual(events, [
    [true, "programmatic"],
    [false, "programmatic"],
    [true, "programmatic"],
    [false, "close"],
    [true, "programmatic"],
    [false, "escape"],
    [true, "programmatic"],
    [false, "backdrop"],
    [true, "programmatic"],
    [false, "programmatic"],
    [true, "programmatic"],
  ]);
  assert.equal(overlay.isOpen(), true);
});

test("overlay starts open when configured and toggle closes with programmatic", () => {
  const events: Array<[boolean, OverlayReason]> = [];
  const overlay = createOverlay({
    open: true,
    onOpenChange: (open, reason) => events.push([open, reason]),
  });
  assert.equal(overlay.isOpen(), true);
  overlay.open();
  assert.deepEqual(events, []);
  overlay.toggle();
  assert.deepEqual(events, [[false, "programmatic"]]);
  assert.equal(overlay.isOpen(), false);
  overlay.toggle();
  assert.deepEqual(events, [
    [false, "programmatic"],
    [true, "programmatic"],
  ]);
});

test("overlay handleKey closes on Escape only while open", () => {
  const events: Array<[boolean, OverlayReason]> = [];
  const overlay = createOverlay({
    onOpenChange: (open, reason) => events.push([open, reason]),
  });
  assert.equal(overlay.handleKey("Escape"), false);
  assert.deepEqual(events, []);

  overlay.open();
  assert.equal(overlay.handleKey("Enter"), false);
  assert.equal(overlay.handleKey("Tab"), false);
  assert.equal(overlay.handleKey(" "), false);
  assert.equal(overlay.handleKey("escape"), true);
  assert.equal(overlay.isOpen(), false);
  assert.deepEqual(events, [
    [true, "programmatic"],
    [false, "escape"],
  ]);
  assert.equal(overlay.handleKey("Escape"), false);

  overlay.open();
  assert.equal(overlay.handleKey("Escape"), true);
  assert.equal(overlay.isOpen(), false);
  assert.deepEqual(events, [
    [true, "programmatic"],
    [false, "escape"],
    [true, "programmatic"],
    [false, "escape"],
  ]);

  assert.throws(() => overlay.handleKey(""), TypeError);
  assert.throws(() => overlay.handleKey(cast<string>(null)), TypeError);
});

test("overlay backdropClick closes only while open with the backdrop reason", () => {
  const events: Array<[boolean, OverlayReason]> = [];
  const overlay = createOverlay({
    onOpenChange: (open, reason) => events.push([open, reason]),
  });
  overlay.backdropClick();
  assert.deepEqual(events, []);
  overlay.open();
  overlay.backdropClick();
  overlay.backdropClick();
  assert.equal(overlay.isOpen(), false);
  assert.deepEqual(events, [
    [true, "programmatic"],
    [false, "backdrop"],
  ]);
});

test("overlay non-modal overlays still close on Escape and backdrop", () => {
  const events: Array<[boolean, OverlayReason]> = [];
  const overlay = createOverlay({
    modal: false,
    onOpenChange: (open, reason) => events.push([open, reason]),
  });
  overlay.open();
  assert.equal(overlay.handleKey("Escape"), true);
  overlay.open();
  overlay.backdropClick();
  assert.deepEqual(events, [
    [true, "programmatic"],
    [false, "escape"],
    [true, "programmatic"],
    [false, "backdrop"],
  ]);
});

test("overlay validates reasons even when already closed", () => {
  const overlay = createOverlay();
  assert.throws(() => overlay.close(cast<OverlayReason>("nope")), RangeError);
  assert.throws(() => overlay.close(cast<OverlayReason>("")), RangeError);
  assert.throws(() => overlay.close(cast<OverlayReason>(1)), TypeError);
});

test("overlay subscriptions are snapshot-safe and isolate listener errors", () => {
  const overlay = createOverlay();
  const calls: string[] = [];
  let offB: () => void = () => {};
  const offA = overlay.subscribe((open) => {
    calls.push(`a:${String(open)}`);
    offB();
  });
  offB = overlay.subscribe((open) => calls.push(`b:${String(open)}`));
  overlay.open();
  overlay.close();
  offA();
  offA();
  assert.deepEqual(calls, ["a:true", "b:true", "a:false"]);
  assert.throws(() => overlay.subscribe(cast(1 as never)), TypeError);

  const events: Array<[boolean, OverlayReason]> = [];
  const failing = createOverlay({
    onOpenChange: (open, reason) => events.push([open, reason]),
  });
  let offThrow: () => void = () => {};
  offThrow = failing.subscribe(() => {
    events.push([false, "escape"]);
    offThrow();
    throw new Error("boom-1");
  });
  failing.subscribe(() => {
    throw new Error("boom-2");
  });
  assert.throws(() => failing.open(), /boom-1/);
  assert.equal(failing.isOpen(), true);
  assert.deepEqual(events, [
    [false, "escape"],
    [true, "programmatic"],
  ]);
  assert.throws(() => failing.close("close"), /boom-2/);
  assert.equal(failing.isOpen(), false);
  assert.deepEqual(events, [
    [false, "escape"],
    [true, "programmatic"],
    [false, "close"],
  ]);
});

test("overlay validates options", () => {
  assert.throws(() => createOverlay(cast<OverlayOptions>(null)), TypeError);
  assert.throws(() => createOverlay(cast<OverlayOptions>([])), TypeError);
  assert.throws(() => createOverlay(cast<OverlayOptions>({ open: "yes" })), TypeError);
  assert.throws(() => createOverlay(cast<OverlayOptions>({ modal: 1 })), TypeError);
  assert.throws(
    () => createOverlay(cast<OverlayOptions>({ onOpenChange: 1 })),
    TypeError,
  );
});
