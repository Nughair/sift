# Sift CoinGecko proxy

The app defaults to `https://sift-cg.netlify.app/cg`. This Netlify function forwards read-only CoinGecko requests, keeps an optional API key on the server, and shares successful responses through the Netlify CDN for 30 seconds. The APK contains only the proxy URL.

## Deploy

1. Create a Netlify site with this directory as its base directory. `netlify.toml` sets `public` as the publish directory and `netlify/functions` as the function directory.
2. If you have a CoinGecko Pro key, set **CG_PRO_API_KEY** in the Netlify site's environment settings for Functions, then redeploy. Never put the key in this repository, the Android app, an `EXPO_PUBLIC_` variable, or a command that logs its value.
3. Without a key the function forwards to the public keyless CoinGecko and GeckoTerminal endpoints. An optional Demo configuration uses server-side `CG_DEMO_API_KEY`; Pro takes precedence.
4. Check `GET /cg/health`. It returns `{ok:true, mode:"pro"|"demo"|"public"}` and attribution, without exposing a key.
5. To use another deployment, set the app's `EXPO_PUBLIC_CG_PROXY` to its URL ending in `/cg` before building.

## Paths and fallback

The allowlist is in `netlify/functions/cg.mjs`. `/cg/onchain/networks/solana/...` covers tokens, token info, token batches, pools, trades, OHLCV and trending pools. `/cg/onchain/simple/networks/solana/token_price/...` prices swaps, and `/cg/simple/price` supplies the SOL reference price. Query strings, including `include=top_pools`, are preserved. Only GET and CORS OPTIONS are supported; other routes are rejected.

On a proxy network error or 5xx, `lib/cg.ts` retries that request through `https://api.geckoterminal.com/api/v2` for on-chain data or `https://api.coingecko.com/api/v3` for other prices. A 429 keeps the normal backoff. The app caches responses for 45 seconds and can show stale data in interactive reports. Alert checks require fresh responses before changing references or notifying.

Alerts and the watchlist widget use batch token prices and total liquidity; verdict alerts add token info only when enabled. Attribution remains visible in the app and widget: **Data provided by CoinGecko**.

From the repository root, run `npx tsx scripts/live-check.ts` to check the deployed proxy and live reports. No key is needed.
