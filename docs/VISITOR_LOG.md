# Visitor log

Every page view is recorded with:

| Field | Example | Source |
| --- | --- | --- |
| Time | 2026-11-30 10:42 UTC | server clock |
| City, region, country, approx. lat/long | München, BY, DE | Vercel's IP geolocation headers (city level, not GPS) |
| Device, OS, browser | mobile · iOS · Safari | user-agent |
| Page, referrer | `/`, `https://www.linkedin.com/` | the page (referrer query strings are dropped) |
| Language, screen, time zone | en-GB, 390x844, Europe/Berlin | the browser |
| Anonymous visitor id | `a1b2c3d4e5f6` | hash of (salt, day, IP, user-agent); resets daily, so it counts unique visitors without tracking anyone across days |

**Not stored:** IP addresses, cookies, names or anything a visitor types.
Bots, automated browsers, local development, and visitors with *Do Not
Track* or *Global Privacy Control* switched on are skipped. Opening `/visits`
once on your own browser stops your own visits from being counted (there is a
checkbox to change this).

Location comes from the visitor's internet connection, so it is usually the
right city but can be off (mobile networks, VPNs, company networks). Exact
positions would need a permission prompt and are deliberately not collected.

## Setup

Done on 30 Nov 2026: free Upstash database `vicenteswebsite-visits`
(region iad1) connected to the project, and `VISITS_ADMIN_KEY` set for
Production. To redo it on another project:

1. **Storage.** Vercel → project *vicenteswebsite* → **Storage** → **Create** →
   **Upstash for Redis** (free tier: 10,000 commands/day) → connect it to the
   project for Production and Preview. Vercel adds `KV_REST_API_URL` and
   `KV_REST_API_TOKEN` automatically.
2. **Password.** Vercel → **Settings → Environment Variables** → add
   `VISITS_ADMIN_KEY` with a long random value (for example the output of
   `openssl rand -base64 24`).
3. **Redeploy** (Deployments → ⋯ → Redeploy) so the variables take effect.
4. Open `https://www.vicenteestrada.com/visits` and enter the key.

Until step 1 is done, visits are still written to Vercel's runtime logs
(Project → Logs, filter `visit`), but those are only kept for a short time.

## Optional: also log to a Google Sheet

1. Create a Google Sheet, then **Extensions → Apps Script** and paste:

   ```js
   const SECRET = "choose-a-secret";
   function doPost(e) {
     const v = JSON.parse(e.postData.contents);
     if (v.secret !== SECRET) return ContentService.createTextOutput("forbidden");
     const sheet = SpreadsheetApp.getActive().getSheets()[0];
     if (sheet.getLastRow() === 0) {
       sheet.appendRow(["time", "city", "region", "country", "lat", "lon", "device", "os", "browser", "page", "referrer", "lang", "screen", "visitor"]);
     }
     sheet.appendRow([v.t, v.city, v.region, v.country, v.lat, v.lon, v.device, v.os, v.browser, v.path, v.ref, v.lang, v.screen, v.vid]);
     return ContentService.createTextOutput("ok");
   }
   ```

2. **Deploy → New deployment → Web app**, *Execute as: Me*, *Who has access:
   Anyone*. Copy the URL.
3. In Vercel add `VISITS_WEBHOOK_URL` (that URL) and `VISITS_WEBHOOK_SECRET`
   (the same secret), then redeploy.

## Privacy

The footer tells visitors what is collected. If you later add analytics that
use cookies or store IP addresses, you will need a consent banner under GDPR.
