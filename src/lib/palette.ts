/**
 * The site's palette for code that cannot read CSS variables (Three.js
 * materials and lights, canvas drawing). The stylesheets read the same
 * colours from the tokens in src/index.css; tests/palette.test.mjs keeps
 * the two in step.
 */
export const PALETTE = {
  ink: "#181818",
  slate: "#3d464b",
  oxblood: "#8a2f2a",
  camel: "#b08a5e",
  cream: "#efe9df",
  paper: "#f4f1eb",
  /** Pupil fits and the tracker's status light: a pale camel that reads on a dark eye image. */
  detection: "#d9b88a",
} as const;
