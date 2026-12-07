import { useState } from 'react'
import { Linking, Share, Text, View } from 'react-native'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { Transaction } from '@solana/web3.js'
import { createMemoInstruction } from '@solana/spl-memo'
import { createHash } from 'react-native-quick-crypto'
import type { TokenReport } from '@/lib/cg'
import type { Verdict } from '@/lib/analyze'
import { canonicalReport, verifiedReportSignature } from '@/lib/signed-report'
import { formatError } from '@/utils/format-error'
import { C, s } from './theme'
import { Btn } from './ui'

type Signed = { text: string; signature: string; wallet: string; mint: string; verdict: Verdict['level'] }
export function SignReport({ report, verdict }: { report: TokenReport; verdict: Verdict }) {
  const { account, connect, signMessages, signAndSendTransactions, connection } = useMobileWallet()
  const [signed, setSigned] = useState<Signed | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [stamp, setStamp] = useState<{ signature: string; confirmed: boolean } | null>(null)
  const current = signed && signed.wallet === account?.address.toBase58() && signed.text === canonicalReport(report, verdict, signed.wallet) ? signed : null
  const sign = async () => {
    setBusy('sign'); setError(null)
    try {
      const signer = account ?? await connect()
      const wallet = signer.address.toBase58()
      const text = canonicalReport(report, verdict, wallet)
      const signature = verifiedReportSignature(text, await signMessages(new TextEncoder().encode(text)), wallet)
      setSigned({ text, signature, wallet, mint: report.mint, verdict: verdict.level }); setStamp(null)
    } catch (e) { setError(formatError(e)) } finally { setBusy(null) }
  }
  const stampReport = async () => {
    if (!account || !current) return
    setBusy('stamp'); setError(null); setStamp(null)
    let submitted = false
    try {
      const { context, value: latest } = await connection.getLatestBlockhashAndContext('confirmed')
      const digest = createHash('sha256')
      digest.update(current.text, 'utf8')
      const hash = digest.digest('hex').slice(0, 16)
      const tx = new Transaction({ feePayer: account.address, blockhash: latest.blockhash, lastValidBlockHeight: latest.lastValidBlockHeight })
        .add(createMemoInstruction(`sift:v1:${current.mint}:${current.verdict}:${hash}`, [account.address]))
      const fee = (await connection.getFeeForMessage(tx.compileMessage(), 'confirmed')).value
      const balance = await connection.getBalance(account.address, 'confirmed')
      if (fee == null) throw new Error('Could not estimate the network fee. Try again.')
      if (balance < fee) { setError('Your wallet needs a little SOL for the stamp fee. Your signed report is ready to share for free.'); return }
      const signature = await signAndSendTransactions(tx, context.slot)
      submitted = true; setStamp({ signature, confirmed: false })
      const confirmation = await connection.confirmTransaction({ ...latest, signature }, 'confirmed')
      if (confirmation.value.err) { setError('The stamp transaction failed. Check Solscan for details.'); return }
      setStamp({ signature, confirmed: true })
    } catch (e) {
      const message = formatError(e)
      setError(/insufficient|no record of a prior credit|no SOL/i.test(message)
        ? 'Your wallet needs a little SOL for the stamp fee. Signing and sharing reports is free.'
        : submitted ? `Stamp submitted; confirmation is unavailable. Check Solscan. ${message}` : message)
    } finally { setBusy(null) }
  }
  return <View style={s.card}>
    <Text style={s.h2}>Sign this report</Text>
    <Text style={s.mute}>Sign the token, verdict, CoinGecko price and check time with your wallet. No SOL needed.</Text>
    <Btn title={current ? 'Sign report again' : 'Sign this report'} onPress={sign} busy={busy === 'sign'} disabled={!!busy} />
    {current ? <>
      <Text style={{ color: C.good, fontWeight: '700' }}>Signed by {current.wallet.slice(0, 4)}…{current.wallet.slice(-4)} ✓</Text>
      <Text style={s.mute}>Signature verified on this phone.</Text>
      <Text style={[s.mute, { fontSize: 11 }]} selectable>{current.signature}</Text>
      <Btn ghost title="Share signed report" disabled={!!busy} onPress={async () => {
        try { await Share.share({ message: `${current.text}\nsignature: ${current.signature}\nData provided by CoinGecko\nsift://report/${current.mint}` }) }
        catch (e) { setError(formatError(e)) }
      }} />
      <Btn ghost title="Stamp on Solana (optional)" onPress={stampReport} busy={busy === 'stamp'} disabled={!!busy || !!stamp} />
      <Text style={s.mute}>A small memo records a hash of this report on Solana. Only the stamp needs SOL for a network fee.</Text>
      {stamp ? <Text style={{ color: C.good, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(`https://solscan.io/tx/${stamp.signature}`)}>{stamp.confirmed ? 'Stamp confirmed' : 'Stamp submitted'} · View on Solscan</Text> : null}
    </> : null}
    {error ? <Text style={{ color: C.bad, fontSize: 13 }} accessibilityLiveRegion="polite">{error}</Text> : null}
  </View>
}
