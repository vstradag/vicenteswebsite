/**
 * What an infrared eye camera "sees", as geometry in a unit eye image
 * (x and y from -1 to 1, origin at the eye's centre).
 *
 * Pupil–corneal-reflection tracking: when the eye rotates, the pupil moves a
 * lot in the image while the LED reflections on the cornea (glints) move much
 * less, so the pupil-to-glint vector encodes the gaze direction.
 */
export const LED_COUNT = 8;

export type Gaze = { x: number; y: number };

export type EyeImage = {
  pupil: { x: number; y: number; rx: number; ry: number };
  glintCentre: { x: number; y: number };
  glints: { x: number; y: number }[];
  diameterMm: number;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function pupilState(gaze: Gaze, tMs: number): EyeImage {
  const gx = clamp(gaze.x, -1, 1);
  const gy = clamp(gaze.y, -1, 1);
  // Slow "breathing" of the pupil (hippus) between about 3 and 4.4 mm.
  const diameterMm = 3.7 + 0.45 * Math.sin(tMs / 2300) + 0.25 * Math.sin(tMs / 830);
  const size = 0.16 + (diameterMm - 3.7) * 0.04;
  const turn = Math.hypot(gx, gy);
  const pupil = {
    x: gx * 0.42,
    y: -gy * 0.3,
    rx: size * (1 - 0.28 * Math.abs(gx)),
    ry: size * (1 - 0.28 * Math.abs(gy)) * (1 - 0.05 * turn),
  };
  const glintCentre = { x: pupil.x * 0.35, y: pupil.y * 0.35 };
  const glints = Array.from({ length: LED_COUNT }, (_, i) => {
    const a = (i / LED_COUNT) * Math.PI * 2 + Math.PI / LED_COUNT;
    return { x: glintCentre.x + Math.cos(a) * 0.19, y: glintCentre.y + Math.sin(a) * 0.13 };
  });
  return { pupil, glintCentre, glints, diameterMm };
}
