#!/usr/bin/env node
/**
 * Recompute src/data/gazeParams.json from a Tobii Pro Lab fixation export.
 *
 *   node scripts/gaze-params-from-tobii.mjs path/to/export.csv [--out src/data/gazeParams.json]
 *
 * Needs the columns: "Recording name", "Recording timestamp" (µs),
 * "Eye movement type", "Eye movement type index", "Gaze event duration" (ms),
 * "Fixation point X", "Fixation point Y". Only aggregate statistics are
 * written; no participant-level data leaves your machine.
 */
import { readFile, writeFile } from "node:fs/promises";

const [input, ...rest] = process.argv.slice(2);
if (!input) {
  console.error("Usage: node scripts/gaze-params-from-tobii.mjs export.csv [--out file.json]");
  process.exit(1);
}
const outIdx = rest.indexOf("--out");
const out = outIdx >= 0 ? rest[outIdx + 1] : "src/data/gazeParams.json";

/** Minimal RFC-4180 CSV parser (quotes, commas, CRLF). */
export function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.length > 1);
}

const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const lognormalFit = (xs) => {
  const ls = xs.map(Math.log);
  const mu = ls.reduce((a, b) => a + b, 0) / ls.length;
  const sigma = Math.sqrt(ls.reduce((a, b) => a + (b - mu) ** 2, 0) / ls.length);
  return { mu: +mu.toFixed(3), sigma: +sigma.toFixed(3) };
};

const [header, ...lines] = parseCsv((await readFile(input, "utf8")).replace(/^﻿/, ""));
const col = (name) => {
  const i = header.indexOf(name);
  if (i < 0) throw new Error(`Missing column "${name}"`);
  return i;
};
const C = {
  rec: col("Recording name"), ts: col("Recording timestamp"), type: col("Eye movement type"),
  idx: col("Eye movement type index"), dur: col("Gaze event duration"), x: col("Fixation point X"), y: col("Fixation point Y"),
};
const participants = header.includes("Participant name") ? new Set(lines.map((l) => l[header.indexOf("Participant name")])).size : null;

const fix = lines
  .filter((l) => l[C.type] === "Fixation")
  .map((l) => ({ rec: l[C.rec], ts: +l[C.ts], idx: +l[C.idx], dur: +l[C.dur], x: +l[C.x], y: +l[C.y] }))
  .filter((f) => [f.ts, f.idx, f.dur, f.x, f.y].every(Number.isFinite));

const durations = fix.map((f) => f.dur);
const ys = fix.map((f) => f.y);
const height = q(ys, 0.98) - q(ys, 0.02);
const byRec = new Map();
for (const f of fix) byRec.set(f.rec, [...(byRec.get(f.rec) || []), f]);
const amps = [], gaps = [];
for (const list of byRec.values()) {
  list.sort((a, b) => a.idx - b.idx);
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1], b = list[i];
    if (b.idx - a.idx !== 1) continue;
    amps.push(Math.hypot(b.x - a.x, b.y - a.y) / height);
    const gap = (b.ts - a.ts) / 1000 - a.dur;
    if (gap > 0 && gap < 500) gaps.push(gap);
  }
}

const result = {
  source: `Tobii Pro Lab fixation export (${input.split("/").pop()})`,
  participants,
  recordings: byRec.size,
  fixations: fix.length,
  fixationDurationMs: {
    median: q(durations, 0.5), mean: Math.round(durations.reduce((a, b) => a + b, 0) / durations.length),
    p10: q(durations, 0.1), p25: q(durations, 0.25), p75: q(durations, 0.75), p90: q(durations, 0.9),
    lognormal: lognormalFit(durations.filter((d) => d >= 60 && d <= 3000)),
  },
  saccadeAmplitude: {
    unit: "fraction of the viewed area's height",
    median: +q(amps, 0.5).toFixed(3), p25: +q(amps, 0.25).toFixed(3), p75: +q(amps, 0.75).toFixed(3), p90: +q(amps, 0.9).toFixed(3),
    lognormal: lognormalFit(amps.filter((a) => a > 0.005)),
  },
  saccadeDurationMs: { median: Math.round(q(gaps, 0.5)), p25: Math.round(q(gaps, 0.25)), p75: Math.round(q(gaps, 0.75)) },
  note: "Aggregate statistics only. No individual recordings are published. Recompute with scripts/gaze-params-from-tobii.mjs.",
};
await writeFile(out, JSON.stringify(result, null, 2) + "\n");
console.log(`Wrote ${out}: ${result.fixations} fixations, median ${result.fixationDurationMs.median} ms`);
