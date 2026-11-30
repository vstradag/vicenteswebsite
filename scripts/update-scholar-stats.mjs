#!/usr/bin/env node
/**
 * Refresh Google Scholar stats (citations, h-index, i10-index).
 *
 * Writes src/data/scholar-stats.json, which the site bundles at build time, so
 * visitors never trigger a Scholar request (and never see an error).
 *
 * Sources, in order:
 *   1. The public Scholar profile page (no key needed).
 *   2. SerpApi, only when SERPAPI_KEY is set (free tier: 250 searches/month).
 *
 * Exit codes:
 *   0  stats refreshed, unchanged, or the fetch failed but the stored numbers
 *      are still recent (a warning is printed instead of failing the job, so a
 *      one-off Google block does not send an error email).
 *   1  every source failed AND the stored numbers are older than
 *      SCHOLAR_MAX_AGE_DAYS (default 30): something needs a human.
 *
 * Zero dependencies: Node 18+ only.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AUTHOR_ID = process.env.SCHOLAR_AUTHOR_ID || "0YSmKi4AAAAJ";
const OUTPUT = process.env.SCHOLAR_OUTPUT || path.join(ROOT, "src", "data", "scholar-stats.json");
const MAX_AGE_DAYS = Number(process.env.SCHOLAR_MAX_AGE_DAYS || 30);
const DRY_RUN = process.argv.includes("--dry-run");

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const isGitHub = Boolean(process.env.GITHUB_ACTIONS);
const warn = (msg) => console.log(isGitHub ? `::warning::${msg}` : `WARN: ${msg}`);
const fail = (msg) => console.log(isGitHub ? `::error::${msg}` : `ERROR: ${msg}`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Parse the "All" column of Scholar's #gsc_rsb_st table. Exported for tests. */
export function parseScholarHtml(html) {
  if (/gs_captcha|unusual traffic|sorry\/index/i.test(html)) {
    throw new Error("Scholar returned a CAPTCHA / unusual-traffic page");
  }
  const table = html.match(/id="gsc_rsb_st"[\s\S]*?<\/table>/i)?.[0];
  if (!table) throw new Error("Stats table (#gsc_rsb_st) not found");

  const out = {};
  const rowRe = /<tr>([\s\S]*?)<\/tr>/gi;
  let row;
  while ((row = rowRe.exec(table))) {
    const label = row[1].match(/class="gsc_rsb_sc1"[^>]*>([\s\S]*?)<\/td>/i)?.[1];
    const firstValue = row[1].match(/class="gsc_rsb_std"[^>]*>([\d,]+)</i)?.[1];
    if (!label || !firstValue) continue;
    const name = label.replace(/<[^>]*>/g, "").trim().toLowerCase();
    const num = Number.parseInt(firstValue.replace(/,/g, ""), 10);
    if (name.startsWith("citation")) out.citations = num;
    else if (name.startsWith("h-index")) out.hIndex = num;
    else if (name.startsWith("i10")) out.i10Index = num;
  }
  return validate(out, "html");
}

/** Parse SerpApi's google_scholar_author response. Exported for tests. */
export function parseSerpApi(json) {
  if (json.error) throw new Error(`SerpApi: ${json.error}`);
  const out = {};
  for (const row of json.cited_by?.table ?? []) {
    for (const [key, value] of Object.entries(row)) {
      const num = Number.parseInt(String(value?.all ?? ""), 10);
      if (Number.isNaN(num)) continue;
      if (/citation/i.test(key)) out.citations = num;
      else if (/i10/i.test(key)) out.i10Index = num;
      else if (/h_?index|indice_h/i.test(key)) out.hIndex = num;
    }
  }
  return validate(out, "serpapi");
}

function validate(stats, source) {
  for (const key of ["citations", "hIndex", "i10Index"]) {
    if (!Number.isInteger(stats[key]) || stats[key] < 0) {
      throw new Error(`Could not read "${key}" from ${source}`);
    }
  }
  if (stats.hIndex > stats.citations || stats.i10Index > stats.citations) {
    throw new Error(`Implausible numbers from ${source}: ${JSON.stringify(stats)}`);
  }
  return { ...stats, source };
}

async function fromScholarPage() {
  const url = `https://scholar.google.com/citations?user=${encodeURIComponent(AUTHOR_ID)}&hl=en`;
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9", Accept: "text/html" },
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return parseScholarHtml(await res.text());
    } catch (err) {
      lastError = err;
      console.log(`Scholar page attempt ${attempt} failed: ${err.message}`);
      if (attempt < 3) await sleep(attempt * 10_000);
    }
  }
  throw lastError;
}

async function fromSerpApi() {
  const key = process.env.SERPAPI_KEY;
  if (!key) throw new Error("SERPAPI_KEY not set (optional fallback skipped)");
  const params = new URLSearchParams({ engine: "google_scholar_author", author_id: AUTHOR_ID, hl: "en", api_key: key });
  const res = await fetch(`https://serpapi.com/search.json?${params}`, { signal: AbortSignal.timeout(30_000) });
  return parseSerpApi(await res.json());
}

async function readCurrent() {
  try {
    return JSON.parse(await readFile(OUTPUT, "utf8"));
  } catch {
    return null;
  }
}

async function main() {
  const current = await readCurrent();
  let fresh = null;
  const errors = [];

  for (const source of [fromScholarPage, fromSerpApi]) {
    try {
      fresh = await source();
      break;
    } catch (err) {
      errors.push(err.message);
    }
  }

  if (!fresh) {
    const ageDays = current?.updatedAt ? (Date.now() - Date.parse(current.updatedAt)) / 86_400_000 : Infinity;
    const summary = `Could not refresh Scholar stats (${errors.join(" | ")}).`;
    if (ageDays > MAX_AGE_DAYS) {
      fail(`${summary} Stored numbers are ${Math.round(ageDays)} days old. Add a SERPAPI_KEY repository secret to make this reliable.`);
      process.exit(1);
    }
    warn(`${summary} Keeping stored numbers (${Math.round(ageDays)} days old).`);
    return;
  }

  // Guard against a parsing slip silently replacing good numbers with bad ones.
  if (current?.citations && fresh.citations < current.citations * 0.9) {
    warn(`Citations dropped from ${current.citations} to ${fresh.citations}; not writing. Check the profile manually.`);
    return;
  }

  const changed =
    !current ||
    current.citations !== fresh.citations ||
    current.hIndex !== fresh.hIndex ||
    current.i10Index !== fresh.i10Index;

  console.log(`Scholar (${fresh.source}): ${fresh.citations} citations, h-index ${fresh.hIndex}, i10-index ${fresh.i10Index}`);
  if (!changed) {
    console.log("No change.");
    return;
  }

  const next = {
    citations: fresh.citations,
    hIndex: fresh.hIndex,
    i10Index: fresh.i10Index,
    source: fresh.source,
    updatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  };
  if (DRY_RUN) {
    console.log("Dry run, would write:", next);
    return;
  }
  await writeFile(OUTPUT, JSON.stringify(next, null, 2) + "\n");
  console.log(`Wrote ${path.relative(ROOT, OUTPUT)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    fail(err.stack || String(err));
    process.exit(1);
  });
}
