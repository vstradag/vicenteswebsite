import { redis, redisConfig, safeEqual, LIST_KEY } from "./_lib/visits-store.js";

/**
 * GET /api/visits?limit=1000: the visit log for the private /visits page.
 * Requires "Authorization: Bearer <VISITS_ADMIN_KEY>".
 */
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const adminKey = process.env.VISITS_ADMIN_KEY;
  if (!adminKey) {
    return res.status(503).json({ error: "VISITS_ADMIN_KEY is not set in Vercel yet." });
  }
  const given = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!given || !safeEqual(given, adminKey)) {
    return res.status(401).json({ error: "Wrong key." });
  }
  if (!redisConfig()) {
    return res.status(503).json({
      error: "No visit storage connected yet. Connect an Upstash Redis store to this project in Vercel.",
    });
  }

  const limit = Math.min(Math.max(Number.parseInt(req.query?.limit, 10) || 1000, 1), 10_000);
  try {
    const [rows, total] = await redis([
      ["LRANGE", LIST_KEY, "0", String(limit - 1)],
      ["LLEN", LIST_KEY],
    ]);
    const visits = (rows || []).flatMap((row) => {
      try {
        return [JSON.parse(row)];
      } catch {
        return [];
      }
    });
    return res.status(200).json({ total, visits });
  } catch (err) {
    return res.status(502).json({ error: `Could not read the visit log: ${err.message}` });
  }
}
