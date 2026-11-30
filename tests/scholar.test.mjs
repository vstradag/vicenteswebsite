import { test } from "node:test";
import assert from "node:assert/strict";
import { parseScholarHtml, parseSerpApi } from "../scripts/update-scholar-stats.mjs";

// Trimmed copy of the real #gsc_rsb_st markup (All / Since columns).
const PROFILE = `
<table id="gsc_rsb_st"><thead><tr><th class="gsc_rsb_sth"></th><th class="gsc_rsb_sth">All</th><th class="gsc_rsb_sth">Since 2021</th></tr></thead><tbody>
<tr><td class="gsc_rsb_sc1"><a href="#" class="gsc_rsb_f gs_ibl" title="This is the number of citations to all publications.">Citations</a></td><td class="gsc_rsb_std">1,283</td><td class="gsc_rsb_std">1,259</td></tr>
<tr><td class="gsc_rsb_sc1"><a href="#" class="gsc_rsb_f gs_ibl">h-index</a></td><td class="gsc_rsb_std">8</td><td class="gsc_rsb_std">8</td></tr>
<tr><td class="gsc_rsb_sc1"><a href="#" class="gsc_rsb_f gs_ibl">i10-index</a></td><td class="gsc_rsb_std">7</td><td class="gsc_rsb_std">6</td></tr>
</tbody></table>`;

test("reads the All column from the Scholar profile table", () => {
  assert.deepEqual(parseScholarHtml(PROFILE), { citations: 1283, hIndex: 8, i10Index: 7, source: "html" });
});

test("rejects a CAPTCHA page instead of writing zeros", () => {
  assert.throws(() => parseScholarHtml('<div id="gs_captcha_f">unusual traffic</div>'), /CAPTCHA/);
});

test("rejects a page without the stats table", () => {
  assert.throws(() => parseScholarHtml("<html><body>Nothing here</body></html>"), /not found/);
});

test("reads SerpApi's cited_by table", () => {
  const json = { cited_by: { table: [{ citations: { all: 283, since_2021: 259 } }, { h_index: { all: 8 } }, { i10_index: { all: 7 } }] } };
  assert.deepEqual(parseSerpApi(json), { citations: 283, hIndex: 8, i10Index: 7, source: "serpapi" });
});

test("surfaces SerpApi errors", () => {
  assert.throws(() => parseSerpApi({ error: "Invalid API key" }), /Invalid API key/);
});

// ---- Failure policy: warn on a blocked day, fail only after a month (Mondays) ----
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

async function runWith({ stored, page, now }) {
  const dir = await mkdtemp(path.join(tmpdir(), "scholar-"));
  const file = path.join(dir, "stats.json");
  if (stored) await writeFile(file, JSON.stringify(stored));
  process.env.SCHOLAR_OUTPUT = file;
  process.env.SCHOLAR_RETRY_MS = "0";
  delete process.env.SERPAPI_KEY;
  delete process.env.SCHOLAR_FAIL_ANY_DAY;
  const realFetch = globalThis.fetch;
  const RealDate = Date;
  globalThis.fetch = async () => ({ ok: true, text: async () => page });
  globalThis.Date = class extends RealDate {
    constructor(...a) { super(...(a.length ? a : [now])); }
    static now() { return new RealDate(now).getTime(); }
  };
  const log = console.log;
  console.log = () => {};
  try {
    const { main } = await import(`../scripts/update-scholar-stats.mjs?run=${Math.random()}`);
    const result = await main();
    const saved = JSON.parse(await readFile(file, "utf8"));
    return { result, saved, exitCode: process.exitCode };
  } finally {
    console.log = log;
    globalThis.fetch = realFetch;
    globalThis.Date = RealDate;
    process.exitCode = 0;
  }
}

const CAPTCHA = '<form id="gs_captcha_f">unusual traffic</form>';
const old = { citations: 283, hIndex: 8, i10Index: 7, updatedAt: "2026-09-01T00:00:00Z", checkedAt: "2026-09-01T00:00:00Z" };

test("a blocked run with a recent check only warns", async () => {
  const r = await runWith({ stored: { ...old, checkedAt: "2026-11-20T00:00:00Z" }, page: CAPTCHA, now: "2026-11-30T05:00:00Z" });
  assert.equal(r.result, "kept");
  assert.ok(!r.exitCode);
});

test("a long-blocked run fails only on Mondays", async () => {
  const sunday = await runWith({ stored: old, page: CAPTCHA, now: "2026-11-29T05:00:00Z" });
  assert.equal(sunday.result, "kept");
  const monday = await runWith({ stored: old, page: CAPTCHA, now: "2026-11-30T05:00:00Z" });
  assert.equal(monday.result, "failed");
  assert.equal(monday.exitCode, 1);
});

test("unchanged numbers record a weekly check date without touching updatedAt", async () => {
  const r = await runWith({ stored: old, page: PROFILE.replace("1,283", "283"), now: "2026-11-30T05:00:00Z" });
  assert.equal(r.result, "heartbeat");
  assert.equal(r.saved.updatedAt, old.updatedAt);
  assert.equal(r.saved.checkedAt, "2026-11-30T05:00:00Z");
});

test("new numbers are written with both dates", async () => {
  const r = await runWith({ stored: old, page: PROFILE.replace("1,283", "290"), now: "2026-11-30T05:00:00Z" });
  assert.equal(r.result, "updated");
  assert.equal(r.saved.citations, 290);
  assert.equal(r.saved.updatedAt, "2026-11-30T05:00:00Z");
});
