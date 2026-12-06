# Sift: scan before you buy

A native Android app for Solana Seeker. Scan a token QR or paste a link, and in a few seconds you get a plain-English risk report built from CoinGecko on-chain data. If it checks out, buy it right there through Jupiter and sign with your Seeker wallet over Mobile Wallet Adapter.

Built for the CoinGecko × Superteam **Long Tail: Seeker Mobile Apps** track. Started 6 Dec 2026. Scaffolded with `npx solana-mobile@latest create` (template `expo-web3js-minimal`); see the first commit.

**Download the APK:** [sift-v1.1.0.apk](https://github.com/Nughair/sift/releases/download/v1.1.0/sift-v1.1.0.apk) (latest, arm64-v8a + armeabi-v7a, signed release build, Solana mainnet). The first build, [v1.0.0](https://github.com/Nughair/sift/releases/download/v1.0.0/sift-v1.0.0.apk), still works and is the one in the demo video.

**Demo:** [nughair.github.io/sift/demo.html](https://nughair.github.io/sift/demo.html) (phone recording, under 2 minutes). Direct file: [demo.mp4](https://github.com/Nughair/sift/releases/download/v1.0.0/sift-demo.mp4).

## Screenshots

![Home — wallet connected, trending on Solana](docs/screenshots/01-home.jpg)
![Blep report — Be careful](docs/screenshots/02-blep-report.jpg)
![P=NIS report — High risk](docs/screenshots/03-high-risk.jpg)
![Jupiter quote, fair fill versus the CoinGecko price](docs/screenshots/04-fair-fill.jpg)

## Why this only makes sense on a phone

Bad buys happen at the moment of excitement: a QR on a poster, a link in a group chat, a token someone shows you in person. Sift lives there.

- **Camera.** Point it at a token QR, a Solana Pay code or a DEX link QR and the report opens in about two seconds. No typing a 44-character address.
- **Wallet in your pocket.** The buy is signed in your own wallet app through Mobile Wallet Adapter, so there is no seed phrase or key in Sift at all.
- **Share sheet and haptics.** Send a report straight into a group chat. A short buzz confirms a scan or a bought token.
- **Pull to refresh, thumb-sized controls, one hand.**

## Why Seeker

Sift treats a Seeker as a first-class wallet. It reads the Seeker Genesis Token with the official decoder, shows a "Seeker #member" badge you can prove with a signed message, defaults the pay token to SKR, and keeps a one-tap SKR report on the home screen. The Seeker's built-in wallet is the path Sift is tuned for; Phantom, Solflare and the Fake Wallet work the same way.

## What's new in 1.1.0

<p><img src="docs/screenshots/v110-report-chart.jpg" width="260"> <img src="docs/screenshots/v110-checks-buy.jpg" width="260"></p>

*v1.1.0 on a real Android phone: High-risk report with the CoinGecko OHLCV price chart, checks and buy panel.*

- **Price chart on every report**: 24h / 7d / 30d candles from CoinGecko on-chain OHLCV.
- **Watchlist**: tap ☆ Watch on any report. The home screen shows each token's price and how it moved since you added it.
- **Your wallet, checked**: with a wallet connected, Sift prices every token you hold in one CoinGecko call, shows the total, and can scan your top holdings for risk, so you also check what you already own.
- **Rate-limit friendly**: when the public CoinGecko API is busy, Sift retries with backoff, then falls back to the last good data with a clear note instead of a dead screen. Pull down to retry.
- New app icon, tidier copy, privacy page for dApp Store readiness.

## Architecture

```
 camera / paste / link ─► lib/parse.ts ─► mint
                                           │
        CoinGecko on-chain API ◄───────────┤  lib/cg.ts   (fetch, 45 s cache, 429 backoff, stale fallback)
   token · info · pools · trades · OHLCV   │
                                           ▼
                                   lib/analyze.ts   (pure scoring → verdict + checks)
                                           │
                       app/report/[mint].tsx  ◄── Jupiter quote (lib/jup.ts) ──► value-loss check vs CoinGecko price
                                           │
                       Mobile Wallet Adapter signAndSendTransactions ─► Solana mainnet
```

Everything that decides a verdict is in two small files (`lib/cg.ts`, `lib/analyze.ts`) so it is easy to audit.

## What it does

1. **Scan or paste.** QR camera scanner reads a raw mint, a Solana Pay URL (`solana:…?spl-token=`), or any DEX/explorer link.
2. **Report.** One verdict ("Looks okay" / "Be careful" / "High risk") plus every check behind it, in plain words:
   liquidity, pool age, freeze authority, mint authority, honeypot flag, top-10 holder share, holder count, dev holding, GeckoTerminal trust score, live buy/sell pressure from the last 300 trades, 24h crash/pump, dead volume.
3. **Buy safely.** Pick SOL, USDC or SKR and an amount. Sift gets a Jupiter quote and compares what you'd receive against the CoinGecko price, so you see a bad fill before you sign. High-risk tokens need an extra tap. Then one Mobile Wallet Adapter prompt signs and sends.
4. **Seeker perks.** Sift detects a Seeker Genesis Token in your wallet (official `@solana-mobile/skr-genesis-token` decoder), shows a "Seeker #member" badge you can prove with a signed message, and defaults the pay token to **SKR** for Seeker owners. There's also a one-tap SKR report on the home screen.
5. **Trending.** The home screen lists what's trending on Solana right now (CoinGecko) so you can check it before you ape in.
6. **Share.** Send the report to a friend's group chat.

## How Coingecko API is used

CoinGecko data is the core of the app. Every verdict comes from it:

| Endpoint (CoinGecko on-chain / GeckoTerminal) | Used for |
|---|---|
| `GET /networks/solana/tokens/{mint}?include=top_pools` | price, FDV/market cap, total liquidity, 24h volume, every top pool's reserve, creation time, price change and tx counts |
| `GET /networks/solana/tokens/{mint}/info` | GT score, verified flag, holder count, top-10 distribution, mint/freeze authority, honeypot flag, developer holding |
| `GET /networks/solana/pools/{pool}/trades` | last 300 trades on the deepest pool → live buy vs sell pressure, biggest sell |
| `GET /networks/solana/trending_pools?include=base_token` | home screen trending list |
| `GET /simple/networks/solana/token_price/{mints}` | fair-price check on every Jupiter quote |
| `GET /networks/solana/pools/{pool}/ohlcv/{timeframe}` | the price chart on every report |
| `GET /networks/solana/tokens/multi/{mints}` | names, symbols and prices for your wallet and watchlist in one call |
| `GET /simple/price?ids=solana` (api.coingecko.com) | SOL reference price |

**No API key ships in the APK.** By default Sift calls CoinGecko's public keyless endpoints straight from the phone (each user has their own rate limit, responses are cached 45 s, 429s retry with backoff). If you want to use a paid key, run any small proxy that injects the key server-side and set `EXPO_PUBLIC_CG_PROXY` (see `.env.example`); the paths are the same (`/onchain/...`). Data is attributed on every screen.

Logic lives in [`lib/cg.ts`](lib/cg.ts) (fetching) and [`lib/analyze.ts`](lib/analyze.ts) (pure scoring, easy to audit).

## How Solana Mobile is used

- **Mobile Wallet Adapter** through `@wallet-ui/react-native-web3js` from the official template: `connect`, `signMessages` (prove Seeker ownership), and `signAndSendTransactions` for the Jupiter swap (versioned transaction, mainnet).
- **Seeker Genesis Token** detection with `@solana-mobile/skr-genesis-token` (`decodeSeekerGenesisTokenMint`). Token-2022 candidates come from the wallet's holdings and mint bytes come from `getMultipleAccountsInfo`.
- **SKR**: pay with SKR (default for Seeker owners), SKR balance in the wallet card, one-tap SKR report.
- Native Android build (Expo prebuild + Gradle), no webview wrapper. Works with the Seeker's built-in wallet, Phantom, Solflare, or the Mobile Wallet Adapter Fake Wallet for testing.

## Run it

```bash
npm install
cp .env.example .env   # optional
npx expo prebuild -p android
cd android && ./gradlew assembleRelease   # or: npx expo run:android
```

Data check without a phone: `npx tsx scripts/live-check.ts`.

## dApp Store readiness

Unique package id `com.nughair.sift`, signed release APK (v1.1.0, versionCode 2), camera is the only runtime permission, no keys, accounts or trackers, mainnet only. A [privacy policy](https://nughair.github.io/sift/privacy.html) is published, and the app, icon and screenshots are ready for the Solana dApp Store publishing CLI.

## Disclaimer

Sift is a heads-up, not a guarantee. A clean report doesn't make a token safe. Not financial advice.

MIT licensed.
