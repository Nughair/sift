import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native'
import { C, levelColor, s } from './theme'
import type { Check } from '@/lib/analyze'

export function Btn({ title, onPress, ghost, disabled, busy }: { title: string; onPress: () => void; ghost?: boolean; disabled?: boolean; busy?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled || busy} style={({ pressed }) => [ghost ? s.btnGhost : s.btn, { opacity: disabled ? 0.4 : pressed ? 0.75 : 1 }]}>
      {busy ? <ActivityIndicator color={ghost ? C.ink : '#fff'} /> : <Text style={ghost ? s.btnGhostText : s.btnText}>{title}</Text>}
    </Pressable>
  )
}
export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && s.chipOn]}>
      <Text style={{ color: on ? '#fff' : C.ink, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  )
}
const mark = { good: '✓', warn: '!', bad: '✕', info: 'i' } as const
export function CheckRow({ c }: { c: Check }) {
  const col = levelColor(c.level)
  return (
    <View style={{ flexDirection: 'row', gap: 10, paddingVertical: 6 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: col, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
        <Text style={{ color: col, fontWeight: '800', fontSize: 12 }}>{mark[c.level]}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.p, { fontWeight: '700' }]}>{c.title}</Text>
        <Text style={s.mute}>{c.detail}</Text>
      </View>
    </View>
  )
}
export function Attribution() {
  return <Text style={s.attrib} accessibilityRole="link" onPress={() => Linking.openURL('https://www.coingecko.com/')}>
    Data provided by CoinGecko
  </Text>
}
