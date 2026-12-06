import { StyleSheet } from 'react-native'
export const C = {
  bg: '#F4EFE6', card: '#FFFDF8', ink: '#1E1B16', mute: '#6B645A', line: '#D9D0C1',
  good: '#2F6B3A', warn: '#A8660B', bad: '#A3261C', accent: '#1E1B16', seeker: '#14532D',
}
export const levelColor = (l: string) => (l === 'good' ? C.good : l === 'warn' ? C.warn : l === 'bad' ? C.bad : C.mute)
export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 16, gap: 12 },
  h1: { fontSize: 30, fontWeight: '800', color: C.ink, letterSpacing: -0.5 },
  h2: { fontSize: 17, fontWeight: '700', color: C.ink },
  p: { fontSize: 14, color: C.ink, lineHeight: 20 },
  mute: { fontSize: 13, color: C.mute, lineHeight: 18 },
  card: { backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 10, padding: 14, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, borderColor: C.line, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, backgroundColor: '#fff', color: C.ink },
  btn: { backgroundColor: C.ink, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  btnGhost: { borderColor: C.ink, borderWidth: 1, borderRadius: 8, paddingVertical: 11, paddingHorizontal: 14, alignItems: 'center' },
  btnGhostText: { color: C.ink, fontWeight: '700', fontSize: 14 },
  chip: { borderColor: C.line, borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: '#fff' },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  attrib: { fontSize: 11, color: C.mute, textAlign: 'center', marginTop: 8 },
})
