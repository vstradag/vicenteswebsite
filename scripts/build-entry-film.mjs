#!/usr/bin/env node
/**
 * Cuts the entry film from its generated clips, following the shot list in
 * src/data/entryFilm.json (the page reads the same file to follow the film).
 *
 *   node scripts/build-entry-film.mjs [clips-dir]
 *
 * clips-dir defaults to ~/dev/entry-film-clips. Needs ffmpeg. Writes into
 * public/<dir>, overwriting, so running it twice gives the same files:
 *   - landscape: 1920x1080, for wide screens;
 *   - portrait:  720x1280, for phones held upright. Each shot is cropped
 *     around its `focus` (0 = left edge, 1 = right edge of the frame), or
 *     pans from one focus to the other when `focus` is a pair;
 *   - poster:    a still from `posterAt` (a shot index and seconds into it),
 *     kept off Vicente's own shot.
 *
 * Shot fields: `from` and `length` in seconds; optional `crop` (w:h:x:y) for
 * clips that came back pillarboxed.
 *
 * Grade: a little less saturation and contrast, lifted blacks and fine grain,
 * so clips from different generations sit on one palette (see
 * docs/entry-film/SCRIPT.md).
 */
import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const film = JSON.parse(readFileSync(join(root, "src/data/entryFilm.json"), "utf8"));
const clipsDir = resolve(process.argv[2] ?? join(homedir(), "dev/entry-film-clips"));
const outDir = join(root, "public", film.dir);

const missing = film.shots.map((s) => join(clipsDir, s.clip)).filter((p) => !existsSync(p));
if (missing.length) {
  console.error(`Missing clips:\n  ${missing.join("\n  ")}`);
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const W = 1920;
const H = 1080;
const PORTRAIT_W = Math.round((H * 9) / 16 / 2) * 2; // 608: a 9:16 window of the frame
const GRADE = "eq=saturation=0.84:contrast=0.95,curves=all='0/0.045 0.5/0.49 1/0.95',noise=alls=5:allf=t";

/** Left edge of the portrait window over time, as an ffmpeg expression in t. */
function portraitX({ focus = 0.5, length }) {
  const [a, b] = Array.isArray(focus) ? focus : [focus, focus];
  const centre = `${a * W}+${(b - a) * W}*t/${length}`;
  return `'clip(${centre}-${PORTRAIT_W / 2},0,${W - PORTRAIT_W})'`;
}

const n = film.shots.length;
const inputs = film.shots.flatMap((s) => ["-i", join(clipsDir, s.clip)]);
const shots = film.shots.flatMap((s, i) => [
  `[${i}:v]trim=start=${s.from}:duration=${s.length},setpts=PTS-STARTPTS,` +
    (s.crop ? `crop=${s.crop},` : "") +
    `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=25,setsar=1,split[l${i}][p${i}]`,
  `[p${i}]crop=${PORTRAIT_W}:${H}:x=${portraitX(s)}:y=0,scale=720:1280,setsar=1[q${i}]`,
]);
const join_ = (prefix) => film.shots.map((_, i) => `[${prefix}${i}]`).join("");
const graph = [
  ...shots,
  `${join_("l")}concat=n=${n}:v=1:a=0,${GRADE},format=yuv420p[landscape]`,
  `${join_("q")}concat=n=${n}:v=1:a=0,${GRADE},format=yuv420p[portrait]`,
].join(";");

const encode = ["-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-movflags", "+faststart", "-an"];
const landscape = join(outDir, film.files.landscape);

execFileSync(
  "ffmpeg",
  ["-v", "error", "-y", ...inputs, "-filter_complex", graph,
    "-map", "[landscape]", ...encode, "-crf", "27", landscape,
    "-map", "[portrait]", ...encode, "-crf", "27", join(outDir, film.files.portrait)],
  { stdio: "inherit" }
);

const posterTime = film.shots.slice(0, film.posterAt.shot).reduce((t, s) => t + s.length, 0) + film.posterAt.seconds;
execFileSync(
  "ffmpeg",
  ["-v", "error", "-y", "-ss", String(posterTime), "-i", landscape, "-frames:v", "1", "-q:v", "4", join(outDir, film.files.poster)],
  { stdio: "inherit" }
);

const total = film.shots.reduce((t, s) => t + s.length, 0);
console.log(`Entry film: ${n} shots, ${total.toFixed(1)} s, written to public${film.dir}`);
