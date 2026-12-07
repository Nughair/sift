// Node integration check: real watch/checker/widget code, with native APIs stubbed.
// Run: node scripts/background-check.cjs
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')
const root = path.resolve(__dirname, '..')
const storage = new Map()
const notifications = []
const channels = []
const requests = []
let permission = false, prompts = 0, failDelivery = false, price = 100, reserve = 100000, honeypot = false
const mint = 'So11111111111111111111111111111111111111112'
const other = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'

// Compile the same TS modules without loading React Native in Node.
for (const ext of ['.ts', '.tsx']) require.extensions[ext] = (mod, filename) => {
  const result = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  })
  mod._compile(result.outputText, filename)
}
const originalLoad = Module._load
Module._load = function (request, parent, isMain) {
  if (request === '@react-native-async-storage/async-storage') return {
    getItem: async (key) => storage.get(key) ?? null,
    setItem: async (key, value) => { storage.set(key, value) },
  }
  if (request === 'react-native') return { Platform: { OS: 'android' } }
  if (request === 'expo-notifications') return {
    AndroidImportance: { HIGH: 4 },
    setNotificationChannelAsync: async (id, channel) => { channels.push({ id, ...channel }) },
    getPermissionsAsync: async () => ({ granted: permission, canAskAgain: true }),
    requestPermissionsAsync: async () => { prompts++; return { granted: permission } },
    scheduleNotificationAsync: async (notification) => {
      if (failDelivery) throw new Error('Delivery unavailable')
      notifications.push(notification)
      return String(notifications.length)
    },
  }
  if (request === 'react-native-android-widget') return {
    ...require(path.join(root, 'node_modules/react-native-android-widget/src/widgets/FlexWidget.tsx')),
    ...require(path.join(root, 'node_modules/react-native-android-widget/src/widgets/TextWidget.tsx')),
  }
  if (request.startsWith('@/')) request = path.join(root, request.slice(2))
  return originalLoad.call(this, request, parent, isMain)
}
global.fetch = async (url) => {
  const value = String(url)
  requests.push(value)
  if (value.endsWith('/info')) return Response.json({ data: { attributes: { is_honeypot: honeypot } } })
  const mints = value.split('/multi/')[1]?.split('?')[0].split(',') ?? []
  return Response.json({
    data: mints.map((address) => ({ attributes: { address, name: 'Test token', symbol: 'TEST', price_usd: String(price), total_reserve_in_usd: String(reserve), volume_usd: { h24: '10000' } }, relationships: { top_pools: { data: [{ id: 'pool' }] } } })),
    included: [{ id: 'pool', type: 'pool', attributes: { address: other, reserve_in_usd: String(reserve), pool_created_at: '2020-01-01T00:00:00Z' } }],
  })
}

async function main() {
  const watch = require('../lib/watch.ts')
  const alerts = require('../lib/alerts.ts')
  storage.set('sift.watchlist.v1', JSON.stringify([{ mint, symbol: 'TEST', name: 'Test token', image: null, addedAt: 1, addedPrice: 100 }]))
  let list = await watch.loadWatch()
  assert.equal(list[0].alerts.movePct, 10, 'v1.1 watchlist migration')
  assert.equal(list[0].addedAt, 1)
  await alerts.checkWatchlist()
  assert.equal(prompts, 0, 'background checks never prompt')
  assert.equal(notifications.length, 0, 'alerts off by default')
  await assert.rejects(alerts.setAlertsEnabled(true), /Allow notifications/)
  assert.equal(prompts, 1)
  assert.equal((await alerts.loadAlertState()).enabled, false, 'denied permission keeps alerts off')
  permission = true
  await alerts.setAlertsEnabled(true)
  await watch.setWatchAlerts(mint, { verdict: false })
  requests.length = 0; price = 110
  assert.equal((await alerts.checkWatchlist()).sent, 1)
  assert.equal(requests.length, 1, 'one batch, no info when verdict alerts are off')
  assert(channels.some((c) => c.name === 'Price & risk alerts' && c.importance === 4))
  assert.equal(notifications[0].trigger.channelId, alerts.ALERT_CHANNEL)
  assert.equal(notifications[0].content.data.url, `sift://report/${mint}`)
  assert.equal((await watch.loadWatch())[0].alerts.referencePrice, 110)
  assert.equal((await alerts.checkWatchlist()).sent, 0, 'persisted reference stops duplicate alerts')
  reserve = 70000
  assert.equal((await alerts.checkWatchlist()).sent, 1)
  assert(notifications.at(-1).content.body.includes('Rug-pull warning'))
  await watch.setWatchAlerts(mint, { verdict: true, referenceVerdict: 'good' })
  honeypot = true; requests.length = 0
  assert.equal((await alerts.checkWatchlist()).sent, 1)
  assert.equal(requests.filter((r) => r.includes('/multi/')).length, 1)
  assert.equal(requests.filter((r) => r.endsWith('/info')).length, 1)
  assert(notifications.at(-1).content.body.includes('verdict got worse'))
  assert((await alerts.loadAlertState()).lastChecked)
  await alerts.sendTestAlert()
  assert(notifications.at(-1).content.body.includes('This is a test'))
  price = 140; failDelivery = true
  await assert.rejects(alerts.checkWatchlist(), /Delivery unavailable/)
  assert.equal((await watch.loadWatch())[0].alerts.referencePrice, 110, 'failed notification keeps reference')
  failDelivery = false
  assert.equal((await alerts.checkWatchlist()).sent, 1, 'failed delivery can retry')
  await alerts.setAlertsEnabled(false)
  const reference = (await watch.loadWatch())[0].alerts.referencePrice
  price = 300
  assert.equal((await alerts.checkWatchlist()).sent, 0)
  assert.equal((await watch.loadWatch())[0].alerts.referencePrice, reference, 'disabled alerts keep reference')
  assert.equal(prompts, 1, 'only explicit enable requested permission')
  await watch.editWatch((items) => items.map((w) => ({ ...w, lastPrice: null })))
  assert.equal((await watch.loadWatch())[0].lastPrice, null, 'missing price must not become added price')
  // Concurrent preference and watch edits both survive.
  await Promise.all([
    watch.setWatchAlerts(mint, { movePct: 5 }),
    watch.toggleWatch({ mint: other, name: 'Other test token', symbol: 'OTHER', image: null, addedPrice: null }),
  ])
  list = await watch.loadWatch()
  assert.equal(list.length, 2)
  assert.equal(list.find((w) => w.mint === mint).alerts.movePct, 5)

  const { WatchlistWidget } = require('../components/sift/watchlist-widget.tsx')
  const { buildWidgetTree } = require('../node_modules/react-native-android-widget/src/api/build-widget-tree.ts')
  const React = require('react')
  const flatten = (tree) => [tree, ...(tree.children ?? []).flatMap(flatten)]
  const tree = buildWidgetTree(React.createElement(WatchlistWidget, { items: [...list, ...list] }))
  const nodes = flatten(tree)
  const tokenRows = nodes.filter((n) => n.props.clickActionData?.uri?.startsWith('sift://report/'))
  assert.equal(tokenRows.length, 3, 'widget shows at most three tokens')
  assert(nodes.some((n) => n.props.clickActionData?.uri === 'sift://scan'), 'widget camera deep link')
  assert(nodes.some((n) => n.props.text === 'Data provided by CoinGecko'))
  assert(nodes.some((n) => n.props.text === 'Unavailable'), 'widget missing price')
  const empty = flatten(buildWidgetTree(React.createElement(WatchlistWidget, { items: [] })))
  assert(empty.some((n) => n.props.text === 'Watch a token in Sift to see it here.'))
  console.log('Background checks passed: migration, permission gating, batch requests, delivery/retry, persisted references, concurrent edits and widget tree/deep links.')
}
main().catch((e) => { console.error(e); process.exitCode = 1 })
