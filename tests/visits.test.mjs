import { test } from "node:test";
import assert from "node:assert/strict";
import { buildVisit, cleanReferrer, isBot, parseUserAgent, redis } from "../api/_lib/visits-store.js";
import visitHandler from "../api/visit.js";
import visitsHandler from "../api/visits.js";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const MAC_CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const req = (headers = {}, extra = {}) => ({
  method: "POST",
  headers: {
    "user-agent": IPHONE,
    "x-forwarded-for": "203.0.113.7, 10.0.0.1",
    "x-vercel-ip-city": "M%C3%BCnchen",
    "x-vercel-ip-country": "DE",
    "x-vercel-ip-country-region": "BY",
    "x-vercel-ip-latitude": "48.1374",
    "x-vercel-ip-longitude": "11.5755",
    "x-vercel-ip-timezone": "Europe/Berlin",
    host: "vicenteswebsite.vercel.app",
    ...headers,
  },
  ...extra,
});

function mockRes() {
  const res = { statusCode: 200, headers: {}, body: undefined };
  res.setHeader = (k, v) => (res.headers[k.toLowerCase()] = v);
  res.status = (code) => ((res.statusCode = code), res);
  res.json = (body) => ((res.body = body), res);
  res.end = () => res;
  return res;
}

test("builds a visit with time, decoded city and no IP address", () => {
  const v = buildVisit(req(), { path: "/", referrer: "https://www.google.com/search?q=secret", screen: "390x844" }, new Date("2026-11-30T10:00:00Z"), {});
  assert.equal(v.t, "2026-11-30T10:00:00.000Z");
  assert.equal(v.city, "München");
  assert.equal(v.country, "DE");
  assert.equal(v.region, "BY");
  assert.equal(v.lat, 48.14);
  assert.equal(v.ref, "https://www.google.com/search", "query string is dropped");
  assert.equal(v.device, "mobile");
  assert.equal(v.os, "iOS");
  assert.equal(v.browser, "Safari");
  assert.equal(v.screen, "390x844");
  assert.match(v.vid, /^[0-9a-f]{12}$/);
  assert.ok(!JSON.stringify(v).includes("203.0.113.7"), "raw IP is never stored");
});

test("visitor id is stable within a day and changes the next day", () => {
  const a = buildVisit(req(), {}, new Date("2026-11-30T01:00:00Z"), {});
  const b = buildVisit(req(), {}, new Date("2026-11-30T23:00:00Z"), {});
  const c = buildVisit(req(), {}, new Date("2026-12-01T01:00:00Z"), {});
  assert.equal(a.vid, b.vid);
  assert.notEqual(a.vid, c.vid);
});

test("ignores self-referrals and junk screen values", () => {
  assert.equal(cleanReferrer("https://vicenteswebsite.vercel.app/#about", "vicenteswebsite.vercel.app"), "");
  assert.equal(buildVisit(req(), { screen: "<script>" }, new Date(), {}).screen, "");
});

test("detects bots and parses common user agents", () => {
  assert.ok(isBot("Googlebot/2.1 (+http://www.google.com/bot.html)"));
  assert.ok(isBot("Mozilla/5.0 HeadlessChrome/120"));
  assert.ok(isBot(""));
  assert.ok(!isBot(IPHONE));
  assert.deepEqual(parseUserAgent(MAC_CHROME), { device: "desktop", browser: "Chrome", os: "macOS" });
});

test("redis helper sends one pipeline request with a bearer token", async () => {
  let call;
  const fakeFetch = async (url, init) => {
    call = { url, init };
    return { ok: true, json: async () => [{ result: 1 }, { result: "OK" }] };
  };
  const out = await redis([["LPUSH", "k", "v"], ["LTRIM", "k", "0", "9"]], { KV_REST_API_URL: "https://x.upstash.io/", KV_REST_API_TOKEN: "t" }, fakeFetch);
  assert.deepEqual(out, [1, "OK"]);
  assert.equal(call.url, "https://x.upstash.io/pipeline");
  assert.equal(call.init.headers.Authorization, "Bearer t");
});

test("POST /api/visit skips bots and accepts visits without storage configured", async () => {
  const saved = { ...process.env };
  delete process.env.KV_REST_API_URL;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.VISITS_WEBHOOK_URL;
  const log = console.log;
  console.log = () => {};
  try {
    const bot = mockRes();
    await visitHandler(req({ "user-agent": "Googlebot/2.1" }, { body: {} }), bot);
    assert.equal(bot.statusCode, 204);

    const human = mockRes();
    await visitHandler(req({}, { body: JSON.stringify({ path: "/" }) }), human);
    assert.equal(human.statusCode, 202);
    assert.deepEqual(human.body, { stored: false });

    const wrong = mockRes();
    await visitHandler(req({}, { method: "GET" }), wrong);
    assert.equal(wrong.statusCode, 405);
  } finally {
    console.log = log;
    process.env = saved;
  }
});

test("GET /api/visits requires the admin key", async () => {
  const saved = { ...process.env };
  process.env.VISITS_ADMIN_KEY = "correct-horse";
  try {
    const noKey = mockRes();
    await visitsHandler({ method: "GET", headers: {}, query: {} }, noKey);
    assert.equal(noKey.statusCode, 401);

    const badKey = mockRes();
    await visitsHandler({ method: "GET", headers: { authorization: "Bearer nope" }, query: {} }, badKey);
    assert.equal(badKey.statusCode, 401);

    delete process.env.KV_REST_API_URL;
    delete process.env.UPSTASH_REDIS_REST_URL;
    const noStore = mockRes();
    await visitsHandler({ method: "GET", headers: { authorization: "Bearer correct-horse" }, query: {} }, noStore);
    assert.equal(noStore.statusCode, 503);
  } finally {
    process.env = saved;
  }
});
