import { useEffect, useRef } from "react";
import { pupilState } from "../lib/eyeCameraFeed";
import { liveGaze } from "../lib/gazeState";
import { PALETTE } from "../lib/palette";

const W = 240;
const H = 140;

/** One eye as an infrared camera sees it, with the tracker's detection drawn on top. */
function drawEye(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, t: number, mirror: number) {
  const s = pupilState({ x: liveGaze.x * mirror, y: liveGaze.y }, t);
  const toX = (x: number) => cx + x * (w / 2) * mirror;
  const toY = (y: number) => cy + y * (h / 2);
  const r = Math.min(w, h) / 2;

  // Skin and eye opening in infrared: grey, low contrast.
  ctx.fillStyle = "#3b3b3b";
  ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.46, h * 0.36, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#bdbdbd";
  ctx.fill();
  // Iris (grey in IR) and the very dark pupil.
  const px = toX(s.pupil.x);
  const py = toY(s.pupil.y);
  ctx.beginPath();
  ctx.ellipse(px, py, s.pupil.rx * r * 2.3, s.pupil.ry * r * 2.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#6c6c6c";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(px, py, s.pupil.rx * r, s.pupil.ry * r, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#050505";
  ctx.fill();
  // Glints: the infrared LEDs reflected on the cornea.
  ctx.fillStyle = "#ffffff";
  for (const g of s.glints) {
    ctx.beginPath();
    ctx.arc(toX(g.x), toY(g.y), 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Detection: fitted pupil ellipse, centre cross, pupil-to-glint vector.
  ctx.strokeStyle = PALETTE.detection;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(px, py, s.pupil.rx * r + 3, s.pupil.ry * r + 3, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px - 7, py);
  ctx.lineTo(px + 7, py);
  ctx.moveTo(px, py - 7);
  ctx.lineTo(px, py + 7);
  ctx.stroke();
  ctx.strokeStyle = "#ffcf4a";
  ctx.beginPath();
  ctx.moveTo(toX(s.glintCentre.x), toY(s.glintCentre.y));
  ctx.lineTo(px, py);
  ctx.stroke();
  return s;
}

/**
 * Live view of the character's two eye cameras: follows where he is looking
 * (liveGaze, written by the 3D scene) and shows how the tracker finds the
 * pupil and the corneal reflections.
 */
const EyeCameraFeed = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);
    let frame = 0;
    const draw = (t: number) => {
      ctx.fillStyle = "#0b0f0c";
      ctx.fillRect(0, 0, W, H);
      const eyeW = 104;
      const eyeH = 78;
      const left = drawEye(ctx, 62, 62, eyeW, eyeH, t, 1);
      drawEye(ctx, 178, 62, eyeW, eyeH, t, 1);
      ctx.fillStyle = PALETTE.cream;
      ctx.font = "600 9px Geist, sans-serif";
      ctx.fillText("EYE CAM L · IR", 12, 16);
      ctx.fillText("EYE CAM R · IR", 128, 16);
      ctx.fillStyle = PALETTE.detection;
      ctx.fillText(`pupil ${left.diameterMm.toFixed(1)} mm`, 12, 118);
      ctx.fillText(`gaze x ${liveGaze.x >= 0 ? "+" : ""}${liveGaze.x.toFixed(2)}  y ${liveGaze.y >= 0 ? "+" : ""}${liveGaze.y.toFixed(2)}`, 12, 132);
      ctx.fillStyle = "#ff5a5a";
      ctx.fillText("● tracking", 182, 132);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="etx-feed"
      role="img"
      aria-label="Live infrared view of both eyes: the tracker outlines the pupil and finds the reflections of the infrared lights"
      style={{ width: "100%", aspectRatio: `${W} / ${H}` }}
    />
  );
};

export default EyeCameraFeed;
