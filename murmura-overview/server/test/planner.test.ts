import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { cleanPostUrl, isPlanner, plannerView, toPostByHand } from '../../src/data/planner.ts'
import { reduce } from '../../src/data/reducer.ts'
import type { Post, Workspace } from '../../src/data/types.ts'
import { Browser, boot, cleanup, freshDb } from './harness.ts'

after(cleanup)

const PASSWORD = 'correct horse battery'
const post = (id: string, extra: Partial<Post> = {}): Post =>
  ({ id, brandId: 'cafe', authorId: 'ana', status: 'draft', networks: ['instagram'], text: `Post ${id}`, media: [], scheduledAt: '2026-12-20T10:00:00.000Z', createdAt: '2026-11-01T10:00:00.000Z', reviews: [], ...extra }) as Post

async function setUp(env?: Record<string, string>) {
  const { url, db } = await freshDb('sqlite')
  const app = await boot({ db, url, env })
  const ana = new Browser(app.base)
  const r = await ana.post('/api/setup', { code: 'ABCDE-12345', company: 'Lumen', brands: ['Cafe'], name: 'Ana', email: 'ana@lumen.pt', password: PASSWORD })
  assert.equal(r.status, 200, JSON.stringify(r.body))
  const act = (...actions: unknown[]) => ana.post('/api/workspace/actions', { actions })
  const ws = async () => (await ana.get('/api/workspace')).body.ws as Workspace
  return { app, ana, act, ws }
}

test('a new company starts in planner mode, and can switch', async () => {
  const { app, act, ws } = await setUp()
  try {
    let shared = await ws()
    assert.equal(shared.settings.mode, 'planner')
    assert.equal(shared.settings.modeLocked, undefined)
    assert.equal((await act({ type: 'settings', patch: { modeLocked: true } })).status, 403, 'only the server locks it')
    assert.equal((await act({ type: 'settings', patch: { mode: 'connected' } })).status, 200)
    shared = await ws()
    assert.equal(shared.settings.mode, 'connected')
  } finally {
    await app.close()
  }
})

test('KATARU_MODE=planner: nothing connects or publishes, and the mode stays', async () => {
  const { app, ana, act, ws } = await setUp({ KATARU_MODE: 'planner' })
  try {
    const health = await ana.get('/health')
    assert.equal(health.body.planner, true)
    // Only Meta's read-only sign-in gets through (here no Meta app is set up).
    assert.deepEqual((await ana.get('/api/accounts')).body, [])
    assert.deepEqual((await ana.req('POST', '/api/connect/meta', {})).body.error, 'not_configured')
    assert.deepEqual((await ana.req('POST', '/api/connect/tiktok', {})).body.error, 'planner_mode')
    for (const [method, path] of [
      ['POST', '/api/posts'],
      ['GET', '/api/jobs'],
    ] as const) {
      const r = await ana.req(method, path, method === 'POST' ? {} : undefined)
      assert.deepEqual([r.status, r.body.error], [404, 'planner_mode'], `${method} ${path}`)
    }
    assert.equal((await ana.get('/auth/meta/callback?code=x&state=y')).status, 400, 'an unknown sign-in')
    assert.equal((await ana.get('/auth/tiktok/callback?code=x&state=y')).status, 404)

    // The app sees planner mode, locked; switching it off is refused.
    let shared = await ws()
    assert.deepEqual([shared.settings.mode, shared.settings.modeLocked], ['planner', true])
    let r = await act({ type: 'settings', patch: { mode: 'connected' } })
    assert.deepEqual([r.status, r.body.error], [403, 'forbidden'])
    assert.equal((await act({ type: 'settings', patch: { utm: true } })).status, 200, 'other settings change as usual')

    // A post goes out by hand: "Mark as published", with the link to it.
    assert.equal((await act({ type: 'savePost', post: post('p1', { status: 'scheduled' }) })).status, 200)
    r = await act({ type: 'publish', id: 'p1', at: '2026-12-20T10:03:00.000Z', url: 'https://www.instagram.com/p/abc/' })
    assert.equal(r.status, 200)
    shared = await ws()
    const p1 = shared.posts.find((p) => p.id === 'p1')!
    assert.deepEqual([p1.status, p1.publishedUrl], ['published', 'https://www.instagram.com/p/abc/'])

    // Profiles by hand.
    const profile = { id: 'ch-cafe-instagram', brandId: 'cafe', network: 'instagram', handle: '@cafe', followers: 0, status: 'connected', tokenExpiresAt: '2026-11-01T00:00:00Z', connectedById: 'ana', connectedAt: '2026-11-01T00:00:00Z', lastSyncAt: '2026-11-01T00:00:00Z', manual: true, url: 'https://instagram.com/cafe' }
    assert.equal((await act({ type: 'saveChannel', channel: profile })).status, 200)
    assert.equal((await act({ type: 'removeChannel', id: profile.id })).status, 200)
    assert.equal((await ws()).channels.length, 0)

    // Photos: only the light copy, whatever the upload asks for.
    const up = await fetch(`${app.base}/api/media`, { method: 'POST', headers: { cookie: ana.cookie, 'x-kataru': '1', 'content-type': 'image/webp' }, body: new Uint8Array(2048) })
    assert.equal(up.status, 201)
  } finally {
    await app.close()
  }
})

test('planner view, posts to post by hand, links', () => {
  const ws = {
    settings: { mode: 'planner' },
    channels: [{ id: 'c1', status: 'disconnected', paused: true }],
    posts: [post('late', { status: 'failed', failure: { network: 'instagram', code: 'disconnected' }, scheduledAt: '2026-11-10T09:00:00Z' }), post('soon', { status: 'scheduled', scheduledAt: '2026-11-10T20:00:00Z' }), post('later', { status: 'scheduled', scheduledAt: '2026-11-13T09:00:00Z' })],
    notices: [{ id: 'n', event: { type: 'disconnected' } }, { id: 'm', event: { type: 'waiting', count: 1 } }],
  } as unknown as Workspace
  assert.equal(isPlanner(ws), true)
  const v = plannerView(ws)
  assert.equal(v.channels[0]!.status, 'connected')
  assert.equal(v.channels[0]!.paused, undefined)
  assert.deepEqual([v.posts[0]!.status, v.posts[0]!.failure], ['scheduled', undefined])
  assert.deepEqual(v.notices.map((n) => n.id), ['m'])
  assert.deepEqual(toPostByHand(v, Date.parse('2026-11-10T10:00:00Z')).map((p) => p.id), ['late', 'soon'])
  const connected = { ...ws, settings: { mode: 'connected' } } as unknown as Workspace
  assert.equal(plannerView(connected), connected, 'connected mode is left alone')

  assert.equal(cleanPostUrl('instagram.com/p/x'), 'https://instagram.com/p/x')
  assert.equal(cleanPostUrl('  '), null)
  assert.equal(cleanPostUrl('not a link'), null)
  assert.equal(cleanPostUrl('javascript:alert(1)'), null)

  const after = reduce({ ...ws, posts: [post('p', { status: 'scheduled' })] } as Workspace, { type: 'publish', id: 'p', at: '2026-11-10T10:00:00Z', url: 'https://x.test/1' })
  assert.equal(after.posts[0]!.publishedUrl, 'https://x.test/1')
})

test('KATARU_MODE=planner: a read-only Meta sign-in reads Instagram numbers, and posts nothing', async () => {
  // Read-only permissions only.
  const { metaProvider, META_READ_SCOPES } = await import('../providers/meta.ts')
  const ro = metaProvider({ appId: 'app', appSecret: 's', configId: '', version: 'v26.0' }, { readOnly: true })
  const scope = new URL(ro.authorize('st', 'https://k.test/auth/meta/callback').url).searchParams.get('scope')!.split(',')
  assert.deepEqual(scope, META_READ_SCOPES)
  assert.ok(!scope.some((s) => /publish|manage_posts|comments/.test(s)))
  await assert.rejects(async () => ro.publish({ account: { id: 'instagram:1', network: 'instagram', remoteId: '1', name: 'x', token: 't' } } as never), /only reads/)

  const graph: string[] = []
  const fetchStub = (async (url: string) => {
    graph.push(String(url))
    const u = new URL(String(url))
    const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { 'content-type': 'application/json' } })
    const metric = u.searchParams.get('metric') ?? ''
    const refused = () => new Response(JSON.stringify({ error: { code: 100, message: '(#100) metric not supported for this media' } }), { status: 400 })
    const total = (name: string, value: number, split?: Record<string, number>) => ({ name, total_value: { value, ...(split && { breakdowns: [{ dimension_keys: ['x'], results: Object.entries(split).map(([k, v]) => ({ dimension_values: [k], value: v })) }] }) } })
    if (u.pathname.endsWith('/ig1/media')) return json({ data: [{ id: 'm1', shortcode: 'abc' }] })
    if (u.pathname.endsWith('/m1/insights')) {
      if (metric.startsWith('ig_reels')) return refused()
      if (metric === 'follows,profile_visits') return json({ data: [total('follows', 3), total('profile_visits', 40)] })
      if (metric === 'profile_activity') return json({ data: [total('profile_activity', 9, { bio_link_clicked: 7, email: 2 })] })
      return json({ data: [total('views', 900), total('reach', 700), total('likes', 50), total('shares', 14)] })
    }
    if (u.pathname.endsWith('/ig1/insights')) {
      if (metric === 'follows_and_unfollows') return json({ data: [total('follows_and_unfollows', 0, { FOLLOWER: 120, NON_FOLLOWER: 30 })] })
      if (metric === 'reach' && u.searchParams.get('breakdown')) return json({ data: [total('reach', 0, { FOLLOWER: 600, NON_FOLLOWER: 400 })] })
      // A retired metric in the list sinks the batch: each is then asked alone.
      if (metric.includes(',')) return refused()
      if (metric === 'reposts') return refused()
      return json({ data: [total(metric, metric === 'reach' ? 1000 : metric === 'likes' ? 80 : 10)] })
    }
    if (u.pathname.endsWith('/ig1')) return json({ followers_count: 1234 })
    return new Response('{}', { status: 404 })
  }) as typeof fetch
  const fake = {
    configured: true,
    authorize: (state: string) => ({ url: `https://www.facebook.com/dialog/oauth?state=${state}` }),
    exchange: async () => ({ tokens: { accessToken: 'user-tok', issuedAt: 0, scopes: META_READ_SCOPES }, subject: 'u1', label: 'Ana Meta', accounts: [{ id: 'instagram:ig1', network: 'instagram', remoteId: 'ig1', name: 'Cafe', handle: 'cafe', token: 'page-tok' }] }),
  }
  const { url, db } = await freshDb('sqlite')
  const app = await boot({ db, url, env: { KATARU_MODE: 'planner' }, fetch: fetchStub, providers: { meta: fake } })
  try {
    const ana = new Browser(app.base)
    await ana.post('/api/setup', { code: 'ABCDE-12345', company: 'Lumen', brands: ['Cafe'], name: 'Ana', email: 'ana@lumen.pt', password: PASSWORD })
    const act = (...actions: unknown[]) => ana.post('/api/workspace/actions', { actions })
    const profile = { id: 'ch-cafe-instagram', brandId: 'cafe', network: 'instagram', handle: '@cafe', followers: 0, status: 'connected', tokenExpiresAt: '2026-11-01T00:00:00Z', connectedById: 'ana', connectedAt: '2026-11-01T00:00:00Z', lastSyncAt: '2026-11-01T00:00:00Z', manual: true }
    await act({ type: 'saveChannel', channel: profile }, { type: 'savePost', post: post('p1', { status: 'scheduled' }) })
    await act({ type: 'publish', id: 'p1', at: '2026-12-20T10:03:00.000Z', url: 'https://www.instagram.com/p/abc/' })
    // Nobody but the server records the sign-in.
    assert.equal((await act({ type: 'settings', patch: { metaRead: { label: 'x', at: '', accounts: [] } } })).status, 403)

    const start = await ana.req('POST', '/api/connect/meta', {}, { origin: app.base })
    assert.equal(start.status, 200)
    const state = new URL(start.body.url).searchParams.get('state')!
    const back = await fetch(`${app.base}/auth/meta/callback?code=c1&state=${state}`)
    const html = await back.text()
    assert.ok(html.includes('"ok":true') && html.includes(JSON.stringify(app.base)), 'the popup answers the app at its own address')

    // The workspace learns what's read; followers and the post's numbers follow.
    let ws: Workspace | undefined
    for (let i = 0; i < 50; i++) {
      ws = (await ana.get('/api/workspace')).body.ws as Workspace
      if (ws.posts.find((p) => p.id === 'p1')?.liveStats?.views) break
      await new Promise((r) => setTimeout(r, 50))
    }
    assert.deepEqual(ws!.settings.metaRead?.accounts.map((a) => [a.network, a.handle]), [['instagram', 'cafe']])
    const s = ws!.posts.find((p) => p.id === 'p1')!.liveStats!
    assert.deepEqual([s.views, s.reach, s.likes, s.error], [900, 700, 50, undefined])
    assert.equal(ws!.channels.find((c) => c.id === profile.id)!.followers, 1234)
    assert.deepEqual([s.follows, s.profileVisits, s.linkClicks, s.avgWatch], [3, 40, 7, undefined], 'a feed post: what it brought to the profile')

    // Whole months from the account's insights, and the metrics they fill join the brand's list.
    for (let i = 0; i < 50 && !(ws!.metricValues ?? []).some((v) => v.defId.includes('instagram-follows')); i++) {
      await new Promise((r) => setTimeout(r, 50))
      ws = (await ana.get('/api/workspace')).body.ws as Workspace
    }
    const keys = ws!.metricDefs.filter((d) => d.brandId === 'cafe').map((d) => d.key)
    for (const k of ['instagram.follows', 'instagram.unfollows', 'instagram.nonFollowerReach', 'instagram.shareRate', 'instagram.likeRate', 'instagram.accountsEngaged']) assert.ok(keys.includes(k), k)
    const month = new Date().toISOString().slice(0, 7)
    const val = (key: string) => ws!.metricValues.find((v) => v.month === month && v.defId === ws!.metricDefs.find((d) => d.key === key)?.id)?.value
    assert.deepEqual([val('instagram.reach'), val('instagram.likes'), val('instagram.follows'), val('instagram.unfollows'), val('instagram.nonFollowerReach')].map((v) => v !== undefined), [true, true, true, true, true])
    assert.equal(val('instagram.nonFollowerReach'), 40)
    assert.equal(val('instagram.linkClicks'), 7, 'bio link taps from the posts')
    assert.ok(ws!.settings.metaRead?.issues?.some((x) => x.startsWith('reposts')), 'what Meta refused shows on the card')
    const mr = ws!.settings.metaRead!
    assert.equal(mr.reading, false)
    assert.ok(mr.months! >= 1 && mr.metrics! >= 6 && mr.checkedAt, JSON.stringify({ months: mr.months, metrics: mr.metrics }))

    // "Read now" starts another read in the background.
    assert.equal((await ana.req('POST', '/api/stats/meta', {})).status, 202)
    assert.ok((await ana.get('/health')).body.app, 'the installed version shows on /health')
    assert.ok(graph.every((g) => !/\/(media_publish|comments|feed|photos)\b/.test(new URL(g).pathname)), 'only reads')

    // Signing out forgets it.
    const id = ws!.settings.metaRead!.accounts[0]!.connectionId
    assert.equal((await ana.req('DELETE', `/api/connections/${id}`)).status, 200)
    assert.equal(((await ana.get('/api/workspace')).body.ws as Workspace).settings.metaRead, null)
  } finally {
    await app.close()
  }
})

test('Meta reading: a Facebook Page by its link, its followers without fan_count, and its month summed by day', async () => {
  const { readAccountMonth, monthRanges } = await import('../stats/account.ts')
  const { readFollowers, accountFor } = await import('../stats/channels.ts')
  const conn = { id: 'c1', provider: 'meta', status: 'ok', subject: 'u', tokens: { accessToken: 'u' }, createdAt: 0, updatedAt: 0, accounts: [{ id: 'facebook:55', network: 'facebook', remoteId: '55', name: 'Paulo Moreira · Inteligência Emocional', token: 'pt' }] } as never
  const page = { id: 'ch-fb', brandId: 'tie', network: 'facebook', handle: 'paulomoreirainteligenciaemocional', url: 'https://www.facebook.com/55/', followers: 0, status: 'connected' } as never
  assert.ok(accountFor(page, [conn]), 'matched by the id in its link')
  const calls: string[] = []
  const ctx = {
    now: Date.parse('2026-12-16T10:00:00Z'),
    metaVersion: 'v26.0',
    connections: [conn],
    jobs: [],
    fetch: (async (url: string) => {
      const u = new URL(url)
      calls.push(`${u.pathname} ${u.searchParams.get('fields') ?? u.searchParams.get('metric')}`)
      const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
      if (u.searchParams.get('fields') === 'followers_count') return json({ followers_count: 3900 })
      if (u.searchParams.get('fields')) return json({ error: { code: 100, message: 'fan_count is retired' } }, 400)
      return json({ data: [{ name: 'page_media_view', period: 'day', values: [{ value: 100 }, { value: 50 }] }, { name: 'page_daily_follows_unique', period: 'day', values: [{ value: 2 }, { value: 3 }] }] })
    }) as typeof fetch,
  }
  assert.deepEqual(await readFollowers(page, ctx), { count: 3900, source: 'own' })
  assert.ok(!calls.some((c) => c.includes('fan_count')), 'followers alone, no retired field')
  const n = await readAccountMonth(page, '2026-11', ctx)
  assert.deepEqual(n, { views: 150, follows: 5 })
  // November is one 30-day range; the current month stops at today.
  assert.equal(monthRanges('2026-11', ctx.now).length, 1)
  assert.deepEqual(monthRanges('2026-12', ctx.now), [[Date.parse('2026-12-01T00:00:00Z') / 1000, Date.parse('2026-12-16T00:00:00Z') / 1000]])
})
