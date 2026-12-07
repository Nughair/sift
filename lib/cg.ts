// Keys stay on the proxy. A network error or 5xx uses the public API for that request.
export const PROXY = (process.env.EXPO_PUBLIC_CG_PROXY || 'https://sift-cg.netlify.app/cg').replace(/\/$/, '')
const GT = `${PROXY}/onchain`
const CG = PROXY
export const dataSource = 'CoinGecko via proxy · public API fallback'

const cache = new Map<string, { t: number; v: any }>()
export let lastStale = false
export type FetchOptions = { fresh?: boolean; allowStale?: boolean }
async function fetchTimed(url: string) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)
  try { return await fetch(url, { headers: { accept: 'application/json' }, signal: controller.signal }) }
  finally { clearTimeout(timer) }
}
async function get(url: string, options: FetchOptions = {}): Promise<any> {
  const hit = cache.get(url)
  if (!options.fresh && hit && Date.now() - hit.t < 45_000) { lastStale = false; return hit.v }
  const path = url.slice(PROXY.length)
  const direct = path.startsWith('/onchain/')
    ? `https://api.geckoterminal.com/api/v2${path.slice(8)}`
    : `https://api.coingecko.com/api/v3${path}`
  let lastErr = 'Network error'
  for (let i = 0; i < 3; i++) {
    try {
      let r: Response | undefined
      try { r = await fetchTimed(url) } catch { /* Try the public endpoint below. */ }
      if (!r || r.status >= 500 || r.status === 403 || r.status === 402) r = await fetchTimed(direct)
      if (r.status === 429) { lastErr = 'rate'; await new Promise((s) => setTimeout(s, 1500 * (i + 1))); continue }
      if (r.status === 404) throw new Error('not-found')
      if (!r.ok) { lastErr = `CoinGecko returned HTTP ${r.status}`; continue }
      const v = await r.json()
      cache.set(url, { t: Date.now(), v })
      lastStale = false
      return v
    } catch (e: any) {
      if (e?.message === 'not-found') throw e
      lastErr = 'Network error. Check your connection.'
      await new Promise((s) => setTimeout(s, 700))
    }
  }
  // Rate limited or offline: fall back to the last good answer instead of a dead screen.
  if (hit && options.allowStale !== false) { lastStale = true; return hit.v }
  throw new Error(lastErr === 'rate' ? 'CoinGecko is busy. Give it a few seconds and tap retry.' : lastErr)
}
const num = (x: any) => (x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x))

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
  volume24hUsd: number | null; pools: Pool[]; info: Info | null; recentTrades: Trades | null; fetchedAt: number; stale?: boolean
}

const yes = (v: any) => (v == null ? null : String(v).toLowerCase() === 'yes' || v === true)

function reportFromToken(token: any, included: any[] = []): TokenReport {
  const a = token.attributes
  const ids = new Set((token.relationships?.top_pools?.data || []).map((p: any) => p.id))
  const pools: Pool[] = included
    .filter((x: any) => x.type === 'pool' && ids.has(x.id))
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
  return {
    mint: a.address, name: a.name, symbol: a.symbol, decimals: a.decimals, image: a.image_url && a.image_url !== 'missing.png' ? a.image_url : null,
    priceUsd: num(a.price_usd), fdv: num(a.fdv_usd), mcap: num(a.market_cap_usd), totalReserveUsd: num(a.total_reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24), pools, info: null, recentTrades: null, fetchedAt: Date.now(),
  }
}

export async function tokenInfo(mint: string, options: FetchOptions = {}): Promise<Info> {
    const i = (await get(`${GT}/networks/solana/tokens/${mint}/info`, options)).data.attributes
    return {
      gtScore: num(i.gt_score), verified: !!i.gt_verified, holders: num(i.holders?.count),
      top10: num(i.holders?.distribution_percentage?.top_10),
      mintAuthority: yes(i.mint_authority), freezeAuthority: yes(i.freeze_authority),
      honeypot: yes(i.is_honeypot), devHolding: num(i.developer_holding_percentage),
      websites: i.websites || [], twitter: i.twitter_handle || null, description: i.description || '',
    }
}

export async function tokenReport(mint: string, lite = false): Promise<TokenReport> {
  const url = `${GT}/networks/solana/tokens/${mint}?include=top_pools`
  const t = await get(url)
  const report = reportFromToken(t.data, t.included)
  report.fetchedAt = cache.get(url)?.t ?? report.fetchedAt
  report.stale = Date.now() - report.fetchedAt >= 45_000
  const { pools } = report
  try {
    report.info = await tokenInfo(mint)
    report.stale ||= Date.now() - (cache.get(`${GT}/networks/solana/tokens/${mint}/info`)?.t ?? 0) >= 45_000
  } catch {}
  let recentTrades: Trades | null = null
  if (pools[0] && !lite) {
    try {
      const tradesUrl = `${GT}/networks/solana/pools/${pools[0].address}/trades`
      const tr = (await get(tradesUrl)).data || []
      report.stale ||= Date.now() - (cache.get(tradesUrl)?.t ?? 0) >= 45_000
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
  return { ...report, recentTrades }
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

export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number }
export type Range = '24h' | '7d' | '30d'
export async function ohlcv(pool: string, range: Range): Promise<Candle[]> {
  const q = range === '24h' ? 'hour?aggregate=1&limit=24' : range === '7d' ? 'hour?aggregate=4&limit=42' : 'day?aggregate=1&limit=30'
  const j = await get(`${GT}/networks/solana/pools/${pool}/ohlcv/${q}&currency=usd`)
  const l: number[][] = j.data?.attributes?.ohlcv_list || []
  return l.map(([t, o, h, lo, c, v]) => ({ t: t * 1000, o, h, l: lo, c, v })).sort((a, b) => a.t - b.t)
}

export type Meta = { mint: string; symbol: string; name: string; priceUsd: number | null; image: string | null; reserveUsd: number | null; report: TokenReport }
// Up to 30 tokens in one CoinGecko call: names, symbols and prices.
export async function tokensMulti(mints: string[], options: FetchOptions & { includePools?: boolean } = {}): Promise<Record<string, Meta>> {
  const out: Record<string, Meta> = {}
  if (!mints.length) return out
  const j = await get(`${GT}/networks/solana/tokens/multi/${mints.slice(0, 30).join(',')}${options.includePools ? '?include=top_pools' : ''}`, options)
  for (const t of j.data || []) {
    const a = t.attributes
    out[a.address] = { mint: a.address, symbol: a.symbol, name: a.name, priceUsd: num(a.price_usd), reserveUsd: num(a.total_reserve_in_usd),
      image: a.image_url && a.image_url !== 'missing.png' ? a.image_url : null, report: reportFromToken(t, j.included) }
  }
  return out
}
