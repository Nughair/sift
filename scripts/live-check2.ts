import { tokensMulti, ohlcv, tokenReport } from '../lib/cg'
import { analyze } from '../lib/analyze'
const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3', SOL = 'So11111111111111111111111111111111111111112'
;(async () => {
  const m = await tokensMulti([SKR, SOL]); console.log(Object.values(m).map((x) => `${x.symbol} ${x.priceUsd}`))
  for (const r of ['24h', '7d', '30d'] as const) { const c = await ohlcv('VY1ZQXjqBwvuWgVfTfhqanJe96GGoQrX7xZZDrWPGiT', r); console.log(r, c.length, c[0]?.c, c.at(-1)?.c) }
  const lite = await tokenReport(SKR, true); console.log('lite', lite.recentTrades === null, analyze(lite).label)
  try { await tokenReport('11111111111111111111111111111112x') } catch (e: any) { console.log('err', e.message) }
})()
