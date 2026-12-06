import { test } from "node:test";
import assert from "node:assert/strict";

// TypeScript module: compile on the fly with esbuild (bundled with Vite).
const { build } = await import("esbuild");
const out = await build({ entryPoints: ["src/lib/fixations.ts"], bundle: true, format: "esm", platform: "node", write: false });
const { planFixations } = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));

test("reading reaches the last word, always forward, one fixation after another", () => {
  const words = "Aesthetic experience is more than liking or beauty, and people agree on it less than you think.".split(" ");
  const plan = planFixations(words.map((w) => w.length), { fixationMs: 120 });
  assert.equal(plan.at(-1).upTo, words.length - 1);
  assert.equal(plan[0].at, 0);
  for (let i = 1; i < plan.length; i++) {
    assert.ok(plan[i].upTo > plan[i - 1].upTo, "never goes back");
    assert.equal(plan[i].at - plan[i - 1].at, 120);
  }
});

test("a saccade spans about eight letters: short words are taken together, long ones alone", () => {
  // "is" "the" "of" "unforgettable" "art"
  const plan = planFixations([2, 3, 2, 13, 3], { fixationMs: 100 });
  assert.deepEqual(
    plan.map((f) => f.upTo),
    [1, 2, 3, 4],
  );
});

test("no words, no fixations", () => {
  assert.deepEqual(planFixations([], { fixationMs: 100 }), []);
});
