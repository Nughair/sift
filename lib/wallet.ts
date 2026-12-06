import { Connection, PublicKey } from '@solana/web3.js'
import { SOL, USDC, SKR } from './jup'
import { decodeSeekerGenesisTokenMint, SGT_GROUP_ADDRESS } from '@solana-mobile/skr-genesis-token'
export const RPC = process.env.EXPO_PUBLIC_RPC_URL || 'https://solana-rpc.publicnode.com'
export const PAY_TOKENS = [
  { mint: SOL, symbol: 'SOL', decimals: 9 },
  { mint: USDC, symbol: 'USDC', decimals: 6 },
  { mint: SKR, symbol: 'SKR', decimals: 6 },
]
export type Holding = { mint: string; amount: number; decimals: number; programId: string }
// Jupiter holdings API (keyless) — works where public RPCs block getTokenAccountsByOwner.
export async function holdings(owner: string): Promise<Holding[]> {
  const r = await fetch(`https://api.jup.ag/ultra/v1/holdings/${owner}`)
  if (!r.ok) throw new Error(`holdings HTTP ${r.status}`)
  const j = await r.json()
  const out: Holding[] = [{ mint: SOL, amount: Number(j.uiAmount || 0), decimals: 9, programId: '' }]
  for (const [mint, accs] of Object.entries<any>(j.tokens || {})) {
    for (const a of accs) {
      const amt = Number(a.uiAmount || 0)
      if (mint === SOL) { out[0].amount += amt; continue }
      out.push({ mint, amount: amt, decimals: a.decimals, programId: a.programId })
    }
  }
  return out
}
const T22 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PE2BzuNAwJ1kYa'
// Seeker Genesis Token check with the official @solana-mobile/skr-genesis-token decoder.
// Candidates come from Jupiter holdings (public RPCs block getTokenAccountsByOwner); the mint bytes
// are then read with getMultipleAccountsInfo and decoded offline.
export type Sgt = { mint: string; memberNumber: string }
export async function seekerGenesis(connection: Connection, hs: Holding[]): Promise<Sgt | null> {
  const cands = hs.filter((h) => h.programId === T22 && h.decimals === 0 && h.amount >= 1).map((h) => h.mint)
  for (let i = 0; i < cands.length; i += 100) {
    const keys = cands.slice(i, i + 100).map((m) => new PublicKey(m))
    const infos = await connection.getMultipleAccountsInfo(keys)
    for (let k = 0; k < infos.length; k++) {
      const d = infos[k]?.data
      if (!d) continue
      const dec = decodeSeekerGenesisTokenMint(new Uint8Array(d))
      if (dec) return { mint: keys[k].toBase58(), memberNumber: dec.memberNumber.toString() }
    }
  }
  return null
}
export { SGT_GROUP_ADDRESS }
