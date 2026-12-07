import { Platform } from 'react-native'
import { registerWidgetTaskHandler, requestWidgetUpdate, type WidgetTaskHandlerProps } from 'react-native-android-widget'
import { WatchlistWidget } from '@/components/sift/watchlist-widget'
import { loadWatch, type Watched } from './watch'
import { checkWatchlist } from './alerts'

export const WIDGET_NAME = 'SiftWatchlist'
export async function updateWidgets(items?: Watched[]) {
  if (Platform.OS !== 'android') return
  const list = items ?? await loadWatch()
  await requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: () => <WatchlistWidget items={list} /> })
}
async function widgetTask({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetInfo.widgetName !== WIDGET_NAME || widgetAction === 'WIDGET_DELETED') return
  renderWidget(<WatchlistWidget items={await loadWatch()} />)
  // Render saved data first; keep it with its timestamp if the network is unavailable.
  try { await checkWatchlist() } catch {}
  renderWidget(<WatchlistWidget items={await loadWatch()} />)
}
export function registerSiftWidget() {
  if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTask)
}
