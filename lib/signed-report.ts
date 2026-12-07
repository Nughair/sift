import nacl from 'tweetnacl'
import bs58 from 'bs58'
import type { TokenReport } from './cg'
import type { Verdict } from './analyze'

export function canonicalReport(r: TokenReport, v: Verdict, wallet: string) {
  return `Sift report v1\nmint: ${r.mint}\nsymbol: ${r.symbol.replace(/[\r\n]/g, ' ')}\nverdict: ${v.label}\nCoinGecko price USD: ${r.priceUsd ?? 'unavailable'}\nchecked: ${new Date(r.fetchedAt).toISOString()}\nwallet: ${wallet}`
}
export function verifiedReportSignature(text: string, payload: Uint8Array, wallet: string) {
  const bytes = new TextEncoder().encode(text)
  // MWA returns the original message with its 64-byte Ed25519 signature appended.
  // Accept detached signatures too, but always verify against our original message.
  const signature = payload.length === bytes.length + 64 ? payload.slice(-64) : payload
  if (payload.length !== 64 && (payload.length !== bytes.length + 64 || !bytes.every((b, i) => payload[i] === b)))
    throw new Error('The wallet returned a different report. Please sign again.')
  if (signature.length !== 64 || !nacl.sign.detached.verify(bytes, signature, bs58.decode(wallet)))
    throw new Error('The wallet signature could not be verified. Please sign again.')
  return bs58.encode(signature)
}
