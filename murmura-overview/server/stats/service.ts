import { READABLE, parsePostLink, statsDue } from '../../src/data/postLinks.ts'
import type { WorkspaceAction } from '../../src/data/reducer.ts'
import type { LiveStats, NetworkId, Workspace } from '../../src/data/types.ts'
import type { Db } from '../db.ts'
import { upsert } from '../db.ts'
import type { Connection } from '../providers/types.ts'
import type { Job } from '../store.ts'
import type { Hub } from '../workspace/hub.ts'
import { readStats } from './read.ts'
import { readFollowers } from './channels.ts'
import { buildHistory, historyDays } from '../../src/data/history.ts'
import { CATALOG, META_MONTHLY, WEB_MONTHLY, autoMonthly, entryOf, valueId } from '../../src/data/metrics.ts'
import type { Ga4Client } from './ga4.ts'
import { Ga4Error, propertyDigits } from './ga4.ts'
import type { MetricDef } from '../../src/data/types.ts'
import { readAccountMonth } from './account.ts'
import { accountFor } from './channels.ts'
import type { MetricValue } from '../../src/data/types.ts'
import type { FollowerDay, PostDay } from '../../src/data/history.ts'

/**
 * Keeps live posts' numbers fresh: every few minutes, the posts and creator
 * deliverables with a link whose numbers are due (hourly for two days, daily
 * to 30 days, then never: postLinks.statsDue) are read, at most a few dozen
 * at a time. The latest numbers go into the workspace; one snapshot per day
 * goes into kt_stats, for the curve in the drawer.
 */

export type StatsKind = 'post' | 'deliverable'

type FollowerSource = 'own' | 'public' | 'manual'

export interface StatsDeps {
  db: Db
  hub: Hub
  now: () => number
  fetch: typeof fetch
  log: (s: string) => void
  metaVersion: string
  youtubeKey?: string
  /** The publishing service's connections and jobs (none in planner mode). */
  source?: () => { connections: Connection[]; jobs: Job[] }
  /** Google Analytics 4 through a service account, when GA4_KEY / GA4_KEY_FILE is set. */
  ga4?: () => Promise<Ga4Client | null>
}

export interface Target {
  kind: StatsKind
  id: string
  link: string
  publishedAt: number
  prev?: LiveStats
  handle?: string
}

const PER_TICK = 30
const SYSTEM = { userId: null, memberId: null }

/** Everything in the workspace with a link to read. */
export function targets(ws: Workspace): Target[] {
  const out: Target[] = []
  for (const p of ws.posts) if (p.status === 'published' && p.publishedUrl) out.push({ kind: 'post', id: p.id, link: p.publishedUrl, publishedAt: Date.parse(p.scheduledAt), prev: p.liveStats })
  for (const d of ws.deliverables)
    if (d.url) {
      const creator = ws.creators.find((c) => c.id === d.creatorId)
      out.push({ kind: 'deliverable', id: d.id, link: d.url, publishedAt: Date.parse(d.postedAt ?? d.dueAt), prev: d.liveStats, handle: creator?.profiles.find((x) => x.network === d.network)?.handle })
    }
  return out
}

export function createStats(deps: StatsDeps) {
  let busy = false
  let issues: string[] = []
  const report = (s: string) => {
    deps.log(`[stats] ${s}`)
    issues.push(s.slice(0, 200))
  }
  const context = (handle?: string) => ({ fetch: deps.fetch, now: deps.now(), metaVersion: deps.metaVersion, youtubeKey: deps.youtubeKey, ...(deps.source?.() ?? { connections: [], jobs: [] }), handle, report })
  const monthOf = (t: number) => new Date(t).toISOString().slice(0, 7)
  const monthsBack = (n: number) => {
    const d = new Date(deps.now())
    return Array.from({ length: n }, (_, i) => monthOf(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 15)))
  }

  /** Each Instagram and Facebook profile's whole months, from Meta's account insights (account.ts). */
  async function readMonths(months: string[]) {
    let read = 0
    // Profiles side by side, each one's months in turn (gentle on Meta's limits, quick enough for a dozen).
    await Promise.all(
      deps.hub.ws!.channels
        .filter((c) => c.network === 'instagram' || c.network === 'facebook')
        .map(async (c) => {
          for (const month of months) {
            const n = await readAccountMonth(c, month, context())
            if (!n) continue
            await upsert(deps.db, 'kt_stats', ['kind', 'id', 'day'], { kind: 'month', id: c.id, day: month, data: JSON.stringify(n) })
            read++
          }
        }),
    )
    return read
  }

  /**
   * Once Meta is read: the metrics it fills (META_MONTHLY) that a brand with
   * a matched profile doesn't follow yet join its list, next to that
   * network's others.
   */
  async function addMetaMetrics() {
    const ws = deps.hub.ws!
    const conns = deps.source?.().connections ?? []
    const actions: WorkspaceAction[] = []
    const stamp = deps.now().toString(36)
    for (const b of ws.brands) {
      const defs = (ws.metricDefs ?? []).filter((d) => d.brandId === b.id).sort((x, y) => x.order - y.order)
      const list: (MetricDef & { fresh?: boolean })[] = [...defs]
      for (const c of ws.channels.filter((x) => x.brandId === b.id && META_MONTHLY[x.network] && accountFor(x, conns))) {
        for (const type of META_MONTHLY[c.network]!) {
          const key = `${c.network}.${type}`
          const entry = CATALOG.find((e) => e.key === key)
          if (!entry || list.some((d) => d.key === key)) continue
          // After the last metric of the same network, or at the end.
          let at = -1
          list.forEach((d, i) => d.key.startsWith(`${c.network}.`) && (at = i))
          list.splice(at < 0 ? list.length : at + 1, 0, { id: `m-${b.id}-${key.replace('.', '-')}-${stamp}`, brandId: b.id, key, kind: entry.kind, order: 0, fresh: true })
        }
      }
      list.forEach((d, i) => {
        if (d.fresh || d.order !== i) {
          const { fresh: _, ...def } = d
          actions.push({ type: 'saveMetric', def: { ...def, order: i } })
        }
      })
    }
    if (actions.length) await deps.hub.apply(SYSTEM, actions)
    return actions.filter((a) => a.type === 'saveMetric' && a.def.id.endsWith(`-${stamp}`)).length
  }

  /** The Meta card's state (planner mode): reading or not, the last read's summary and what Meta refused in it. */
  async function metaState(patch: Partial<NonNullable<Workspace['settings']['metaRead']>>) {
    await deps.hub.sync()
    const mr = deps.hub.ws?.settings.metaRead
    if (mr) await deps.hub.apply(SYSTEM, [{ type: 'settings', patch: { metaRead: { ...mr, ...patch } } }])
  }
  async function keepIssues(summary: { months?: number; metrics?: number } = {}) {
    const next = [...new Set(issues)].slice(-8)
    issues = []
    await metaState({ issues: next, checkedAt: new Date(deps.now()).toISOString(), reading: false, ...summary })
  }

  let metaBusy = false
  /**
   * Everything Meta gives for the profiles, now: followers, the metrics to
   * add to each brand's list (first, so they show straight away), then a
   * year of whole months, newest first, rebuilding as it goes.
   */
  async function metaNow(monthsCount = 13) {
    if (metaBusy) return false
    metaBusy = true
    try {
      await deps.hub.sync()
      await metaState({ reading: true })
      const day = new Date(deps.now()).toISOString().slice(0, 10)
      for (const c of deps.hub.ws!.channels.filter((x) => x.network === 'instagram' || x.network === 'facebook')) {
        const got = await readFollowers(c, context()).catch((e) => (report(`${c.network} ${c.handle}: ${(e as Error).message}`), null))
        if (got) await upsert(deps.db, 'kt_stats', ['kind', 'id', 'day'], { kind: 'channel', id: c.id, day, data: JSON.stringify({ followers: got.count, source: got.source, at: new Date(deps.now()).toISOString() }) })
      }
      const metrics = await addMetaMetrics()
      let months = 0
      const all = monthsBack(monthsCount)
      for (let i = 0; i < all.length; i += 3) {
        months += await readMonths(all.slice(i, i + 3)).catch((e) => (report(`months: ${(e as Error).message}`), 0))
        await rebuild()
      }
      await keepIssues({ months, metrics })
      return true
    } catch (e) {
      report((e as Error).message)
      await keepIssues().catch(() => undefined)
      return false
    } finally {
      metaBusy = false
    }
  }

  // ——— Google Analytics 4 (websites) ———
  let webIssues: string[] = []
  let webBusy = false
  const sites = () => (deps.hub.ws?.websites ?? []).filter((w) => w.propertyId && propertyDigits(w.propertyId) && !w.demo)

  /** Each website with a GA4 property: these months' visits, users, social visits, key events and engagement. */
  async function readWeb(months: string[], blocked = new Set<string>()) {
    const ga4 = await deps.ga4?.()
    if (!ga4) return 0
    let read = 0
    await Promise.all(
      sites().map(async (w) => {
        const property = propertyDigits(w.propertyId!)!
        if (blocked.has(property)) return
        for (const month of months) {
          try {
            const n = await ga4.month(property, month)
            if (!n) continue
            await upsert(deps.db, 'kt_stats', ['kind', 'id', 'day'], { kind: 'web', id: w.id, day: month, data: JSON.stringify(n) })
            read++
          } catch (e) {
            if (!(e instanceof Ga4Error)) throw e
            const msg = `${w.domain} ${month}: ${e.message}`
            deps.log(`[ga4] ${msg}`)
            webIssues.push(msg.slice(0, 240))
            // Without access to the property, the other months won't come either.
            if (e.code !== 'failed') return void blocked.add(property)
          }
        }
      }),
    )
    return read
  }

  /** The website metrics GA4 fills that a brand with a site doesn't follow yet join the end of its list. */
  async function addWebMetrics() {
    const ws = deps.hub.ws!
    const stamp = deps.now().toString(36)
    const actions: WorkspaceAction[] = []
    for (const b of ws.brands) {
      if (!sites().some((w) => w.brandId === b.id)) continue
      const defs = (ws.metricDefs ?? []).filter((d) => d.brandId === b.id)
      let order = defs.reduce((m, d) => Math.max(m, d.order), -1)
      for (const type of WEB_MONTHLY) {
        const key = `web.${type}`
        const entry = CATALOG.find((e) => e.key === key)
        if (!entry || defs.some((d) => d.key === key)) continue
        actions.push({ type: 'saveMetric', def: { id: `m-${b.id}-web-${type}-${stamp}`, brandId: b.id, key, kind: entry.kind, order: ++order } })
      }
    }
    if (actions.length) await deps.hub.apply(SYSTEM, actions)
    return actions.length
  }

  async function webState(patch: Partial<NonNullable<Workspace['settings']['webRead']>>) {
    await deps.hub.sync()
    const wr = deps.hub.ws?.settings.webRead
    if (wr) await deps.hub.apply(SYSTEM, [{ type: 'settings', patch: { webRead: { ...wr, ...patch } } }])
  }
  async function keepWebIssues(summary: { months?: number } = {}) {
    const next = [...new Set(webIssues)].slice(-8)
    webIssues = []
    await webState({ issues: next, checkedAt: new Date(deps.now()).toISOString(), reading: false, ...summary })
  }

  /** Every site's last 13 months, now (after setting a property, or "Ler agora"). */
  async function webNow(monthsCount = 13) {
    if (webBusy || !(await deps.ga4?.())) return false
    webBusy = true
    try {
      await deps.hub.sync()
      await webState({ reading: true })
      await addWebMetrics()
      let months = 0
      const all = monthsBack(monthsCount)
      const blocked = new Set<string>()
      for (let i = 0; i < all.length; i += 4) {
        months += await readWeb(all.slice(i, i + 4), blocked)
        await rebuild()
      }
      await keepWebIssues({ months })
      return true
    } catch (e) {
      webIssues.push((e as Error).message.slice(0, 240))
      await keepWebIssues().catch(() => undefined)
      return false
    } finally {
      webBusy = false
    }
  }

  async function snapshot(t: Target, s: LiveStats) {
    if (s.error) return
    const day = s.at.slice(0, 10)
    const numbers = Object.fromEntries((['views', 'reach', 'likes', 'comments', 'shares', 'saves', 'follows', 'profileVisits', 'linkClicks', 'avgWatch', 'skipRate'] as const).filter((k) => s[k] !== undefined).map((k) => [k, s[k]]))
    await upsert(deps.db, 'kt_stats', ['kind', 'id', 'day'], { kind: t.kind, id: t.id, day, data: JSON.stringify(numbers) })
  }

  async function read(t: Target) {
    const s = await readStats(t.link, t.prev, context(t.handle))
    await snapshot(t, s)
    return s
  }

  /** Rebuilds the channels' history from everything recorded, and gives each profile its latest count. */
  async function rebuild() {
    await deps.hub.sync()
    const ws = deps.hub.ws!
    const today = new Date(deps.now()).toISOString().slice(0, 10)
    const from = historyDays(today)[0]!
    const rows = await deps.db.all<{ kind: string; id: string; day: string; data: string }>("SELECT kind, id, day, data FROM kt_stats WHERE kind IN ('channel', 'post') AND day >= ? ORDER BY day ASC", [from])
    const followers: FollowerDay[] = []
    const latest: Record<string, { count: number; at: string; source: FollowerSource }> = {}
    const posts: PostDay[] = []
    const postOf = new Map(ws.posts.map((p) => [p.id, p]))
    const eng = (d: { likes?: number; comments?: number; shares?: number; saves?: number }) => (d.likes ?? 0) + (d.comments ?? 0) + (d.shares ?? 0) + (d.saves ?? 0)
    for (const r of rows) {
      const d = JSON.parse(r.data)
      if (r.kind === 'channel') {
        followers.push({ channelId: r.id, day: r.day, followers: d.followers })
        latest[r.id] = { count: d.followers, at: d.at ?? `${r.day}T12:00:00.000Z`, source: d.source ?? 'own' }
      } else {
        const p = postOf.get(r.id)
        if (!p) continue
        posts.push({ postId: p.id, brandId: p.brandId, network: parsePostLink(p.publishedUrl ?? '')?.network ?? p.networks[0]!, day: r.day, views: d.views, engagements: eng(d), reach: d.reach, shares: d.shares, saves: d.saves })
      }
    }
    // Numbers typed in by hand count too, on the day they were logged.
    for (const p of ws.posts)
      if (p.liveStats?.source === 'manual' && !p.liveStats.error) {
        const day = p.liveStats.at.slice(0, 10)
        if (!posts.some((x) => x.postId === p.id && x.day === day)) posts.push({ postId: p.id, brandId: p.brandId, network: parsePostLink(p.publishedUrl ?? '')?.network ?? p.networks[0]!, day, views: p.liveStats.views, engagements: eng(p.liveStats), reach: p.liveStats.reach, shares: p.liveStats.shares, saves: p.liveStats.saves })
      }
    // Nothing recorded yet (a new or sample workspace): leave its history as it is.
    if (!followers.length && !posts.length && !(await deps.db.get("SELECT 1 AS x FROM kt_stats WHERE kind IN ('month', 'web') LIMIT 1"))) return false
    const analytics = buildHistory({ channels: ws.channels, followers, posts, today, heat: ws.analytics.heat })
    // The monthly report: what Kataru recorded fills the metrics that can be filled, never over a value typed in or pasted.
    const monthly = autoMonthly(ws.channels, followers, posts)
    // What the posts read through Meta add (per month they went out): profile visits and bio link clicks summed, watch time and skips averaged.
    const avg = new Map<string, number[]>()
    for (const p of ws.posts) {
      const s = p.liveStats
      if (!s || s.source !== 'own' || !p.publishedUrl) continue
      const net = parsePostLink(p.publishedUrl)?.network
      if (!net) continue
      const k = (type: string) => `${p.brandId}|${net}.${type}|${p.scheduledAt.slice(0, 7)}`
      if (s.profileVisits !== undefined) monthly.set(k('profileVisits'), (monthly.get(k('profileVisits')) ?? 0) + s.profileVisits)
      if (s.linkClicks !== undefined) monthly.set(k('linkClicks'), (monthly.get(k('linkClicks')) ?? 0) + s.linkClicks)
      if (s.avgWatch !== undefined) avg.set(k('avgWatchTime'), [...(avg.get(k('avgWatchTime')) ?? []), s.avgWatch])
      if (s.skipRate !== undefined) avg.set(k('skipRate'), [...(avg.get(k('skipRate')) ?? []), s.skipRate])
    }
    for (const [key, list] of avg) monthly.set(key, Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10)
    // The accounts' own months (Meta insights) are the whole picture: they win over the posts' sums.
    const accountMonths = await deps.db.all<{ id: string; day: string; data: string }>("SELECT id, day, data FROM kt_stats WHERE kind = 'month'")
    const chOf = new Map(ws.channels.map((c) => [c.id, c]))
    const fromAccounts = new Map<string, number>()
    for (const r of accountMonths) {
      const c = chOf.get(r.id)
      if (!c) continue
      for (const [type, v] of Object.entries(JSON.parse(r.data) as Record<string, number>)) {
        const key = `${c.brandId}|${c.network}.${type}|${r.day}`
        // Several profiles of a brand on one network add up; a share (percent) keeps the last.
        fromAccounts.set(key, entryOf(`${c.network}.${type}`)?.unit === 'percent' ? v : (fromAccounts.get(key) ?? 0) + v)
      }
    }
    for (const [key, v] of fromAccounts) monthly.set(key, v)
    // Websites' months from Google Analytics: a brand's sites add up; a rate keeps the last.
    const webOf = new Map((ws.websites ?? []).map((w) => [w.id, w]))
    const fromWeb = new Map<string, number>()
    for (const r of await deps.db.all<{ id: string; day: string; data: string }>("SELECT id, day, data FROM kt_stats WHERE kind = 'web'")) {
      const w = webOf.get(r.id)
      if (!w) continue
      for (const [type, v] of Object.entries(JSON.parse(r.data) as Record<string, number>)) {
        const key = `${w.brandId}|web.${type}|${r.day}`
        fromWeb.set(key, entryOf(`web.${type}`)?.kind === 'average' ? v : (fromWeb.get(key) ?? 0) + v)
      }
    }
    for (const [key, v] of fromWeb) monthly.set(key, v)
    const have = new Map((ws.metricValues ?? []).map((v) => [v.id, v]))
    const fill: MetricValue[] = []
    for (const d of ws.metricDefs ?? []) {
      if (!entryOf(d.key)?.auto) continue
      for (const [key, value] of monthly) {
        const [brandId, metric, month] = key.split('|') as [string, string, string]
        if (brandId !== d.brandId || metric !== d.key) continue
        const id = valueId(d.id, month)
        const was = have.get(id)
        if (was && (was.source !== 'auto' || was.value === value)) continue
        fill.push({ id, brandId, defId: d.id, month, value, source: 'auto' })
      }
    }
    await deps.hub.apply(SYSTEM, [{ type: 'history', analytics, followers: latest }, ...(fill.length ? [{ type: 'setMetricValues' as const, values: fill }] : [])])
    return true
  }

  /** Once a day (whichever process gets there first): every profile's follower count, then the rebuild. */
  async function channelsDaily() {
    const day = new Date(deps.now()).toISOString().slice(0, 10)
    const first = await deps.db.run(deps.db.dialect === 'mysql' ? 'INSERT IGNORE INTO kt_meta (k, v) VALUES (?, ?)' : 'INSERT OR IGNORE INTO kt_meta (k, v) VALUES (?, ?)', [`channels:${day}`, String(deps.now())])
    if (!first.changes) return 0
    await deps.db.run("DELETE FROM kt_meta WHERE k LIKE 'channels:%' AND k < ?", [`channels:${new Date(deps.now() - 30 * 86_400_000).toISOString().slice(0, 10)}`])
    let read = 0
    for (const c of deps.hub.ws!.channels) {
      const got = await readFollowers(c, context())
      if (!got) continue
      await upsert(deps.db, 'kt_stats', ['kind', 'id', 'day'], { kind: 'channel', id: c.id, day, data: JSON.stringify({ followers: got.count, source: got.source, at: new Date(deps.now()).toISOString() }) })
      read++
    }
    // The month so far and the one before (Meta settles numbers within 48 hours).
    await readMonths(monthsBack(2)).catch((e) => report(`months: ${(e as Error).message}`))
    await addMetaMetrics()
    const ga4 = await deps.ga4?.().catch(() => null)
    if (ga4 && sites().length) {
      await addWebMetrics()
      await readWeb(monthsBack(2)).catch((e) => webIssues.push(String((e as Error).message).slice(0, 240)))
    }
    await rebuild()
    if (deps.hub.ws?.settings.metaRead) await keepIssues()
    if (ga4 && deps.hub.ws?.settings.webRead) await keepWebIssues()
    return read
  }

  /**
   * Straight after signing in (planner mode's Meta connection): these networks'
   * followers today, and every post on them still without numbers or with an
   * error, whatever its age (insights stay readable for older posts too).
   */
  async function readNow(networks: NetworkId[]) {
    // The whole months first: they're what the reports need, and quick.
    if (networks.includes('instagram') || networks.includes('facebook')) await metaNow()
    await deps.hub.sync()
    const day = new Date(deps.now()).toISOString().slice(0, 10)
    for (const c of deps.hub.ws!.channels.filter((x) => networks.includes(x.network))) {
      const got = await readFollowers(c, context()).catch((e) => (report(`${c.network} ${c.handle}: ${(e as Error).message}`), null))
      if (got) await upsert(deps.db, 'kt_stats', ['kind', 'id', 'day'], { kind: 'channel', id: c.id, day, data: JSON.stringify({ followers: got.count, source: got.source, at: new Date(deps.now()).toISOString() }) })
    }
    const todo = targets(deps.hub.ws!)
      .filter((t) => networks.includes(parsePostLink(t.link)?.network ?? 'x') && t.prev?.source !== 'manual' && (!t.prev || t.prev.error))
      .slice(0, 300)
    const actions: WorkspaceAction[] = []
    for (const t of todo) actions.push({ type: 'liveStats', kind: t.kind, id: t.id, stats: await read({ ...t, prev: undefined }) })
    if (actions.length) await deps.hub.apply(SYSTEM, actions)
    await rebuild()
    return todo.length
  }

  /** A profile's followers typed in (planner mode, or a network Kataru can't read). */
  async function logFollowers(channelId: string, count: number) {
    const day = new Date(deps.now()).toISOString().slice(0, 10)
    await upsert(deps.db, 'kt_stats', ['kind', 'id', 'day'], { kind: 'channel', id: channelId, day, data: JSON.stringify({ followers: count, source: 'manual', at: new Date(deps.now()).toISOString() }) })
    await rebuild()
  }

  /** Reads what's due; returns how many were read. */
  async function tick() {
    if (busy || !deps.hub.ready) return 0
    busy = true
    try {
      await deps.hub.sync()
      await channelsDaily().catch((e) => deps.log(`[stats] channels: ${(e as Error).message}`))
      const now = deps.now()
      const due = targets(deps.hub.ws!)
        .filter((t) => READABLE.includes(parsePostLink(t.link)?.network ?? 'x') && t.prev?.source !== 'manual' && statsDue(t.publishedAt, t.prev ? Date.parse(t.prev.at) : undefined, now))
        .sort((a, b) => (a.prev ? Date.parse(a.prev.at) : 0) - (b.prev ? Date.parse(b.prev.at) : 0))
        .slice(0, PER_TICK)
      if (!due.length) return 0
      const actions: WorkspaceAction[] = []
      for (const t of due) actions.push({ type: 'liveStats', kind: t.kind, id: t.id, stats: await read(t) })
      await deps.hub.apply(SYSTEM, actions)
      return due.length
    } catch (e) {
      deps.log(`[stats] ${(e as Error).message}`)
      return 0
    } finally {
      busy = false
    }
  }

  /** "Refresh now" for one item. */
  async function refresh(kind: StatsKind, id: string) {
    await deps.hub.sync()
    const t = targets(deps.hub.ws!).find((x) => x.kind === kind && x.id === id)
    if (!t) return null
    const s = await read({ ...t, prev: t.prev?.source === 'manual' ? undefined : t.prev })
    await deps.hub.apply(SYSTEM, [{ type: 'liveStats', kind, id, stats: s }])
    return s
  }

  async function history(kind: StatsKind, id: string) {
    const rows = await deps.db.all<{ day: string; data: string }>('SELECT day, data FROM kt_stats WHERE kind = ? AND id = ? ORDER BY day ASC', [kind, id])
    return rows.map((r) => ({ day: r.day, ...(JSON.parse(r.data) as Omit<LiveStats, 'at' | 'source'>) }))
  }

  return { tick, refresh, history, rebuild, channelsDaily, logFollowers, readNow, readMonths, addMetaMetrics, metaNow, isReadingMeta: () => metaBusy, webNow, readWeb, isReadingWeb: () => webBusy }
}

export type Stats = ReturnType<typeof createStats>
