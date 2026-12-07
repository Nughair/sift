import { useMemo, useState } from 'react'
import { Linking, RefreshControl, ScrollView, Share, Text, View } from 'react-native'
import { Image } from 'expo-image'
import { Stack, useLocalSearchParams } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { prices, tokenReport, dataSource } from '@/lib/cg'
import { loadWatch, toggleWatch } from '@/lib/watch'
import { PriceChart } from '@/components/sift/chart'
import { SignReport } from '@/components/sift/sign-report'
import { analyze, fmtUsd, quoteChecks, type Check } from '@/lib/analyze'
import { quote, routeLabel, swapTransaction, SKR, SOL } from '@/lib/jup'
import { PAY_TOKENS } from '@/lib/wallet'
import { C, levelColor, s } from '@/components/sift/theme'
import { Attribution, Btn, CheckRow, Chip } from '@/components/sift/ui'
import { useWalletState } from '@/components/sift/wallet-card'
import { formatError } from '@/utils/format-error'

const AMOUNTS: Record<string, number[]> = { SOL: [0.01, 0.05, 0.1, 0.5], USDC: [1, 5, 20, 50], SKR: [50, 200, 1000, 5000] }

export default function Report() {
  const { mint } = useLocalSearchParams<{ mint: string }>()
  const q = useQuery({ queryKey: ['report', mint], queryFn: () => tokenReport(mint!), enabled: !!mint, staleTime: 45_000, retry: 1 })
  const qc = useQueryClient()
  const watch = useQuery({ queryKey: ['watch'], queryFn: loadWatch })
  const v = useMemo(() => (q.data ? analyze(q.data) : null), [q.data])
  if (q.isLoading) return <Center text="Reading on-chain data from CoinGecko…" />
  if (q.error || !q.data || !v)
    return <Center text={String((q.error as Error)?.message) === 'not-found' ? 'CoinGecko has no Solana token at this address. Unlisted tokens are a red flag on their own.' : `Couldn't load: ${formatError(q.error)}`} retry={() => q.refetch()} />
  const r = q.data
  const col = levelColor(v.level)
  const share = () =>
    Share.share({
      message: `${r.symbol} on Sift: ${v.label} (${v.summary})\n${v.checks.filter((c) => c.level !== 'good').map((c) => `• ${c.title}`).join('\n')}\nhttps://www.geckoterminal.com/solana/tokens/${r.mint}\nData provided by CoinGecko`,
    })
  return (
    <ScrollView contentContainerStyle={s.pad} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch() }} />}>
      <Stack.Screen options={{ title: r.symbol }} />
      <View style={[s.card, { borderColor: col, borderWidth: 2 }]}>
        <View style={s.row}>
          {r.image ? <Image source={{ uri: r.image }} style={{ width: 40, height: 40, borderRadius: 20 }} /> : null}
          <View style={{ flex: 1 }}>
            <Text style={s.h2}>{r.name}</Text>
            <Text style={s.mute} selectable>{r.mint.slice(0, 6)}…{r.mint.slice(-6)}</Text>
          </View>
          <Chip label={watch.data?.some((x) => x.mint === r.mint) ? '★ Watching' : '☆ Watch'} on={!!watch.data?.some((x) => x.mint === r.mint)} onPress={async () => { await toggleWatch({ mint: r.mint, symbol: r.symbol, name: r.name, image: r.image, addedPrice: r.priceUsd, lastReserve: r.totalReserveUsd, lastVerdict: v.level }); Haptics.selectionAsync(); qc.invalidateQueries({ queryKey: ['watch'] }) }} />
        </View>
        <Text style={{ fontSize: 28, fontWeight: '800', color: col }}>{v.label}</Text>
        <Text style={s.p}>{v.summary}</Text>
        <View style={[s.row, { flexWrap: 'wrap', gap: 14 }]}>
          <Stat k="Price" v={r.priceUsd == null ? '–' : r.priceUsd < 0.01 ? `$${r.priceUsd.toPrecision(3)}` : `$${r.priceUsd.toFixed(4)}`} />
          <Stat k="Liquidity" v={r.totalReserveUsd == null ? '–' : fmtUsd(r.totalReserveUsd)} />
          <Stat k="24h vol" v={r.volume24hUsd == null ? '–' : fmtUsd(r.volume24hUsd)} />
          <Stat k={r.mcap ? 'Mcap' : 'FDV'} v={r.mcap ? fmtUsd(r.mcap) : r.fdv ? fmtUsd(r.fdv) : '–'} />
        </View>
      </View>
      {r.stale ? <Text style={[s.mute, { textAlign: 'center' }]}>Showing the last saved CoinGecko data. Pull down to retry.</Text> : null}
      {r.pools[0] ? <PriceChart pool={r.pools[0].address} /> : null}
      <View style={s.card}>
        <Text style={s.h2}>What we checked</Text>
        {v.checks.map((c) => <CheckRow key={c.id} c={c} />)}
      </View>
      <SignReport key={r.mint} report={r} verdict={v} />
      <BuyBox mint={r.mint} symbol={r.symbol} decimals={r.decimals} priceUsd={r.priceUsd} risky={v.level === 'bad'} />
      <View style={s.row}>
        <View style={{ flex: 1 }}><Btn ghost title="Share report" onPress={share} /></View>
        <View style={{ flex: 1 }}><Btn ghost title="Open chart" onPress={() => Linking.openURL(`https://www.geckoterminal.com/solana/tokens/${r.mint}`)} /></View>
      </View>
      <Text style={s.attrib}>{dataSource} · updated {new Date(r.fetchedAt).toLocaleTimeString()}</Text>
      <Attribution />
      <Text style={s.attrib}>Not financial advice. A clean report does not make a token safe.</Text>
    </ScrollView>
  )
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <View>
      <Text style={s.mute}>{k}</Text>
      <Text style={[s.p, { fontWeight: '700' }]}>{v}</Text>
    </View>
  )
}
function Center({ text, retry }: { text: string; retry?: () => void }) {
  return (
    <View style={[s.screen, s.pad, { justifyContent: 'center' }]}>
      <Text style={[s.p, { textAlign: 'center' }]}>{text}</Text>
      {retry && <Btn ghost title="Try again" onPress={retry} />}
    </View>
  )
}

function BuyBox({ mint, symbol, decimals, priceUsd, risky }: { mint: string; symbol: string; decimals: number; priceUsd: number | null; risky: boolean }) {
  const { account, connect, connection, signAndSendTransactions } = useMobileWallet()
  const w = useWalletState()
  const payOptions = PAY_TOKENS.filter((p) => p.mint !== mint)
  const [pay, setPay] = useState(() => (w.data?.sgt && mint !== SKR ? payOptions.find((p) => p.mint === SKR) : payOptions[0]) ?? payOptions[0])
  const [amt, setAmt] = useState(AMOUNTS[pay.symbol][0])
  const [quoteRes, setQuote] = useState<any>(null)
  const [qc, setQc] = useState<Check | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [sig, setSig] = useState<string | null>(null)
  const [ack, setAck] = useState(!risky)
  const reset = () => { setQuote(null); setQc(null); setSig(null); setErr(null) }

  const getQuote = async () => {
    reset(); setBusy('quote')
    try {
      const atomic = BigInt(Math.round(amt * 10 ** pay.decimals)).toString()
      const res = await quote(pay.mint, mint, atomic)
      const px = await prices([pay.mint, mint]).catch(() => ({} as Record<string, number>))
      const outUi = Number(res.outAmount) / 10 ** decimals
      const pin = px[pay.mint] ?? null, pout = px[mint] ?? priceUsd
      setQuote({ ...res, outUi })
      setQc(quoteChecks({ inUsd: pin ? pin * amt : null, outUsd: pout ? pout * outUi : null }))
    } catch (e) { setErr(formatError(e)) } finally { setBusy(null) }
  }
  const buy = async () => {
    if (!account || !quoteRes) return
    setErr(null); setBusy('swap')
    try {
      const tx = await swapTransaction(quoteRes, account.address.toString())
      const { context: { slot }, value: bh } = await connection.getLatestBlockhashAndContext()
      const signature = await signAndSendTransactions(tx, slot)
      setSig(signature)
      await connection.confirmTransaction({ signature, ...bh }, 'confirmed')
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      w.refetch()
    } catch (e) { setErr(formatError(e)) } finally { setBusy(null) }
  }

  return (
    <View style={s.card}>
      <Text style={s.h2}>Buy {symbol}</Text>
      <Text style={s.mute}>Pay with</Text>
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        {payOptions.map((p) => <Chip key={p.mint} label={p.symbol} on={p.mint === pay.mint} onPress={() => { setPay(p); setAmt(AMOUNTS[p.symbol][0]); reset() }} />)}
      </View>
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        {AMOUNTS[pay.symbol].map((a) => <Chip key={a} label={`${a} ${pay.symbol}`} on={a === amt} onPress={() => { setAmt(a); reset() }} />)}
      </View>
      {w.data?.sgt && pay.mint === SKR ? <Text style={{ color: C.seeker, fontSize: 12 }}>Seeker perk: paying with SKR, the Seeker ecosystem token.</Text> : null}
      {!quoteRes ? (
        <Btn title="Get price quote" onPress={getQuote} busy={busy === 'quote'} />
      ) : (
        <View style={{ gap: 8 }}>
          <Text style={s.p}>
            You get about <Text style={{ fontWeight: '800' }}>{quoteRes.outUi.toLocaleString(undefined, { maximumFractionDigits: 4 })} {symbol}</Text> for {amt} {pay.symbol}
          </Text>
          <Text style={s.mute}>Route: {routeLabel(quoteRes) || 'Jupiter'} · slippage max 1%</Text>
          {qc && <CheckRow c={qc} />}
          {risky && !ack ? (
            <Btn ghost title="This token is high risk. Tap to buy anyway" onPress={() => setAck(true)} />
          ) : !account ? (
            <Btn title="Connect wallet to buy" onPress={() => connect().catch((e) => setErr(formatError(e)))} />
          ) : (
            <Btn title={sig ? 'Bought ✓' : `Buy with wallet`} onPress={buy} busy={busy === 'swap'} disabled={!!sig} />
          )}
          {!sig && <Btn ghost title="New quote" onPress={getQuote} busy={busy === 'quote'} />}
        </View>
      )}
      {sig && <Text style={{ color: C.good, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(`https://solscan.io/tx/${sig}`)}>View on Solscan</Text>}
      {err && <Text style={{ color: C.bad, fontSize: 13 }}>{err}</Text>}
      {pay.mint === SOL ? <Text style={s.mute}>Keep ~0.003 SOL for fees.</Text> : null}
    </View>
  )
}
