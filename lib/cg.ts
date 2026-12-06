// CoinGecko data layer. No API key ships in the app:
// - default: CoinGecko's public keyless endpoints (GeckoTerminal on-chain API + api.coingecko.com)
// - optional: EXPO_PUBLIC_CG_PROXY points at your own proxy that holds a CoinGecko key server-side
const PROXY = process.env.EXPO_PUBLIC_CG_PROXY?.replace(/\/$/, '')
const GT = PROXY ? `${PROXY}/onchain` : 'https://api.geckoterminal.com/api/v2'
const CG = PROXY ? PROXY : 'https://api.coingecko.com/api/v3'
export const dataSource = PROXY ? 'CoinGecko API (via proxy)' : 'CoinGecko public API · GeckoTerminal'

const cache = new Map<string, { t: number; v: any }>()
async function get(url: string, tries = 3): Promise<any> {
  const hit = cache.get(url)
  if (hit && Date.now() - hit.t < 45_000) return hit.v
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, { headers: { accept: 'application/json' } })
    if (r.status === 429) { await new Promise((s) => setTimeout(s, 1500 * (i + 1))); continue }
    if (r.status === 404) throw new Error('not-found')
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const v = await r.json()
    cache.set(url, { t: Date.now(), v })
    return v
  }
  throw new Error('Rate limited by CoinGecko, try again in a few seconds')
}
const num = (x: any) => (x == null || x === '' ? null : Number(x))

export type Pool = {
  address: string; name: string; dex: string; reserveUsd: number; createdAt: string | null
  change: { m5: number | null; h1: number | null; h24: number | null }
  tx24: { buys: number; sells: number }; volume24: number
}
export type Info = {
  gtScore: number | null; verified: boolean; holders: number | null; top10: number | null
  mintAuthority: boolean | null; freezeAuthority: boolean | null; honeypot: boolean | null
  devHolding: number | null; websites: string[]; twitter: string | null; description: string
}
export type Trades = { buys: number; sells: number; buyUsd: number; sellUsd: number; biggestSellUsd: number; windowMin: number }
export type TokenReport = {
  mint: string; name: string; symbol: string; decimals: number; image: string | null
  priceUsd: number | null; fdv: number | null; mcap: number | null; totalReserveUsd: number | null
  volume24hUsd: number | null; pools: Pool[]; info: Info | null; recentTrades: Trades | null; fetchedAt: number
}

const yes = (v: any) => (v == null ? null : String(v).toLowerCase() === 'yes' || v === true)

export async function tokenReport(mint: string): Promise<TokenReport> {
  const t = await get(`${GT}/networks/solana/tokens/${mint}?include=top_pools`)
  const a = t.data.attributes
  const dexes = new Map<string, string>()
  const pools: Pool[] = (t.included || [])
    .filter((x: any) => x.type === 'pool')
    .map((p: any) => {
      const pa = p.attributes
      const tx = pa.transactions?.h24 || {}
      return {
        address: pa.address, name: pa.name, dex: p.relationships?.dex?.data?.id || '',
        reserveUsd: num(pa.reserve_in_usd) || 0, createdAt: pa.pool_created_at || null,
        change: { m5: num(pa.price_change_percentage?.m5), h1: num(pa.price_change_percentage?.h1), h24: num(pa.price_change_percentage?.h24) },
        tx24: { buys: tx.buys || 0, sells: tx.sells || 0 }, volume24: num(pa.volume_usd?.h24) || 0,
      }
    })
    .sort((x: Pool, y: Pool) => y.reserveUsd - x.reserveUsd)
  void dexes
  let info: Info | null = null
  try {
    const i = (await get(`${GT}/networks/solana/tokens/${mint}/info`)).data.attributes
    info = {
      gtScore: num(i.gt_score), verified: !!i.gt_verified, holders: num(i.holders?.count),
      top10: num(i.holders?.distribution_percentage?.top_10),
      mintAuthority: yes(i.mint_authority), freezeAuthority: yes(i.freeze_authority),
      honeypot: yes(i.is_honeypot), devHolding: num(i.developer_holding_percentage),
      websites: i.websites || [], twitter: i.twitter_handle || null, description: i.description || '',
    }
  } catch {}
  let recentTrades: Trades | null = null
  if (pools[0]) {
    try {
      const tr = (await get(`${GT}/networks/solana/pools/${pools[0].address}/trades`)).data || []
      const s: Trades = { buys: 0, sells: 0, buyUsd: 0, sellUsd: 0, biggestSellUsd: 0, windowMin: 0 }
      let lo = Infinity, hi = 0
      for (const x of tr) {
        const at = x.attributes, usd = Number(at.volume_in_usd) || 0
        const ts = Date.parse(at.block_timestamp); lo = Math.min(lo, ts); hi = Math.max(hi, ts)
        if (at.from_token_address === mint) { s.sells++; s.sellUsd += usd; s.biggestSellUsd = Math.max(s.biggestSellUsd, usd) }
        else { s.buys++; s.buyUsd += usd }
      }
      s.windowMin = tr.length ? Math.max(1, Math.round((hi - lo) / 60000)) : 0
      recentTrades = tr.length ? s : null
    } catch {}
  }
  return {
    mint, name: a.name, symbol: a.symbol, decimals: a.decimals, image: a.image_url && a.image_url !== 'missing.png' ? a.image_url : null,
    priceUsd: num(a.price_usd), fdv: num(a.fdv_usd), mcap: num(a.market_cap_usd), totalReserveUsd: num(a.total_reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24), pools, info, recentTrades, fetchedAt: Date.now(),
  }
}

export type Trending = { mint: string; symbol: string; name: string; priceUsd: number | null; change24: number | null; image: string | null }
export async function trendingTokens(): Promise<Trending[]> {
  const j = await get(`${GT}/networks/solana/trending_pools?include=base_token`)
  const toks = new Map<string, any>((j.included || []).map((x: any) => [x.id, x.attributes]))
  const out: Trending[] = []; const seen = new Set<string>()
  for (const p of j.data || []) {
    const tk = toks.get(p.relationships?.base_token?.data?.id)
    if (!tk || seen.has(tk.address)) continue
    seen.add(tk.address)
    out.push({ mint: tk.address, symbol: tk.symbol, name: tk.name, priceUsd: num(p.attributes.base_token_price_usd),
      change24: num(p.attributes.price_change_percentage?.h24), image: tk.image_url && tk.image_url !== 'missing.png' ? tk.image_url : null })
    if (out.length >= 10) break
  }
  return out
}

export async function prices(mints: string[]): Promise<Record<string, number>> {
  if (!mints.length) return {}
  const j = await get(`${GT}/simple/networks/solana/token_price/${mints.slice(0, 30).join(',')}`)
  const o: Record<string, number> = {}
  for (const [k, v] of Object.entries(j.data?.attributes?.token_prices || {})) o[k] = Number(v)
  return o
}

export async function solUsd(): Promise<number | null> {
  try { return (await get(`${CG}/simple/price?ids=solana&vs_currencies=usd`)).solana.usd } catch { return null }
}
