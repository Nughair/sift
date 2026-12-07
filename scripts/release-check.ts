/// <reference types="node" />
// Offline regression checks for alert thresholds, MWA payloads and proxy failure behavior.
import assert from 'node:assert/strict'
import nacl from 'tweetnacl'
import bs58 from 'bs58'
import { evaluateAlerts } from '../lib/alert-rules'
import { analyze } from '../lib/analyze'
import { canonicalReport, verifiedReportSignature } from '../lib/signed-report'
import { PROXY, tokensMulti, solUsd, type TokenReport } from '../lib/cg'
import type { Watched } from '../lib/watch'

const mint = 'So11111111111111111111111111111111111111112'
const report: TokenReport = {
  mint, name: 'Test token', symbol: 'TEST', decimals: 9, image: null,
  priceUsd: 100, fdv: null, mcap: null, totalReserveUsd: 100_000, volume24hUsd: 10_000,
  pools: [], info: null, recentTrades: null, fetchedAt: 1_800_000_000_000,
}
const watched: Watched = {
  mint, name: report.name, symbol: report.symbol, image: null, addedAt: report.fetchedAt, addedPrice: 100,
  lastPrice: 100, lastReserve: 100_000, lastVerdict: 'good', lastUpdated: report.fetchedAt,
  alerts: { price: true, movePct: 10, liquidity: true, verdict: true,
    referencePrice: 100, referenceLiquidity: 100_000, referenceVerdict: 'good' },
}
async function main() {
  for (const priceUsd of [110, 90, 0]) {
    const result = evaluateAlerts(watched, { ...report, priceUsd }, false)
    assert.equal(result.reasons.length, 1, 'price boundary including a fall to zero')
    assert.equal(result.next.referencePrice, priceUsd)
    assert.equal(evaluateAlerts({ ...watched, alerts: result.next }, { ...report, priceUsd }, false).reasons.length, 0, 'same price must not alert twice')
    assert.equal(result.next.referenceLiquidity, 100_000, 'price alert must preserve rug reference')
  }
  assert.equal(evaluateAlerts(watched, { ...report, priceUsd: 109.99 }, false).reasons.length, 0)
  const rug = evaluateAlerts(watched, { ...report, totalReserveUsd: 70_000 }, false)
  assert.equal(rug.reasons.length, 1, '30% total liquidity boundary')
  assert.equal(rug.next.referenceLiquidity, 70_000)
  assert.equal(evaluateAlerts({ ...watched, alerts: rug.next }, { ...report, totalReserveUsd: 70_000 }, false).reasons.length, 0)
  const missing = evaluateAlerts(watched, { ...report, priceUsd: null, totalReserveUsd: null }, false)
  assert.deepEqual(missing.next, watched.alerts, 'missing data must keep references')
  const risk = evaluateAlerts(watched, { ...report, totalReserveUsd: 1_000 }, true)
  assert.equal(risk.verdict?.level, 'bad')
  assert(risk.reasons.some((r) => r.includes('verdict got worse')))
  assert(!evaluateAlerts({ ...watched, alerts: risk.next }, { ...report, totalReserveUsd: 1_000 }, true).reasons.length)
  const recovery = evaluateAlerts({ ...watched, alerts: risk.next }, report, true)
  assert.equal(recovery.next.referenceVerdict, 'good')
  assert(evaluateAlerts({ ...watched, alerts: recovery.next }, { ...report, totalReserveUsd: 1_000 }, true).reasons.some((r) => r.includes('verdict got worse')))
  const disabled = { ...watched, alerts: { ...watched.alerts, price: false, liquidity: false, verdict: false } }
  assert.equal(evaluateAlerts(disabled, { ...report, priceUsd: 50, totalReserveUsd: 1_000 }, true).reasons.length, 0)

  const key = nacl.sign.keyPair()
  const wallet = bs58.encode(key.publicKey)
  const text = canonicalReport(report, analyze(report), wallet)
  assert.equal(text, `Sift report v1\nmint: ${mint}\nsymbol: TEST\nverdict: Looks okay\nCoinGecko price USD: 100\nchecked: ${new Date(report.fetchedAt).toISOString()}\nwallet: ${wallet}`)
  const message = new TextEncoder().encode(text)
  const signature = nacl.sign.detached(message, key.secretKey)
  assert.equal(verifiedReportSignature(text, signature, wallet), bs58.encode(signature))
  const mwaPayload = new Uint8Array([...message, ...signature])
  assert.equal(verifiedReportSignature(text, mwaPayload, wallet), bs58.encode(signature), 'MWA message + signature payload')
  assert.throws(() => verifiedReportSignature(text.replace('100', '101'), mwaPayload, wallet), 'changed report')
  assert.throws(() => verifiedReportSignature(text, signature, bs58.encode(nacl.sign.keyPair().publicKey)), 'wrong wallet')
  assert.throws(() => verifiedReportSignature(text, signature.slice(1), wallet), 'truncated signature')

  const originalFetch = globalThis.fetch, originalNow = Date.now
  let time = Date.now()
  Date.now = () => time
  const urls: string[] = []
  const body = { data: [{ attributes: { address: mint, symbol: 'TEST', name: 'Test token', price_usd: '100', total_reserve_in_usd: '100000' } }] }
  try {
    globalThis.fetch = (async (url) => { urls.push(String(url)); return Response.json(body) }) as typeof fetch
    assert.equal((await tokensMulti([mint]))[mint].priceUsd, 100)
    assert.equal(urls.length, 1)
    assert(urls[0].startsWith(PROXY), 'proxy default')
    await tokensMulti([mint]); assert.equal(urls.length, 1, '45-second cache')
    time += 45_001
    await tokensMulti([mint]); assert.equal(urls.length, 2, 'expired cache refetches')
    for (const failure of ['network', '5xx']) {
      urls.length = 0
      globalThis.fetch = (async (url) => {
        urls.push(String(url))
        if (String(url).startsWith(PROXY)) {
          if (failure === 'network') throw new TypeError('Network request failed')
          return new Response('', { status: 503 })
        }
        return Response.json(body)
      }) as typeof fetch
      await tokensMulti([mint], { fresh: true, allowStale: false })
      assert.equal(urls.length, 2)
      assert(urls[1].startsWith('https://api.geckoterminal.com/api/v2/networks/solana/'), `${failure} public fallback path`)
    }
    urls.length = 0
    globalThis.fetch = (async (url) => {
      urls.push(String(url))
      return String(url).startsWith(PROXY) ? new Response('', { status: 502 }) : Response.json({ solana: { usd: 100 } })
    }) as typeof fetch
    assert.equal(await solUsd(), 100)
    assert.equal(urls[1], 'https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd', 'CoinGecko public price fallback path')
    urls.length = 0
    globalThis.fetch = (async (url) => { urls.push(String(url)); return new Response('', { status: 429 }) }) as typeof fetch
    await assert.rejects(tokensMulti([mint], { fresh: true, allowStale: false }), /busy/)
    assert.equal(urls.length, 3, '429 retries')
    assert(urls.every((url) => url.startsWith(PROXY)), '429 must keep proxy backoff')
    globalThis.fetch = (async () => { throw new TypeError('Network request failed') }) as typeof fetch
    time += 45_001
    assert.equal((await tokensMulti([mint]))[mint].priceUsd, 100, 'interactive stale fallback')
    await assert.rejects(tokensMulti([mint], { fresh: true, allowStale: false }), /Network/, 'alerts must reject stale responses')
    globalThis.fetch = (async () => new Response('', { status: 404 })) as typeof fetch
    await assert.rejects(tokensMulti([mint], { fresh: true }), /not-found/, '404 must not serve a different source or stale data')
  } finally { globalThis.fetch = originalFetch; Date.now = originalNow }
  console.log('Release checks passed: alert thresholds/resets, signed MWA payloads, cache, proxy fallback, 429 and stale protection.')
}
void main().catch((e) => { console.error(e); process.exitCode = 1 })
