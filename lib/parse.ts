const B58 = /[1-9A-HJ-NP-Za-km-z]{32,44}/g
export const isMint = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)
// Accepts a raw mint, a Solana Pay URL (solana:...?spl-token=MINT), or any link containing a mint.
export function extractMint(raw: string): string | null {
  const s = (raw || '').trim()
  if (isMint(s)) return s
  if (s.startsWith('solana:')) {
    const m = s.match(/[?&]spl-token=([1-9A-HJ-NP-Za-km-z]{32,44})/)
    return m ? m[1] : null
  }
  const all = s.match(B58) || []
  return all.sort((a, b) => b.length - a.length)[0] || null
}
