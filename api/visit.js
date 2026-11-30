import { buildVisit, isBot, redis, redisConfig, LIST_KEY, MAX_ENTRIES } from "./_lib/visits-store.js";

/**
 * POST /api/visit: records one page view (see api/_lib/visits-store.js).
 * Always answers quickly and never errors towards the visitor.
 */
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const ua = req.headers["user-agent"] || "";
  if (isBot(ua)) return res.status(204).end();

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  const visit = buildVisit(req, body && typeof body === "object" ? body : {});

  const tasks = [];
  if (redisConfig()) {
    tasks.push(
      redis([
        ["LPUSH", LIST_KEY, JSON.stringify(visit)],
        ["LTRIM", LIST_KEY, "0", String(MAX_ENTRIES - 1)],
      ])
    );
  }
  if (process.env.VISITS_WEBHOOK_URL) {
    tasks.push(
      fetch(process.env.VISITS_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...visit, secret: process.env.VISITS_WEBHOOK_SECRET || undefined }),
        signal: AbortSignal.timeout(4000),
      })
    );
  }

  if (!tasks.length) {
    // No storage configured yet: still visible in Vercel → Logs.
    console.log("visit", JSON.stringify(visit));
    return res.status(202).json({ stored: false });
  }

  const results = await Promise.allSettled(tasks);
  const failed = results.filter((r) => r.status === "rejected");
  if (failed.length) console.warn("visit storage failed:", failed.map((f) => f.reason?.message).join("; "));
  return res.status(failed.length === results.length ? 202 : 204).end();
}
