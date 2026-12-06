/**
 * Picture sources for Afterimage: the visitor's camera, or a test signal for
 * anyone without one. Both are drawn into one small 4:3 capture canvas,
 * already turned so row 0 is the bottom (WebGL's way up).
 */
import { coverCrop } from "./timeline.js";

/** Readable text for a getUserMedia failure. */
export function cameraMessage(err) {
  switch (err?.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Camera access was not allowed. You can still watch with the test signal.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "No camera was found. You can still watch with the test signal.";
    case "NotReadableError":
      return "The camera is busy in another app. Close it there, or use the test signal.";
    default:
      return "The camera could not start. You can still watch with the test signal.";
  }
}

export const cameraSupported = () => !!(window.isSecureContext && navigator.mediaDevices?.getUserMedia);

/** Starts the front camera. Rejects with the browser's error. */
export async function openCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
  });
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play();
  return {
    kind: "camera",
    ready: () => video.readyState >= 2 && video.videoWidth > 0,
    draw(ctx, w, h) {
      const { sx, sy, sw, sh } = coverCrop(video.videoWidth, video.videoHeight, w / h);
      ctx.setTransform(-1, 0, 0, -1, w, h); // mirror, and bottom row first
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
    },
    stop() {
      for (const track of stream.getTracks()) track.stop();
      video.srcObject = null;
    },
  };
}

/** A moving test card: a bright figure on a dark field, so the delays show. */
export function testSignal() {
  const start = performance.now();
  return {
    kind: "test",
    ready: () => true,
    draw(ctx, w, h) {
      const t = (performance.now() - start) / 1000;
      ctx.setTransform(1, 0, 0, -1, 0, h); // bottom row first, not mirrored
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#1a2233");
      g.addColorStop(1, "#06080d");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const bars = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];
      bars.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect((i * w) / bars.length, h * 0.86, w / bars.length + 1, h * 0.14);
      });
      const x = w * (0.5 + 0.28 * Math.sin(t * 0.7));
      const y = h * (0.42 + 0.12 * Math.sin(t * 1.1));
      ctx.fillStyle = "#f2e6da";
      ctx.beginPath();
      ctx.ellipse(x, y, w * 0.085, h * 0.15, 0.15 * Math.sin(t), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x, y + h * 0.36, w * 0.17, h * 0.17, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(w * (0.5 + 0.4 * Math.cos(t * 1.9)), h * (0.3 + 0.2 * Math.sin(t * 2.3)), w * 0.03, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `${Math.round(h * 0.06)}px ui-monospace, Menlo, monospace`;
      ctx.fillStyle = "#e8e8e8";
      ctx.fillText(`TEST SIGNAL  ${t.toFixed(1).padStart(6, " ")}`, w * 0.05, h * 0.1);
    },
    stop() {},
  };
}

/** The 4:3 canvas every source draws into before it goes to the GPU. */
export function createCapture(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { alpha: false });
  return {
    canvas,
    take(source) {
      ctx.save();
      source.draw(ctx, w, h);
      ctx.restore();
      return canvas;
    },
  };
}
