# Changelog

## 1.2.0

- Use the Sift CoinGecko proxy by default, with public endpoint fallback on network errors and server failures.
- Add per-token price, liquidity-drop and worsening-verdict alerts, background checks, manual checks and test notifications.
- Add the Android Sift watchlist widget with token and camera deep links.
- Sign and locally verify reports through Mobile Wallet Adapter without SOL; share the text and base58 signature.
- Add an optional SPL Memo report stamp with fee checks and a Solscan link.
- Suggest a report for a copied token when home is focused in the foreground.
- Update CoinGecko attribution, release instructions and Android versionCode to 3.

## 1.1.0

- Add CoinGecko OHLCV charts, a local watchlist and wallet holdings priced in one batch.
- Scan existing holdings for risk, retry rate limits and show cached data when a request fails.
- Refresh the app icon and add a privacy policy.

## 1.0.0

- First Android release, built from 6 Dec 2026.
- Scan token QR codes or paste Solana mints and links for CoinGecko risk reports.
- Connect through Mobile Wallet Adapter and buy through Jupiter.
- Detect the Seeker Genesis Token, sign an ownership message and support SKR payments.
