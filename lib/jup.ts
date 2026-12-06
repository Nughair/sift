import { VersionedTransaction } from '@solana/web3.js'
const BASE = 'https://api.jup.ag/swap/v1'
export const SOL = 'So11111111111111111111111111111111111111112'
export const USDC = 'EPjFWJd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
export type Quote = any
export async function quote(inputMint: string, outputMint: string, amount: string, slippageBps = 100): Promise<Quote> {
  const u = `${BASE}/quote?inputMint=${inputMint}&outputMint=${outputMint}&amount=${amount}&slippageBps=${slippageBps}&restrictIntermediateTokens=true`
  for (let i = 0; i < 3; i++) {
    const r = await fetch(u)
    if (r.status === 429) { await new Promise((s) => setTimeout(s, 2000 * (i + 1))); continue }
    const j = await r.json()
    if (!r.ok || j.error) throw new Error(j.error || `No route (HTTP ${r.status})`)
    return j
  }
  throw new Error('Jupiter is busy, try again')
}
export async function swapTransaction(q: Quote, user: string): Promise<VersionedTransaction> {
  const r = await fetch(`${BASE}/swap`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ quoteResponse: q, userPublicKey: user, dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 200000, priorityLevel: 'medium' } } }),
  })
  const j = await r.json()
  if (!j.swapTransaction) throw new Error(j.error || 'Could not build swap')
  const bin = atob(j.swapTransaction)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return VersionedTransaction.deserialize(bytes)
}
export const routeLabel = (q: Quote) => (q?.routePlan || []).map((r: any) => r.swapInfo?.label).filter(Boolean).join(' → ')
