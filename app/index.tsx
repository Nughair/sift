import { useCallback, useState } from 'react'
import { Image } from 'expo-image'
import { AppState, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, useFocusEffect } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import { trendingTokens } from '@/lib/cg'
import { extractMint } from '@/lib/parse'
import { SKR } from '@/lib/jup'
import { C, s } from '@/components/sift/theme'
import { Attribution, Btn } from '@/components/sift/ui'
import { WalletCard } from '@/components/sift/wallet-card'
import { WalletScan, Watchlist } from '@/components/sift/portfolio'

let lastClipboardMint: string | null = null
export default function Home() {
  const [text, setText] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [copiedMint, setCopiedMint] = useState<string | null>(null)
  useFocusEffect(useCallback(() => {
    let focused = true
    const inspect = async () => {
      if (!focused || AppState.currentState !== 'active') return
      try {
        const raw = await Clipboard.getStringAsync()
        if (!focused || AppState.currentState !== 'active') return
        const mint = extractMint(raw)
        if (mint && mint !== lastClipboardMint) { lastClipboardMint = mint; setCopiedMint(mint) }
      } catch { /* Clipboard access is optional. */ }
    }
    void inspect()
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') void inspect() })
    return () => { focused = false; listener.remove(); setCopiedMint(null) }
  }, []))
  const trending = useQuery({ queryKey: ['trending'], queryFn: trendingTokens, staleTime: 60_000 })
  const go = (raw: string) => {
    const m = extractMint(raw)
    if (!m) return setErr("That doesn't look like a Solana token address or link.")
    setErr(null)
    router.push(`/report/${m}`)
  }
  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.pad} refreshControl={<RefreshControl refreshing={trending.isFetching} onRefresh={() => { trending.refetch() }} />}>
        <View style={{ marginTop: 8 }}>
          <Text style={s.h1}>Sift</Text>
          <Text style={s.mute}>Scan before you buy. Point it at a token QR or paste an address and get a plain-English risk check in seconds.</Text>
        </View>
        <View style={s.card}>
          <Btn title="Scan a QR code" onPress={() => router.push('/scan')} />
          <View style={s.row}>
            <TextInput style={s.input} placeholder="Paste a mint, Solana Pay or DEX link" placeholderTextColor={C.mute} value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} onSubmitEditing={() => go(text)} />
          </View>
          <View style={s.row}>
            <View style={{ flex: 1 }}><Btn ghost title="Paste" onPress={async () => { const t = await Clipboard.getStringAsync(); setText(t); if (t) go(t) }} /></View>
            <View style={{ flex: 1 }}><Btn title="Check" onPress={() => go(text)} disabled={!text.trim()} /></View>
          </View>
          {err && <Text style={{ color: C.bad, fontSize: 13 }}>{err}</Text>}
        </View>
        {copiedMint ? <Pressable style={s.card} onPress={() => { const mint = copiedMint; setCopiedMint(null); router.push(`/report/${mint}`) }}>
          <Text style={[s.p, { fontWeight: '700' }]}>Copied a token? Check {copiedMint.slice(0, 4)}…{copiedMint.slice(-4)} ↗</Text>
        </Pressable> : null}
        <WalletCard />
        <WalletScan />
        <Watchlist />
        <Btn ghost title="Price & risk alerts · Home-screen widget" onPress={() => router.push('/alerts')} />
        <Pressable onPress={() => router.push(`/report/${SKR}`)} style={[s.card, { borderColor: C.seeker }]}>
          <Text style={[s.h2, { color: C.seeker }]}>SKR · Seeker token</Text>
          <Text style={s.mute}>Check SKR, or pay for any buy with SKR from your Seeker wallet.</Text>
        </Pressable>
        <View style={s.card}>
          <Text style={s.h2}>Trending on Solana right now</Text>
          <Text style={s.mute}>Tap one to check it before you ape in.</Text>
          {trending.isLoading && <Text style={s.mute}>Loading…</Text>}
          {trending.error && <Text style={{ color: C.bad }}>Could not load trending. Pull to retry.</Text>}
          {trending.data?.map((t) => (
            <Pressable key={t.mint} onPress={() => router.push(`/report/${t.mint}`)} style={({ pressed }) => [s.row, { paddingVertical: 8, borderTopColor: C.line, borderTopWidth: 1, opacity: pressed ? 0.6 : 1 }]}>
              {t.image ? <Image source={{ uri: t.image }} style={{ width: 28, height: 28, borderRadius: 14 }} /> : <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: C.line }} />}
              <View style={{ flex: 1 }}>
                <Text style={[s.p, { fontWeight: '700' }]}>{t.symbol}</Text>
                <Text style={s.mute} numberOfLines={1}>{t.name}</Text>
              </View>
              <Text style={{ color: (t.change24 ?? 0) >= 0 ? C.good : C.bad, fontWeight: '700' }}>{t.change24 == null ? '' : `${t.change24 >= 0 ? '+' : ''}${t.change24.toFixed(1)}%`}</Text>
            </Pressable>
          ))}
        </View>
        <Attribution />
      </ScrollView>
    </SafeAreaView>
  )
}
