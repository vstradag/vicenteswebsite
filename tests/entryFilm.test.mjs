import { test } from "node:test";
import assert from "node:assert/strict";

const { build } = await import("esbuild");
const out = await build({ entryPoints: ["src/lib/entryFilm.ts"], bundle: true, format: "esm", platform: "node", write: false, loader: { ".json": "json" } });
const mod = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));

const shots = [
  { clip: "a.mp4", from: 0, length: 2, line: "One" },
  { clip: "b.mp4", from: 1, length: 4, line: "Two" },
  { clip: "c.mp4", from: 0, length: 3, line: "Three" },
];

test("the line on screen follows the shot", () => {
  assert.equal(mod.shotAt(shots, 0).index, 0);
  assert.equal(mod.shotAt(shots, 1.99).index, 0);
  assert.equal(mod.shotAt(shots, 2).index, 1);
  assert.equal(mod.shotAt(shots, 8.5).index, 2);
});

test("outside the film's length, the nearest shot holds", () => {
  assert.equal(mod.shotAt(shots, -1).index, 0);
  assert.equal(mod.shotAt(shots, 99).index, 2);
});

test("a line fades in after its cut and out before the next", () => {
  const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≈ ${expected}`);
  near(mod.shotAt(shots, 2, 0.4).opacity, 0);
  near(mod.shotAt(shots, 2.2, 0.4).opacity, 0.5);
  near(mod.shotAt(shots, 4, 0.4).opacity, 1);
  near(mod.shotAt(shots, 5.8, 0.4).opacity, 0.5);
});

const { shots: film, posterShot } = mod.ENTRY_FILM;
const isVicente = (shot) => shot.clip.includes("vicente");

test("the film opens on Vicente, and every shot carries a line", () => {
  assert.ok(isVicente(film[0]));
  assert.equal(film.filter(isVicente).length, 1);
  for (const shot of film) assert.ok(shot.line.trim(), `${shot.clip} has a line`);
});

test("after Vicente: museums, then digital health, then fashion, which is marked new", () => {
  const at = (clip) => film.findIndex((s) => s.clip.includes(clip));
  assert.ok(at("museums") < at("digital-health"));
  assert.ok(at("digital-health") < at("fashion"));
  assert.deepEqual(film.filter((s) => s.isNew).map((s) => s.clip), [film[at("fashion")].clip]);
});

test("the poster, shown while loading and to visitors who turn motion off, is never Vicente's face", () => {
  assert.ok(film[posterShot]);
  assert.ok(!isVicente(film[posterShot]));
});
