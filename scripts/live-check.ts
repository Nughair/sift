/// <reference types="node" />
import assert from 'node:assert/strict'
import { PROXY, tokenReport, trendingTokens, tokensMulti, solUsd } from '../lib/cg'
import { analyze } from '../lib/analyze'
import { extractMint } from '../lib/parse'
const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
;(async () => {
  const health = await fetch(`${PROXY}/health`, { signal: AbortSignal.timeout(20_000) })
  assert(health.ok, 'proxy health HTTP status')
  const status = await health.json()
  assert(status.ok && ['public', 'pro', 'demo'].includes(status.mode), 'proxy health response')
  console.log('CoinGecko proxy healthy, mode:', status.mode)
  assert.equal(extractMint(`solana:abc?amount=1&spl-token=${SKR}`), SKR, 'parse solana pay')
  assert.equal(extractMint(`https://www.geckoterminal.com/solana/tokens/${SKR}`), SKR, 'parse link')
  const r = await tokenReport(SKR); const v = analyze(r)
  console.log(r.symbol, r.priceUsd, v.label, v.summary); v.checks.forEach((c) => console.log(' ', c.level, c.title, '-', c.detail))
  const t = await trendingTokens(); console.log('trending', t.length, t.slice(0, 3).map((x) => x.symbol))
  assert(t.length > 0, 'live trending tokens')
  const tr = await analyze(await tokenReport(t[t.length - 1].mint)); console.log(t[t.length - 1].symbol, tr.label, tr.summary)
  const batch = await tokensMulti([SKR, 'So11111111111111111111111111111111111111112'], { fresh: true, allowStale: false, includePools: true })
  assert(batch[SKR]?.priceUsd != null && batch[SKR].reserveUsd != null, 'live alert/widget price and liquidity')
  assert(batch[SKR].report.pools.length > 0, 'batch includes pools for risk checks')
  console.log('alert/widget batch:', Object.values(batch).map((m) => m.symbol).join(', '), 'SOL USD:', await solUsd())
})().catch((e) => { console.error(e instanceof Error ? e.message : 'Live check failed'); process.exitCode = 1 })
