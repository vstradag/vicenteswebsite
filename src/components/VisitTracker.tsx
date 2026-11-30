import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export const OPT_OUT_KEY = "vt_optout";

/**
 * Records one anonymous page view per route change (see api/visit.js).
 * Skipped for: local development, automated browsers, visitors who ask not to
 * be tracked (Global Privacy Control / Do Not Track), and the site owner once
 * they have opened /visits on that browser.
 */
function shouldTrack() {
  try {
    const { hostname } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".local")) return false;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.webdriver || nav.globalPrivacyControl || nav.doNotTrack === "1") return false;
    if (localStorage.getItem(OPT_OUT_KEY) === "1") return false;
    return true;
  } catch {
    return false;
  }
}

const VisitTracker = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    if (pathname.startsWith("/visits") || !shouldTrack()) return;
    const payload = JSON.stringify({
      path: pathname,
      referrer: document.referrer,
      lang: navigator.language,
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      screen: `${window.screen.width}x${window.screen.height}`,
    });
    // Small delay so quick redirects/bounces of a few ms are not counted twice.
    const id = window.setTimeout(() => {
      fetch("/api/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }, 600);
    return () => window.clearTimeout(id);
  }, [pathname]);

  return null;
};

export default VisitTracker;
