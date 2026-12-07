import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { C } from '@/components/sift/theme'
import { NotificationRouting } from '@/components/sift/notification-routing'

export default function RootLayout() {
  return (
    <AppProviders>
      <Stack screenOptions={{ headerStyle: { backgroundColor: C.bg }, headerTintColor: C.ink, headerShadowVisible: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="scan" options={{ title: 'Scan a QR' }} />
        <Stack.Screen name="alerts" options={{ title: 'Price & risk alerts' }} />
        <Stack.Screen name="report/[mint]" options={{ title: 'Report' }} />
      </Stack>
      <NotificationRouting />
      <StatusBar style="dark" />
    </AppProviders>
  )
}
