import { useState } from 'react'
import { Text, View, Pressable } from 'react-native'
import Svg, { Path, Line } from 'react-native-svg'
import { useQuery } from '@tanstack/react-query'
import { ohlcv, type Range } from '@/lib/cg'
import { C, s } from './theme'

const W = 320, H = 110
export function PriceChart({ pool }: { pool: string }) {
  const [range, setRange] = useState<Range>('24h')
  const q = useQuery({ queryKey: ['ohlcv', pool, range], queryFn: () => ohlcv(pool, range), staleTime: 60_000, retry: 1 })
  const d = q.data
  let body: React.ReactNode = <Text style={s.mute}>{q.isLoading ? 'Loading chart…' : q.error ? 'Chart unavailable right now.' : 'Not enough candles yet.'}</Text>
  let head = null
  if (d && d.length > 3) {
    const cs = d.map((x) => x.c)
    const lo = Math.min(...d.map((x) => x.l)), hi = Math.max(...d.map((x) => x.h))
    const span = hi - lo || 1
    const x = (i: number) => (i / (d.length - 1)) * W
    const y = (v: number) => H - 6 - ((v - lo) / span) * (H - 12)
    const path = cs.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
    const chg = ((cs[cs.length - 1] - cs[0]) / cs[0]) * 100
    const col = chg >= 0 ? C.good : C.bad
    head = <Text style={{ color: col, fontWeight: '800' }}>{chg >= 0 ? '+' : ''}{chg.toFixed(1)}%</Text>
    body = (
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <Line x1="0" x2={W} y1={y(cs[0])} y2={y(cs[0])} stroke={C.line} strokeDasharray="4 4" strokeWidth="1" />
        <Path d={path} stroke={col} strokeWidth="2.2" fill="none" strokeLinejoin="round" />
      </Svg>
    )
  }
  return (
    <View style={s.card}>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <View style={s.row}><Text style={s.h2}>Price</Text>{head}</View>
        <View style={s.row}>
          {(['24h', '7d', '30d'] as Range[]).map((r) => (
            <Pressable key={r} onPress={() => setRange(r)} style={[s.chip, { paddingVertical: 3, paddingHorizontal: 9 }, r === range && s.chipOn]}>
              <Text style={{ color: r === range ? '#fff' : C.ink, fontSize: 12, fontWeight: '700' }}>{r}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {body}
      <Text style={[s.mute, { fontSize: 11 }]}>Candles: CoinGecko on-chain OHLCV (deepest pool)</Text>
    </View>
  )
}
