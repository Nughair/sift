import { useState } from 'react'
import { Linking, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native'
import { router } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { checkWatchlist, loadAlertState, sendTestAlert, setAlertsEnabled } from '@/lib/alerts'
import { syncBackgroundTask } from '@/lib/background'
import { loadWatch, setWatchAlerts, type Watched, type WatchAlerts } from '@/lib/watch'
import { Attribution, Btn } from '@/components/sift/ui'
import { C, s } from '@/components/sift/theme'
import { formatError } from '@/utils/format-error'

export default function Alerts() {
  const qc = useQueryClient()
  const state = useQuery({ queryKey: ['alert-state'], queryFn: loadAlertState })
  const watch = useQuery({ queryKey: ['watch'], queryFn: loadWatch })
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const run = async (name: string, action: () => Promise<void>) => {
    setBusy(name); setMessage(null); setError(null)
    try { await action() } catch (e) { setError(formatError(e)) }
    finally {
      setBusy(null)
      void qc.invalidateQueries({ queryKey: ['alert-state'] })
      void qc.invalidateQueries({ queryKey: ['watch'] })
    }
  }
  return (
    <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <View style={s.card}>
        <Rule label="Price & risk alerts" value={state.data?.enabled ?? false} disabled={!!busy || !state.data}
          onChange={(enabled) => { void run('toggle', async () => { await setAlertsEnabled(enabled); await syncBackgroundTask() }) }} />
        <Text style={s.mute}>Check watched tokens in the background, at least 15 minutes apart. Android chooses when to run checks and may delay them to save battery. Force-stopping Sift pauses checks until you reopen it.</Text>
        <Text style={s.p}>Last checked: {state.data?.lastChecked ? new Date(state.data.lastChecked).toLocaleString() : 'Not yet'}</Text>
        {state.data?.error ? <Text style={{ color: C.warn, fontSize: 13 }}>{state.data.error}</Text> : null}
        {state.error || watch.error ? <Text style={{ color: C.bad }}>Could not read saved alerts. Reopen this screen to retry.</Text> : null}
        <Btn ghost title="Notification settings" onPress={() => { void Linking.openSettings() }} />
        <Btn title="Check now" busy={busy === 'check'} disabled={!!busy || !watch.data?.length}
          onPress={() => { void run('check', async () => {
            const result = await checkWatchlist()
            setMessage(`Checked ${result.checked} token(s). ${result.sent} alert(s) sent.${result.skipped ? ` ${result.skipped} check(s) unavailable.` : ''}`)
          }) }} />
        <Btn ghost title="Send test alert" busy={busy === 'test'} disabled={!!busy || !state.data?.enabled}
          onPress={() => { void run('test', async () => { await sendTestAlert(); setMessage('Test alert sent. Tap it to open the report.') }) }} />
        {!state.data?.enabled ? <Text style={s.mute}>Turn alerts on to allow notifications. Check now can still refresh widget prices.</Text> : null}
        {message ? <Text style={{ color: C.good, fontSize: 13 }} accessibilityLiveRegion="polite">{message}</Text> : null}
        {error ? <Text style={{ color: C.bad, fontSize: 13 }} accessibilityLiveRegion="polite">{error}</Text> : null}
      </View>
      {!watch.data?.length ? <View style={s.card}><Text style={s.h2}>Watch a token first</Text><Text style={s.mute}>Open a report and tap ☆ Watch, then set its alerts here.</Text><Btn ghost title="Find a token" onPress={() => router.push('/')} /></View> : null}
      {watch.data?.map((w) => <TokenAlerts key={w.mint} item={w} />)}
      <View style={s.card}>
        <Text style={s.h2}>Sift watchlist widget</Text>
        <Text style={s.mute}>Hold an empty spot on your Android home screen, choose Widgets, then Sift watchlist. It shows your first three watched tokens. Tap a token for its report, or Scan for the camera.</Text>
        <Text style={s.mute}>Price and liquidity references reset after their alert fires. Verdict checks follow recoveries, so another decline can alert again. Verdict alerts use token and pool checks; live trade flow is checked when you open a report.</Text>
      </View>
      <Attribution />
    </ScrollView>
  )
}

function Rule({ label, value, onChange, disabled }: { label: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return <View style={[s.row, { justifyContent: 'space-between' }]}>
    <Text style={[s.p, { flex: 1, fontWeight: '700' }]}>{label}</Text>
    <Switch accessibilityLabel={label} value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: C.good, false: C.line }} />
  </View>
}
function TokenAlerts({ item: w }: { item: Watched }) {
  const qc = useQueryClient()
  const [threshold, setThreshold] = useState(String(w.alerts.movePct))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const save = async (patch: Partial<WatchAlerts>) => {
    setBusy(true); setError(null)
    try { await setWatchAlerts(w.mint, patch); await qc.invalidateQueries({ queryKey: ['watch'] }) }
    catch (e) { setError(formatError(e)) } finally { setBusy(false) }
  }
  return <View style={s.card}>
    <Pressable onPress={() => router.push(`/report/${w.mint}`)}><Text style={s.h2}>{w.symbol} ↗</Text><Text style={s.mute}>{w.name}</Text></Pressable>
    <Rule label="Price moves up or down" value={w.alerts.price} disabled={busy} onChange={(price) => { void save({ price, ...(price ? { referencePrice: w.lastPrice } : {}) }) }} />
    <View style={s.row}>
      <Text style={s.p}>±</Text>
      <TextInput accessibilityLabel={`${w.symbol} price alert percentage`} style={s.input} keyboardType="decimal-pad" value={threshold} onChangeText={setThreshold} selectTextOnFocus />
      <Text style={s.p}>%</Text>
      <Btn ghost title="Save" busy={busy} onPress={() => {
        const n = Number(threshold.replace(',', '.'))
        if (!Number.isFinite(n) || n <= 0) { setError('Enter a percentage greater than zero.'); return }
        void save({ movePct: n, referencePrice: w.lastPrice })
      }} />
    </View>
    <Text style={s.mute}>Saved: ±{w.alerts.movePct}% · Reference: {w.alerts.referencePrice == null ? 'next check' : `$${w.alerts.referencePrice.toPrecision(5)}`}</Text>
    <Rule label="Liquidity drops 30% or more" value={w.alerts.liquidity} disabled={busy} onChange={(liquidity) => { void save({ liquidity, ...(liquidity ? { referenceLiquidity: w.lastReserve } : {}) }) }} />
    <Rule label="Sift verdict gets worse" value={w.alerts.verdict} disabled={busy} onChange={(verdict) => { void save({ verdict, referenceVerdict: null }) }} />
    <Text style={s.mute}>Verdict reference: {w.alerts.referenceVerdict === 'good' ? 'Looks okay' : w.alerts.referenceVerdict === 'warn' ? 'Be careful' : w.alerts.referenceVerdict === 'bad' ? 'High risk' : 'set at next check'}</Text>
    {error ? <Text style={{ color: C.bad, fontSize: 13 }}>{error}</Text> : null}
  </View>
}
