import { test } from "node:test";
import assert from "node:assert/strict";

const { build } = await import("esbuild");
const out = await build({ entryPoints: ["src/lib/entryFilm.ts"], bundle: true, format: "esm", platform: "node", write: false, loader: { ".json": "json" } });
const mod = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));

const shots = [
  { clip: "a.mp4", from: 0, length: 4, strand: "museums" },
  { clip: "b.mp4", from: 1, length: 3.5, strand: "eye-tracking" },
  { clip: "c.mp4", from: 0, length: 4, strand: "fashion" },
  { clip: "d.mp4", from: 0, length: 1.2, strand: null },
];

test("the index follows the shot on screen", () => {
  assert.equal(mod.strandAt(shots, 0), "museums");
  assert.equal(mod.strandAt(shots, 3.99), "museums");
  assert.equal(mod.strandAt(shots, 4), "eye-tracking");
  assert.equal(mod.strandAt(shots, 9), "fashion");
  assert.equal(mod.strandAt(shots, 11.6), null);
});

test("outside the film's length, the index holds the nearest shot", () => {
  assert.equal(mod.strandAt(shots, -1), "museums");
  assert.equal(mod.strandAt(shots, 99), null);
});

test("every strand in the index, fashion included, has its own shot in the film", () => {
  const filmed = mod.ENTRY_FILM.shots.map((s) => s.strand).filter(Boolean);
  for (const strand of mod.STRANDS) {
    assert.equal(filmed.filter((id) => id === strand.id).length, 1, `${strand.id} has one shot`);
  }
  assert.ok(mod.STRANDS.find((s) => s.id === "fashion").isNew);
});

test("the date line gives the place and the date there", () => {
  const evening = new Date("2026-12-14T21:12:00Z");
  assert.equal(mod.dateLine(evening, "Sydney, Australia", "Australia/Sydney"), "Sydney, Australia | Tuesday, December 15, 2026");
  assert.equal(mod.dateLine(evening, "Queens, NY", "America/New_York"), "Queens, NY | Monday, December 14, 2026");
});
