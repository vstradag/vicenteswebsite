# Google Scholar stats

The homepage shows citations, h-index and i10-index from
[Google Scholar](https://scholar.google.com/citations?user=0YSmKi4AAAAJ).

## How it works

```
GitHub Action (daily, 05:17 UTC)
  └─ node scripts/update-scholar-stats.mjs
       ├─ 1. reads the public Scholar profile page
       └─ 2. falls back to SerpApi if the SERPAPI_KEY secret exists
  └─ numbers changed? → commit src/data/scholar-stats.json to `lightweight`
                           └─ Vercel redeploys (about 1 minute)
Visitors → numbers are bundled into the page: no request to Scholar, no API call
```

- **Source of truth:** `src/data/scholar-stats.json`.
- **Workflow:** `.github/workflows/scholar-stats.yml`. GitHub only runs scheduled
  workflows from the default branch (`main`), so the file lives on `main` as
  well, but it always checks out and pushes to `lightweight`, the branch Vercel
  publishes.
- **Google blocks cloud servers on and off.** On the first live run (30 Nov
  2026) Scholar answered GitHub's server with a CAPTCHA, while the same request
  from a home connection worked. A blocked run therefore only logs a warning;
  the daily schedule gets through on other days.
- **Dates in the file:** `updatedAt` = when the numbers last changed,
  `checkedAt` = last successful read (refreshed at most weekly when nothing
  changed, so there is no commit every day).
- **Errors:** the job fails (one GitHub email) only on Mondays, and only when
  there has been no successful check for 30 days. Adding the free
  `SERPAPI_KEY` secret (below) avoids this entirely.

## Why it used to break

1. The old workflow committed to `main`, but production deploys from
   `lightweight`, so new numbers never reached the live site (it showed April
   2026 values).
2. It used the Python `scholarly` package, which stopped importing on GitHub's
   runners in August 2026. Every weekly run then failed and sent an error email.
3. Every page view also called `/api/scholar`, which scraped Scholar from
   Vercel's servers (usually blocked) and fell back to the stale file.

## Common tasks

| Task | How |
| --- | --- |
| Refresh now | GitHub → Actions → **Update Scholar Stats** → **Run workflow**, or locally `npm run update:scholar` and commit |
| Make it bulletproof | Create a free [SerpApi](https://serpapi.com) key and add it as the repository secret `SERPAPI_KEY` (Settings → Secrets and variables → Actions). A daily run uses about 30 of the 250 free monthly searches. |
| Change the profile | Edit `SCHOLAR_AUTHOR_ID` in the workflow and `scholar.url` in `src/config.ts` |
| Test the parser | `npm test` (uses a saved copy of Scholar's markup) |
