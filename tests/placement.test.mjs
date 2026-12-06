import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const out = await build({ entryPoints: ["src/lib/placement.ts"], bundle: true, format: "esm", platform: "node", write: false });
const { placeCard, overlapArea } = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));

const view = { w: 1440, h: 900 };
const card = { w: 380, h: 440 };
const inside = (p) => p.x >= 24 && p.y >= 24 && p.x + card.w <= view.w - 24 && p.y + card.h <= view.h - 24;
const box = (p) => ({ x: p.x, y: p.y, w: card.w, h: card.h });

test("character on the left: the card goes to his right without covering him", () => {
  const character = { x: 120, y: 100, w: 560, h: 800 };
  const p = placeCard(view, [character], card, null);
  assert.ok(inside(p));
  assert.equal(overlapArea(box(p), character), 0);
  assert.ok(p.x >= character.x + character.w);
});

test("character on the right: the card goes to his left", () => {
  const character = { x: 760, y: 100, w: 560, h: 800 };
  const p = placeCard(view, [character], card, null);
  assert.equal(overlapArea(box(p), character), 0);
  assert.ok(p.x + card.w <= character.x);
});

test("character filling the middle: the card overlaps him as little as possible and stays on screen", () => {
  const character = { x: 300, y: 0, w: 840, h: 900 };
  const p = placeCard(view, [character], card, null);
  assert.ok(inside(p));
  // Best a card can do while keeping its 24px margin from the screen edges.
  const m = 24;
  const best = Math.min(
    overlapArea({ x: view.w - card.w - m, y: m, w: card.w, h: card.h }, character),
    overlapArea({ x: m, y: m, w: card.w, h: card.h }, character)
  );
  assert.ok(overlapArea(box(p), character) <= best + 1);
});

test("it stays where it is while that spot is still free (no jitter)", () => {
  const character = { x: 120, y: 100, w: 560, h: 800 };
  const prev = { x: 1000, y: 400 };
  const p = placeCard(view, [character], card, prev);
  assert.deepEqual(p, prev);
});

test("it moves away when the character walks into its spot", () => {
  const prev = { x: 1000, y: 400 };
  const character = { x: 900, y: 100, w: 500, h: 800 };
  const p = placeCard(view, [character], card, prev);
  assert.equal(overlapArea(box(p), character), 0);
});

test("reserved areas such as the header are avoided too", () => {
  const header = { x: 0, y: 0, w: 1440, h: 90 };
  const character = { x: 120, y: 100, w: 560, h: 800 };
  const p = placeCard(view, [character, header], card, null);
  assert.equal(overlapArea(box(p), header), 0);
});
