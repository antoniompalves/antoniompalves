import type {
  AuditEvent,
  Brand,
  Channel,
  Conversation,
  DailyPoint,
  InboxSource,
  NetworkId,
  Post,
  PostStatus,
  TeamMember,
  Tone,
  Workspace,
} from './types'
import { isPlanner } from './planner'
import { addDays, dayKey, startOfDay } from './calendar'
import { byActivity, lastMessage } from './inbox'
import { activeNetworks, daily, engagementRate, engagements, networkRows, publishedIn } from './analytics'
import { queue as approvalQueue } from './approvals'
import { expiresIn } from './channels'
import { can } from './permissions'
import { noticesFor } from './notices'
import { alertRule, alertsFor, entryOf, monthKey as metricMonth, prevMonth } from './metrics'
import type { Messages } from '../i18n'

/* ───────────────────────── labels ───────────────────────── */

// Network names are brands: the same in every language.
export const NETWORK_LABEL: Record<NetworkId, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  threads: 'Threads',
  pinterest: 'Pinterest',
  youtube: 'YouTube',
  x: 'X',
  linkedin: 'LinkedIn',
}

/** Order the reference uses whenever it lists every network. */
/** Labels for every inbox source: the networks, plus WhatsApp, Messenger and Google. */
export const SOURCE_LABEL: Record<InboxSource, string> = { ...NETWORK_LABEL, whatsapp: 'WhatsApp', messenger: 'Messenger', google: 'Google' }

export const NETWORK_ORDER: NetworkId[] = ['instagram', 'facebook', 'tiktok', 'threads', 'pinterest', 'youtube', 'x', 'linkedin']

/** Colour of each post status; the words come from `t.status`. */
export const STATUS_TONE: Record<PostStatus, Tone> = {
  draft: 'plain',
  awaiting_approval: 'butter',
  changes_requested: 'coral',
  scheduled: 'sea',
  published: 'pine',
  failed: 'coral',
}

/** Truncate the way the reference does: hard cut, then an ellipsis. */
export const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text)

/* ───────────────────────── view model ───────────────────────── */

export type GrowthRange = 30 | 90

export interface TodoView {
  id: string
  kind: 'approval' | 'changes' | 'failed_post' | 'channel' | 'unhappy' | 'myPending' | 'noImage' | 'gap' | 'metric'
  title: string
  detail: string
  post?: Post
  channel?: Channel
  conversation?: Conversation
  /** gap: the brand; metric: where to look. */
  href?: string
  /** metric: falling (always, for now). */
  down?: boolean
}

export interface DayView {
  date: Date
  isToday: boolean
  posts: (Post & { brand: Brand })[]
}

/** `everyBrand`: the activity log isn't narrowed by the brand switcher, so its lines can name any brand. */
export function selectOverview(ws: Workspace, now: Date, t: Messages, everyBrand: Brand[] = ws.brands) {
  const brand = (id: string) => ws.brands.find((b) => b.id === id)!
  const member = (id: string) => ws.team.find((m) => m.id === id)!
  const user = member(ws.currentUserId)
  const firstName = (m: TeamMember) => m.name.split(' ')[0]

  // The workspace runs on UTC, like every date in the mock.
  const greeting = t.overview.greeting(now.getUTCHours(), firstName(user))

  // Header stats
  const audience = ws.channels.reduce((sum, c) => sum + c.followers, 0)
  // New followers per day across every network, the last 90 days.
  const today = startOfDay(now)
  const followerGrowth: DailyPoint[] = daily(ws, activeNetworks(ws), 'followers', 90).map((value, i) => ({
    date: addDays(today, i - 89).toISOString(),
    value,
  }))
  const growth = (range: GrowthRange) => {
    const series = followerGrowth.slice(-range)
    const added = series.reduce((sum, p) => sum + p.value, 0)
    // No audience yet (a new workspace): no growth rather than 0 ÷ 0.
    return { series, added, rate: audience - added > 0 ? added / (audience - added) : 0 }
  }
  // Engagements per reach across everything published in the last 30 days.
  const recent = publishedIn(ws, now, 30, null)
  const engagementRate30d =
    recent.reduce((sum, p) => sum + engagements(p.metrics), 0) / Math.max(1, recent.reduce((sum, p) => sum + p.metrics.reach, 0))

  // "Going out this week": scheduled or waiting for approval, in the next seven days.
  const postsThisWeek = ws.posts.filter((p) => {
    const t = Date.parse(p.scheduledAt)
    return (p.status === 'scheduled' || p.status === 'awaiting_approval') && t > now.getTime() && t < now.getTime() + 7 * 86_400_000
  }).length

  // Up next: the queue of posts still to publish, soonest first
  const queue = ws.posts
    .filter((p) => (p.status === 'scheduled' || p.status === 'awaiting_approval') && Date.parse(p.scheduledAt) > now.getTime())
    .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt))
    .map((p) => ({ ...p, brand: brand(p.brandId) }))

  // Needs you: what's waiting on the signed-in person, worked out from the data like the reference does.
  const me = ws.currentUserId
  const todos: TodoView[] = []
  if (can(ws, me, 'post.approve'))
    for (const p of approvalQueue(ws, me, 'mine', now.getTime()).slice(0, 3)) {
      const when = new Date(p.scheduledAt)
      todos.push({
        id: `ap-${p.id}`,
        kind: 'approval',
        post: p,
        title: clip(p.text, 51),
        detail: t.overview.todo.approval(firstName(member(p.authorId)), brand(p.brandId).name, `${t.dates.relativeDay(when, now)} ${t.dates.time(when)}`),
      })
    }
  for (const p of ws.posts.filter((x) => x.status === 'changes_requested' && x.authorId === me)) {
    const ask = [...p.reviews].reverse().find((r) => r.decision === 'changes')
    todos.push({ id: `ch-${p.id}`, kind: 'changes', post: p, title: t.overview.todo.changes(ask ? firstName(member(ask.by)) : ''), detail: ask?.note ? `“${ask.note}”` : clip(p.text, 64) })
  }
  for (const p of ws.posts.filter((x) => x.status === 'failed')) {
    const b = brand(p.brandId)
    const detail = p.failure ? t.failure(NETWORK_LABEL[p.failure.network], b.name) : t.overview.todo.failedDetail
    todos.push({ id: `fl-${p.id}`, kind: 'failed_post', post: p, title: t.overview.todo.failed(b.name), detail })
  }
  for (const channel of ws.channels.filter((c) => c.status !== 'connected')) {
    const b = brand(channel.brandId)
    const net = NETWORK_LABEL[channel.network]
    todos.push(
      channel.status === 'expiring'
        ? { id: `cn-${channel.id}`, kind: 'channel', channel, title: t.overview.todo.expiring(b.name, net, expiresIn(channel, now.getTime())), detail: t.overview.todo.expiringDetail }
        : { id: `cn-${channel.id}`, kind: 'channel', channel, title: t.overview.todo.disconnected(b.name, net), detail: t.overview.todo.disconnectedDetail },
    )
  }
  if (can(ws, me, 'inbox.reply') && !isPlanner(ws))
    for (const c of ws.conversations.filter((x) => x.status === 'open' && x.sentiment === 'negative' && (!x.assigneeId || x.assigneeId === me)).slice(0, 2))
      todos.push({ id: `cv-${c.id}`, kind: 'unhappy', conversation: c, title: t.overview.todo.unhappy(c.contact.name), detail: `“${clip(lastMessage(c).text, 70)}”` })
  // Posts going out in the next week with no picture yet (text-first networks don't need one).
  const weekEnd = now.getTime() + 7 * 86_400_000
  if (can(ws, me, 'post.create')) {
    const bare = ws.posts
      .filter((p) => ['draft', 'scheduled', 'awaiting_approval', 'changes_requested'].includes(p.status) && !p.media.length && p.networks.some((n) => !['x', 'threads', 'linkedin'].includes(n)))
      .filter((p) => Date.parse(p.scheduledAt) > now.getTime() - 3_600_000 && Date.parse(p.scheduledAt) < weekEnd)
      .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt))
    for (const p of bare) {
      const when = new Date(p.scheduledAt)
      todos.push({ id: `ni-${p.id}`, kind: 'noImage', post: p, title: t.overview.todo.noImage(brand(p.brandId).name, `${t.dates.relativeDay(when, now)} ${t.dates.time(when)}`), detail: clip(p.text, 64) || t.overview.todo.noText })
    }
    // Days of the coming week with nothing planned, per brand that has been posting (a brand not started yet stays quiet).
    for (const b of ws.brands) {
      const mine = ws.posts.filter((p) => p.brandId === b.id && p.status !== 'failed')
      if (mine.filter((p) => { const ago = now.getTime() - Date.parse(p.scheduledAt); return ago > 0 && ago < 30 * 86_400_000 }).length < 3) continue
      const empty = Array.from({ length: 7 }, (_, i) => addDays(startOfDay(now), i)).filter((d) => !mine.some((p) => dayKey(new Date(p.scheduledAt)) === dayKey(d)))
      if (empty.length) todos.push({ id: `gap-${b.id}`, kind: 'gap', title: t.overview.todo.gap(b.name, empty.length), detail: empty.map((d) => t.dates.relativeDay(d, now)).join(' · '), href: '#/calendar' })
    }
  }
  // Numbers falling: the last full week against the one before, per network (what the server records from posts and profiles)…
  if (can(ws, me, 'analytics.view') || can(ws, me, 'post.create')) {
    const rule = alertRule(ws)
    for (const [net, s] of Object.entries(ws.analytics?.series ?? {}) as [NetworkId, { impressions: number[]; engagements: number[] }][]) {
      for (const what of ['impressions', 'engagements'] as const) {
        const a = s[what] ?? []
        const last = a.slice(-8, -1).reduce((x, y) => x + y, 0)
        const before = a.slice(-15, -8).reduce((x, y) => x + y, 0)
        if (before < 20 || a.length < 15) continue
        const change = (last - before) / before
        if (-change * 100 >= rule.decline)
          todos.push({ id: `wk-${net}-${what}`, kind: 'metric', down: true, title: t.overview.todo.weekDown(NETWORK_LABEL[net], t.overview.todo.weekWhat[what], t.numbers.signedPct1(change)), detail: t.overview.todo.weekDetail, href: '#/analytics' })
      }
    }
    // …and the monthly report's drops in the last full month (the current one is still filling in).
    const lastFull = prevMonth(metricMonth(now.getUTCFullYear(), now.getUTCMonth()))
    for (const b of ws.brands)
      for (const al of alertsFor(ws, b.id, lastFull).filter((x) => x.kind !== 'growth').slice(0, 2)) {
        const def = ws.metricDefs.find((d) => d.id === al.defId)
        const e = def && entryOf(def.key)
        const label = def?.name || (e ? `${(NETWORK_LABEL as Record<string, string>)[e.source] ?? t.metrics.sources[e.source] ?? e.source} · ${t.metrics.types[e.type] ?? e.type}` : '')
        todos.push({ id: `mt-${al.defId}`, kind: 'metric', down: true, title: t.overview.todo.monthDown(b.name, label), detail: al.kind === 'streak' ? t.metrics.alert.streak(al.value, t.dates.monthYear(new Date(`${lastFull}-15T12:00:00Z`))) : t.metrics.alert.decline(t.numbers.signedPct1(al.value), t.dates.monthYear(new Date(`${lastFull}-15T12:00:00Z`))), href: '#/metrics' })
      }
  }
  const mineWaiting = ws.posts.filter((x) => x.status === 'awaiting_approval' && x.authorId === me).length
  if (mineWaiting) todos.push({ id: 'my-pending', kind: 'myPending', title: t.overview.todo.myPending(mineWaiting), detail: t.overview.todo.myPendingDetail })

  // Top post this month, with its reach against the median post of the last 30 days
  const monthKey = dayKey(now).slice(0, 7)
  const reaches = recent.map((p) => p.metrics.reach).sort((a, b) => a - b)
  const mid = reaches.length >> 1
  const usualReach = reaches.length % 2 ? reaches[mid] : (reaches[mid - 1] + reaches[mid]) / 2
  const topPost = ws.posts
    .filter((p) => p.status === 'published' && p.metrics && p.scheduledAt.startsWith(monthKey))
    .sort((a, b) => b.metrics!.reach - a.metrics!.reach)
    .map((p) => ({
      ...p,
      brand: brand(p.brandId),
      metrics: p.metrics!,
      engagementRate: engagementRate(p.metrics!),
      reachVsUsual: usualReach ? p.metrics!.reach / usualReach : 0,
    }))[0]

  // The week ahead
  const week: DayView[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i)
    const k = dayKey(date)
    return {
      date,
      isToday: i === 0,
      posts: ws.posts
        .filter((p) => p.status !== 'draft' && p.status !== 'published' && p.scheduledAt.startsWith(k))
        .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt))
        .map((p) => ({ ...p, brand: brand(p.brandId) })),
    }
  })

  // Network pulse: the last 30 days per network, as on #/analytics
  const nets = networkRows(ws, now, 30)
  const maxFollowers = nets[0]?.followers ?? 1
  const networkPulse = nets.map((n) => ({ ...n, share: n.followers / maxFollowers }))

  // Inbox pulse
  const open = ws.conversations.filter((c) => c.status === 'open')
  const sentiment = {
    positive: open.filter((c) => c.sentiment === 'positive').length,
    neutral: open.filter((c) => c.sentiment === 'neutral').length,
    negative: open.filter((c) => c.sentiment === 'negative').length,
  }
  // The three most recent open conversations, read or not (unread ones carry a dot).
  const latestUnread = [...open]
    .sort(byActivity)
    .slice(0, 3)
    .map((c: Conversation) => ({ ...c, preview: lastMessage(c).text }))

  // Team activity: the seven latest events
  const feed = ws.audit.slice(0, 7).map((e: AuditEvent) => ({
    ...e,
    actor: member(e.actorId),
    actorFirstName: firstName(member(e.actorId)),
    summary: t.activity(e.action, (id) => everyBrand.find((b) => b.id === id)?.name ?? '', (n) => NETWORK_LABEL[n]),
  }))

  return {
    user,
    greeting,
    stats: {
      audience,
      audienceGrowth30d: growth(30).rate,
      engagementRate: engagementRate30d,
      postsThisWeek,
    },
    badges: {
      inbox: open.filter((c) => c.unread).length,
      approvals: approvalQueue(ws, me, 'mine', now.getTime()).length,
      notifications: noticesFor(ws, me).filter((n) => !n.read).length,
      channelsNeedAttention: ws.channels.some((c) => c.status !== 'connected'),
    },
    upNext: { hero: queue[0], comingUp: queue.slice(1, 7) },
    todos,
    growth,
    topPost,
    week,
    networkPulse,
    inbox: { open: open.length, unread: open.filter((c) => c.unread).length, priority: open.filter((c) => c.priority).length, sentiment, latest: latestUnread },
    feed,
  }
}

export type OverviewModel = ReturnType<typeof selectOverview>
