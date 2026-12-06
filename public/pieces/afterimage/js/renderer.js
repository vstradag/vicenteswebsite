/**
 * WebGL 2 side of Afterimage: the frame history (texture array), the
 * channel pass into a ping-pong target, and the glass pass to the screen.
 */
import { COMPOSITE_FS, FULLSCREEN_VS, LINES_FS, LINES_VS, SCREEN_FS } from "./shaders.js";
import { createFrameRing } from "./timeline.js";

const RASTER_LINES = 84;
const RASTER_STEPS = 180;
const INTERNAL_HEIGHT = 576;
const MAX_INTERNAL_WIDTH = 1600;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`Shader did not compile: ${gl.getShaderInfoLog(sh)}`);
  }
  return sh;
}

function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(`Program did not link: ${gl.getProgramInfoLog(p)}`);
  }
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name;
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

function target(gl, w, h) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { tex, fbo, w, h };
}

/** Pairs of points along each raster row, for gl.LINES. */
function rasterVertices() {
  const v = new Float32Array(RASTER_LINES * RASTER_STEPS * 4);
  let i = 0;
  for (let l = 0; l < RASTER_LINES; l++) {
    const y = (l + 0.5) / RASTER_LINES;
    for (let s = 0; s < RASTER_STEPS; s++) {
      v[i++] = s / RASTER_STEPS;
      v[i++] = y;
      v[i++] = (s + 1) / RASTER_STEPS;
      v[i++] = y;
    }
  }
  return v;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ capW: number, capH: number, frames: number }} size
 */
export function createRenderer(canvas, { capW, capH, frames }) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!gl) throw new Error("no-webgl2");

  const composite = program(gl, FULLSCREEN_VS, COMPOSITE_FS);
  const lines = program(gl, LINES_VS, LINES_FS);
  const screen = program(gl, FULLSCREEN_VS, SCREEN_FS);

  const tri = gl.createVertexArray();
  gl.bindVertexArray(tri);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const raster = gl.createVertexArray();
  gl.bindVertexArray(raster);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, rasterVertices(), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const rasterCount = RASTER_LINES * RASTER_STEPS * 2;
  gl.bindVertexArray(null);

  const history = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, history);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, capW, capH, frames);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const ring = createFrameRing(frames);

  let targets = [];
  let current = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ih = INTERNAL_HEIGHT;
    const iw = Math.min(MAX_INTERNAL_WIDTH, Math.max(1, Math.round((ih * w) / h)));
    if (targets[0]?.w === iw && targets[0]?.h === ih) return;
    for (const t of targets) {
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    }
    targets = [target(gl, iw, ih), target(gl, iw, ih)];
  }

  function bindHistory(prog) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, history);
    gl.uniform1i(prog.u.u_history, 0);
    gl.uniform1i(prog.u.u_head, ring.head);
    gl.uniform1i(prog.u.u_count, ring.count);
    gl.uniform1i(prog.u.u_cap, ring.capacity);
  }

  function drawRaster(w, h, time, motion) {
    const pic = capW / capH;
    const aspect = w / h;
    const fit = aspect > pic ? [(pic / aspect) * 0.9, 0.9] : [0.9, (aspect / pic) * 0.9];
    gl.useProgram(lines.p);
    bindHistory(lines);
    gl.uniform2f(lines.u.u_fit, fit[0], fit[1]);
    gl.uniform1f(lines.u.u_amp, 0.42);
    gl.uniform1f(lines.u.u_tilt, 0.55 + 0.25 * Math.sin(time * 0.13 * motion));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(raster);
    gl.uniform1f(lines.u.u_delay, 20);
    gl.uniform3f(lines.u.u_color, 0.55, 0.12, 0.42);
    gl.drawArrays(gl.LINES, 0, rasterCount);
    gl.uniform1f(lines.u.u_delay, 0);
    gl.uniform3f(lines.u.u_color, 0.62, 0.95, 0.72);
    gl.drawArrays(gl.LINES, 0, rasterCount);
    gl.disable(gl.BLEND);
  }

  return {
    get frames() {
      return ring.count;
    },

    /** Store the newest camera frame (a capW × capH canvas, already oriented). */
    push(source) {
      const layer = ring.push();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, history);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, capW, capH, 1, gl.RGBA, gl.UNSIGNED_BYTE, source);
    },

    /** Forget every stored frame (new source). */
    clear() {
      ring.head = -1;
      ring.count = 0;
    },

    resize,

    /**
     * @param {{ mode: number, lines?: boolean }} channel
     * @param {{ time: number, settle: number, motion: number }} state
     */
    draw(channel, { time, settle, motion }) {
      if (!targets.length) resize();
      if (ring.count === 0) return;
      const prev = targets[current];
      const next = targets[1 - current];

      gl.bindFramebuffer(gl.FRAMEBUFFER, next.fbo);
      gl.viewport(0, 0, next.w, next.h);
      gl.useProgram(composite.p);
      bindHistory(composite);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, prev.tex);
      gl.uniform1i(composite.u.u_prev, 1);
      gl.uniform1i(composite.u.u_mode, channel.mode);
      gl.uniform1f(composite.u.u_time, time);
      gl.uniform1f(composite.u.u_motion, motion);
      gl.uniform2f(composite.u.u_res, next.w, next.h);
      gl.bindVertexArray(tri);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (channel.lines) drawRaster(next.w, next.h, time, motion);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(screen.p);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, next.tex);
      gl.uniform1i(screen.u.u_img, 1);
      gl.uniform1f(screen.u.u_settle, settle);
      gl.uniform1f(screen.u.u_time, time);
      gl.uniform1f(screen.u.u_motion, motion);
      gl.uniform2f(screen.u.u_screen, canvas.width, canvas.height);
      gl.bindVertexArray(tri);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      current = 1 - current;
    },
  };
}
