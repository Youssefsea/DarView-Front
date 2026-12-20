# DarView Frontend

Next.js 15 (App Router) + React 19 + TypeScript + Tailwind, with a real Three.js/R3F 360° tour viewer and editor.
Arabic (RTL) and English (LTR). Frontend only: it talks to the DarView REST API (contract v1.0.1, `docs/openapi.yaml`).

## Quick start
```bash
cp .env.example .env.local     # set NEXT_PUBLIC_API_URL (default http://localhost:4000/api/v1)
npm install
npm run dev                    # http://localhost:3000
```
No backend yet? Run the dev-only mock that implements the same contract:
```bash
npm run mock-api               # http://localhost:4000, seed logins below
```
Seed logins (mock only, password `Password1`): `owner@darview.test`, `admin@darview.test`, `buyer@darview.test`.
The mock is a development and test stand-in. The app never imports it.

## Scripts
| Script | What it does |
|---|---|
| `npm run build` / `start` | Production build / serve |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests (pano math, API client + refresh, i18n key parity and `t()` usage) |
| `npm run test:e2e` | Playwright (system Chrome) against the mock API: 22 checks. Run `npm run build` first. Set `CHROME=/path/to/chrome` if needed |
| `npm run screenshots` | Captures UI screenshots into `/downloads/shots` |

## Layout
- `src/app` routes: public, `/dashboard` (owner), `/admin`
- `src/components/tour` PanoViewer (Three.js), TourPlayer, TourEditor
- `src/lib/api` typed client (`client.ts`), endpoints, types (verbatim from the backend contract)
- `src/lib/i18n` dictionary + provider, `src/stores` Zustand, `docs/` architecture and contract
- `e2e/`, `tools/mock-api/`

See `docs/ARCHITECTURE.md` for design decisions and known gaps.

## Demo mode (no backend)
`npm run build:demo` produces a fully static site in `out/` (set `NEXT_PUBLIC_BASE_PATH=/sub` for sub-path hosting). `NEXT_PUBLIC_DEMO=1` swaps `fetch` for an in-browser implementation of contract v1.0.1 (`src/demo/`, derived from `tools/mock-api`), shows a demo banner and adds quick-login buttons (buyer/owner/admin). Data is in memory and resets on reload (login survives reload via localStorage). The normal build never includes this code. Serve locally: `npx serve out`. Smoke test: serve `out/` on port 3100 and run `node e2e/demo.mjs`. Static export needs a pool of pre-rendered listing ids (`demo-1..40`), so at most ~32 new listings can be created per session. Google Fonts are fetched at build time; if a build fails on `next/font`, just retry.
