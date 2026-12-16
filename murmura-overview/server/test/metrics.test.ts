import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { NO_FILTER, alertsFor, autoMonthly, change, groupOf, matchLabel, matchesFilter, parseNumber, parsePasted, valueMap, yearChange } from '../../src/data/metrics.ts'
import type { MetricDef, MetricValue, Workspace } from '../../src/data/types.ts'
import { Browser, boot, cleanup, freshDb } from './harness.ts'

after(cleanup)

test('numbers as spreadsheets write them', () => {
  assert.equal(parseNumber('24 349'), 24349)
  assert.equal(parseNumber('883400'), 883400)
  assert.equal(parseNumber('7,82'), 7.82)
  assert.equal(parseNumber('1.234,5'), 1234.5)
  assert.equal(parseNumber('1,234.5'), 1234.5)
  assert.equal(parseNumber('12.500'), 12500)
  assert.equal(parseNumber('0,83%'), null)
  assert.equal(parseNumber('31-jan.'), null)
  assert.equal(parseNumber('1 308 €'), 1308)
})

test('labels from the team’s spreadsheet', () => {
  assert.equal(matchLabel('Instagram (Seguidores)'), 'instagram.followers')
  assert.equal(matchLabel('Instagram - Plays (x)'), 'instagram.views')
  assert.equal(matchLabel('Instagram - Interações'), 'instagram.interactions')
  assert.equal(matchLabel('Youtube (Subscritores)'), 'youtube.subscribers')
  assert.equal(matchLabel('Youtube - Plays (x)'), 'youtube.views')
  assert.equal(matchLabel('TikTok - Plays (x)'), 'tiktok.views')
  assert.equal(matchLabel('Website (Visitas) Shopify'), 'web.visits')
  assert.equal(matchLabel('Ticket Médio'), 'shop.aov')
  assert.equal(matchLabel('Receitas'), 'shop.revenue')
  assert.equal(matchLabel('Encomendas'), 'shop.orders')
  assert.equal(matchLabel('Podcast (Plays)'), 'podcast.plays')
  assert.equal(matchLabel('Webinars'), null)
})

test('pasting rows: values, % columns ignored, email left out, quoted names', () => {
  const T = '\t'
  const text = [
    ['', '31-jan.', '', '28-fev.', '', 'Total'].join(T),
    ['E-Goi (Subscritores)', '24 349', '0,83%', '24 885', '2,20%', '-12,2%'].join(T),
    ['Instagram (Seguidores)', '36 678', '1,06%', '37 102', '1,16%', '', '6,3%'].join(T),
    ['"Website (Visitas)\nGoogle analytics"', '2 100', '110,00%', '3 300', '57,14%'].join(T),
    ['Ticket Médio', '7,82', '4,83%', '8,02', '2,56%'].join(T),
    ['Newsletters Campanhas'].join(T),
    ['Entregas', '91', '', '119'].join(T),
    ['Webinars', '3', '', '5'].join(T),
  ].join('\n')
  const { rows, skipped } = parsePasted(text)
  assert.deepEqual(
    rows.map((r) => [r.label, r.key, r.values]),
    [
      ['Instagram (Seguidores)', 'instagram.followers', [36678, 37102]],
      ['Website (Visitas) Google analytics', 'web.visits', [2100, 3300]],
      ['Ticket Médio', 'shop.aov', [7.82, 8.02]],
      ['Webinars', null, [3, 5]],
    ],
  )
  assert.deepEqual(skipped, ['E-Goi (Subscritores)', 'Newsletters Campanhas', 'Entregas'])
})

const def = (id: string, key: string, kind: MetricDef['kind'] = 'total'): MetricDef => ({ id, brandId: 'pm', key, kind, order: 0 })
const val = (defId: string, month: string, value: number): MetricValue => ({ id: `${defId}|${month}`, brandId: 'pm', defId, month, value, source: 'import' })

test('changes and alerts', () => {
  const ws = {
    settings: { metricAlerts: { growth: 20, decline: 15, streak: 3 } },
    metricDefs: [def('ig', 'instagram.followers'), def('plays', 'instagram.views', 'sum'), def('web', 'web.visits', 'sum'), def('yt', 'youtube.subscribers')],
    metricValues: [
      val('ig', '2026-10', 38846),
      val('ig', '2026-11', 38973),
      val('plays', '2026-10', 447268),
      val('plays', '2026-11', 171498),
      val('web', '2026-10', 1232),
      val('web', '2026-11', 3365),
      val('yt', '2026-07', 100),
      val('yt', '2026-08', 99),
      val('yt', '2026-09', 98),
      val('yt', '2026-10', 97),
    ],
  } as unknown as Workspace
  const values = valueMap(ws, 'pm')
  assert.equal(change(values, 'ig', '2026-11')!.toFixed(4), '0.0033')
  assert.equal(yearChange(values, 'plays', 2026)!.toFixed(4), '-0.6166')
  const alerts = alertsFor(ws, 'pm').map((a) => [a.defId, a.kind, a.month])
  assert.deepEqual(alerts.sort(), [
    ['plays', 'decline', '2026-11'],
    ['web', 'growth', '2026-11'],
    ['yt', 'streak', '2026-10'],
  ])
})

test('monthly values from what the server recorded', () => {
  const channels = [{ id: 'c1', brandId: 'pm', network: 'instagram' }] as never
  const m = autoMonthly(
    channels,
    [
      { channelId: 'c1', day: '2026-11-02', followers: 38800 },
      { channelId: 'c1', day: '2026-11-30', followers: 38973 },
      { channelId: 'c1', day: '2026-12-15', followers: 39002 },
    ],
    [
      { postId: 'p', brandId: 'pm', network: 'instagram', day: '2026-11-29', views: 1000, engagements: 40, reach: 700, shares: 5, saves: 3 },
      { postId: 'p', brandId: 'pm', network: 'instagram', day: '2026-12-01', views: 1600, engagements: 70, reach: 1100, shares: 9, saves: 4 },
      { postId: 'q', brandId: 'pm', network: 'tiktok', day: '2026-12-02', views: 5000, shares: 40 },
    ],
  )
  assert.equal(m.get('pm|instagram.followers|2026-11'), 38973)
  assert.equal(m.get('pm|instagram.followers|2026-12'), 39002)
  assert.equal(m.get('pm|instagram.views|2026-11'), 1000)
  assert.equal(m.get('pm|instagram.views|2026-12'), 600)
  assert.equal(m.get('pm|instagram.interactions|2026-12'), 30)
  assert.equal(m.get('pm|instagram.reach|2026-11'), 700)
  assert.equal(m.get('pm|instagram.reach|2026-12'), 400)
  assert.equal(m.get('pm|instagram.shares|2026-12'), 4)
  assert.equal(m.get('pm|instagram.saves|2026-12'), 1)
  assert.equal(m.get('pm|tiktok.shares|2026-12'), 40)
})

test('the server fills metrics, keeps what was typed, and clients only look', async () => {
  const { url, db } = await freshDb('sqlite')
  const clock = { now: Date.parse('2026-12-15T10:00:00Z') }
  const app = await boot({ db, url, clock })
  try {
    const ana = new Browser(app.base)
    await ana.post('/api/setup', { code: 'ABCDE-12345', company: 'PM', brands: ['Paulo Moreira'], name: 'Ana', email: 'ana@pm.pt', password: 'correct horse battery' })
    const act = (b: Browser, ...actions: unknown[]) => b.post('/api/workspace/actions', { actions })
    const brandId = ((await ana.get('/api/workspace')).body.ws as Workspace).brands[0]!.id
    const profile = { id: 'ch-ig', brandId, network: 'instagram', handle: '@paulo', followers: 0, status: 'connected', tokenExpiresAt: '2026-12-01T00:00:00Z', connectedById: 'ana', connectedAt: '2026-12-01T00:00:00Z', lastSyncAt: '2026-12-01T00:00:00Z', manual: true }
    const d = { id: 'm-ig', brandId, key: 'instagram.followers', kind: 'total', order: 0 }
    assert.equal((await act(ana, { type: 'saveChannel', channel: profile }, { type: 'saveMetric', def: d }, { type: 'setMetricValues', values: [{ id: 'm-ig|2026-11', brandId, defId: 'm-ig', month: '2026-11', value: 38973, source: 'import' }] })).status, 200)
    await db.run('INSERT INTO kt_stats (kind, id, day, data) VALUES (?, ?, ?, ?)', ['channel', 'ch-ig', '2026-11-30', JSON.stringify({ followers: 50000, source: 'manual' })])
    await ana.post('/api/stats/channel/ch-ig', { followers: 39002 })
    const ws = (await ana.get('/api/workspace')).body.ws as Workspace
    const v = (m: string) => ws.metricValues.find((x) => x.id === `m-ig|${m}`)
    assert.deepEqual([v('2026-11')?.value, v('2026-11')?.source], [38973, 'import'], 'the pasted value stays')
    assert.deepEqual([v('2026-12')?.value, v('2026-12')?.source], [39002, 'auto'], 'December is filled')

    // A client sees the report but can't change it.
    const r = await ana.post('/api/team/invite', { name: 'Kim', email: 'kim@client.pt', role: 'client', brands: [brandId] })
    const kim = new Browser(app.base)
    await kim.post('/api/auth/accept', { token: (r.body.link as string).split('/#/invite/')[1], password: 'client side secret' })
    assert.equal(((await kim.get('/api/workspace')).body.ws as Workspace).metricDefs.length, 1)
    assert.equal((await act(kim, { type: 'setMetricValues', values: [{ id: 'm-ig|2026-10', brandId, defId: 'm-ig', month: '2026-10', value: 1, source: 'manual' }] })).status, 403)
  } finally {
    await app.close()
  }
})

test('worked-out metrics: engagement rate, new followers, average order, posts published', () => {
  const d2 = (id: string, key: string) => ({ id, brandId: 'pm', key, kind: 'sum', order: 0 }) as MetricDef
  const ws = {
    metricDefs: [d2('f', 'instagram.followers'), d2('nf', 'instagram.newFollowers'), d2('r', 'instagram.reach'), d2('i', 'instagram.interactions'), d2('er', 'instagram.engagementRate'), d2('rev', 'shop.revenue'), d2('ord', 'shop.orders'), d2('aov', 'shop.aov'), d2('p', 'instagram.posts')],
    metricValues: [val('f', '2026-10', 1000), val('f', '2026-11', 1040), val('r', '2026-11', 20000), val('i', '2026-11', 900), val('rev', '2026-11', 1847), val('ord', '2026-11', 78), val('aov', '2026-10', 11)],
    posts: [{ brandId: 'pm', status: 'published', networks: ['instagram'], scheduledAt: '2026-11-03T10:00:00Z' }, { brandId: 'pm', status: 'published', networks: ['instagram', 'facebook'], scheduledAt: '2026-11-20T10:00:00Z' }, { brandId: 'pm', status: 'scheduled', networks: ['instagram'], scheduledAt: '2026-11-28T10:00:00Z' }],
  } as unknown as Workspace
  const v = valueMap(ws, 'pm')
  assert.equal(v.get('nf|2026-11')?.value, 40)
  assert.equal(v.get('er|2026-11')?.value, 4.5)
  assert.equal(v.get('aov|2026-11')?.value, 23.68)
  assert.equal(v.get('aov|2026-10')?.value, 11, 'a stored value wins')
  assert.equal(v.get('p|2026-11')?.value, 2)
  assert.equal(v.get('er|2026-11')?.derived, true)
  assert.equal(matchLabel('Instagram - Alcance'), 'instagram.reach')
  assert.equal(matchLabel('Instagram - Partilhas'), 'instagram.shares')
  assert.equal(matchLabel('Instagram - Taxa de interação'), 'instagram.engagementRate')
  assert.equal(matchLabel('Youtube - Horas de visualização'), 'youtube.watchHours')
  assert.equal(matchLabel('TikTok - Taxa de conclusão'), 'tiktok.completionRate')
  assert.equal(matchLabel('Instagram - Cliques no link'), 'instagram.linkClicks')
})

test('the metrics filter: type, then source within it, then measure', () => {
  const d = (key: string) => ({ key })
  const all = ['instagram.followers', 'instagram.views', 'facebook.followers', 'web.visits', 'shop.revenue', 'podcast.plays', 'custom'].map(d)
  const keys = (f: Parameters<typeof matchesFilter>[1]) => all.filter((x) => matchesFilter(x, f)).map((x) => x.key)
  assert.deepEqual(keys(NO_FILTER), all.map((x) => x.key))
  assert.deepEqual(keys({ groups: ['social'], sources: [], facets: [] }), ['instagram.followers', 'instagram.views', 'facebook.followers'])
  assert.deepEqual(keys({ groups: ['social'], sources: ['instagram'], facets: [] }), ['instagram.followers', 'instagram.views'])
  // A source narrows its own group only: Instagram plus the whole website.
  assert.deepEqual(keys({ groups: ['social', 'web'], sources: ['instagram'], facets: [] }), ['instagram.followers', 'instagram.views', 'web.visits'])
  assert.deepEqual(keys({ groups: [], sources: [], facets: ['audience'] }), ['instagram.followers', 'facebook.followers'])
  assert.deepEqual(keys({ groups: [], sources: [], facets: ['conversion'] }), ['shop.revenue'])
  assert.deepEqual(keys({ groups: ['other'], sources: [], facets: [] }), ['custom'])
  assert.equal(groupOf('spotify'), 'audio')
})
