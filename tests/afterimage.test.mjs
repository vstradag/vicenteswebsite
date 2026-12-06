import { test } from "node:test";
import assert from "node:assert/strict";
import { createFrameRing, createProgramme, coverCrop } from "../public/pieces/afterimage/js/timeline.js";

test("the frame ring writes round and round and knows how many frames it holds", () => {
  const ring = createFrameRing(3);
  assert.equal(ring.count, 0);
  const written = [ring.push(), ring.push(), ring.push(), ring.push(), ring.push()];
  assert.deepEqual(written, [0, 1, 2, 0, 1]);
  assert.equal(ring.head, 1);
  assert.equal(ring.count, 3);
});

test("a camera frame is cropped to a 4:3 picture around its centre", () => {
  assert.deepEqual(coverCrop(1280, 720, 4 / 3), { sx: 160, sy: 0, sw: 960, sh: 720 });
  assert.deepEqual(coverCrop(480, 640, 4 / 3), { sx: 0, sy: 140, sw: 480, sh: 360 });
  assert.deepEqual(coverCrop(640, 480, 4 / 3), { sx: 0, sy: 0, sw: 640, sh: 480 });
});

test("the programme changes channel by itself after the dwell time and wraps round", () => {
  const p = createProgramme({ count: 3, dwellMs: 1000, rollMs: 200, now: 0 });
  assert.equal(p.at(999).index, 0);
  assert.equal(p.at(1000).index, 1);
  assert.equal(p.at(2000).index, 2);
  assert.equal(p.at(3000).index, 0);
});

test("a channel change rolls the picture briefly, then it settles", () => {
  const p = createProgramme({ count: 3, dwellMs: 1000, rollMs: 200, now: 0 });
  assert.equal(p.at(500).settle, 1);
  p.next(500);
  assert.equal(p.at(600).settle, 0.5);
  assert.equal(p.at(700).settle, 1);
});

test("a channel chosen by hand gets a full dwell; hold stops the automatic change", () => {
  const p = createProgramme({ count: 3, dwellMs: 1000, rollMs: 200, now: 0 });
  p.next(900);
  assert.equal(p.at(1500).index, 1);
  assert.equal(p.at(1900).index, 2);
  p.prev(1900);
  p.prev(1900);
  assert.equal(p.at(1900).index, 0);
  p.prev(1900);
  assert.equal(p.at(1900).index, 2);
  p.setHold(true);
  assert.equal(p.at(60_000).index, 2);
  p.setHold(false, 60_000);
  assert.equal(p.at(60_999).index, 2);
  assert.equal(p.at(61_000).index, 0);
});
