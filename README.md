# My Portfolio Wesbite by @red1-for-hek - Overview 🚀

If you are copying this code or forking this repo, please give a credit of my name :(

## Instructions 🛠️

I have modified the gsap club plugins with the trial plugins, but with the trial plugin you cannot host it🔴. So for Club plugins, Check out here: https://gsap.com/docs/v3/Installation/

**Techstack** - React, TypeScript, GSAP, ThreeJS, WebGL, HTML, Css, JavaScript

- [Protfolio-Preview](https://www.redoyanulhaque.me/)

## AI chat

The widget sends requests to the server-only `/api/chat` function on Vercel.
Set `GROQ_API_KEY` in the project's Vercel environment variables. The default
model is `openai/gpt-oss-120b`, with `openai/gpt-oss-20b` as a fallback when
Groq reports a missing or retired model. Optional `GROQ_MODEL` and
`GROQ_FALLBACK_MODEL` variables override these choices; redeploy after changing
Vercel environment variables. Never put the key in a `VITE_` variable.

Groq retired `llama-3.3-70b-versatile` for free/developer accounts on August 16,
2026. See [Groq's deprecation notices](https://console.groq.com/docs/deprecations).

For local development, put the server variables from `.env.example` in
`.env.local` and run `npm run dev:all` (requires Vercel CLI login). Vite proxies
`/api` to the local Vercel server on port 3000. Run `npm run test:chat` for the
offline API regression checks, and `npm run build` to verify the frontend.
Production deploys from the `lightweight` branch.

## License

This project is open source and available under the [MIT License](LICENSE).
