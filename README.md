# CoinInsights

A static web app for checking cryptocurrency prices, 24h and 7d changes, market caps, historical price charts, and a browser-local watchlist.

![CoinInsights Market Ledger](docs/screenshots/market-desktop-light.png)

## What it does

- **Market (`/`)**: Top 100 cryptocurrencies by market cap, sortable columns, top 3 gainers and losers from the same list, and search by name or ticker across CoinLore's catalogue.
- **Coin detail (`/coin/:id`)**: Live USD price, 1h / 24h / 7d changes, market cap, 24h volume, supply metrics, and an interactive SVG price chart (`24h`, `7d`, `30d`, `90d`, `1y`) with hover, touch, and keyboard scrubbing in UTC.
- **Watchlist (`/watchlist`)**: Stores coin IDs only in `localStorage` and fetches fresh prices on load.
- **Offline / error resilience**: If a request fails, CoinInsights displays the last saved prices from the browser with an `as of <time>` notice and a Retry button, or a clear error state if nothing is cached.

No accounts, no backend, no API keys, no analytics, and no third-party scripts.

## Data source

Market prices, search results, and historical price series are fetched directly in the browser from the keyless [CoinLore API v2](https://www.coinlore.com/cryptocurrency-data-api) (`https://api.coinlore.net/api/v2/`). All API calls and response validation live in `src/data/`.

Data provided by [CoinLore](https://www.coinlore.com/). Prices are in USD and timestamps are in UTC; informational only.

## Running locally

Requires Node.js 22+ and npm.

```sh
npm install
npm run dev
```

Useful scripts:

```sh
npm run typecheck   # TypeScript strict check
npm test            # Vitest unit tests (data, formatting, storage, routing)
npm run build       # Typecheck and build static output to dist/
npm run preview     # Serve dist/ locally
```

## Hosting

Built as a static single-page app in `dist/` for Cloudflare Pages, with security headers and a strict Content Security Policy in `public/_headers`.
