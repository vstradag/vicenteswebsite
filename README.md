# Vicente Estrada Gonzalez · personal website

Live: **https://www.vicenteestrada.com** (also https://vicenteswebsite.vercel.app)
· deploys automatically from the `lightweight` branch on Vercel.

Behavioral and vision scientist: empirical aesthetics, eye tracking and applied
AI. The site shows a portrait-first hero with live Google Scholar numbers, an
interactive 3D character, research areas, selected publications, an AI chat
assistant and an artwork section.

## Stack

React 18 · TypeScript · Vite 6 · GSAP + Lenis (scroll animation) · three.js
(3D character) · Vercel (hosting and serverless functions in `api/`).

## Run locally

```bash
npm install
npm run dev          # http://localhost:5173 (frontend only)
npm run dev:all      # frontend + /api functions (needs `vercel login`)
npm run check        # type-check, tests and production build
```

## How the pieces work

| Feature | Where | Notes |
| --- | --- | --- |
| Hero | `src/components/Landing.tsx` | Portrait first on every screen. Images in `public/images/portrait/` |
| 3D character | `src/components/Character/` | Loads after the hero (desktop) or when scrolled near (phones); fades in at "About"; wears eye-tracking glasses (`utils/glasses.ts`) |
| Eye lab | `src/components/GazeLab.tsx`, `src/lib/scanpath.ts` | Simulated eye-tracker view driven by real fixation statistics, see [docs/EYE_TRACKING_DATA.md](docs/EYE_TRACKING_DATA.md) |
| Scholar stats | `src/data/scholar-stats.json` | Refreshed daily by a GitHub Action, see [docs/SCHOLAR_PIPELINE.md](docs/SCHOLAR_PIPELINE.md) |
| Visitor log | `api/visit.js`, `/visits` page | Time + approximate location of each visit, see [docs/VISITOR_LOG.md](docs/VISITOR_LOG.md) |
| AI chat | `api/chat.js`, `src/components/ChatWidget.tsx` | Needs `GROQ_API_KEY` in Vercel |
| Content | `src/config.ts`, `src/data/` | Text, publications, links |

### AI chat

The widget calls the server-only `/api/chat` function. Set `GROQ_API_KEY` in
Vercel's environment variables (never in a `VITE_` variable). Default model
`openai/gpt-oss-120b`, fallback `openai/gpt-oss-20b`; override with
`GROQ_MODEL` / `GROQ_FALLBACK_MODEL` and redeploy.

## Deploying

Push to `lightweight` and Vercel publishes it. Every other branch gets a
preview URL. GitHub Actions run the checks on each push (`.github/workflows/ci.yml`).

## Credits

Built on the open-source portfolio template by
[@red1-for-hek](https://github.com/red1-for-hek) (MIT licence), heavily
modified. 3D character from that template.

## Licence

[MIT](LICENSE)
