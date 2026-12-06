# Superteam Earn submission: Long Tail, Seeker Mobile Apps track

Listing: https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data/
Deadline: 15 Dec 2026 23:59 UTC (16 Dec 06:59 WIB)

1. **Public GitHub repository:** https://github.com/Nughair/sift
2. **Link to your installable APK:** https://github.com/Nughair/sift/releases/download/v1.1.0/sift-v1.1.0.apk
3. **Demo video (≤3 min):** https://nughair.github.io/sift/demo.html  (1:11, H.264. Direct file: https://github.com/Nughair/sift/releases/download/v1.0.0/sift-demo.mp4)
4. **Project name and one-line pitch:** Sift: scan a token QR or paste a link and get a plain-English risk check from CoinGecko on-chain data before you buy it with your Seeker wallet.
5. **What role does Coingecko API play in your project?**
   It's the whole brain of the app. For any Solana token Sift pulls CoinGecko's on-chain data (token + top pools, token info, the last 300 trades of the deepest pool, trending pools, on-chain simple price, OHLCV candles for the price chart, multi-token prices for your wallet and watchlist) and turns it into a verdict with readable checks: liquidity, pool age, mint/freeze authority, honeypot flag, top-10 holder share, holder count, dev holding, GT score, live buy/sell pressure and 24h crash or pump. Before every swap it also compares the Jupiter quote against the CoinGecko price so you see a bad fill before signing. No API key ships in the APK; it uses the public keyless endpoints, with an optional server-side proxy for a paid key.
6. **How does your app use Solana (Mobile Wallet Adapter or Seeker Connect)?**
   Mobile Wallet Adapter (official solana-mobile Expo template, @wallet-ui/react-native-web3js): connect, signMessages to prove Seeker ownership, and signAndSendTransactions for a mainnet Jupiter swap paid in SOL, USDC or SKR. It detects the Seeker Genesis Token with @solana-mobile/skr-genesis-token, shows a "Seeker #member" badge, and defaults Seeker owners to paying with SKR.
7. **Team members' X handles:** @0xnughair
8. **Any feedback on building with Coingecko API? (optional)**
   The on-chain token /info endpoint is great for safety apps (authorities, honeypot, holder distribution in one call). It'd help to have top holders available keyless (it's 401 without a key) and a single "token safety" endpoint that bundles info + pool age + recent trade flow so mobile apps need fewer calls.

Standard Earn fields
- Link to your submission: https://github.com/Nughair/sift
- Tweet link: _optional, post from @0xnughair if wanted_
- Anything else: Latest build is v1.1.0 (price chart, watchlist, wallet scan, rate-limit fallback, new icon); the demo video was recorded on v1.0.0 and shows the same connect, report, quote and sign flow. v1.0.0 APK stays available: https://github.com/Nughair/sift/releases/download/v1.0.0/sift-v1.0.0.apk. Native Android (Expo prebuild + Gradle), signed release APK, mainnet. Separate project from our Consumer Apps entry (Nisab).
- Solana wallet: Ae5n1dYThLob1JSJccq8FdUWCCLdLevfPuwRn88sLJA
