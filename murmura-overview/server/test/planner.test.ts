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

test('Google Analytics 4: a service account reads each site month by month into the brand metrics', async () => {
  const { generateKeyPairSync, createVerify } = await import('node:crypto')
  const { propertyDigits } = await import('../stats/ga4.ts')
  assert.deepEqual(['123456789', 'properties/123456789', 'https://analytics.google.com/analytics/web/#/p123456789/reports', 'G-ABC123'].map(propertyDigits), ['123456789', '123456789', '123456789', null])
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const key = { client_email: 'kataru@proj.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(), token_uri: 'https://oauth2.googleapis.com/token' }
  const asked: { property: string; body: any }[] = []
  let tokens = 0
  const fetchStub = (async (url: string, init?: RequestInit) => {
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } })
    if (url === key.token_uri) {
      const jwt = new URLSearchParams(String(init?.body)).get('assertion')!
      const [h, p, sig] = jwt.split('.')
      assert.ok(createVerify('RSA-SHA256').update(`${h}.${p}`).verify(publicKey, Buffer.from(sig!, 'base64url')), 'signed with the key')
      const claims = JSON.parse(Buffer.from(p!, 'base64url').toString())
      assert.equal(claims.scope, 'https://www.googleapis.com/auth/analytics.readonly')
      tokens++
      return json({ access_token: 'ga-tok', expires_in: 3600 })
    }
    const m = url.match(/properties\/(\d+):runReport$/)
    if (m) {
      assert.equal((init?.headers as Record<string, string>).authorization, 'Bearer ga-tok')
      const body = JSON.parse(String(init?.body))
      asked.push({ property: m[1]!, body })
      if (m[1] === '999999999') return json({ error: { code: 403, message: 'User does not have sufficient permissions for this property.' } }, 403)
      const row = (dim: string, ...vals: number[]) => ({ dimensionValues: [{ value: dim }], metricValues: vals.map((v) => ({ value: String(v) })) })
      if (body.dimensions?.[0]?.name === 'sessionDefaultChannelGroup') return json({ rows: [row('Organic Social', 120, 5), row('Paid Social', 30, 1), row('Organic Search', 400, 9), row('Direct', 950, 27)] })
      if (body.dimensions?.[0]?.name === 'sessionSource') return json({ rows: [row('l.instagram.com', 70), row('ig', 10), row('m.facebook.com', 40), row('google', 400), row('(direct)', 950)] })
      // sessions, totalUsers, newUsers, screenPageViews, engagementRate, userEngagementDuration, activeUsers, keyEvents, sessionKeyEventRate
      return json({ rows: [{ metricValues: [1500, 1100, 800, 4200, 0.6234, 99000, 1000, 42, 0.028].map((v) => ({ value: String(v) })) }] })
    }
    return new Response('{}', { status: 404 })
  }) as typeof fetch
  const { url, db } = await freshDb('sqlite')
  const app = await boot({ db, url, env: { KATARU_MODE: 'planner', GA4_KEY: JSON.stringify(key) }, fetch: fetchStub })
  try {
    const ana = new Browser(app.base)
    await ana.post('/api/setup', { code: 'ABCDE-12345', company: 'Lumen', brands: ['Cafe'], name: 'Ana', email: 'ana@lumen.pt', password: PASSWORD })
    const act = (...actions: unknown[]) => ana.post('/api/workspace/actions', { actions })
    assert.equal((await act({ type: 'settings', patch: { webRead: { email: 'x' } } })).status, 403, 'only the server records it')
    // No site with a property yet.
    assert.equal((await ana.req('POST', '/api/stats/web', {})).status, 409)
    let ws = (await ana.get('/api/workspace')).body.ws as Workspace
    assert.equal(ws.settings.webRead?.email, key.client_email, 'the card shows which email to add in GA4')
    await act({ type: 'setWebsites', websites: [{ id: 'w1', brandId: 'cafe', domain: 'cafe.pt', propertyId: '123456789' }, { id: 'w2', brandId: 'cafe', domain: 'loja.cafe.pt', propertyId: '999999999' }] })
    assert.equal((await ana.req('POST', '/api/stats/web', {})).status, 202)
    const month = new Date().toISOString().slice(0, 7)
    const val = (key: string, m = month) => ws.metricValues.find((v) => v.month === m && v.defId === ws.metricDefs.find((d) => d.key === key && d.brandId === 'cafe')?.id)?.value
    for (let i = 0; i < 80 && !(ws.settings.webRead?.checkedAt && !ws.settings.webRead.reading); i++) {
      await new Promise((r) => setTimeout(r, 50))
      ws = (await ana.get('/api/workspace')).body.ws as Workspace
    }
    const keys = ws.metricDefs.filter((d) => d.brandId === 'cafe').map((d) => d.key)
    for (const k of ['visits', 'users', 'newUsers', 'pageViews', 'engagementRate', 'engagementTime', 'fromSocial', 'fromInstagram', 'fromFacebook', 'fromSearch', 'conversions', 'socialConversions', 'keyEventRate']) assert.ok(keys.includes(`web.${k}`), k)
    // On the 1st there's no full day yet in this month: check last month then.
    const m = new Date().getUTCDate() === 1 ? new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 1, 15)).toISOString().slice(0, 7) : month
    assert.deepEqual(
      ['visits', 'users', 'newUsers', 'pageViews', 'engagementRate', 'engagementTime', 'fromSocial', 'fromInstagram', 'fromFacebook', 'fromSearch', 'conversions', 'socialConversions', 'keyEventRate'].map((k) => val(`web.${k}`, m)),
      [1500, 1100, 800, 4200, 62.3, 99, 150, 80, 40, 400, 42, 6, 2.8],
    )
    const wr = ws.settings.webRead!
    assert.equal(wr.reading, false)
    assert.ok(wr.months! >= 12, `months ${wr.months}`)
    assert.ok(wr.issues?.some((s) => s.includes('loja.cafe.pt') && s.includes(key.client_email)), 'a property without access says what to do')
    assert.equal(asked.filter((a) => a.property === '999999999').length, 1, 'stops asking a property it has no access to')
    assert.equal(tokens, 1, 'one token, reused')
  } finally {
    await app.close()
  }
})

test('Google Analytics 4: "Sign in with Google" keeps a sealed refresh token and reads with that account', async () => {
  const calls: { url: string; form?: URLSearchParams }[] = []
  const idToken = `x.${Buffer.from(JSON.stringify({ email: 'paulo@gmail.com' })).toString('base64url')}.y`
  const fetchStub = (async (url: string, init?: RequestInit) => {
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } })
    const form = init?.body instanceof URLSearchParams ? init.body : undefined
    calls.push({ url, form })
    if (url === 'https://oauth2.googleapis.com/token') {
      if (form?.get('grant_type') === 'authorization_code') {
        assert.ok(form.get('code_verifier'), 'PKCE')
        return json({ access_token: 'a1', refresh_token: 'r-secret', id_token: idToken, scope: 'openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/analytics.readonly' })
      }
      assert.equal(form?.get('grant_type'), 'refresh_token')
      assert.equal(form?.get('refresh_token'), 'r-secret')
      return json({ access_token: 'ga-tok', expires_in: 3600 })
    }
    if (url.startsWith('https://oauth2.googleapis.com/revoke')) return json({})
    const m = url.match(/properties\/(\d+):runReport$/)
    if (m) {
      if (m[1] === '999999999') return json({ error: { code: 403, message: 'User does not have sufficient permissions for this property.' } }, 403)
      const body = JSON.parse(String(init?.body))
      if (body.dimensions) return json({ rows: [] })
      return json({ rows: [{ metricValues: [300, 200, 100, 900, 0.5, 20000, 200, 3, 0.01].map((v) => ({ value: String(v) })) }] })
    }
    return new Response('{}', { status: 404 })
  }) as typeof fetch
  const { url, db } = await freshDb('sqlite')
  const app = await boot({ db, url, env: { KATARU_MODE: 'planner', GOOGLE_CLIENT_ID: 'cid.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'csecret' }, fetch: fetchStub })
  try {
    const ana = new Browser(app.base)
    await ana.post('/api/setup', { code: 'ABCDE-12345', company: 'Lumen', brands: ['Cafe'], name: 'Ana', email: 'ana@lumen.pt', password: PASSWORD })
    await ana.post('/api/workspace/actions', { actions: [{ type: 'setWebsites', websites: [{ id: 'w1', brandId: 'cafe', domain: 'cafe.pt', propertyId: '123456789' }, { id: 'w2', brandId: 'cafe', domain: 'loja.pt', propertyId: '999999999' }] }] })
    // Not signed in yet: "Read now" says so.
    assert.equal((await ana.req('POST', '/api/stats/web', {})).status, 409)
    let ws = (await ana.get('/api/workspace')).body.ws as Workspace
    assert.deepEqual([ws.settings.webRead?.signIn, ws.settings.webRead?.via ?? null], [true, null])

    const start = await ana.req('POST', '/api/stats/ga4/connect', {})
    assert.equal(start.status, 200)
    const auth = new URL(start.body.url)
    assert.equal(auth.origin, 'https://accounts.google.com')
    assert.equal(auth.searchParams.get('access_type'), 'offline')
    assert.ok(auth.searchParams.get('scope')!.includes('analytics.readonly'))
    assert.equal(auth.searchParams.get('redirect_uri'), `${app.base}/api/stats/ga4/callback`)
    const bad = await (await fetch(`${app.base}/api/stats/ga4/callback?code=c&state=nope`)).text()
    assert.ok(bad.includes('"ok":false'), 'an unknown state is refused')
    const page = await (await fetch(`${app.base}/api/stats/ga4/callback?code=c1&state=${auth.searchParams.get('state')}`)).text()
    assert.ok(page.includes('"ok":true') && page.includes('kataru:ga4'), page)
    const sealed = await db.get<{ v: string }>('SELECT v FROM kt_meta WHERE k = ?', ['ga4:google'])
    assert.ok(sealed && !sealed.v.includes('r-secret'), 'the refresh token is stored sealed')

    const month = new Date().getUTCDate() === 1 ? new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 1, 15)).toISOString().slice(0, 7) : new Date().toISOString().slice(0, 7)
    for (let i = 0; i < 80 && !(ws.settings.webRead?.checkedAt && !ws.settings.webRead.reading); i++) {
      await new Promise((r) => setTimeout(r, 50))
      ws = (await ana.get('/api/workspace')).body.ws as Workspace
    }
    assert.deepEqual([ws.settings.webRead?.via, ws.settings.webRead?.account], ['google', 'paulo@gmail.com'])
    const visits = ws.metricValues.find((v) => v.month === month && v.defId === ws.metricDefs.find((d) => d.key === 'web.visits')?.id)?.value
    assert.equal(visits, 300)
    assert.ok(ws.settings.webRead?.issues?.some((s) => s.includes('loja.pt') && s.includes('paulo@gmail.com has no access')), JSON.stringify(ws.settings.webRead?.issues))

    // Disconnecting revokes it at Google and forgets it.
    assert.equal((await ana.req('DELETE', '/api/stats/ga4/connection')).status, 200)
    assert.ok(calls.some((c) => c.url.startsWith('https://oauth2.googleapis.com/revoke')))
    assert.equal(await db.get('SELECT v FROM kt_meta WHERE k = ?', ['ga4:google']), undefined)
    ws = (await ana.get('/api/workspace')).body.ws as Workspace
    assert.equal(ws.settings.webRead?.via ?? null, null)
  } finally {
    await app.close()
  }
})
