import type { TokenReport } from './cg'
export type Level = 'good' | 'warn' | 'bad' | 'info'
export type Check = { id: string; level: Level; title: string; detail: string }
export type Verdict = { level: 'good' | 'warn' | 'bad'; label: string; summary: string; score: number; checks: Check[] }

const usd = (n: number) => n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}k` : `$${n.toFixed(n < 1 ? 4 : 0)}`
export const fmtUsd = usd
export function ageText(ms: number) {
  const h = ms / 3.6e6
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`
  if (h < 48) return `${Math.round(h)} h`
  const d = h / 24
  return d < 60 ? `${Math.round(d)} days` : `${Math.round(d / 30)} months`
}

export function analyze(r: TokenReport, now = Date.now()): Verdict {
  const c: Check[] = []
  const add = (id: string, level: Level, title: string, detail: string) => c.push({ id, level, title, detail })
  const liq = r.totalReserveUsd ?? r.pools.reduce((s, p) => s + p.reserveUsd, 0)
  if (liq < 10_000) add('liq', 'bad', 'Very thin liquidity', `${usd(liq)} in pools. A small sell can crash the price and you may not get out.`)
  else if (liq < 75_000) add('liq', 'warn', 'Low liquidity', `${usd(liq)} in pools. Expect big slippage on larger buys.`)
  else add('liq', 'good', 'Healthy liquidity', `${usd(liq)} across ${r.pools.length} pool(s).`)

  const created = r.pools.map((p) => (p.createdAt ? Date.parse(p.createdAt) : NaN)).filter((x) => !isNaN(x))
  if (created.length) {
    const age = now - Math.min(...created)
    if (age < 864e5) add('age', 'bad', 'Brand new token', `Oldest pool is ${ageText(age)} old. Most rugs happen in the first day.`)
    else if (age < 7 * 864e5) add('age', 'warn', 'Young token', `Oldest pool is ${ageText(age)} old.`)
    else add('age', 'good', 'Has some history', `Trading for ${ageText(age)}.`)
  }
  const i = r.info
  if (i) {
    if (i.honeypot) add('honeypot', 'bad', 'Flagged as honeypot', 'You may be able to buy but not sell.')
    if (i.freezeAuthority) add('freeze', 'bad', 'Freeze authority is on', 'The creator can freeze your tokens so you cannot sell.')
    else if (i.freezeAuthority === false) add('freeze', 'good', 'No freeze authority', 'Nobody can freeze your tokens.')
    if (i.mintAuthority) add('mint', i.verified ? 'warn' : 'bad', 'Mint authority is on', i.verified ? 'Supply can still grow (common for verified project tokens).' : 'The creator can print more tokens and dilute you.')
    else if (i.mintAuthority === false) add('mint', 'good', 'Supply is fixed', 'Mint authority is renounced.')
    if (i.top10 != null) {
      if (i.top10 > 80) add('top10', 'bad', 'Supply is concentrated', `Top 10 wallets hold ${i.top10.toFixed(0)}%.`)
      else if (i.top10 > 50) add('top10', 'warn', 'Big holders', `Top 10 wallets hold ${i.top10.toFixed(0)}%.`)
      else add('top10', 'good', 'Spread out holders', `Top 10 wallets hold ${i.top10.toFixed(0)}%.`)
    }
    if (i.holders != null) {
      if (i.holders < 300) add('holders', 'bad', 'Very few holders', `${i.holders.toLocaleString()} holders.`)
      else if (i.holders < 3000) add('holders', 'warn', 'Small community', `${i.holders.toLocaleString()} holders.`)
      else add('holders', 'good', 'Lots of holders', `${i.holders.toLocaleString()} holders.`)
    }
    if (i.devHolding != null && i.devHolding > 10) add('dev', 'warn', 'Dev holds a lot', `Developer wallet holds ${i.devHolding.toFixed(1)}%.`)
    if (i.gtScore != null) {
      if (i.gtScore < 30) add('gt', 'bad', 'Low trust score', `GeckoTerminal score ${i.gtScore.toFixed(0)}/100.`)
      else if (i.gtScore < 50) add('gt', 'warn', 'Middling trust score', `GeckoTerminal score ${i.gtScore.toFixed(0)}/100.`)
      else add('gt', 'good', 'Good trust score', `GeckoTerminal score ${i.gtScore.toFixed(0)}/100${i.verified ? ', verified' : ''}.`)
    }
  }
  const t = r.recentTrades
  if (t && t.buyUsd + t.sellUsd > 0) {
    const share = t.sellUsd / (t.buyUsd + t.sellUsd)
    const d = `${Math.round(share * 100)}% of the last ${t.buys + t.sells} trades' volume (${t.windowMin} min) was selling.`
    if (share > 0.8) add('flow', 'bad', 'Heavy selling right now', d)
    else if (share > 0.62) add('flow', 'warn', 'More sellers than buyers', d)
    else add('flow', 'good', 'Balanced order flow', d)
  }
  const ch = r.pools[0]?.change.h24
  if (ch != null) {
    if (ch < -50) add('chg', 'bad', 'Crashed today', `${ch.toFixed(0)}% in 24h.`)
    else if (ch < -25) add('chg', 'warn', 'Dumping today', `${ch.toFixed(0)}% in 24h.`)
    else if (ch > 300) add('chg', 'warn', 'Pumped hard', `+${ch.toFixed(0)}% in 24h. Late buyers often hold the bag.`)
  }
  if ((r.volume24hUsd ?? 0) < 1000) add('vol', 'warn', 'Almost no trading', `${usd(r.volume24hUsd ?? 0)} volume in 24h.`)

  const rank = { bad: 0, warn: 1, info: 2, good: 3 }
  c.sort((a, b) => rank[a.level] - rank[b.level])
  const bad = c.filter((x) => x.level === 'bad').length, warn = c.filter((x) => x.level === 'warn').length
  const score = Math.max(0, 100 - bad * 25 - warn * 8)
  const level = bad ? 'bad' : warn >= 2 ? 'warn' : 'good'
  const label = level === 'bad' ? 'High risk' : level === 'warn' ? 'Be careful' : 'Looks okay'
  const summary = bad ? `${bad} red flag${bad > 1 ? 's' : ''}, ${warn} warning${warn === 1 ? '' : 's'}.` : warn ? `No red flags, ${warn} warning${warn > 1 ? 's' : ''}.` : 'No red flags found.'
  return { level, label, summary, score, checks: c }
}

// Compare what Jupiter will give you against CoinGecko's price.
export function quoteChecks(q: { inUsd: number | null; outUsd: number | null }): Check | null {
  if (!q.inUsd || !q.outUsd) return null
  const loss = (q.inUsd - q.outUsd) / q.inUsd
  if (loss > 0.1) return { id: 'q', level: 'bad', title: 'Bad fill', detail: `You'd lose ~${(loss * 100).toFixed(1)}% vs the CoinGecko price.` }
  if (loss > 0.03) return { id: 'q', level: 'warn', title: 'Pricey fill', detail: `~${(loss * 100).toFixed(1)}% worse than the CoinGecko price.` }
  return { id: 'q', level: 'good', title: 'Fair fill', detail: `Within ${(Math.max(0, loss) * 100).toFixed(1)}% of the CoinGecko price.` }
}
