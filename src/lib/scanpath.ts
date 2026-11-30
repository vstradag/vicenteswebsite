import params from "../data/gazeParams.json";

/**
 * Synthetic scanpaths for the "Through the eye tracker" demo.
 *
 * Fixation durations, saccade amplitudes and saccade durations are sampled
 * from distributions fitted to 43,615 real fixations (src/data/gazeParams.json).
 * Where the eyes land is chosen from a visual-salience map of the artwork,
 * with inhibition of return (people rarely re-fixate the same spot at once).
 * It is a model of looking behaviour, not a replay of a real participant.
 */

export type Fixation = {
  /** Position, 0–1 across the image width / height. */
  x: number;
  y: number;
  /** Start time and duration in ms from the beginning of viewing. */
  start: number;
  duration: number;
};

export type ViewingMode = "glance" | "slow";

export const MODES: Record<ViewingMode, { label: string; seconds: number; durationScale: number; amplitudeScale: number }> = {
  // A passing glance: a few seconds of ordinary fixations.
  glance: { label: "Passing glance", seconds: 3, durationScale: 1, amplitudeScale: 1 },
  // Slow looking: much longer viewing with longer, more local fixations.
  // Illustrative scaling, not a fitted model of the slow-looking study.
  slow: { label: "Slow looking", seconds: 30, durationScale: 1.6, amplitudeScale: 0.8 },
};

export type Saliency = { gridW: number; gridH: number; saliency: number[]; w: number; h: number };

/** Small deterministic PRNG so a given seed always draws the same path. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number) {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

const lognormal = (rand: () => number, mu: number, sigma: number) => Math.exp(mu + sigma * gaussian(rand));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function saliencyAt(s: Saliency, x: number, y: number) {
  const gx = clamp(Math.floor(x * s.gridW), 0, s.gridW - 1);
  const gy = clamp(Math.floor(y * s.gridH), 0, s.gridH - 1);
  return s.saliency[gy * s.gridW + gx] / 99;
}

export function generateScanpath(s: Saliency, mode: ViewingMode, seed = 1): Fixation[] {
  const rand = mulberry32(seed);
  const cfg = MODES[mode];
  const total = cfg.seconds * 1000;
  const aspect = s.w / s.h; // amplitudes are in units of image height
  const fd = params.fixationDurationMs.lognormal;
  const sa = params.saccadeAmplitude.lognormal;

  const path: Fixation[] = [];
  // Viewers usually start near the centre, then move to salient regions.
  let x = 0.5 + gaussian(rand) * 0.04;
  let y = 0.45 + gaussian(rand) * 0.04;
  let t = 0;

  while (t < total) {
    const duration = clamp(lognormal(rand, fd.mu, fd.sigma) * cfg.durationScale, 80, 4000);
    path.push({ x, y, start: t, duration: Math.min(duration, total - t) });
    t += duration;

    // Saccade: sample an amplitude, then pick among candidate landing points
    // weighted by salience and penalised near recent fixations.
    const amp = clamp(lognormal(rand, sa.mu, sa.sigma) * cfg.amplitudeScale, 0.03, 0.9);
    let best = { x, y, w: -1 };
    let sum = 0;
    const candidates: { x: number; y: number; w: number }[] = [];
    for (let i = 0; i < 28; i++) {
      const a = rand() * Math.PI * 2;
      const r = amp * (0.75 + rand() * 0.5);
      const cx = x + (Math.cos(a) * r) / aspect;
      const cy = y + Math.sin(a) * r;
      if (cx < 0.02 || cx > 0.98 || cy < 0.02 || cy > 0.98) continue;
      let ior = 1;
      for (const f of path.slice(-6)) {
        const d2 = ((cx - f.x) * aspect) ** 2 + (cy - f.y) ** 2;
        ior *= 1 - 0.85 * Math.exp(-d2 / (2 * 0.06 ** 2));
      }
      const w = saliencyAt(s, cx, cy) ** 2 * ior + 1e-4;
      candidates.push({ x: cx, y: cy, w });
      sum += w;
    }
    if (candidates.length) {
      let pick = rand() * sum;
      for (const c of candidates) {
        pick -= c.w;
        if (pick <= 0) {
          best = c;
          break;
        }
      }
      if (best.w < 0) best = candidates[candidates.length - 1];
      x = best.x;
      y = best.y;
    } else {
      // Near an edge with no valid landing point: drift back towards the centre.
      x += (0.5 - x) * 0.4;
      y += (0.5 - y) * 0.4;
    }
    // Saccades take tens of milliseconds, longer for bigger jumps.
    t += 18 + 60 * amp;
  }
  return path;
}

/** Summary numbers shown next to the demo. */
export function summarise(path: Fixation[], upTo = Infinity) {
  const seen = path.filter((f) => f.start <= upTo);
  const visited = new Set(seen.map((f) => `${Math.floor(f.x * 8)}:${Math.floor(f.y * 8)}`));
  const mean = seen.length ? seen.reduce((a, f) => a + f.duration, 0) / seen.length : 0;
  return { fixations: seen.length, meanDuration: Math.round(mean), coverage: Math.round((visited.size / 64) * 100) };
}

/** Where the eyes are at time t: on a fixation (with tiny tremor) or mid-saccade. */
export function gazeAt(path: Fixation[], t: number, rand: () => number = Math.random) {
  if (!path.length) return { x: 0.5, y: 0.5, index: -1, fixating: false };
  let i = 0;
  while (i + 1 < path.length && path[i + 1].start <= t) i++;
  const f = path[i];
  const end = f.start + f.duration;
  if (t <= end || i + 1 >= path.length) {
    const jitter = 0.0025;
    return { x: f.x + (rand() - 0.5) * jitter, y: f.y + (rand() - 0.5) * jitter, index: i, fixating: true };
  }
  const next = path[i + 1];
  const k = Math.min(1, (t - end) / Math.max(1, next.start - end));
  const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; // fast-in, fast-out like a saccade
  return { x: f.x + (next.x - f.x) * e, y: f.y + (next.y - f.y) * e, index: i, fixating: false };
}
