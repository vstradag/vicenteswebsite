/**
 * GLSL for Afterimage (WebGL 2).
 *
 * The camera's last few seconds live in a texture array (one layer per
 * frame). `past(uv, delay)` reads the picture `delay` frames ago; that is the
 * one place a delay becomes a layer.
 */

const HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
`;

const HASH = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
`;

const HISTORY = `
uniform sampler2DArray u_history;
uniform int u_head;
uniform int u_count;
uniform int u_cap;

float layerFor(float delay) {
  float d = clamp(floor(delay + 0.5), 0.0, float(u_count - 1));
  return mod(float(u_head) - d + float(u_cap), float(u_cap));
}
vec3 past(vec2 p, float delay) {
  return texture(u_history, vec3(p, layerFor(delay))).rgb;
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
`;

/** One triangle that covers the screen. */
export const FULLSCREEN_VS = `${HEADER}
layout(location = 0) in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

/** The channels that are pictures (everything but the scan processor). */
export const COMPOSITE_FS = `${HEADER}${HASH}${HISTORY}
in vec2 v_uv;
out vec4 o;
uniform int u_mode;
uniform float u_time;
uniform float u_motion;   // 1, or less for prefers-reduced-motion
uniform vec2 u_res;       // target size in pixels
uniform sampler2D u_prev; // last output, for feedback and phosphor decay

const float PIC = 4.0 / 3.0;
const float PI = 3.14159265;

// Screen uv to picture uv so the 4:3 picture fills a box of this aspect.
vec2 coverIn(vec2 uv, float aspect) {
  vec2 p = uv - 0.5;
  if (aspect > PIC) p.y *= PIC / aspect; else p.x *= aspect / PIC;
  return p + 0.5;
}
vec2 cover(vec2 uv) { return coverIn(uv, u_res.x / u_res.y); }
float mirrorRepeat(float x) { return 1.0 - abs(1.0 - mod(x, 2.0)); }

vec3 hueRotate(vec3 c, float a) {
  const mat3 toYIQ = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
  const mat3 toRGB = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
  vec3 yiq = toYIQ * c;
  float h = atan(yiq.z, yiq.y) + a;
  yiq.yz = length(yiq.yz) * 1.03 * vec2(cos(h), sin(h));
  return toRGB * yiq;
}

// 1. Time layers: red is now, green a quarter second ago, blue half a
//    second ago. Where now is dark, two seconds ago shows through.
vec3 timeLayers(vec2 uv) {
  vec2 p = cover(uv);
  float a = luma(past(p, 0.0));
  vec3 col = vec3(a, luma(past(p, 8.0)), luma(past(p, 16.0)));
  float far = luma(past(p, 60.0));
  float key = smoothstep(0.16, 0.32, a);
  return mix(vec3(0.22, 0.45, 1.0) * far * 1.3, col, key);
}

// 2. Monitor wall: each monitor a little later than the one before; the
//    picture slides sideways from monitor to monitor.
vec3 monitorWall(vec2 uv) {
  float aspect = u_res.x / u_res.y;
  vec2 grid = aspect >= 1.0 ? vec2(4.0, 3.0) : vec2(2.0, 4.0);
  vec2 g = uv * grid;
  vec2 cell = floor(g);
  vec2 local = fract(g);

  vec2 d = abs(local - 0.5) - vec2(0.43, 0.41) + 0.05;
  float screenMask = 1.0 - smoothstep(0.0, 0.01, length(max(d, 0.0)) - 0.05);

  float row = cell.y;
  float dir = mod(row, 2.0) < 0.5 ? 1.0 : -1.0;
  float x = g.x + u_time * dir * (0.05 + 0.035 * row) * u_motion;
  float col = mod(floor(x), grid.x);
  float k = row * grid.x + col;
  vec2 pu = vec2(fract(x), local.y);
  pu = (pu - 0.5) / vec2(0.86, 0.82) + 0.5;
  if (mod(k, 5.0) == 2.0) pu.y = fract(pu.y + u_time * 0.12 * u_motion); // this one never locked
  float cellAspect = (u_res.x / grid.x) / (u_res.y / grid.y);
  float lum = luma(past(coverIn(pu, cellAspect), k * 5.0));

  vec3 tint = mod(k, 3.0) == 0.0 ? vec3(0.86, 0.93, 1.0)
            : mod(k, 3.0) == 1.0 ? vec3(0.55, 0.72, 1.0)
            : vec3(0.72, 1.0, 0.82);
  vec3 bezel = vec3(0.025) + 0.02 * (1.0 - length(local - 0.5));
  return mix(bezel, tint * lum * 1.1, screenMask);
}

// 3. Noise field: coloured noise keyed by the picture; inside the circle
//    the key turns over. Movement flares up as white noise.
vec3 noiseField(vec2 uv) {
  vec2 p = cover(uv);
  vec3 now = past(p, 0.0);
  float motion = smoothstep(0.06, 0.24, distance(now, past(p, 10.0)));
  float frame = floor(u_time * mix(6.0, 30.0, u_motion));
  vec2 px = floor(gl_FragCoord.xy / 2.0);
  vec3 n = vec3(hash(px + frame), hash(px + frame + 17.0), hash(px + frame + 41.0));
  n = pow(n, vec3(2.0));
  vec2 c = (uv - 0.5) * vec2(u_res.x / u_res.y, 1.0);
  float radius = 0.34 + 0.02 * sin(u_time * 0.4);
  float inside = 1.0 - smoothstep(radius - 0.004, radius + 0.004, length(c));
  float key = smoothstep(0.30, 0.55, luma(now));
  key = mix(key, 1.0 - key, inside);
  return n * key * 1.4 + vec3(hash(px + frame + 77.0)) * motion * 0.7;
}

// 4. Mirror sphere: the room two seconds ago, panning like a turning
//    camera, and the live picture caught in a turning silver ball.
vec3 mirrorSphere(vec2 uv) {
  vec2 p = cover(uv);
  vec3 room = past(vec2(mirrorRepeat(p.x + u_time * 0.025 * u_motion), p.y), 60.0) * 0.42;
  vec2 c = (uv - 0.5) * vec2(u_res.x / u_res.y, 1.0);
  float R = 0.37;
  vec2 n = c / R;
  float r = length(n);
  if (r >= 1.0) return room * (0.8 + 0.2 * smoothstep(1.0, 1.25, r));
  float z = sqrt(1.0 - r * r);
  float theta = asin(r) / (0.5 * PI);
  vec2 dir = r > 0.0 ? n / r : vec2(0.0);
  vec2 q = dir * theta * 0.5;
  vec2 pu = vec2(mirrorRepeat(q.x + 0.5 + u_time * 0.04 * u_motion), q.y + 0.5);
  vec3 live = past(coverIn(pu, 1.0), 0.0);
  float spec = pow(max(0.0, dot(normalize(vec3(n, z)), normalize(vec3(-0.45, 0.55, 1.0)))), 60.0);
  return live * (0.3 + 0.7 * z) + spec * 0.55;
}

// 5. Time slit: every line of the picture is a moment later than the line
//    above it; a slow wave runs through the delays.
vec3 timeSlit(vec2 uv) {
  vec2 p = cover(uv);
  float wave = 0.5 + 0.5 * sin(p.y * 2.0 * PI - u_time * 0.35 * u_motion);
  float t = mix(1.0 - p.y, wave, 0.35);
  vec3 col = past(p, t * float(u_cap - 1));
  return col * mix(vec3(1.0, 0.96, 0.9), vec3(0.7, 0.82, 1.05), t);
}

// 6. Feedback: the camera filming its own screen. Bright parts of the live
//    picture key in; the rest is the picture of the picture, turning.
vec3 feedback(vec2 uv) {
  float aspect = u_res.x / u_res.y;
  vec2 c = (uv - 0.5) * vec2(aspect, 1.0);
  float a = 0.004 + 0.01 * u_motion;
  c = mat2(cos(a), sin(a), -sin(a), cos(a)) * c * 0.982;
  vec2 fu = c / vec2(aspect, 1.0) + 0.5;
  vec3 fb = vec3(0.0);
  if (all(greaterThanEqual(fu, vec2(0.0))) && all(lessThanEqual(fu, vec2(1.0)))) {
    fb = max(hueRotate(texture(u_prev, fu).rgb, 0.06) * 0.95 - 1.0 / 255.0, 0.0);
  }
  vec3 now = past(cover(uv), 0.0);
  return mix(fb, now, smoothstep(0.36, 0.62, luma(now)));
}

void main() {
  vec3 col;
  if (u_mode == 0) col = timeLayers(v_uv);
  else if (u_mode == 1) col = monitorWall(v_uv);
  else if (u_mode == 3) col = noiseField(v_uv);
  else if (u_mode == 4) col = mirrorSphere(v_uv);
  else if (u_mode == 5) col = timeSlit(v_uv);
  else if (u_mode == 6) col = feedback(v_uv);
  else col = max(texture(u_prev, v_uv).rgb * 0.8 - 1.5 / 255.0, 0.0); // phosphor decay
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

/** Scan processor: one line per raster row; brightness lifts the line. */
export const LINES_VS = `${HEADER}${HISTORY}
layout(location = 0) in vec2 a_grid; // x along the line, y which line (0..1)
uniform float u_delay;
uniform float u_amp;
uniform float u_tilt;
uniform vec2 u_fit;
out float v_lum;
void main() {
  float lum = luma(past(a_grid, u_delay));
  v_lum = lum;
  vec2 xy = a_grid * 2.0 - 1.0;
  float y = xy.y * cos(u_tilt) + lum * u_amp * sin(u_tilt);
  gl_Position = vec4(xy.x * u_fit.x, y * u_fit.y, 0.0, 1.0);
}`;

export const LINES_FS = `${HEADER}
in float v_lum;
uniform vec3 u_color;
out vec4 o;
void main() {
  o = vec4(u_color * (0.3 + 0.9 * v_lum), 1.0);
}`;

/** The glass: scanlines, a little barrel and colour bleed, the roll on a channel change. */
export const SCREEN_FS = `${HEADER}${HASH}
in vec2 v_uv;
out vec4 o;
uniform sampler2D u_img;
uniform float u_settle; // 0 just after a channel change, 1 when locked
uniform float u_time;
uniform float u_motion;
uniform vec2 u_screen;

void main() {
  vec2 uv = v_uv;
  float roll = 1.0 - u_settle;
  roll = roll * roll * (3.0 - 2.0 * roll);
  uv.y = fract(uv.y + roll * 1.6 * u_motion);
  uv.x += roll * 0.05 * sin(uv.y * 38.0 + u_time * 21.0) * u_motion;
  float blank = mix(1.0, smoothstep(0.0, 0.05, uv.y) * smoothstep(1.0, 0.95, uv.y), step(0.001, roll));

  vec2 c = uv * 2.0 - 1.0;
  c *= 1.0 + 0.025 * dot(c, c);
  vec2 q = c * 0.5 + 0.5;
  if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) {
    o = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  float off = 1.5 / u_screen.x;
  vec3 col = vec3(
    texture(u_img, q + vec2(off, 0.0)).r,
    texture(u_img, q).g,
    texture(u_img, q - vec2(off, 0.0)).b);
  float s = 0.5 + 0.5 * cos(gl_FragCoord.y * 2.0 * 3.14159265 / 3.0);
  col *= 0.84 + 0.16 * s;
  col *= 1.0 + 0.05 * sin(q.y * 6.2832 - u_time * 0.6);
  col += (hash(gl_FragCoord.xy + fract(u_time) * 100.0) - 0.5) * 0.045;
  col *= 1.0 - 0.18 * dot(c, c);
  o = vec4(clamp(col * blank, 0.0, 1.0), 1.0);
}`;
