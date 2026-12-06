/**
 * What the character's eye tracker shows, as plain data.
 *
 * Glossary
 * - IR LEDs: infrared illuminators around each lens.
 * - IR rays: the (invisible in reality) light from the LEDs to the eye.
 * - Eye cameras: small cameras under each lens that film the eye.
 * - Glints: reflections of the LEDs on the cornea.
 * - Detection: the tracker's fitted pupil outline and crosshair.
 * - Gaze ray: where the tracker says he is looking, from the scene camera.
 */
export type TrackerMode = "off" | "booting" | "ir" | "cameras" | "scene" | "idle";

export type TrackerVisuals = {
  glasses: boolean;
  led: number;
  irRays: number;
  cameraCones: number;
  glints: number;
  detection: number;
  gazeRay: number;
};

const VISUALS: Record<TrackerMode, TrackerVisuals> = {
  off: { glasses: false, led: 0, irRays: 0, cameraCones: 0, glints: 0, detection: 0, gazeRay: 0 },
  booting: { glasses: true, led: 1, irRays: 0.6, cameraCones: 0.6, glints: 0.6, detection: 0.4, gazeRay: 0 },
  ir: { glasses: true, led: 1, irRays: 1, cameraCones: 0, glints: 0.8, detection: 0, gazeRay: 0 },
  cameras: { glasses: true, led: 0.8, irRays: 0.3, cameraCones: 1, glints: 1, detection: 1, gazeRay: 0 },
  scene: { glasses: true, led: 0.6, irRays: 0, cameraCones: 0, glints: 0.6, detection: 0.6, gazeRay: 1 },
  idle: { glasses: true, led: 0.55, irRays: 0, cameraCones: 0, glints: 0.5, detection: 0.45, gazeRay: 0 },
};

export const visualsFor = (mode: TrackerMode): TrackerVisuals => VISUALS[mode];

const STEP_MODES: TrackerMode[] = ["ir", "cameras", "scene", "idle"];

/** The "How eye tracking works" steps, in order, light up the matching parts. */
export const modeForExplainerStep = (step: number): TrackerMode =>
  STEP_MODES[Math.min(Math.max(Math.trunc(step), 0), STEP_MODES.length - 1)];

/** Frame-rate independent easing of a value toward its target. */
export const approach = (current: number, target: number, dtSeconds: number, rate = 6) =>
  current + (target - current) * (1 - Math.exp(-rate * Math.max(0, dtSeconds)));

/** Window event that sets the tracker mode (sent by the explainer). */
export const TRACKER_MODE_EVENT = "eyetracker:mode";
