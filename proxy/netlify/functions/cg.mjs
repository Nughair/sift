// Sift CoinGecko proxy: the only place a CoinGecko key ever lives (env CG_PRO_API_KEY or CG_DEMO_API_KEY).
// Without a key it forwards to CoinGecko's public keyless endpoints, so the app works either way.
// Only read-only GET paths the app needs are allowed. Responses are CDN-cached for 30 s (shared by every user).
const ALLOW = [
  /^onchain\/networks\/solana\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}(\/info|\/top_holders|\/holders_chart)?$/,
  /^onchain\/networks\/solana\/tokens\/multi\/[1-9A-HJ-NP-Za-km-z,]{32,3000}$/,
  /^onchain\/networks\/solana\/pools\/[1-9A-HJ-NP-Za-km-z]{32,44}(\/trades|\/ohlcv\/(minute|hour|day))?$/,
  /^onchain\/networks\/solana\/trending_pools$/,
  /^onchain\/simple\/networks\/solana\/token_price\/[1-9A-HJ-NP-Za-km-z,]{32,3000}$/,
  /^simple\/price$/,
]
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS' }
export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  const url = new URL(req.url)
  const path = url.pathname.replace(/^\/cg\/?/, '').replace(/\/$/, '')
  const pro = process.env.CG_PRO_API_KEY, demo = process.env.CG_DEMO_API_KEY
  const mode = pro ? 'pro' : demo ? 'demo' : 'public'
  if (path === 'health') return Response.json({ ok: true, mode, attribution: 'Data provided by CoinGecko' }, { headers: cors })
  if (req.method !== 'GET' || !ALLOW.some((r) => r.test(path)))
    return Response.json({ error: 'path not allowed' }, { status: 403, headers: cors })
  let target, headers = { accept: 'application/json', 'user-agent': 'sift-proxy/1.2' }
  if (pro) { target = `https://pro-api.coingecko.com/api/v3/${path}`; headers['x-cg-pro-api-key'] = pro }
  else if (demo) { target = `https://api.coingecko.com/api/v3/${path}`; headers['x-cg-demo-api-key'] = demo }
  else target = path.startsWith('onchain/') ? `https://api.geckoterminal.com/api/v2/${path.slice(8)}` : `https://api.coingecko.com/api/v3/${path}`
  if (!pro && /top_holders|holders_chart/.test(path)) return Response.json({ error: 'needs a CoinGecko paid key on the proxy' }, { status: 402, headers: cors })
  const r = await fetch(target + url.search, { headers })
  const body = await r.text()
  return new Response(body, { status: r.status, headers: { ...cors, 'content-type': 'application/json', 'x-sift-cg-mode': mode,
    'cache-control': 'public, max-age=20', 'netlify-cdn-cache-control': r.ok ? 'public, s-maxage=30, stale-while-revalidate=120, durable' : 'no-store' } })
}
export const config = { path: '/cg/*' }
