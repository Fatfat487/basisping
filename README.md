# BasisPing — cost-basis ±% alerts for every broker

BasisPing alerts retail investors when any holding moves ±X% from their **actual average cost basis**, not from a flat price. Broker-agnostic: manual entry or CSV import from Moomoo, Robinhood, IBKR, or a generic `ticker,shares,cost_basis` file.

Static Vite + React + TypeScript + Tailwind CSS app. No backend required; all data stays in the browser (`localStorage`).

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173  (landing at /, dashboard at /app)
npm test           # Vitest unit tests
npm run build      # type-check + production bundle in dist/
npm run preview    # serve dist/ locally
```

## Deploy for $0 (not done yet — needs owner approval before publishing)

**Vercel (Hobby):** import the repo (or run `npx vercel`), framework preset *Vite*, build `npm run build`, output `dist`. `vercel.json` rewrites all routes to `index.html` for SPA routing (`/app`).

**Cloudflare Pages (Free):** connect the repo or run `npx wrangler pages deploy dist`, build `npm run build`, output `dist`. Add `public/_redirects` containing `/* /index.html 200` for SPA routing.

**GitHub Pages (Free, public repo):** prepared locally, not deployed yet. `.github/workflows/deploy.yml` builds with `VITE_BASE=/basisping/` and publishes `dist` with the official Pages actions on pushes to `main` (or manual `workflow_dispatch`). After the owner approves publishing: create the public repo `basisping`, push `main`, then in *Settings → Pages* set *Source* to **GitHub Actions**. Expected URL: `https://<owner>.github.io/basisping/`. If the repo is named differently, change `VITE_BASE` in the workflow to `/<repo-name>/`.

Local check of the Pages build:

```bash
VITE_BASE=/basisping/ npm run build
mkdir -p /tmp/ghp && cp -r dist /tmp/ghp/basisping
cd /tmp/ghp && python3 -m http.server 4180   # open http://localhost:4180/basisping/
```

## Structure

```
src/
  engine/calc.ts            P&L $, P&L %, trigger price, distance-to-trigger, formatting
  engine/alerts.ts          pure alert check engine: multi-band rules, duplicate suppression, re-arm
  engine/delivery.ts        Email + Telegram alert message renderers
  services/csv/importer.ts  CSV parser + auto column mapping (Moomoo, Robinhood, IBKR, generic)
  services/csv/samples.ts   sample CSV snippets for each broker
  services/quotes/          QuoteProvider interface, MockQuoteProvider, HttpQuoteProvider slot
  services/storage/         StorageAdapter interface, LocalStorageAdapter, JSON backup export/import
  state/useAppState.ts      app state hook (persistence, quotes, plan limits)
  pages/Landing.tsx         landing page, calculator, comparison, pricing, waitlist modal
  pages/Dashboard.tsx       dashboard
  components/               position form, CSV import, positions table, alert simulator + previews
  config/checkout.ts        Lemon Squeezy / Stripe checkout config hook (no live payment calls)
  data/sample.ts            sample portfolio (labelled sample data)
tools/shot.mjs              headless-Chrome screenshot script (CDP)
previews/                   verification screenshots
```

## Configuration hooks (all optional, $0)

| Variable | Purpose |
| --- | --- |
| `VITE_QUOTE_PROVIDER=http` + `VITE_QUOTE_API_URL` | Use `HttpQuoteProvider` instead of the mock. Point at a commercially-licensed quote API or a thin proxy that keeps the key server-side. Falls back to mock if unset. |
| `VITE_LEMONSQUEEZY_CHECKOUT_URL` | Pro checkout link (Lemon Squeezy). If unset, Pro CTA opens the local waitlist. |
| `VITE_STRIPE_PAYMENT_LINK` | Pro checkout link (Stripe Payment Link). |
| `VITE_WAITLIST_ENDPOINT` | Optional URL that receives waitlist signups as a `POST` with a JSON body (`{ email, plan, brokers, createdAt, source }`, sent as `Content-Type: text/plain` to avoid a CORS preflight). Works with a Google Apps Script web app (`doPost(e)` parsing `JSON.parse(e.postData.contents)`) or a Formspree endpoint. Unset by default: signups are stored only in the visitor's browser (`localStorage`). A copy is always kept locally. In GitHub Actions it is read from the repository variable `WAITLIST_ENDPOINT`. |
| `VITE_BASE` | Build base path. Default `./` (relative URLs, works locally and under any subpath). GitHub Pages workflow sets `/basisping/`. |

## Routing on static hosts / subpaths

The app uses hash routes so it works on GitHub Pages without server rewrites: landing at `<base>/`, dashboard at `<base>/#/app`. Landing section links (`#pricing`, `#calculator`, `#compare`) are unaffected. Old path-style links such as `<base>/app` still render the dashboard on hosts with SPA rewrites, and on GitHub Pages `public/404.html` redirects `/basisping/app` to `/basisping/#/app`. `public/.nojekyll` disables Jekyll processing.

## Behaviour notes

- Default rules per new position: take-profit +15%, stop-loss −8% from average cost. Bands are editable inline; add custom bands (e.g. +30%, −15%).
- A band fires once when breached and is suppressed while it stays breached; it re-arms when price moves back inside the band.
- IBKR "Cost Basis" (total) is divided by quantity when no per-share "Cost Price" column exists.
- Moomoo `US.AAPL` → `AAPL`, `HK.00700` → `00700.HK`. Prices display in $ regardless of listing currency (multi-currency display is a follow-up).
- Free plan caps at 3 positions (toggle Free/Pro in the dashboard header for testing).
- Prices come from `MockQuoteProvider` (illustrative demo prices) until a licensed quote API is wired. Per-position price overrides allow testing.
