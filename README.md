# Sift: scan before you buy

A native Android app for Solana Seeker. Scan a token QR or paste a link, and in a few seconds you get a plain-English risk report built from CoinGecko on-chain data. If it checks out, buy it right there through Jupiter and sign with your Seeker wallet over Mobile Wallet Adapter.

Built for the CoinGecko × Superteam **Long Tail: Seeker Mobile Apps** track. Started 6 Dec 2026. Scaffolded with `npx solana-mobile@latest create` (template `expo-web3js-minimal`); see the first commit.

**Download the APK:** [sift-v1.2.0.apk](https://github.com/Nughair/sift/releases/download/v1.2.0/sift-v1.2.0.apk) (latest, arm64-v8a + armeabi-v7a, signed release build, Solana mainnet). The first build, [v1.0.0](https://github.com/Nughair/sift/releases/download/v1.0.0/sift-v1.0.0.apk), still works and is the one in the demo video.

**Demo:** [nughair.github.io/sift/demo.html](https://nughair.github.io/sift/demo.html) (phone recording, under 2 minutes). Direct file: [demo.mp4](https://github.com/Nughair/sift/releases/download/v1.0.0/sift-demo.mp4).

## What's new in 1.2.0

- CoinGecko requests go through the Sift proxy by default, with public keyless fallback on network errors or server failures. No API key goes in the APK.
- Price alerts (±10% by default), a warning when total liquidity drops at least 30%, and alerts when a watched token's Sift verdict gets worse. Choose rules per token, check now, or send a test notification.
- An Android **Sift watchlist** widget: up to three tokens, prices, change since added, verdict dots, and a Scan button.
- **Sign this report** works with Mobile Wallet Adapter, including Fake Wallet, without SOL. Sift verifies the signature locally and shares the exact signed text. An optional **Stamp on Solana** records a short report hash in an SPL Memo and needs a small SOL fee.
- A clipboard suggestion when you return home with a copied token address or link.

## Judge quick test (2 minutes, Fake Wallet works, no SOL needed)

1. Install the APK and an MWA wallet (the Mobile Wallet Adapter Fake Wallet works). Open Sift, tap **Connect wallet**, choose the wallet and approve.
2. Tap **SKR · Seeker token** on home, or scan/paste a Solana token mint. Read the CoinGecko report and chart.
3. Tap **Sign this report**, approve the message in the wallet, and return to see **Signed by … ✓** and the base58 signature. Tap **Share signed report**. No funds or transaction are needed.
4. Tap **☆ Watch**, go home and open **Price & risk alerts**. Turn alerts on and allow notifications. Tap **Check now** to establish the risk reference, then **Send test alert**. Tap the notification to reopen that token's report.
5. Hold an empty area of the Android launcher, open **Widgets**, and add **Sift watchlist**. Tap its token row to reopen the report or **Scan** to open the camera. Real market alerts fire only when a saved rule is crossed; the test alert is explicitly marked.

The optional memo stamp and Jupiter buy require SOL for network fees. They are separate from the free connect-and-sign test. A Seeker Genesis Token badge appears only when the connected wallet actually holds one.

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
- **Alerts and widget.** Follow watched tokens from the launcher and get local price or risk notifications.
- **Clipboard.** A copied token or DEX link can open a report when you return home.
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

Market data comes through `lib/cg.ts`; verdict scoring is in `lib/analyze.ts`. Background checks share `lib/alerts.ts` with Check now, and alert thresholds live in `lib/alert-rules.ts`.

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
| `GET /networks/solana/tokens/multi/{mints}?include=top_pools` | batch prices and total liquidity for watchlist alerts and the widget; pools for verdict checks. Wallet holdings use the same endpoint without pools |
| `GET /simple/price?ids=solana` (api.coingecko.com) | SOL reference price |

**No API key ships in the APK.** The default proxy is `https://sift-cg.netlify.app/cg`; its source and deployment notes are in [`proxy/`](proxy/README.md). A Pro key, if configured, stays only in the Netlify environment as `CG_PRO_API_KEY`. The proxy also works without a key. `EXPO_PUBLIC_CG_PROXY` overrides the proxy address.

If the proxy has a network error or returns 5xx, that request falls back to the public keyless GeckoTerminal or CoinGecko endpoint. Responses are cached for 45 seconds, 429s retry with backoff, and interactive reports can show the last good response when offline. Background alerts require a fresh successful response and keep their references if a check fails.

Every background check uses one `tokens/multi` request for the watchlist (up to 30 tokens). Only tokens with verdict alerts enabled need an additional `/info` request. Verdict monitoring reuses `analyze()` with token and pool checks; the live trade-flow check remains on the interactive report. The widget uses saved market observations and refreshes with background checks, watchlist edits and its own launcher update. Screens and the widget show “Data provided by CoinGecko”.

Android schedules checks at a minimum interval of 15 minutes; battery settings and force-stop can delay them. These are local notifications, so no push server, account or device token is needed. Use Check now and Send test alert to test delivery immediately.

Logic lives in [`lib/cg.ts`](lib/cg.ts) (fetching) and [`lib/analyze.ts`](lib/analyze.ts) (pure scoring, easy to audit).

## How Solana Mobile is used

- **Mobile Wallet Adapter** through `@wallet-ui/react-native-web3js` from the official template: `connect`; `signMessages` for signed reports and the Seeker Genesis Token ownership proof; `signAndSendTransactions` for Jupiter swaps (versioned transactions) and the optional SPL Memo stamp on mainnet. Signed reports are verified locally with Ed25519; their text includes mint, symbol, verdict, CoinGecko USD price, ISO check time and wallet address. The stamp contains `sift:v1:<mint>:<verdict>:<first 16 hex characters of SHA-256(report text)>`.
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
Offline alert and signature checks: `npx tsx scripts/release-check.ts`.
Background checker and widget serialization checks with native API stubs: `node scripts/background-check.cjs`.

## dApp Store readiness

Unique package id `com.nughair.sift`, release version 1.2.0 / Android versionCode 3, mainnet only. Runtime permissions are camera (QR scanning) and notifications (requested only when you turn alerts on). No private keys, user accounts or trackers. Native configuration, the notification channel and the widget provider are generated from Expo config/plugins by a clean prebuild. A [privacy policy](https://nughair.github.io/sift/privacy.html) is published, and the app, icon and screenshots are ready for the Solana dApp Store publishing CLI.

## Disclaimer

Sift is a heads-up, not a guarantee. A clean report doesn't make a token safe. Not financial advice.

MIT licensed.
