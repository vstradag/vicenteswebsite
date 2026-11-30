/**
 * Visit log storage (shared by api/visit.js and api/visits.js).
 *
 * Backends (configure one or both in Vercel → Settings → Environment Variables):
 *   - Redis via Upstash / Vercel Marketplace: KV_REST_API_URL + KV_REST_API_TOKEN
 *     (or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN). Enables /visits.
 *   - VISITS_WEBHOOK_URL: every visit is also POSTed there as JSON, e.g. a
 *     Google Apps Script web app that appends rows to a Google Sheet.
 *
 * Files in api/_lib are not deployed as endpoints.
 */
import { createHash, timingSafeEqual } from "node:crypto";

export const LIST_KEY = "visits:v1";
export const MAX_ENTRIES = 50_000;

export function redisConfig(env = process.env) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

export async function redis(commands, env = process.env, fetchImpl = fetch) {
  const cfg = redisConfig(env);
  if (!cfg) throw new Error("Redis not configured");
  const res = await fetchImpl(`${cfg.url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
  const out = await res.json();
  const failed = out.find((r) => r && r.error);
  if (failed) throw new Error(`Redis: ${failed.error}`);
  return out.map((r) => r.result);
}

const BOT_RE =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|whatsapp|telegrambot|discordbot|slackbot|linkedinbot|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|curl|wget|python-requests|httpclient|go-http-client|node-fetch|axios|vercel-(screenshot|favicon)/i;

export const isBot = (ua = "") => !ua || BOT_RE.test(ua);

export function parseUserAgent(ua = "") {
  const device = /ipad|tablet|(android(?!.*mobile))/i.test(ua)
    ? "tablet"
    : /mobi|iphone|ipod|android/i.test(ua)
      ? "mobile"
      : "desktop";
  const browser = /edg\//i.test(ua)
    ? "Edge"
    : /opr\/|opera/i.test(ua)
      ? "Opera"
      : /samsungbrowser/i.test(ua)
        ? "Samsung Internet"
        : /firefox|fxios/i.test(ua)
          ? "Firefox"
          : /chrome|crios/i.test(ua)
            ? "Chrome"
            : /safari/i.test(ua)
              ? "Safari"
              : "Other";
  const os = /windows/i.test(ua)
    ? "Windows"
    : /iphone|ipad|ipod/i.test(ua)
      ? "iOS"
      : /mac os x/i.test(ua)
        ? "macOS"
        : /android/i.test(ua)
          ? "Android"
          : /cros/i.test(ua)
            ? "ChromeOS"
            : /linux/i.test(ua)
              ? "Linux"
              : "Other";
  return { device, browser, os };
}

const header = (req, name) => {
  const v = req.headers?.[name];
  return Array.isArray(v) ? v[0] : v || "";
};

const decode = (v) => {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
};

const clip = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");

/** Keep only origin + path of the referrer: query strings can carry personal data. */
export function cleanReferrer(ref, ownHost) {
  if (!ref) return "";
  try {
    const u = new URL(ref);
    if (ownHost && u.host === ownHost) return "";
    return `${u.origin}${u.pathname}`.slice(0, 200);
  } catch {
    return "";
  }
}

/**
 * Build one log entry from the request. The visitor id is a hash of
 * (salt, day, IP, user agent): it counts unique visitors per day without
 * storing the IP, and cannot be linked across days.
 */
export function buildVisit(req, body = {}, now = new Date(), env = process.env) {
  const ua = header(req, "user-agent");
  const ip = (header(req, "x-forwarded-for").split(",")[0] || header(req, "x-real-ip")).trim();
  const day = now.toISOString().slice(0, 10);
  const salt = env.VISITS_SALT || env.VERCEL_PROJECT_ID || "vicenteswebsite";
  const vid = createHash("sha256").update(`${salt}|${day}|${ip}|${ua}`).digest("hex").slice(0, 12);
  const lat = Number.parseFloat(header(req, "x-vercel-ip-latitude"));
  const lon = Number.parseFloat(header(req, "x-vercel-ip-longitude"));

  return {
    t: now.toISOString(),
    path: clip(body.path, 200) || "/",
    ref: cleanReferrer(clip(body.referrer, 500), header(req, "host")),
    city: decode(header(req, "x-vercel-ip-city")),
    region: header(req, "x-vercel-ip-country-region"),
    country: header(req, "x-vercel-ip-country"),
    lat: Number.isFinite(lat) ? Math.round(lat * 100) / 100 : null,
    lon: Number.isFinite(lon) ? Math.round(lon * 100) / 100 : null,
    tz: clip(body.tz, 64) || header(req, "x-vercel-ip-timezone"),
    lang: clip(body.lang, 35),
    screen: /^\d{2,5}x\d{2,5}$/.test(body.screen || "") ? body.screen : "",
    ...parseUserAgent(ua),
    vid,
  };
}

export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}
