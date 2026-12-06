import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const load = async (entry) => {
  const out = await build({ entryPoints: [entry], bundle: true, format: "esm", platform: "node", write: false, loader: { ".json": "json" } });
  return import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
};
const state = await load("src/lib/eyeTrackerState.ts");
const feed = await load("src/lib/eyeCameraFeed.ts");

test("glasses are hidden until he puts them on", () => {
  assert.equal(state.visualsFor("off").glasses, false);
  for (const mode of ["booting", "ir", "cameras", "scene", "idle"]) assert.equal(state.visualsFor(mode).glasses, true, mode);
});

test("each explainer step lights up the part it talks about", () => {
  const ir = state.visualsFor(state.modeForExplainerStep(0));
  assert.ok(ir.irRays > 0.5 && ir.led > 0.5, "step 1 shows the infrared light");
  const cams = state.visualsFor(state.modeForExplainerStep(1));
  assert.ok(cams.cameraCones > 0.5 && cams.glints > 0.5 && cams.detection > 0.5, "step 2 shows eye cameras reading the eyes");
  const scene = state.visualsFor(state.modeForExplainerStep(2));
  assert.ok(scene.gazeRay > 0.5, "step 3 shows the gaze from the scene camera");
  assert.equal(state.modeForExplainerStep(3), "idle");
});

test("when idle he still visibly wears a working eye tracker", () => {
  const idle = state.visualsFor("idle");
  assert.ok(idle.led > 0 && idle.detection > 0, "LEDs glow and pupils stay tracked");
  assert.equal(idle.irRays, 0);
  assert.equal(idle.gazeRay, 0);
});

test("smoothing moves toward the target without overshooting", () => {
  const v = state.approach(0, 1, 0.016);
  assert.ok(v > 0 && v < 1);
  assert.equal(state.approach(0.5, 0.5, 0.016), 0.5);
  assert.ok(state.approach(0, 1, 10) <= 1);
});

test("the eye camera sees the pupil move with the gaze, glints much less (pupil–corneal reflection)", () => {
  const centre = feed.pupilState({ x: 0, y: 0 }, 0);
  assert.ok(Math.abs(centre.pupil.x) < 1e-6 && Math.abs(centre.pupil.y) < 1e-6);
  const right = feed.pupilState({ x: 1, y: 0 }, 0);
  assert.ok(right.pupil.x > 0, "looking right moves the pupil right in the image");
  assert.ok(Math.abs(right.glintCentre.x) < Math.abs(right.pupil.x) * 0.6, "glints shift less than the pupil");
  assert.ok(right.pupil.rx < centre.pupil.rx, "pupil is foreshortened when the eye turns");
});

test("pupil diameter stays physiological", () => {
  for (let t = 0; t < 60000; t += 777) {
    const d = feed.pupilState({ x: 0.3, y: -0.2 }, t).diameterMm;
    assert.ok(d >= 2 && d <= 8, `${d} mm at t=${t}`);
  }
});

test("one glint per infrared LED, around the cornea", () => {
  const s = feed.pupilState({ x: 0, y: 0 }, 0);
  assert.equal(s.glints.length, feed.LED_COUNT);
});

test("putting the glasses on comes before powering them up", () => {
  const wearing = state.visualsFor("wearing");
  assert.equal(wearing.glasses, true);
  assert.equal(wearing.led, 0, "LEDs stay dark while he puts them on");
  assert.ok(state.visualsFor("booting").led > 0, "then the infrared LEDs power up");
});

test("he faces the viewer while putting the glasses on and while the explainer shows the tracker", () => {
  for (const mode of ["wearing", "booting", "ir", "cameras", "scene"]) assert.equal(state.visualsFor(mode).focus, 1, mode);
  for (const mode of ["wearing", "booting", "ir"]) assert.equal(state.visualsFor(mode).look, "viewer", mode);
  assert.equal(state.visualsFor("cameras").look, "pointer", "the eye-camera step follows the visitor's pointer");
  assert.equal(state.visualsFor("scene").look, "explore", "looks around so the gaze ray is visible");
  assert.equal(state.visualsFor("idle").focus, 0, "back to the normal page afterwards");
  assert.equal(state.visualsFor("idle").look, "pointer");
});
