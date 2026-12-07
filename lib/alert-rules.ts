import { analyze } from './analyze'
import type { TokenReport } from './cg'
import type { Watched, WatchAlerts } from './watch'

const rank = { good: 0, warn: 1, bad: 2 }
// Reset only the reference for the rule that fired; follow verdict recoveries too.
export function evaluateAlerts(w: Watched, r: TokenReport, verdictReady: boolean) {
  const next: WatchAlerts = { ...w.alerts }
  const reasons: string[] = []
  if (next.price && r.priceUsd != null && r.priceUsd >= 0) {
    if (next.referencePrice != null && next.referencePrice > 0) {
      const move = (r.priceUsd / next.referencePrice - 1) * 100
      if (Math.abs(move) + 1e-9 >= next.movePct) {
        reasons.push(`Price ${move >= 0 ? '+' : ''}${move.toFixed(1)}% from your reference.`)
        next.referencePrice = r.priceUsd
      }
    } else next.referencePrice = r.priceUsd
  }
  if (next.liquidity && r.totalReserveUsd != null && r.totalReserveUsd >= 0) {
    if (next.referenceLiquidity != null && next.referenceLiquidity > 0) {
      const drop = (1 - r.totalReserveUsd / next.referenceLiquidity) * 100
      if (drop + 1e-9 >= 30) {
        reasons.push(`Rug-pull warning: total liquidity dropped ${drop.toFixed(1)}%.`)
        next.referenceLiquidity = r.totalReserveUsd
      }
    } else next.referenceLiquidity = r.totalReserveUsd
  }
  const verdict = verdictReady ? analyze(r) : null
  if (next.verdict && verdict) {
    if (next.referenceVerdict && rank[verdict.level] > rank[next.referenceVerdict]) reasons.push(`Sift verdict got worse: ${verdict.label}.`)
    next.referenceVerdict = verdict.level
  }
  return { next, reasons, verdict }
}
