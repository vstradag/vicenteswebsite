import { useEffect, useState } from "react";
import { config } from "../config";
import stats from "../data/scholar-stats.json";
import "./styles/ScholarStats.css";

/**
 * Google Scholar numbers. They are bundled at build time from
 * src/data/scholar-stats.json, which a daily GitHub Action refreshes (see
 * docs/SCHOLAR_PIPELINE.md). Visitors therefore never hit Scholar or an API:
 * nothing to block, rate-limit or fail.
 */
const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function CountUp({ value, duration = 1400 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(() => (prefersReducedMotion() ? value : 0));

  useEffect(() => {
    if (prefersReducedMotion()) {
      setDisplay(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      setDisplay(Math.round(value * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return <span className="scholar-number">{display.toLocaleString("en")}</span>;
}

const updated = new Date((stats as { checkedAt?: string }).checkedAt ?? stats.updatedAt).toLocaleDateString("en", {
  month: "short",
  year: "numeric",
});

export function ScholarStats() {
  const items = [
    { label: "Citations", value: stats.citations },
    { label: "h-index", value: stats.hIndex },
    { label: "i10-index", value: stats.i10Index },
  ];

  return (
    <div className="scholar-stats-wrapper">
      <dl className="scholar-stats" title={`Google Scholar, updated ${updated}`}>
        {items.map((item) => (
          <div className="scholar-stat" key={item.label}>
            <dd className="scholar-stat-value">
              <CountUp value={item.value} />
            </dd>
            <dt className="scholar-stat-label">{item.label}</dt>
          </div>
        ))}
      </dl>
      <a
        href={config.scholar.url}
        target="_blank"
        rel="noopener noreferrer"
        className="scholar-profile-btn"
        data-cursor="disable"
      >
        Google Scholar profile <span aria-hidden="true">↗</span>
      </a>
    </div>
  );
}
