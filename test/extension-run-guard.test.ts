/**
 * Clear data while a check is running: the check must not save or show its
 * report afterwards, or the data the user just cleared comes back.
 */
import { test } from "node:test";
import assert from "node:assert";
import { runGuard } from "../extension/run-guard.ts";

test("a check started before Clear data is no longer current after it", () => {
  const guard = runGuard();
  const stillCurrent = guard.start();
  assert.equal(stillCurrent(), true);
  guard.invalidate();
  assert.equal(stillCurrent(), false);
});

test("a check started after Clear data is current", () => {
  const guard = runGuard();
  guard.start();
  guard.invalidate();
  const next = guard.start();
  assert.equal(next(), true);
});

test("a newer check makes the older one stale", () => {
  const guard = runGuard();
  const first = guard.start();
  const second = guard.start();
  assert.equal(first(), false);
  assert.equal(second(), true);
});
