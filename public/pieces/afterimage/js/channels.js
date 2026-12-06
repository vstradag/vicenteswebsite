/**
 * The channels, in programme order. `mode` picks the picture in COMPOSITE_FS;
 * `lines` adds the scan-processor raster on top (its mode is the phosphor
 * decay of the last frame). `nod` names the Steina work a channel answers.
 */
export const CHANNELS = [
  { name: "Time layers", nod: "the picture keyed over its own past", mode: 0 },
  { name: "Monitor wall", nod: "after Matrix I", mode: 1 },
  { name: "Scan processor", nod: "after Violin Power", mode: 2, lines: true },
  { name: "Noise field", nod: "after Noisefields", mode: 3 },
  { name: "Mirror sphere", nod: "after Machine Vision", mode: 4 },
  { name: "Time slit", nod: "each line a moment later", mode: 5 },
  { name: "Feedback", nod: "the camera filming its own screen", mode: 6 },
];
