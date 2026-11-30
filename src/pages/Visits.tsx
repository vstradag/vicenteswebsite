import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { OPT_OUT_KEY } from "../components/VisitTracker";
import "./Visits.css";

type Visit = {
  t: string;
  path: string;
  ref: string;
  city: string;
  region: string;
  country: string;
  lat: number | null;
  lon: number | null;
  tz: string;
  lang: string;
  screen: string;
  device: string;
  browser: string;
  os: string;
  vid: string;
};

const KEY_STORAGE = "vt_admin_key";
const DAY = 86_400_000;

const flag = (cc: string) =>
  /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "";

const countryName = (() => {
  try {
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    return (cc: string) => (cc ? names.of(cc) ?? cc : "Unknown");
  } catch {
    return (cc: string) => cc || "Unknown";
  }
})();

const place = (v: Visit) => [v.city, v.region && v.region !== v.city ? v.region : "", countryName(v.country)].filter(Boolean).join(", ");

function topN<T>(items: T[], keyOf: (item: T) => string, n = 6) {
  const counts = new Map<string, number>();
  items.forEach((item) => {
    const k = keyOf(item);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

function toCsv(visits: Visit[]) {
  const cols: (keyof Visit)[] = ["t", "city", "region", "country", "lat", "lon", "tz", "device", "os", "browser", "path", "ref", "lang", "screen", "vid"];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [cols.join(","), ...visits.map((v) => cols.map((c) => esc(v[c])).join(","))].join("\n");
}

const Visits = () => {
  const [key, setKey] = useState(() => localStorage.getItem(KEY_STORAGE) ?? "");
  const [draft, setDraft] = useState("");
  const [limit, setLimit] = useState(1000);
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [excludeSelf, setExcludeSelf] = useState(() => localStorage.getItem(OPT_OUT_KEY) !== "0");

  useEffect(() => {
    document.title = "Visits · Vicente Estrada Gonzalez";
    document.body.style.overflowY = "auto";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  useEffect(() => {
    localStorage.setItem(OPT_OUT_KEY, excludeSelf ? "1" : "0");
  }, [excludeSelf]);

  const load = useCallback(async () => {
    if (!key) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/visits?limit=${limit}`, { headers: { Authorization: `Bearer ${key}` } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem(KEY_STORAGE);
          setKey("");
        }
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setVisits(data.visits);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [key, limit]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    if (!visits) return null;
    const now = Date.now();
    const within = (ms: number) => visits.filter((v) => now - Date.parse(v.t) < ms);
    const uniques = (list: Visit[]) => new Set(list.map((v) => `${v.t.slice(0, 10)}:${v.vid}`)).size;
    const last30 = within(30 * DAY);
    return {
      today: within(DAY),
      week: within(7 * DAY),
      month: last30,
      uniquesWeek: uniques(within(7 * DAY)),
      uniquesMonth: uniques(last30),
      countries: topN(last30, (v) => v.country),
      cities: topN(last30, (v) => (v.city ? `${v.city}|${v.country}` : "")),
      referrers: topN(last30, (v) => v.ref.replace(/^https?:\/\//, "").replace(/\/$/, "")),
      devices: topN(last30, (v) => v.device, 3),
    };
  }, [visits]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const k = draft.trim();
    if (!k) return;
    localStorage.setItem(KEY_STORAGE, k);
    setKey(k);
    setDraft("");
  };

  const downloadCsv = () => {
    if (!visits) return;
    const url = URL.createObjectURL(new Blob([toCsv(visits)], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `visits-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="visits">
      <header className="visits-head">
        <div>
          <Link to="/" className="visits-back">← Site</Link>
          <h1>Visitors</h1>
          <p className="visits-sub">
            Time, approximate location (from the visitor&apos;s network, city level), device and referrer. No IP
            addresses or cookies are stored.
          </p>
        </div>
        {key && (
          <div className="visits-actions">
            <button onClick={load} disabled={loading}>{loading ? "Loading…" : "Refresh"}</button>
            <button onClick={downloadCsv} disabled={!visits?.length}>Export CSV</button>
            <button
              onClick={() => {
                localStorage.removeItem(KEY_STORAGE);
                setKey("");
                setVisits(null);
              }}
            >
              Lock
            </button>
          </div>
        )}
      </header>

      {!key && (
        <form className="visits-login" onSubmit={onSubmit}>
          <label htmlFor="visits-key">Admin key</label>
          <input
            id="visits-key"
            type="password"
            autoComplete="current-password"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="VISITS_ADMIN_KEY"
          />
          <button type="submit">Open</button>
        </form>
      )}

      {error && <p className="visits-error" role="alert">{error}</p>}

      <label className="visits-self">
        <input type="checkbox" checked={excludeSelf} onChange={(e) => setExcludeSelf(e.target.checked)} />
        Don&apos;t count my own visits from this browser
      </label>

      {stats && visits && (
        <>
          <section className="visits-cards" aria-label="Summary">
            <div><strong>{stats.today.length}</strong><span>views, last 24 h</span></div>
            <div><strong>{stats.week.length}</strong><span>views, last 7 days</span></div>
            <div><strong>{stats.uniquesWeek}</strong><span>visitors, last 7 days</span></div>
            <div><strong>{stats.month.length}</strong><span>views, last 30 days</span></div>
            <div><strong>{stats.uniquesMonth}</strong><span>visitors, last 30 days</span></div>
            <div><strong>{total}</strong><span>views stored in total</span></div>
          </section>

          <section className="visits-tops" aria-label="Top lists, last 30 days">
            <div>
              <h2>Countries</h2>
              <ol>{stats.countries.map(([cc, n]) => <li key={cc}><span>{flag(cc)} {countryName(cc)}</span><b>{n}</b></li>)}</ol>
            </div>
            <div>
              <h2>Cities</h2>
              <ol>{stats.cities.map(([k, n]) => { const [city, cc] = k.split("|"); return <li key={k}><span>{flag(cc)} {city}</span><b>{n}</b></li>; })}</ol>
            </div>
            <div>
              <h2>Came from</h2>
              <ol>{stats.referrers.length ? stats.referrers.map(([r, n]) => <li key={r}><span>{r}</span><b>{n}</b></li>) : <li><span>Direct / unknown</span></li>}</ol>
            </div>
            <div>
              <h2>Devices</h2>
              <ol>{stats.devices.map(([d, n]) => <li key={d}><span>{d}</span><b>{n}</b></li>)}</ol>
            </div>
          </section>

          <div className="visits-table-wrap">
            <table className="visits-table">
              <thead>
                <tr><th>When (your time)</th><th>Where</th><th>Device</th><th>Page</th><th>Came from</th></tr>
              </thead>
              <tbody>
                {visits.map((v, i) => (
                  <tr key={`${v.t}-${v.vid}-${i}`}>
                    <td>
                      {new Date(v.t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                    </td>
                    <td>
                      {flag(v.country)}{" "}
                      {v.lat != null && v.lon != null ? (
                        <a href={`https://www.openstreetmap.org/?mlat=${v.lat}&mlon=${v.lon}#map=9/${v.lat}/${v.lon}`} target="_blank" rel="noopener noreferrer">{place(v)}</a>
                      ) : (
                        place(v)
                      )}
                    </td>
                    <td>{[v.device, v.os, v.browser].filter(Boolean).join(" · ")}</td>
                    <td>{v.path}</td>
                    <td>{v.ref ? v.ref.replace(/^https?:\/\//, "") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visits.length < total && (
            <button className="visits-more" onClick={() => setLimit((l) => l + 2000)} disabled={loading}>
              Load older visits
            </button>
          )}
          {!visits.length && <p className="visits-empty">No visits recorded yet.</p>}
        </>
      )}
    </main>
  );
};

export default Visits;
