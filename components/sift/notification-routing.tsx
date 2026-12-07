import { useEffect } from 'react'
import { router, useRootNavigationState } from 'expo-router'
import * as Notifications from 'expo-notifications'
import { useQueryClient } from '@tanstack/react-query'
import { AppState } from 'react-native'
import { isMint } from '@/lib/parse'
import { subscribeWatch } from '@/lib/watch'
import { syncBackgroundTask } from '@/lib/background'
import { updateWidgets } from '@/lib/widget'

export function NotificationRouting() {
  const navigation = useRootNavigationState()
  const qc = useQueryClient()
  useEffect(() => {
    const unsubscribe = subscribeWatch(() => { void qc.invalidateQueries({ queryKey: ['watch'] }) })
    const refresh = () => {
      void qc.invalidateQueries({ queryKey: ['watch'] })
      void qc.invalidateQueries({ queryKey: ['alert-state'] })
    }
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') refresh() })
    void syncBackgroundTask().catch(() => {})
    void updateWidgets().catch(() => {})
    return () => { unsubscribe(); app.remove() }
  }, [qc])
  useEffect(() => {
    if (!navigation?.key) return
    let alive = true
    let handled: string | null = null
    const open = (response: Notifications.NotificationResponse | null) => {
      if (!alive || !response || handled === response.notification.request.identifier) return
      handled = response.notification.request.identifier
      const data = response.notification.request.content.data ?? {}
      if (typeof data.mint === 'string' && isMint(data.mint)) router.push(`/report/${data.mint}`)
      else if (data.url === 'sift://alerts') router.push('/alerts')
      void Notifications.clearLastNotificationResponseAsync()
    }
    const listener = Notifications.addNotificationResponseReceivedListener(open)
    void Notifications.getLastNotificationResponseAsync().then(open)
    return () => { alive = false; listener.remove() }
  }, [navigation?.key])
  return null
}
