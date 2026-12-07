import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { tokenReport, tokensMulti } from '@/lib/cg'
import { analyze, fmtUsd } from '@/lib/analyze'
import { loadWatch, type Watched } from '@/lib/watch'
import { C, levelColor, s } from './theme'
import { Btn } from './ui'
import { useWalletState } from './wallet-card'

type Verdict = { label: string; level: string }

export function WalletScan() {
  const { account } = useMobileWallet()
  const w = useWalletState()
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({})
  const [busy, setBusy] = useState(false)
  const mints = (w.data?.hs ?? []).filter((h) => h.amount > 0).map((h) => h.mint).slice(0, 30)
  const meta = useQuery({ queryKey: ['multi', mints.join(',')], queryFn: () => tokensMulti(mints), enabled: mints.length > 0, staleTime: 60_000, retry: 1 })
  if (!account || !w.data) return null
  const rows = (w.data.hs)
    .map((h) => ({ h, m: meta.data?.[h.mint], usd: (meta.data?.[h.mint]?.priceUsd ?? 0) * h.amount }))
    .filter((r) => r.m && r.usd >= 0.01)
    .sort((a, b) => b.usd - a.usd)
  const total = rows.reduce((a, r) => a + r.usd, 0)
  const scan = async () => {
    setBusy(true)
    for (const r of rows.filter((x) => x.h.mint !== 'So11111111111111111111111111111111111111112').slice(0, 6)) {
      try { const v = analyze(await tokenReport(r.h.mint, true)); setVerdicts((o) => ({ ...o, [r.h.mint]: { label: v.label, level: v.level } })) } catch {}
    }
    setBusy(false)
  }
  return (
    <View style={s.card}>
      <Text style={s.h2}>Your wallet, checked</Text>
      {meta.isLoading ? <Text style={s.mute}>Pricing your tokens with CoinGecko…</Text> : null}
      {meta.error ? <Text style={s.mute}>Could not price your tokens right now.</Text> : null}
      {rows.length === 0 && !meta.isLoading ? <Text style={s.mute}>No priced tokens in this wallet yet. Buy something through a report and it shows up here.</Text> : null}
      {rows.length > 0 ? <Text style={s.mute}>≈ {fmtUsd(total)} across {rows.length} priced token{rows.length > 1 ? 's' : ''} (CoinGecko prices)</Text> : null}
      {rows.slice(0, 8).map(({ h, m, usd }) => {
        const v = verdicts[h.mint]
        return (
          <Pressable key={h.mint} onPress={() => router.push(`/report/${h.mint}`)} style={[s.row, { paddingVertical: 6, borderTopColor: C.line, borderTopWidth: 1 }]}>
            {m!.image ? <Image source={{ uri: m!.image }} style={{ width: 24, height: 24, borderRadius: 12 }} /> : <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.line }} />}
            <View style={{ flex: 1 }}>
              <Text style={[s.p, { fontWeight: '700' }]}>{m!.symbol}</Text>
              <Text style={s.mute}>{fmtUsd(usd)}</Text>
            </View>
            {v ? <Text style={{ color: levelColor(v.level), fontWeight: '800', fontSize: 12 }}>{v.label}</Text> : null}
          </Pressable>
        )
      })}
      {rows.length > 1 ? <Btn ghost title={busy ? 'Scanning…' : 'Scan my holdings for risk'} busy={busy} onPress={scan} /> : null}
    </View>
  )
}

export function Watchlist() {
  const qc = useQueryClient()
  const list = useQuery({ queryKey: ['watch'], queryFn: loadWatch })
  const items: Watched[] = list.data ?? []
  const px = useQuery({ queryKey: ['watchpx', items.map((i) => i.mint).join(',')], queryFn: () => tokensMulti(items.map((i) => i.mint)), enabled: items.length > 0, staleTime: 30_000, retry: 1 })
  if (!items.length) return null
  return (
    <View style={s.card}>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <Text style={s.h2}>Watchlist</Text>
        <Text style={s.mute} onPress={() => { qc.invalidateQueries({ queryKey: ['watch'] }); px.refetch() }}>Refresh</Text>
      </View>
      {items.map((it) => {
        const now = px.data?.[it.mint]?.priceUsd ?? null
        const chg = now && it.addedPrice ? ((now - it.addedPrice) / it.addedPrice) * 100 : null
        return (
          <Pressable key={it.mint} onPress={() => router.push(`/report/${it.mint}`)} style={[s.row, { paddingVertical: 6, borderTopColor: C.line, borderTopWidth: 1 }]}>
            {it.image ? <Image source={{ uri: it.image }} style={{ width: 24, height: 24, borderRadius: 12 }} /> : <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.line }} />}
            <View style={{ flex: 1 }}>
              <Text style={[s.p, { fontWeight: '700' }]}>{it.symbol}</Text>
              <Text style={s.mute}>{now ? (now < 0.01 ? `$${now.toPrecision(3)}` : `$${now.toFixed(4)}`) : '…'} · since you added</Text>
            </View>
            <Text style={{ color: (chg ?? 0) >= 0 ? C.good : C.bad, fontWeight: '800' }}>{chg == null ? '' : `${chg >= 0 ? '+' : ''}${chg.toFixed(1)}%`}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}
