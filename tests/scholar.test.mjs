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
