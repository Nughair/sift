import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { useQuery } from '@tanstack/react-query'
import { Text, View } from 'react-native'
import { useState } from 'react'
import { holdings, seekerGenesis } from '@/lib/wallet'
import { SKR } from '@/lib/jup'
import { C, s } from './theme'
import { Btn } from './ui'
import { formatError } from '@/utils/format-error'

export function useWalletState() {
  const { account, connection } = useMobileWallet()
  const owner = account?.address.toString()
  return useQuery({
    queryKey: ['wallet', owner],
    enabled: !!owner,
    staleTime: 30_000,
    queryFn: async () => {
      const hs = await holdings(owner!)
      let sgt = null
      try { sgt = await seekerGenesis(connection, hs) } catch {}
      return { hs, sgt, sol: hs[0]?.amount ?? 0, skr: hs.filter((h) => h.mint === SKR).reduce((a, h) => a + h.amount, 0) }
    },
  })
}

export function WalletCard() {
  const { account, connect, disconnect, signMessages } = useMobileWallet()
  const w = useWalletState()
  const [err, setErr] = useState<string | null>(null)
  const [signed, setSigned] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!account)
    return (
      <View style={s.card}>
        <Text style={s.h2}>Wallet</Text>
        <Text style={s.mute}>Connect to buy straight from a report and to unlock the Seeker badge.</Text>
        <Btn title="Connect wallet" busy={busy} onPress={async () => { setErr(null); setBusy(true); try { await connect() } catch (e) { setErr(formatError(e)) } finally { setBusy(false) } }} />
        {err && <Text style={{ color: C.bad, fontSize: 12 }}>{err}</Text>}
      </View>
    )
  const a = account.address.toString()
  const sgt = w.data?.sgt
  return (
    <View style={s.card}>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <Text style={s.h2}>{a.slice(0, 4)}…{a.slice(-4)}</Text>
        {sgt ? (
          <View style={{ backgroundColor: C.seeker, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Seeker #{sgt.memberNumber}{signed ? ' ✓' : ''}</Text>
          </View>
        ) : null}
      </View>
      <Text style={s.mute}>
        {w.isLoading ? 'Loading balances…' : w.data ? `${w.data.sol.toFixed(4)} SOL · ${w.data.skr.toLocaleString(undefined, { maximumFractionDigits: 2 })} SKR` : w.error ? 'Could not load balances' : ''}
      </Text>
      {sgt ? (
        <Text style={s.mute}>Seeker Genesis Token found. Seeker owners pay with SKR by default and get the Seeker badge on shared reports.</Text>
      ) : w.data ? (
        <Text style={s.mute}>No Seeker Genesis Token in this wallet. Everything still works.</Text>
      ) : null}
      <View style={s.row}>
        {sgt && !signed ? (
          <View style={{ flex: 1 }}>
            <Btn ghost title="Prove it (sign)" onPress={async () => {
              setErr(null)
              try { await signMessages(new TextEncoder().encode(`Sift: I own Seeker Genesis Token ${sgt.mint} with wallet ${a}`)); setSigned(true) } catch (e) { setErr(formatError(e)) }
            }} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}><Btn ghost title="Disconnect" onPress={() => disconnect()} /></View>
      </View>
      {err && <Text style={{ color: C.bad, fontSize: 12 }}>{err}</Text>}
    </View>
  )
}
