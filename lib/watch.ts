import AsyncStorage from '@react-native-async-storage/async-storage'
export type Watched = { mint: string; symbol: string; name: string; image: string | null; addedAt: number; addedPrice: number | null }
const KEY = 'sift.watchlist.v1'
export async function loadWatch(): Promise<Watched[]> {
  try { return JSON.parse((await AsyncStorage.getItem(KEY)) || '[]') } catch { return [] }
}
export async function toggleWatch(w: Omit<Watched, 'addedAt'>): Promise<Watched[]> {
  const list = await loadWatch()
  const next = list.some((x) => x.mint === w.mint) ? list.filter((x) => x.mint !== w.mint) : [{ ...w, addedAt: Date.now() }, ...list].slice(0, 30)
  await AsyncStorage.setItem(KEY, JSON.stringify(next))
  return next
}
