import { tokenReport, trendingTokens } from '../lib/cg'
import { analyze } from '../lib/analyze'
import { extractMint } from '../lib/parse'
const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
;(async () => {
  console.assert(extractMint(`solana:abc?amount=1&spl-token=${SKR}`) === SKR, 'parse solana pay')
  console.assert(extractMint(`https://www.geckoterminal.com/solana/tokens/${SKR}`) === SKR, 'parse link')
  const r = await tokenReport(SKR); const v = analyze(r)
  console.log(r.symbol, r.priceUsd, v.label, v.summary); v.checks.forEach((c) => console.log(' ', c.level, c.title, '-', c.detail))
  const t = await trendingTokens(); console.log('trending', t.length, t.slice(0, 3).map((x) => x.symbol))
  const tr = await analyze(await tokenReport(t[t.length - 1].mint)); console.log(t[t.length - 1].symbol, tr.label, tr.summary)
})()
