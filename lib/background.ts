import * as BackgroundTask from 'expo-background-task'
import * as TaskManager from 'expo-task-manager'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import { checkWatchlist, loadAlertState } from './alerts'
import { loadWatch, subscribeWatch } from './watch'
import { registerSiftWidget, updateWidgets } from './widget'

const TASK = 'sift-watchlist-v1'
// This module is imported by index.js, before Router mounts, including headless launches.
TaskManager.defineTask(TASK, async () => {
  try {
    await checkWatchlist()
    await updateWidgets()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
})
registerSiftWidget()
subscribeWatch((list) => {
  void updateWidgets(list).catch(() => {})
  void syncBackgroundTask().catch(() => {})
})
export async function syncBackgroundTask() {
  if (Platform.OS !== 'android') return
  const active = (await loadWatch()).length > 0 || (await loadAlertState()).enabled
  if (!active) { await BackgroundTask.unregisterTaskAsync(TASK); return }
  if (await BackgroundTask.getStatusAsync() !== BackgroundTask.BackgroundTaskStatus.Available)
    throw new Error('Android background checks are unavailable. Check now still works.')
  await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 })
}
