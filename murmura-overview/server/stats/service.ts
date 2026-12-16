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
import { autoMonthly, entryOf, valueId } from '../../src/data/metrics.ts'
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
  const context = (handle?: string) => ({ fetch: deps.fetch, now: deps.now(), metaVersion: deps.metaVersion, youtubeKey: deps.youtubeKey, ...(deps.source?.() ?? { connections: [], jobs: [] }), handle })

  async function snapshot(t: Target, s: LiveStats) {
    if (s.error) return
    const day = s.at.slice(0, 10)
    const numbers = Object.fromEntries((['views', 'reach', 'likes', 'comments', 'shares', 'saves'] as const).filter((k) => s[k] !== undefined).map((k) => [k, s[k]]))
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
    if (!followers.length && !posts.length) return false
    const analytics = buildHistory({ channels: ws.channels, followers, posts, today, heat: ws.analytics.heat })
    // The monthly report: what Kataru recorded fills the metrics that can be filled, never over a value typed in or pasted.
    const monthly = autoMonthly(ws.channels, followers, posts)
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
    await rebuild()
    return read
  }

  /**
   * Straight after signing in (planner mode's Meta connection): these networks'
   * followers today, and every post on them still without numbers or with an
   * error, whatever its age (insights stay readable for older posts too).
   */
  async function readNow(networks: NetworkId[]) {
    await deps.hub.sync()
    const day = new Date(deps.now()).toISOString().slice(0, 10)
    for (const c of deps.hub.ws!.channels.filter((x) => networks.includes(x.network))) {
      const got = await readFollowers(c, context()).catch(() => null)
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

  return { tick, refresh, history, rebuild, channelsDaily, logFollowers, readNow }
}

export type Stats = ReturnType<typeof createStats>
