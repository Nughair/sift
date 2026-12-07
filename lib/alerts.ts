import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import { tokensMulti, tokenInfo } from './cg'
import { editWatch, loadWatch, type Watched } from './watch'
import { evaluateAlerts } from './alert-rules'

const KEY = 'sift.alerts.v1'
export const ALERT_CHANNEL = 'sift-price-risk'
export type AlertState = { enabled: boolean; lastChecked: number | null; lastAttempt: number | null; error: string | null }
export async function loadAlertState(): Promise<AlertState> {
  return { enabled: false, lastChecked: null, lastAttempt: null, error: null,
    ...JSON.parse((await AsyncStorage.getItem(KEY)) || '{}') }
}
async function saveState(patch: Partial<AlertState>) {
  const work = stateWrites.then(async () => {
    const state = { ...await loadAlertState(), ...patch }
    await AsyncStorage.setItem(KEY, JSON.stringify(state))
    return state
  })
  stateWrites = work.catch(() => {})
  return work
}
let stateWrites: Promise<unknown> = Promise.resolve()
export async function ensureAlertChannel() {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(ALERT_CHANNEL, {
    name: 'Price & risk alerts', importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 100, 200], sound: 'default',
  })
}
export async function setAlertsEnabled(enabled: boolean) {
  if (enabled) {
    await ensureAlertChannel()
    let permission = await Notifications.getPermissionsAsync()
    if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync()
    if (!permission.granted) throw new Error('Allow notifications in Android settings to turn alerts on.')
  }
  return saveState({ enabled, error: null })
}
async function notify(title: string, body: string, mint?: string) {
  await ensureAlertChannel()
  return Notifications.scheduleNotificationAsync({
    content: { title, body: `${body}\nData provided by CoinGecko`, sound: 'default',
      data: mint ? { mint, url: `sift://report/${mint}` } : { url: 'sift://alerts' } },
    trigger: { channelId: ALERT_CHANNEL },
  })
}
export async function sendTestAlert() {
  if (!(await loadAlertState()).enabled || !(await Notifications.getPermissionsAsync()).granted) throw new Error('Turn alerts on first.')
  const first = (await loadWatch())[0]
  return notify('Sift test alert', first ? `Tap to open ${first.symbol}'s report. This is a test.` : 'Alerts are ready. Watch a token to monitor it. This is a test.', first?.mint)
}

let checking: Promise<{ checked: number; sent: number; skipped: number }> | null = null
export function checkWatchlist() {
  if (!checking) checking = runCheck().finally(() => { checking = null })
  return checking
}
async function runCheck() {
  const state = await loadAlertState()
  const watch = await loadWatch()
  const updates = new Map<string, { original: Watched; updated: Watched }>()
  let checked = 0, sent = 0, skipped = 0
  try {
    const canNotify = state.enabled && (await Notifications.getPermissionsAsync()).granted
    // One batch for all 30 watched tokens, including pools needed by analyze().
    const needVerdict = canNotify && watch.some((w) => w.alerts.verdict)
    const meta = await tokensMulti(watch.map((w) => w.mint), { fresh: true, allowStale: false, includePools: needVerdict })
    for (const original of watch) {
      const m = meta[original.mint]
      if (!m) { skipped++; continue }
      let w = (await loadWatch()).find((item) => item.mint === original.mint && item.addedAt === original.addedAt)
      if (!w) continue
      const r = m.report
      let verdictReady = false
      if (canNotify && w.alerts.verdict) {
        try {
          r.info = await tokenInfo(w.mint, { fresh: true, allowStale: false })
          verdictReady = r.pools.length > 0 && r.totalReserveUsd != null && r.volume24hUsd != null
          if (!verdictReady) skipped++
        } catch { skipped++ }
      }
      // Read the latest rules after per-token requests too.
      w = (await loadWatch()).find((item) => item.mint === original.mint && item.addedAt === original.addedAt)
      if (!w) continue
      const result = evaluateAlerts(w, r, verdictReady)
      // Turning alerts off while a request runs stops delivery.
      const stillEnabled = canNotify && (await loadAlertState()).enabled
      let fired = false
      if (stillEnabled && result.reasons.length) {
        await notify(`${w.symbol} · Sift alert`, result.reasons.join(' '), w.mint)
        sent++; fired = true
      }
      updates.set(w.mint, { original: w, updated: { ...w, symbol: m.symbol, name: m.name, image: m.image,
        lastPrice: m.priceUsd, lastReserve: m.reserveUsd, lastUpdated: Date.now(),
        lastVerdict: result.verdict?.level ?? w.lastVerdict,
        alerts: stillEnabled && (!result.reasons.length || fired) ? result.next : w.alerts } })
      // Persist delivered references before another token can fail or the task can expire.
      if (fired) {
        const change = updates.get(w.mint)!
        await editWatch((current) => current.map((item) => item.mint === change.original.mint && item.addedAt === change.original.addedAt
          ? { ...change.updated, alerts: JSON.stringify(item.alerts) === JSON.stringify(change.original.alerts) ? change.updated.alerts : item.alerts } : item))
        updates.delete(w.mint)
      }
      checked++
    }
    await editWatch((current) => current.map((w) => {
      const change = updates.get(w.mint)
      if (!change || change.original.addedAt !== w.addedAt) return w
      // Preserve rule edits made while a check was fetching.
      return { ...change.updated, alerts: JSON.stringify(w.alerts) === JSON.stringify(change.original.alerts) ? change.updated.alerts : w.alerts }
    }))
    await saveState({ lastAttempt: Date.now(), ...(checked ? { lastChecked: Date.now() } : {}),
      error: state.enabled && !canNotify ? 'Android notifications are disabled. Open notification settings to allow alerts.'
        : skipped ? `${skipped} token or risk check(s) unavailable; their references were kept.` : null })
    return { checked, sent, skipped }
  } catch (e) {
    await saveState({ lastAttempt: Date.now(), error: e instanceof Error ? e.message : 'Could not check alerts.' })
    throw e
  }
}
