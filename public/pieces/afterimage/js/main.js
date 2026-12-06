/**
 * Afterimage: a live camera piece after Steina.
 *
 * Camera (or test signal) → 4:3 capture canvas, 30 frames a second → ring of
 * the last ~3 s on the GPU → the current channel reads the past at chosen
 * delays → the glass pass to the screen. The programme changes channel by
 * itself; the visitor can step, hold, or go full screen.
 */
import { CHANNELS } from "./channels.js";
import { createRenderer } from "./renderer.js";
import { cameraMessage, cameraSupported, createCapture, openCamera, testSignal } from "./sources.js";
import { createProgramme } from "./timeline.js";

const CAP_W = 384;
const CAP_H = 288;
const CAPTURE_MS = 1000 / 30;
const DWELL_MS = 35_000;
const ROLL_MS = 900;
const OSD_MS = 4000;
const IDLE_MS = 3000;
const ATTRACT_CHANNEL = 1; // the monitor wall runs behind the intro

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const motion = reduced ? 0.25 : 1;
const frames = matchMedia("(pointer: coarse)").matches ? 64 : 96;

const $ = (sel) => /** @type {HTMLElement} */ (document.querySelector(sel));
const root = $("[data-root]");
const intro = $("[data-intro]");
const msg = $("[data-msg]");
const osd = $("[data-osd]");
const modeEl = $("[data-mode]");
const controls = $("[data-controls]");
const startBtn = /** @type {HTMLButtonElement} */ ($("[data-start]"));
const testBtn = /** @type {HTMLButtonElement} */ ($("[data-test]"));
const holdBtn = $('[data-act="hold"]');
const fsBtn = $('[data-act="fullscreen"]');
const offBtn = $('[data-act="off"]');

const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const fullscreenAvailable = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);

function requestFullscreen() {
  if (isFullscreen()) return;
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  try {
    req?.call(el)?.catch?.(() => {}); // refused is fine; the button stays
  } catch {
    /* not offered here */
  }
}

function toggleFullscreen() {
  if (!isFullscreen()) return requestFullscreen();
  (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
}

let renderer = null;
try {
  renderer = createRenderer($("[data-screen]"), { capW: CAP_W, capH: CAP_H, frames });
} catch (err) {
  console.error(err);
  msg.textContent = "This piece needs WebGL 2, which this browser does not offer.";
}

const capture = createCapture(CAP_W, CAP_H);
let source = testSignal();
let lastCapture = -Infinity;
let live = false;
let shown = -1;
const programme = createProgramme({
  count: CHANNELS.length,
  dwellMs: DWELL_MS,
  rollMs: ROLL_MS,
  now: performance.now(),
});

function setSource(next) {
  source.stop();
  source = next;
  renderer.clear();
  lastCapture = -Infinity;
}

// --- On-screen display and controls -------------------------------------

let osdTimer = 0;
function flashOsd() {
  osd.classList.add("is-on");
  clearTimeout(osdTimer);
  osdTimer = setTimeout(() => osd.classList.remove("is-on"), OSD_MS);
}

function showChannel(i) {
  shown = i;
  $("[data-osd-ch]").textContent = `CH ${i + 1}`;
  $("[data-osd-name]").textContent = CHANNELS[i].name;
  $("[data-osd-nod]").textContent = CHANNELS[i].nod;
  flashOsd();
}

let idleTimer = 0;
function wake() {
  if (!live) return;
  root.classList.add("is-awake");
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (controls.matches(":hover, :focus-within")) wake();
    else root.classList.remove("is-awake");
  }, IDLE_MS);
}

function setHold(on) {
  programme.setHold(on, performance.now());
  holdBtn.setAttribute("aria-pressed", String(on));
  modeEl.textContent = on ? "❚❚ HOLD" : "▶ AUTO";
}

function syncFullscreenButton() {
  fsBtn.hidden = !fullscreenAvailable();
  fsBtn.textContent = isFullscreen() ? "Exit full screen" : "Full screen";
}

function goLive(kind) {
  live = true;
  root.classList.add("is-live");
  intro.hidden = true;
  osd.hidden = modeEl.hidden = controls.hidden = false;
  offBtn.textContent = kind === "camera" ? "Camera off" : "Stop";
  setHold(false);
  programme.go(0, performance.now());
  shown = -1;
  syncFullscreenButton();
  wake();
}

function stopLive() {
  setSource(testSignal());
  live = false;
  root.classList.remove("is-live", "is-awake");
  osd.hidden = modeEl.hidden = controls.hidden = true;
  intro.hidden = false;
  msg.textContent = "";
  startBtn.disabled = testBtn.disabled = false;
  startBtn.focus();
}

async function startCamera() {
  if (!cameraSupported()) {
    msg.textContent = "This browser does not offer the camera on this page. You can still watch the test signal.";
    return;
  }
  startBtn.disabled = testBtn.disabled = true;
  msg.textContent = "Starting the camera…";
  requestFullscreen(); // from the click; the camera prompt may end it, the button brings it back
  try {
    const cam = await openCamera();
    setSource(cam);
    msg.textContent = "";
    goLive("camera");
  } catch (err) {
    msg.textContent = cameraMessage(err);
    startBtn.disabled = testBtn.disabled = false;
  }
}

function startTest() {
  setSource(testSignal());
  requestFullscreen();
  goLive("test");
}

// --- Input -------------------------------------------------------------

startBtn.addEventListener("click", startCamera);
testBtn.addEventListener("click", startTest);

controls.addEventListener("click", (e) => {
  const btn = e.target instanceof Element ? e.target.closest("[data-act]") : null;
  if (!btn) return;
  const now = performance.now();
  switch (btn.getAttribute("data-act")) {
    case "prev":
      programme.prev(now);
      break;
    case "next":
      programme.next(now);
      break;
    case "hold":
      setHold(!programme.held);
      flashOsd();
      break;
    case "fullscreen":
      toggleFullscreen();
      break;
    case "off":
      stopLive();
      break;
  }
});
controls.addEventListener("focusin", wake);

window.addEventListener("pointermove", wake);
window.addEventListener("pointerdown", wake);
window.addEventListener("keydown", (e) => {
  if (!live) return;
  wake();
  if (e.target instanceof HTMLButtonElement && (e.key === " " || e.key === "Enter")) return;
  const now = performance.now();
  if (e.key === "ArrowRight") programme.next(now);
  else if (e.key === "ArrowLeft") programme.prev(now);
  else if (/^[1-9]$/.test(e.key) && Number(e.key) <= CHANNELS.length) programme.go(Number(e.key) - 1, now);
  else if (e.key === " " || e.key === "h") setHold(!programme.held);
  else if (e.key === "f") toggleFullscreen();
  else return;
  e.preventDefault();
  flashOsd();
});

document.addEventListener("fullscreenchange", syncFullscreenButton);
document.addEventListener("webkitfullscreenchange", syncFullscreenButton);
window.addEventListener("resize", () => renderer?.resize());
window.addEventListener("pagehide", () => source.stop());

$("[data-screen]").addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  stopLive();
  msg.textContent = "The graphics card dropped the picture. Reload the page to start again.";
  startBtn.disabled = testBtn.disabled = true;
});

// --- Loop ---------------------------------------------------------------

function loop(now) {
  requestAnimationFrame(loop);
  if (now - lastCapture >= CAPTURE_MS - 2 && source.ready()) {
    renderer.push(capture.take(source));
    lastCapture = now;
  }
  const { index, settle } = live ? programme.at(now) : { index: ATTRACT_CHANNEL, settle: 1 };
  if (live && index !== shown) showChannel(index);
  renderer.draw(CHANNELS[index], { time: now / 1000, settle, motion });
}

// The buttons start disabled in the HTML ("Loading the piece…"), so they
// look ready only once this script can act on a click.
if (renderer) {
  renderer.resize();
  requestAnimationFrame(loop);
  startBtn.disabled = testBtn.disabled = false;
  msg.textContent = "";
}
