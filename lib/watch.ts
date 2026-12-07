import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Verdict } from './analyze'

export type RiskLevel = Verdict['level']
export type WatchAlerts = {
  price: boolean; movePct: number; liquidity: boolean; verdict: boolean
  referencePrice: number | null; referenceLiquidity: number | null; referenceVerdict: RiskLevel | null
}
export type Watched = {
  mint: string; symbol: string; name: string; image: string | null; addedAt: number; addedPrice: number | null
  alerts: WatchAlerts; lastPrice: number | null; lastReserve: number | null
  lastVerdict: RiskLevel | null; lastUpdated: number | null
}
type NewWatch = Pick<Watched, 'mint' | 'symbol' | 'name' | 'image' | 'addedPrice'> & Partial<Watched>
const KEY = 'sift.watchlist.v1'
const listeners = new Set<(list: Watched[]) => void>()
let pending: Promise<unknown> = Promise.resolve()

export function alertDefaults(w: Partial<Watched>): WatchAlerts {
  return { price: true, movePct: 10, liquidity: true, verdict: true,
    referencePrice: w.lastPrice ?? w.addedPrice ?? null, referenceLiquidity: w.lastReserve ?? null,
    referenceVerdict: null, ...w.alerts }
}
export async function loadWatch(): Promise<Watched[]> {
  const raw = await AsyncStorage.getItem(KEY)
  if (!raw) return []
  const list = JSON.parse(raw)
  if (!Array.isArray(list)) throw new Error('Could not read the watchlist.')
  return list.slice(0, 30).map((w: Watched) => ({
    ...w, lastPrice: w.lastPrice === undefined ? w.addedPrice ?? null : w.lastPrice, lastReserve: w.lastReserve ?? null,
    lastVerdict: w.lastVerdict ?? null, lastUpdated: w.lastUpdated ?? null, alerts: alertDefaults(w),
  }))
}
// Serialize app and background edits, and merge updates against the latest list.
export function editWatch(edit: (list: Watched[]) => Watched[]): Promise<Watched[]> {
  const work = pending.then(async () => {
    const next = edit(await loadWatch())
    await AsyncStorage.setItem(KEY, JSON.stringify(next))
    listeners.forEach((fn) => fn(next))
    return next
  })
  pending = work.catch(() => {})
  return work
}
export function subscribeWatch(fn: (list: Watched[]) => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export function toggleWatch(w: NewWatch): Promise<Watched[]> {
  return editWatch((list) => list.some((x) => x.mint === w.mint)
    ? list.filter((x) => x.mint !== w.mint)
    : [{ lastPrice: w.addedPrice, lastReserve: null, lastVerdict: null, lastUpdated: Date.now(),
      ...w, addedAt: Date.now(), alerts: alertDefaults(w) }, ...list].slice(0, 30))
}
export function setWatchAlerts(mint: string, patch: Partial<WatchAlerts>) {
  return editWatch((list) => list.map((w) => w.mint === mint ? { ...w, alerts: { ...w.alerts, ...patch } } : w))
}
