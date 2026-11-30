import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import params from "../data/gazeParams.json";
import { GAZE_ARTWORKS, saliencyFor } from "../data/gazeArtworks";
import { generateScanpath, gazeAt, MODES, summarise, type Fixation, type ViewingMode } from "../lib/scanpath";
import "./styles/GazeLab.css";

type Layer = "scanpath" | "heatmap";

const HEAT_W = 240;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Colour ramp for the heatmap: transparent → green → yellow → red. */
function heatColour(v: number): [number, number, number, number] {
  if (v <= 0.03) return [0, 0, 0, 0];
  const stops: [number, number, number, number][] = [
    [0.0, 30, 160, 70],
    [0.45, 97, 240, 139],
    [0.75, 245, 230, 80],
    [1.0, 240, 70, 50],
  ];
  let a = stops[0];
  let b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (v >= stops[i][0] && v <= stops[i + 1][0]) {
      a = stops[i];
      b = stops[i + 1];
      break;
    }
  }
  const k = (v - a[0]) / Math.max(1e-6, b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k, Math.min(205, v * 260)];
}

const fmtTime = (ms: number) => `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${(Math.floor(ms / 100) / 10 % 60).toFixed(1).padStart(4, "0")}`;

/**
 * "Through the eye tracker": what the scene camera of a pair of eye-tracking
 * glasses would show while someone looks at an artwork.
 */
const GazeLab = () => {
  const [artIndex, setArtIndex] = useState(0);
  const [mode, setMode] = useState<ViewingMode>("glance");
  const [layer, setLayer] = useState<Layer>("scanpath");
  const [seed, setSeed] = useState(7);
  const [elapsed, setElapsed] = useState(0);
  const [visible, setVisible] = useState(false);

  const art = GAZE_ARTWORKS[artIndex];
  const sal = saliencyFor(art.slug);
  const path = useMemo<Fixation[]>(() => generateScanpath(sal, mode, seed), [sal, mode, seed]);
  const total = MODES[mode].seconds * 1000;

  const sectionRef = useRef<HTMLElement>(null);
  const gazeRef = useRef<HTMLDivElement>(null);
  const heatRef = useRef<HTMLCanvasElement>(null);
  const intensity = useRef<Float32Array | null>(null);
  const drawnUpTo = useRef(-1);
  const startRef = useRef(0);
  const elapsedRef = useRef(0);

  const heatH = Math.round((HEAT_W * sal.h) / sal.w);

  // Only animate while the section is on screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const resetHeat = useCallback(() => {
    intensity.current = new Float32Array(HEAT_W * heatH);
    drawnUpTo.current = -1;
    const ctx = heatRef.current?.getContext("2d");
    ctx?.clearRect(0, 0, HEAT_W, heatH);
  }, [heatH]);

  const paintHeat = useCallback(
    (upToIndex: number) => {
      const buf = intensity.current;
      const ctx = heatRef.current?.getContext("2d");
      if (!buf || !ctx || upToIndex <= drawnUpTo.current) return;
      const radius = HEAT_W * 0.07;
      for (let i = drawnUpTo.current + 1; i <= upToIndex; i++) {
        const f = path[i];
        const cx = f.x * HEAT_W;
        const cy = f.y * heatH;
        const w = f.duration / 300;
        const r2 = radius * radius;
        const reach = radius * 3; // ~3 sigma, so blobs fade out with no visible edge
        for (let y = Math.max(0, Math.floor(cy - reach)); y < Math.min(heatH, cy + reach); y++) {
          for (let x = Math.max(0, Math.floor(cx - reach)); x < Math.min(HEAT_W, cx + reach); x++) {
            const d2 = (x - cx) ** 2 + (y - cy) ** 2;
            buf[y * HEAT_W + x] += w * Math.exp(-d2 / (2 * r2));
          }
        }
      }
      drawnUpTo.current = upToIndex;
      let max = 0;
      for (const v of buf) max = Math.max(max, v);
      const img = ctx.createImageData(HEAT_W, heatH);
      for (let i = 0; i < buf.length; i++) {
        const [r, g, b, a] = heatColour(max ? buf[i] / max : 0);
        img.data[i * 4] = r;
        img.data[i * 4 + 1] = g;
        img.data[i * 4 + 2] = b;
        img.data[i * 4 + 3] = a;
      }
      ctx.putImageData(img, 0, 0);
    },
    [path, heatH]
  );

  // Restart whenever the path changes.
  useEffect(() => {
    resetHeat();
    elapsedRef.current = reducedMotion() ? total : 0;
    setElapsed(elapsedRef.current);
  }, [path, resetHeat, total]);

  // Playback loop: move the gaze dot every frame, update React state ~8×/s.
  useEffect(() => {
    if (!visible) return;
    if (reducedMotion()) {
      paintHeat(path.length - 1);
      return;
    }
    let frame = 0;
    let lastState = 0;
    // Resume where we paused (e.g. after scrolling away and back).
    startRef.current = performance.now() - elapsedRef.current;
    const tick = (now: number) => {
      const t = Math.min(total, now - startRef.current);
      elapsedRef.current = t;
      const g = gazeAt(path, t);
      if (gazeRef.current) {
        gazeRef.current.style.left = `${g.x * 100}%`;
        gazeRef.current.style.top = `${g.y * 100}%`;
        gazeRef.current.dataset.state = g.fixating ? "fix" : "sac";
      }
      if (g.fixating && g.index > drawnUpTo.current) paintHeat(g.index);
      if (now - lastState > 120 || t >= total) {
        lastState = now;
        setElapsed(t);
      }
      if (t < total) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [visible, path, total, paintHeat]);

  const shown = path.filter((f) => f.start <= elapsed);
  const stats = summarise(path, elapsed);
  const done = elapsed >= total;
  const svgH = (1000 * sal.h) / sal.w;
  const maxDur = Math.max(...path.map((f) => f.duration), 1);

  return (
    <section className="eyelab" id="eyelab" ref={sectionRef} aria-labelledby="eyelab-title">
      <div className="eyelab-head">
        <p className="eyelab-kicker">Eye-tracking lab</p>
        <h2 id="eyelab-title" className="title">
          Through the <span className="eyelab-accent">eye tracker</span>
        </h2>
        <p className="eyelab-intro">
          In my studies people wear eye-tracking glasses while they look at art in museums and on city walls. This is
          what the glasses' camera sees: where the eyes land (fixations), how long they stay, and the quick jumps between
          them (saccades).
        </p>
      </div>

      <div className="eyelab-body">
        <figure
          className={`eyelab-stage eyelab-stage--${layer}`}
          style={{ aspectRatio: `${sal.w} / ${sal.h}`, ["--ar" as string]: sal.w / sal.h }}
        >
          <img src={art.image} alt={`${art.title} by ${art.artist}`} width={sal.w} height={sal.h} loading="lazy" decoding="async" />
          <canvas ref={heatRef} className="eyelab-heat" width={HEAT_W} height={heatH} aria-hidden="true" />
          <svg className="eyelab-path" viewBox={`0 0 1000 ${svgH}`} preserveAspectRatio="none" aria-hidden="true">
            {shown.length > 1 && <polyline points={shown.map((f) => `${f.x * 1000},${f.y * svgH}`).join(" ")} />}
          </svg>
          <div className="eyelab-fixations" aria-hidden="true">
            {shown.map((f, i) => {
              const size = 16 + 30 * Math.sqrt(f.duration / maxDur);
              return (
                <span
                  key={i}
                  className="eyelab-fix"
                  style={{
                    left: `${f.x * 100}%`,
                    top: `${f.y * 100}%`,
                    width: size,
                    height: size,
                    opacity: Math.max(0.3, 1 - (shown.length - 1 - i) * 0.05),
                  }}
                >
                  {shown.length - i <= 9 ? i + 1 : ""}
                </span>
              );
            })}
          </div>
          {!done && <div className="eyelab-gaze" ref={gazeRef} aria-hidden="true" />}
          <div className="eyelab-hud" aria-hidden="true">
            <span className={`eyelab-rec${done ? " is-done" : ""}`}>{done ? "■" : "●"} REC</span>
            <span>
              {fmtTime(elapsed)} / {fmtTime(total)}
            </span>
          </div>
        </figure>

        <div className="eyelab-panel">
          <div className="eyelab-group" role="group" aria-label="Artwork">
            {GAZE_ARTWORKS.map((a, i) => (
              <button
                key={a.slug}
                type="button"
                className={`eyelab-thumb${i === artIndex ? " is-active" : ""}`}
                aria-pressed={i === artIndex}
                onClick={() => setArtIndex(i)}
                data-cursor="disable"
              >
                <img src={a.image} alt="" loading="lazy" />
                <span>{a.short}</span>
              </button>
            ))}
          </div>

          <div className="eyelab-toggles">
            <div className="eyelab-seg" role="group" aria-label="Viewing style">
              {(Object.keys(MODES) as ViewingMode[]).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} data-cursor="disable">
                  {MODES[m].label} <small>{MODES[m].seconds} s</small>
                </button>
              ))}
            </div>
            <div className="eyelab-seg" role="group" aria-label="Display">
              {(["scanpath", "heatmap"] as Layer[]).map((l) => (
                <button key={l} type="button" aria-pressed={layer === l} onClick={() => setLayer(l)} data-cursor="disable">
                  {l === "scanpath" ? "Scanpath" : "Heatmap"}
                </button>
              ))}
            </div>
          </div>

          <dl className="eyelab-stats">
            <div>
              <dd>{stats.fixations}</dd>
              <dt>fixations</dt>
            </div>
            <div>
              <dd>{stats.meanDuration} ms</dd>
              <dt>average fixation</dt>
            </div>
            <div>
              <dd>{stats.coverage}%</dd>
              <dt>of the work explored</dt>
            </div>
          </dl>

          <button type="button" className="eyelab-replay" onClick={() => setSeed((s) => s + 1)} data-cursor="disable">
            {done ? "Watch another viewer" : "Restart with another viewer"}
          </button>

          <figcaption className="eyelab-caption">
            <span>
              <strong>{art.title}</strong>, {art.artist}, {art.year}
            </span>
            <span className="eyelab-credit">{art.credit}</span>
            <a href={art.study.url} target="_blank" rel="noopener noreferrer" data-cursor="disable">
              Related study: {art.study.label} ↗
            </a>
          </figcaption>

          <p className="eyelab-method">
            Simulated viewer. Fixation times and eye jumps are drawn from{" "}
            {params.fixations.toLocaleString("en")} real fixations recorded with a Tobii eye tracker ({params.participants}{" "}
            viewers, median fixation {params.fixationDurationMs.median} ms); where the eyes land follows a visual-salience
            map of the image. "Slow looking" lengthens viewing and fixations for illustration.
          </p>
        </div>
      </div>
    </section>
  );
};

export default GazeLab;
