'use no memo'

import { FlexWidget, TextWidget } from 'react-native-android-widget'
import type { Watched } from '@/lib/watch'

const ink = '#1E1B16', mute = '#6B645A'
const colors = { good: '#2F6B3A', warn: '#A8660B', bad: '#A3261C' } as const
export function WatchlistWidget({ items }: { items: Watched[] }) {
  const shown = items.slice(0, 3)
  const times = shown.map((w) => w.lastUpdated).filter((t): t is number => t != null)
  return (
    <FlexWidget style={{ width: 'match_parent', height: 'match_parent', backgroundColor: '#F4EFE6', borderRadius: 18, padding: 14 }}>
      <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <TextWidget text="Sift watchlist" style={{ color: ink, fontSize: 18, fontWeight: 'bold' }} />
        <TextWidget text="Scan" clickAction="OPEN_URI" clickActionData={{ uri: 'sift://scan' }}
          style={{ color: '#FFFFFF', backgroundColor: ink, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 9, fontSize: 13, fontWeight: 'bold' }} />
      </FlexWidget>
      {!shown.length ? <TextWidget text="Watch a token in Sift to see it here." style={{ color: mute, fontSize: 13, paddingVertical: 16 }} clickAction="OPEN_APP" /> : null}
      {shown.map((w) => {
        const price = w.lastPrice
        const change = price != null && w.addedPrice != null && w.addedPrice > 0 ? (price / w.addedPrice - 1) * 100 : null
        return (
          <FlexWidget key={w.mint} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }}
            clickAction="OPEN_URI" clickActionData={{ uri: `sift://report/${w.mint}` }}>
            <TextWidget text="●" style={{ color: w.lastVerdict ? colors[w.lastVerdict] : mute, fontSize: 13, marginRight: 8 }} />
            <TextWidget text={w.symbol} maxLines={1} truncate="END" style={{ color: ink, fontSize: 14, fontWeight: 'bold', width: 74 }} />
            <TextWidget text={price == null ? 'Unavailable' : price < 0.01 ? `$${price.toPrecision(3)}` : `$${price.toFixed(4)}`}
              style={{ color: ink, fontSize: 13, marginRight: 8 }} />
            <TextWidget text={change == null ? '—' : `${change >= 0 ? '+' : ''}${change.toFixed(1)}%`}
              style={{ color: change == null ? mute : change >= 0 ? colors.good : colors.bad, fontSize: 13, fontWeight: 'bold' }} />
          </FlexWidget>
        )
      })}
      <TextWidget text={`Since added · ${times.length ? `updated ${new Date(Math.min(...times)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'not checked yet'}`} style={{ color: mute, fontSize: 10, marginTop: 4 }} />
      <TextWidget text="Data provided by CoinGecko" style={{ color: mute, fontSize: 10, marginTop: 3 }} />
    </FlexWidget>
  )
}
