import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_CONFIG } from "../src/config.ts";
import { checkTitles, isTemplatePair } from "../src/checks/titles.ts";
import type { Video } from "../src/types.ts";

const cfg = DEFAULT_CONFIG.thresholds.titleTemplate;
const vids = (titles: string[]): Video[] => titles.map((title, i) => ({ id: `v${i}`, title }));

test("a list template with the subject swapped is a template pair", () => {
  assert.equal(isTemplatePair("Top 10 Facts About Mars", "Top 7 Facts About Venus", cfg), true);
  assert.equal(isTemplatePair("The Untold Story of Rome", "The Untold Story of Carthage", cfg), true);
});

test("false positive guard: question titles that share only function words are not a template", () => {
  assert.equal(isTemplatePair("Why Do We Dream?", "Why Do We Yawn?", cfg), false);
  assert.equal(isTemplatePair("Why Your Coffee Tastes Bitter", "Why Your Knees Crack", cfg), false);
  assert.equal(isTemplatePair("How Does a Tide Work?", "How Does a Compass Work?", cfg), false);
});

test("false positive guard: a channel where most titles start with Why passes", () => {
  const r = checkTitles(
    vids([
      "Why Do Eels Cross an Ocean to Breed?",
      "Why Is the Sea Salty but Rivers Are Not?",
      "Why Do Octopuses Have Three Hearts?",
      "Why Are Deep Sea Fish So Often Red?",
      "The Lighthouse Keeper Who Mapped a Reef by Hand",
      "What Sailors Got Wrong About the Doldrums",
      "How a Tide Pool Survives Being Abandoned Twice a Day",
    ]),
    DEFAULT_CONFIG,
  );
  assert.equal(r.level, "pass");
  assert.equal(r.strength, 100);
});

test("templated titles alone are only a flag, never a fail", () => {
  const titles = ["Mars", "Venus", "Jupiter", "Saturn", "Pluto", "Titan"].map((p) => `Top 10 Facts About ${p}`);
  const alone = checkTitles(vids(titles), DEFAULT_CONFIG);
  assert.equal(alone.level, "review");
  assert.ok(alone.strength! > 40);
  assert.match(alone.summary, /only a flag/);
});

test("templated titles fail when scripts repeat, and are cleared when scripts differ", () => {
  const titles = ["Mars", "Venus", "Jupiter", "Saturn", "Pluto", "Titan"].map((p) => `Top 10 Facts About ${p}`);
  assert.equal(checkTitles(vids(titles), DEFAULT_CONFIG, "fail").level, "fail");
  const cleared = checkTitles(vids(titles), DEFAULT_CONFIG, "pass");
  assert.equal(cleared.level, "info");
  assert.ok(cleared.strength! > 70);
  assert.equal(cleared.fix, undefined);
});

test("fewer than five videos is not measured", () => {
  assert.equal(checkTitles(vids(["a b c", "a b d"]), DEFAULT_CONFIG).level, "skipped");
});
