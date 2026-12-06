import { useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { router } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { extractMint } from '@/lib/parse'
import { C, s } from '@/components/sift/theme'
import { Btn } from '@/components/sift/ui'

export default function Scan() {
  const [perm, ask] = useCameraPermissions()
  const [msg, setMsg] = useState<string | null>(null)
  const done = useRef(false)
  if (!perm) return <View style={s.screen} />
  if (!perm.granted)
    return (
      <View style={[s.screen, s.pad, { justifyContent: 'center' }]}>
        <Text style={s.h2}>Camera needed</Text>
        <Text style={s.mute}>Sift only uses the camera to read token QR codes. Nothing is recorded.</Text>
        <Btn title="Allow camera" onPress={ask} />
      </View>
    )
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          if (done.current) return
          const m = extractMint(data)
          if (!m) { setMsg('That QR has no token address in it.'); return }
          done.current = true
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
          router.replace(`/report/${m}`)
        }}
      />
      <View style={{ position: 'absolute', bottom: 40, left: 20, right: 20, backgroundColor: C.card, borderRadius: 10, padding: 12 }}>
        <Text style={s.p}>{msg ?? 'Point at a token QR, a Solana Pay code, or a DEX link QR.'}</Text>
      </View>
    </View>
  )
}
