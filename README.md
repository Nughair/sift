# Sift: scan before you buy

A native Android app for Solana Seeker. Scan a token QR or paste a link, and in a few seconds you get a plain-English risk report built from CoinGecko on-chain data. If it checks out, buy it right there through Jupiter and sign with your Seeker wallet over Mobile Wallet Adapter.

Built for the CoinGecko × Superteam **Long Tail: Seeker Mobile Apps** track. Started 6 Dec 2026. Scaffolded with `npx solana-mobile@latest create` (template `expo-web3js-minimal`); see the first commit.

**Download the APK:** [Releases](https://github.com/Nughair/sift/releases/latest) (arm64-v8a + armeabi-v7a, signed release build, Solana mainnet).

**Demo:** [nughair.github.io/sift/demo.html](https://nughair.github.io/sift/demo.html) (phone recording, under 2 minutes). Direct file: [demo.mp4](https://github.com/Nughair/sift/releases/download/v1.0.0/sift-demo.mp4).

## Screenshots

![Home — wallet connected, trending on Solana](docs/screenshots/01-home.jpg)
![Blep report — Be careful](docs/screenshots/02-blep-report.jpg)
![P=NIS report — High risk](docs/screenshots/03-high-risk.jpg)
![Jupiter quote, fair fill versus the CoinGecko price](docs/screenshots/04-fair-fill.jpg)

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

Unique package id `com.nughair.sift`, signed release APK, camera is the only permission, no keys or trackers, mainnet only. Ready to be packaged with the Solana dApp Store publishing CLI.

## Disclaimer

Sift is a heads-up, not a guarantee. A clean report doesn't make a token safe. Not financial advice.

MIT licensed.
