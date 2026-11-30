import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// The model is TypeScript; load it through Vite's SSR transform-free path by
// compiling on the fly with esbuild (bundled with Vite).
const { build } = await import("esbuild");
const out = await build({ entryPoints: ["src/lib/scanpath.ts"], bundle: true, format: "esm", platform: "node", write: false, loader: { ".json": "json" } });
const mod = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
const saliency = JSON.parse(await readFile("src/data/gazeSaliency.json", "utf8"));
const params = JSON.parse(await readFile("src/data/gazeParams.json", "utf8"));

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

test("same seed, same scanpath; different seed, different scanpath", () => {
  const s = saliency["industrious-light"];
  assert.deepEqual(mod.generateScanpath(s, "glance", 3), mod.generateScanpath(s, "glance", 3));
  assert.notDeepEqual(mod.generateScanpath(s, "glance", 3), mod.generateScanpath(s, "glance", 4));
});

test("fixations stay on the artwork and fill the viewing time", () => {
  for (const [slug, s] of Object.entries(saliency)) {
    for (const mode of ["glance", "slow"]) {
      const path = mod.generateScanpath(s, mode, 11);
      const total = mod.MODES[mode].seconds * 1000;
      assert.ok(path.length > 2, `${slug} ${mode} has fixations`);
      for (const f of path) {
        assert.ok(f.x >= 0 && f.x <= 1 && f.y >= 0 && f.y <= 1, `${slug} fixation inside image`);
        assert.ok(f.duration > 0 && f.start + f.duration <= total + 1);
      }
      assert.ok(path.at(-1).start + path.at(-1).duration >= total * 0.85, `${slug} ${mode} covers the viewing time`);
    }
  }
});

test("passing-glance fixation durations match the real data", () => {
  const durations = [];
  for (let seed = 1; seed <= 400; seed++) {
    for (const f of mod.generateScanpath(saliency["giotto-joachims-dream"], "glance", seed).slice(0, -1)) durations.push(f.duration);
  }
  const m = median(durations);
  const target = params.fixationDurationMs.median;
  assert.ok(Math.abs(m - target) / target < 0.2, `median ${m} ms vs real ${target} ms`);
});

test("slow looking has longer fixations and explores more", () => {
  const s = saliency["giotto-desperation"];
  const glance = mod.generateScanpath(s, "glance", 5);
  const slow = mod.generateScanpath(s, "slow", 5);
  assert.ok(median(slow.map((f) => f.duration)) > median(glance.map((f) => f.duration)));
  assert.ok(mod.summarise(slow).coverage > mod.summarise(glance).coverage);
});

test("gaze position is on a fixation or between two during a saccade", () => {
  const path = [
    { x: 0.2, y: 0.2, start: 0, duration: 200 },
    { x: 0.8, y: 0.6, start: 240, duration: 200 },
  ];
  const onFix = mod.gazeAt(path, 100, () => 0.5);
  assert.equal(onFix.fixating, true);
  assert.equal(onFix.index, 0);
  const mid = mod.gazeAt(path, 220, () => 0.5);
  assert.equal(mid.fixating, false);
  assert.ok(mid.x > 0.2 && mid.x < 0.8);
});
