import type { FollowerDay, PostDay } from './history.ts'
import type { Channel, MetricDef, MetricKind, MetricValue, NetworkId, Workspace } from './types.ts'

/**
 * The monthly report (#/metrics): per brand, a row per metric and a column
 * per month — the value at the end of the month (followers) or the month's
 * total (plays, visits, orders) — with the change against the month before,
 * charts, and alerts when something grows or falls more than the brand's
 * thresholds. Values are typed in, pasted from a spreadsheet, or filled by
 * the server from what it records (data/history.ts).
 *
 * Nothing here may import anything but types: the server loads this file.
 */

export type MetricSource = NetworkId | 'spotify' | 'podcast' | 'web' | 'shop' | 'other'

/** What a metric measures; with its source it names the metric ("Instagram · Shares"). */
export type MetricType =
  | 'followers'
  | 'subscribers'
  | 'newFollowers'
  | 'reach'
  | 'views'
  | 'interactions'
  | 'engagementRate'
  | 'shares'
  | 'saves'
  | 'profileVisits'
  | 'linkClicks'
  | 'avgWatchTime'
  | 'completionRate'
  | 'watchHours'
  | 'ctr'
  | 'posts'
  | 'plays'
  | 'visits'
  | 'users'
  | 'fromSocial'
  | 'conversions'
  | 'orders'
  | 'revenue'
  | 'aov'
  | 'conversionRate'
  // Read from Meta (Instagram/Facebook) since the read-only sign-in.
  | 'likes'
  | 'comments'
  | 'reposts'
  | 'follows'
  | 'unfollows'
  | 'accountsEngaged'
  | 'nonFollowerReach'
  | 'shareRate'
  | 'likeRate'
  | 'skipRate'
  // Read from Google Analytics 4 (websites).
  | 'newUsers'
  | 'pageViews'
  | 'engagementTime'
  | 'keyEventRate'
  | 'fromInstagram'
  | 'fromFacebook'
  | 'fromSearch'
  | 'socialConversions'

export type MetricUnit = 'count' | 'percent' | 'seconds' | 'hours' | 'money'

/** Worked out from other metrics (or from Kataru's posts) rather than typed in. */
export type Derivation = { op: 'ratio'; num: string; den: string[]; scale: number } | { op: 'diff'; of: string } | { op: 'posts'; network: NetworkId }

export interface CatalogEntry {
  key: string
  source: MetricSource
  type: MetricType
  kind: MetricKind
  unit: MetricUnit
  /** Part of the recommended set for a brand on this network. */
  core?: boolean
  /** What the server fills it from, when it can (the metric type it reads). */
  auto?: MetricType
  derive?: Derivation
}

const TYPE: Record<MetricType, { kind: MetricKind; unit: MetricUnit }> = {
  followers: { kind: 'total', unit: 'count' },
  subscribers: { kind: 'total', unit: 'count' },
  newFollowers: { kind: 'sum', unit: 'count' },
  reach: { kind: 'sum', unit: 'count' },
  views: { kind: 'sum', unit: 'count' },
  interactions: { kind: 'sum', unit: 'count' },
  engagementRate: { kind: 'average', unit: 'percent' },
  shares: { kind: 'sum', unit: 'count' },
  saves: { kind: 'sum', unit: 'count' },
  profileVisits: { kind: 'sum', unit: 'count' },
  linkClicks: { kind: 'sum', unit: 'count' },
  avgWatchTime: { kind: 'average', unit: 'seconds' },
  completionRate: { kind: 'average', unit: 'percent' },
  watchHours: { kind: 'sum', unit: 'hours' },
  ctr: { kind: 'average', unit: 'percent' },
  posts: { kind: 'sum', unit: 'count' },
  plays: { kind: 'total', unit: 'count' },
  visits: { kind: 'sum', unit: 'count' },
  users: { kind: 'sum', unit: 'count' },
  fromSocial: { kind: 'sum', unit: 'count' },
  conversions: { kind: 'sum', unit: 'count' },
  orders: { kind: 'sum', unit: 'count' },
  revenue: { kind: 'sum', unit: 'money' },
  aov: { kind: 'average', unit: 'money' },
  conversionRate: { kind: 'average', unit: 'percent' },
  likes: { kind: 'sum', unit: 'count' },
  comments: { kind: 'sum', unit: 'count' },
  reposts: { kind: 'sum', unit: 'count' },
  follows: { kind: 'sum', unit: 'count' },
  unfollows: { kind: 'sum', unit: 'count' },
  accountsEngaged: { kind: 'sum', unit: 'count' },
  nonFollowerReach: { kind: 'average', unit: 'percent' },
  shareRate: { kind: 'average', unit: 'percent' },
  likeRate: { kind: 'average', unit: 'percent' },
  skipRate: { kind: 'average', unit: 'percent' },
  newUsers: { kind: 'sum', unit: 'count' },
  pageViews: { kind: 'sum', unit: 'count' },
  engagementTime: { kind: 'average', unit: 'seconds' },
  keyEventRate: { kind: 'average', unit: 'percent' },
  fromInstagram: { kind: 'sum', unit: 'count' },
  fromFacebook: { kind: 'sum', unit: 'count' },
  fromSearch: { kind: 'sum', unit: 'count' },
  socialConversions: { kind: 'sum', unit: 'count' },
}

/**
 * What's worth following on each network in 2026 (core = the recommended
 * set): reach, views, interactions and the engagement rate are what teams
 * track most; shares and sends, then saves, are Instagram's and TikTok's
 * strongest signals; retention (average watch time, completion, watch hours,
 * CTR) drives video; net new followers shows growth; profile visits and link
 * clicks show intent. On Instagram, the three signals its head names as
 * weighing most in ranking (2026): watch time, likes per reach and sends
 * (shares) per reach; reach from non-followers shows discovery.
 */
const NETWORK_METRICS: Record<NetworkId, { types: MetricType[]; core: MetricType[] }> = {
  instagram: {
    types: ['followers', 'newFollowers', 'follows', 'unfollows', 'reach', 'nonFollowerReach', 'views', 'accountsEngaged', 'interactions', 'engagementRate', 'likes', 'comments', 'shares', 'saves', 'reposts', 'shareRate', 'likeRate', 'profileVisits', 'linkClicks', 'avgWatchTime', 'skipRate', 'posts'],
    core: ['followers', 'newFollowers', 'reach', 'views', 'interactions', 'engagementRate', 'shares', 'saves', 'posts'],
  },
  facebook: { types: ['followers', 'newFollowers', 'follows', 'unfollows', 'reach', 'views', 'interactions', 'engagementRate', 'shares', 'linkClicks', 'posts'], core: ['followers', 'newFollowers', 'reach', 'views', 'interactions', 'engagementRate', 'posts'] },
  tiktok: { types: ['followers', 'newFollowers', 'views', 'interactions', 'engagementRate', 'shares', 'saves', 'profileVisits', 'avgWatchTime', 'completionRate', 'posts'], core: ['followers', 'newFollowers', 'views', 'interactions', 'engagementRate', 'shares', 'avgWatchTime', 'posts'] },
  youtube: { types: ['subscribers', 'newFollowers', 'views', 'watchHours', 'avgWatchTime', 'ctr', 'interactions', 'engagementRate', 'posts'], core: ['subscribers', 'newFollowers', 'views', 'watchHours', 'avgWatchTime', 'ctr', 'posts'] },
  linkedin: { types: ['followers', 'newFollowers', 'reach', 'views', 'interactions', 'engagementRate', 'shares', 'linkClicks', 'posts'], core: ['followers', 'newFollowers', 'views', 'interactions', 'engagementRate', 'linkClicks', 'posts'] },
  threads: { types: ['followers', 'newFollowers', 'views', 'interactions', 'engagementRate', 'shares', 'posts'], core: ['followers', 'newFollowers', 'views', 'interactions', 'engagementRate', 'posts'] },
  x: { types: ['followers', 'newFollowers', 'views', 'interactions', 'engagementRate', 'linkClicks', 'posts'], core: ['followers', 'newFollowers', 'views', 'interactions', 'engagementRate', 'posts'] },
  pinterest: { types: ['followers', 'newFollowers', 'views', 'saves', 'linkClicks', 'posts'], core: ['followers', 'views', 'saves', 'linkClicks', 'posts'] },
}

/** What the server can fill by itself: from the posts it reads and, on Instagram and Facebook, the account's own monthly insights. */
const AUTO: MetricType[] = ['views', 'interactions', 'reach', 'shares', 'saves', 'likes', 'comments', 'reposts', 'follows', 'unfollows', 'accountsEngaged', 'nonFollowerReach', 'profileVisits', 'linkClicks', 'avgWatchTime', 'skipRate']

/** Read from Google Analytics 4 for a brand's website with a property (server/stats/ga4.ts). */
export const WEB_MONTHLY: MetricType[] = ['visits', 'users', 'newUsers', 'pageViews', 'engagementRate', 'engagementTime', 'fromSocial', 'fromInstagram', 'fromFacebook', 'fromSearch', 'conversions', 'socialConversions', 'keyEventRate']

/** Read from Meta's account insights each month (server/stats/account.ts): the metrics worth adding to a brand once Meta is connected. */
export const META_MONTHLY: Partial<Record<NetworkId, MetricType[]>> = {
  instagram: ['followers', 'newFollowers', 'follows', 'unfollows', 'reach', 'nonFollowerReach', 'views', 'accountsEngaged', 'interactions', 'engagementRate', 'likes', 'comments', 'shares', 'saves', 'reposts', 'shareRate', 'likeRate', 'profileVisits', 'linkClicks', 'avgWatchTime', 'skipRate', 'posts'],
  facebook: ['followers', 'newFollowers', 'follows', 'unfollows', 'reach', 'views', 'interactions', 'engagementRate', 'posts'],
}

function networkEntry(net: NetworkId, type: MetricType, core: boolean): CatalogEntry {
  const key = `${net}.${type}`
  const audience = NETWORK_METRICS[net].types.includes('subscribers') ? 'subscribers' : 'followers'
  const derive: Derivation | undefined =
    type === 'newFollowers' ? { op: 'diff', of: `${net}.${audience}` }
    : type === 'engagementRate' ? { op: 'ratio', num: `${net}.interactions`, den: [`${net}.reach`, `${net}.views`], scale: 100 }
    : type === 'posts' ? { op: 'posts', network: net }
    : type === 'shareRate' ? { op: 'ratio', num: `${net}.shares`, den: [`${net}.reach`], scale: 100 }
    : type === 'likeRate' ? { op: 'ratio', num: `${net}.likes`, den: [`${net}.reach`], scale: 100 }
    : undefined
  const auto: MetricType | undefined = type === 'followers' || type === 'subscribers' ? 'followers' : AUTO.includes(type) ? type : undefined
  return { key, source: net, type, ...TYPE[type], ...(core && { core }), ...(auto && { auto }), ...(derive && { derive }) }
}

const other = (source: MetricSource, type: MetricType, extra: Partial<CatalogEntry> = {}): CatalogEntry => ({ key: `${source}.${type === 'followers' && source === 'spotify' ? 'followers' : type}`, source, type, ...TYPE[type], ...extra })

/** Metrics Kataru knows by name (the rest are custom). Email is left out on purpose. */
export const CATALOG: CatalogEntry[] = [
  ...(Object.keys(NETWORK_METRICS) as NetworkId[]).flatMap((net) => NETWORK_METRICS[net].types.map((type) => networkEntry(net, type, NETWORK_METRICS[net].core.includes(type)))),
  other('spotify', 'followers'),
  other('podcast', 'plays'),
  // Filled by the server from Google Analytics 4 when a site has its property (server/stats/ga4.ts).
  // What a social team follows on its site: traffic, its quality, where it comes from (the networks first) and what it brings.
  ...WEB_MONTHLY.map((type) => other('web', type, { auto: type, ...((type === 'visits' || type === 'fromSocial') && { core: true }) })),
  other('shop', 'orders'),
  other('shop', 'revenue'),
  other('shop', 'aov', { derive: { op: 'ratio', num: 'shop.revenue', den: ['shop.orders'], scale: 1 } }),
  other('shop', 'conversionRate', { derive: { op: 'ratio', num: 'shop.orders', den: ['web.visits'], scale: 100 } }),
]

export const entryOf = (key: string) => CATALOG.find((c) => c.key === key)

/** "2026-03" for March 2026. */
export const monthKey = (year: number, m: number) => `${year}-${String(m + 1).padStart(2, '0')}`
export const monthsOf = (year: number) => Array.from({ length: 12 }, (_, m) => monthKey(year, m))
export const prevMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number) as [number, number]
  return m === 1 ? monthKey(y - 1, 11) : monthKey(y, m - 2)
}
export const valueId = (defId: string, month: string) => `${defId}|${month}`

/** A brand's metrics in their order. */
export const defsOf = (ws: Pick<Workspace, 'metricDefs'>, brandId: string) => (ws.metricDefs ?? []).filter((d) => d.brandId === brandId).sort((a, b) => a.order - b.order)

/**
 * Values of a brand by metric and month: those stored, then those worked
 * out (engagement rate, new followers, average order, conversion rate,
 * posts published) wherever nothing was stored for that month.
 */
export function valueMap(ws: Pick<Workspace, 'metricValues' | 'metricDefs'> & Partial<Pick<Workspace, 'posts'>>, brandId: string) {
  const out = new Map<string, MetricValue>()
  for (const v of ws.metricValues ?? []) if (v.brandId === brandId) out.set(valueId(v.defId, v.month), v)
  const defs = (ws.metricDefs ?? []).filter((d) => d.brandId === brandId)
  const byKey = new Map(defs.map((d) => [d.key, d]))
  const months = new Set([...out.values()].map((v) => v.month))
  const posted = new Map<string, number>()
  for (const p of ws.posts ?? [])
    if (p.brandId === brandId && p.status === 'published')
      for (const n of p.networks) {
        const k = `${n}|${p.scheduledAt.slice(0, 7)}`
        posted.set(k, (posted.get(k) ?? 0) + 1)
        months.add(p.scheduledAt.slice(0, 7))
      }
  const get = (key: string, month: string) => {
    const d = byKey.get(key)
    return d ? out.get(valueId(d.id, month))?.value : undefined
  }
  // Two passes: a ratio can need a difference (none do yet), and stored values always win.
  for (const d of defs) {
    const rule = entryOf(d.key)?.derive
    if (!rule) continue
    for (const month of months) {
      const id = valueId(d.id, month)
      if (out.has(id)) continue
      let v: number | undefined
      if (rule.op === 'posts') v = posted.get(`${rule.network}|${month}`)
      else if (rule.op === 'diff') {
        const now = get(rule.of, month)
        const before = get(rule.of, prevMonth(month))
        v = now !== undefined && before !== undefined ? now - before : undefined
      } else {
        const num = get(rule.num, month)
        const den = rule.den.map((k) => get(k, month)).find((x) => x !== undefined && x > 0)
        v = num !== undefined && den !== undefined ? Math.round((num / den) * rule.scale * 100) / 100 : undefined
      }
      if (v !== undefined) out.set(id, { id, brandId, defId: d.id, month, value: v, source: 'auto', derived: true })
    }
  }
  return out
}

/** Change against the month before, as a fraction (null without both values, or from zero). */
export function change(values: Map<string, MetricValue>, defId: string, month: string): number | null {
  const now = values.get(valueId(defId, month))?.value
  const before = values.get(valueId(defId, prevMonth(month)))?.value
  return now === undefined || before === undefined || before === 0 ? null : (now - before) / Math.abs(before)
}

/** The year's change: the last month with a value against the first (as the spreadsheet's "Total"). */
export function yearChange(values: Map<string, MetricValue>, defId: string, year: number): number | null {
  const got = monthsOf(year).map((m) => values.get(valueId(defId, m))?.value).filter((v): v is number => v !== undefined)
  if (got.length < 2 || got[0] === 0) return null
  return (got[got.length - 1]! - got[0]!) / Math.abs(got[0]!)
}

/** The year's total of a monthly metric (plays, orders, revenue). */
export const yearSum = (values: Map<string, MetricValue>, defId: string, year: number) => monthsOf(year).reduce((s, m) => s + (values.get(valueId(defId, m))?.value ?? 0), 0)

export interface AlertRule {
  /** Growth at or above this percentage raises a growth alert. */
  growth: number
  /** A fall at or beyond this percentage raises a decline alert. */
  decline: number
  /** This many months in a row falling raise a trend alert (0: off). */
  streak: number
}
export const DEFAULT_ALERTS: AlertRule = { growth: 20, decline: 15, streak: 3 }
export const alertRule = (ws: Pick<Workspace, 'settings'>): AlertRule => ({ ...DEFAULT_ALERTS, ...ws.settings.metricAlerts })

export interface MetricAlert {
  defId: string
  brandId: string
  month: string
  kind: 'growth' | 'decline' | 'streak'
  /** The month's change (growth, decline), or the months in a row (streak). */
  value: number
}

/** Alerts for `month` (default: each metric's latest month with a value). */
export function alertsFor(ws: Pick<Workspace, 'metricDefs' | 'metricValues' | 'settings'>, brandId: string, month?: string): MetricAlert[] {
  const rule = alertRule(ws)
  const values = valueMap(ws, brandId)
  const out: MetricAlert[] = []
  for (const d of defsOf(ws, brandId)) {
    // Posts published are the team's own doing, not a result to be warned about.
    if (entryOf(d.key)?.type === 'posts') continue
    const latest = month ?? [...values.values()].filter((v) => v.defId === d.id).map((v) => v.month).sort().at(-1)
    if (!latest) continue
    let c = change(values, d.id, latest)
    // A jump from 3 to 9 is +200% but says little: counts below 10 raise no growth or fall alert.
    const before = values.get(valueId(d.id, prevMonth(latest)))?.value
    if (before !== undefined && Math.abs(before) < 10 && (entryOf(d.key)?.unit ?? 'count') === 'count') c = null
    if (c !== null && c * 100 >= rule.growth) out.push({ defId: d.id, brandId, month: latest, kind: 'growth', value: c })
    else if (c !== null && -c * 100 >= rule.decline) out.push({ defId: d.id, brandId, month: latest, kind: 'decline', value: c })
    else if (rule.streak > 1) {
      let n = 0
      let m = latest
      for (let c2 = change(values, d.id, m); c2 !== null && c2 < 0; c2 = change(values, d.id, m)) {
        n++
        m = prevMonth(m)
      }
      if (n >= rule.streak) out.push({ defId: d.id, brandId, month: latest, kind: 'streak', value: n })
    }
  }
  return out.sort((a, b) => Math.abs(b.kind === 'streak' ? 0.5 : b.value) - Math.abs(a.kind === 'streak' ? 0.5 : a.value))
}

/** The recommended metrics for a brand: the core set on each network it has a profile on, and its website. */
export function suggestedKeys(channels: Channel[], brandId: string) {
  const nets = new Set(channels.filter((c) => c.brandId === brandId).map((c) => c.network))
  return CATALOG.filter((c) => c.core && (nets.has(c.source as NetworkId) || c.source === 'web')).map((c) => c.key)
}

/* ───────────── values filled by the server ───────────── */

/**
 * Monthly values from what the server recorded: followers at the end of
 * each month (the last count in it), and views and interactions summed
 * from the posts' daily growth. Keyed "brandId|catalogKey|YYYY-MM".
 */
export function autoMonthly(channels: Channel[], followers: FollowerDay[], posts: PostDay[]) {
  const out = new Map<string, number>()
  const byChannel = new Map(channels.map((c) => [c.id, c]))
  const lastOfMonth = new Map<string, { day: string; n: number }>()
  for (const f of followers) {
    const c = byChannel.get(f.channelId)
    if (!c) continue
    const key = `${c.brandId}|${c.network}|${f.day.slice(0, 7)}`
    const was = lastOfMonth.get(key)
    if (!was || was.day <= f.day) lastOfMonth.set(key, { day: f.day, n: f.followers })
  }
  for (const [key, { n }] of lastOfMonth) {
    const [brandId, network, month] = key.split('|') as [string, NetworkId, string]
    // Several profiles of a brand on one network add up.
    const entry = CATALOG.find((c) => c.source === network && c.auto === 'followers')
    if (entry) out.set(`${brandId}|${entry.key}|${month}`, (out.get(`${brandId}|${entry.key}|${month}`) ?? 0) + n)
  }
  const byPost = new Map<string, PostDay[]>()
  for (const r of posts) byPost.set(r.postId, [...(byPost.get(r.postId) ?? []), r])
  // Each post's running totals grow day by day; a month gets what they grew in it.
  // Reach is the sum of the posts' reach (accounts reached by each post), as the networks' own monthly post reports add it up.
  const FIELDS = [
    ['views', 'views'],
    ['interactions', 'engagements'],
    ['reach', 'reach'],
    ['shares', 'shares'],
    ['saves', 'saves'],
  ] as const
  for (const rows of byPost.values()) {
    rows.sort((a, b) => a.day.localeCompare(b.day))
    const last: Record<string, number> = {}
    for (const r of rows) {
      const month = r.day.slice(0, 7)
      for (const [what, field] of FIELDS) {
        const now = r[field]
        if (now === undefined) continue
        const d = Math.max(0, now - (last[field] ?? 0))
        last[field] = now
        const entry = CATALOG.find((c) => c.source === r.network && c.auto === what)
        if (entry && d) out.set(`${r.brandId}|${entry.key}|${month}`, (out.get(`${r.brandId}|${entry.key}|${month}`) ?? 0) + d)
      }
    }
  }
  return out
}

/* ───────────── pasting a spreadsheet ───────────── */

/** Lines about email (newsletters, E-goi) are left out, as asked. */
const EMAIL = /e-?goi|newsletter|entregas|aberturas|cliques|remo[cç][oõ]es|campanhas|subscri[cç][aã]o de e-?mail|mailchimp/i

const NETWORK_WORDS: [string, NetworkId][] = [
  ['instagram', 'instagram'],
  ['facebook', 'facebook'],
  ['linkedin', 'linkedin'],
  ['youtube', 'youtube'],
  ['tiktok', 'tiktok'],
  ['threads', 'threads'],
  ['pinterest', 'pinterest'],
  ['twitter', 'x'],
]

/** Which catalog metric a spreadsheet label means ("Instagram - Plays (x)" → instagram.views). */
export function matchLabel(label: string): string | null {
  const l = label.toLowerCase()
  const has = (...w: string[]) => w.some((x) => l.includes(x))
  const net = NETWORK_WORDS.find(([w]) => l.includes(w))?.[1]
  if (net) {
    const type: MetricType | null =
      has('taxa de intera', 'engagement rate', 'taxa de envolvimento') ? 'engagementRate'
      : has('intera', 'engag', 'envolvimento') ? 'interactions'
      : has('novos seguidores', 'novos subscritores', 'new followers', 'net follow') ? 'newFollowers'
      : has('alcance', 'reach', 'contas alcan') ? 'reach'
      : has('partilha', 'share', 'envios', 'sends') ? 'shares'
      : has('guardad', 'saves', 'salvos') ? 'saves'
      : has('visitas ao perfil', 'profile visit') ? 'profileVisits'
      : has('clique', 'click', 'link') ? 'linkClicks'
      : has('horas', 'watch hours', 'tempo de visualiza') ? 'watchHours'
      : has('duração média', 'duracao media', 'tempo médio', 'avg watch', 'average view') ? 'avgWatchTime'
      : has('conclus', 'completion') ? 'completionRate'
      : has('ctr') ? 'ctr'
      : has('publica', 'posts', 'conteúdos publicados') ? 'posts'
      : has('play', 'visualiza', 'views', 'reprodu', 'impress') ? 'views'
      : has('subscr', 'seguidor', 'follower', 'fãs', 'fans') ? (net === 'youtube' ? 'subscribers' : 'followers')
      : net === 'youtube' ? 'subscribers' : 'followers'
    const key = `${net}.${type}`
    return entryOf(key) ? key : null
  }
  if (l.includes('spotify')) return 'spotify.followers'
  if (l.includes('podcast')) return 'podcast.plays'
  if (has('taxa de convers', 'conversion rate')) return 'shop.conversionRate'
  if (has('convers')) return 'web.conversions'
  if (has('utilizadores', 'users', 'visitantes')) return 'web.users'
  if (has('tráfego social', 'trafego social', 'vindas das redes', 'social traffic')) return 'web.fromSocial'
  if (has('website', 'visitas', 'sessões', 'sessoes', 'analytics', 'site')) return 'web.visits'
  if (has('encomenda', 'pedidos', 'orders')) return 'shop.orders'
  if (has('ticket', 'médio', 'medio', 'aov')) return 'shop.aov'
  if (has('receita', 'vendas', 'revenue', 'faturação', 'faturacao')) return 'shop.revenue'
  return null
}

/** Email rows, unless they name a social network ("Instagram · Link clicks" stays). */
const isEmail = (label: string) => EMAIL.test(label) && !NETWORK_WORDS.some(([w]) => label.toLowerCase().includes(w))

/** "24 349" → 24349, "1.234,5" → 1234.5, "7,82" → 7.82; percentages and text → null. */
export function parseNumber(cell: string): number | null {
  const s = cell.trim().replace(/[\s  €$£]/g, '')
  if (!s || s.includes('%') || !/^-?[\d.,]+$/.test(s)) return null
  let n: string
  if (s.includes(',') && s.includes('.')) n = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  else if (s.includes(',')) n = /,\d{3}$/.test(s) && !/^-?0,/.test(s) && s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.')
  else n = /^-?\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s
  const v = Number(n)
  return Number.isFinite(v) ? v : null
}

export interface ImportedRow {
  label: string
  /** A catalog key, or null for a custom metric. */
  key: string | null
  /** Up to 12 values, January first; null where the cell was empty. */
  values: (number | null)[]
}

/** Tab-separated text as spreadsheets copy it: a cell with a line break comes in quotes. */
function tsv(text: string): string[][] {
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') (cell += '"'), i++
      else if (ch === '"') quoted = false
      else cell += ch === '\n' || ch === '\r' ? ' ' : ch
    } else if (ch === '"' && !cell) quoted = true
    else if (ch === '\t') rows[rows.length - 1]!.push(cell), (cell = '')
    else if (ch === '\n') rows[rows.length - 1]!.push(cell), (cell = ''), rows.push([])
    else if (ch !== '\r') cell += ch
  }
  rows[rows.length - 1]!.push(cell)
  return rows
}

/**
 * Reads rows pasted from a spreadsheet (tab-separated, as Excel and Google
 * Sheets copy them): the first cell names the metric, then each month's
 * value, with or without a "% change" cell beside it. Email lines are skipped.
 */
export function parsePasted(text: string): { rows: ImportedRow[]; skipped: string[] } {
  const rows: ImportedRow[] = []
  const skipped: string[] = []
  for (const cells of tsv(text)) {
    const label = (cells[0] ?? '').replace(/\s+/g, ' ').trim()
    if (!label) continue
    if (isEmail(label)) {
      skipped.push(label)
      continue
    }
    const rest = cells.slice(1)
    // Value cells: numbers that aren't percentages; the spreadsheet's "Total" (a % at the end) drops out on its own.
    const values: (number | null)[] = []
    for (const c of rest) {
      // Empty and "%" cells are skipped: months are the value cells, in order.
      if (c.includes('%') || !c.trim()) continue
      const v = parseNumber(c)
      if (v !== null) values.push(v)
    }
    if (!values.some((v) => v !== null)) continue
    rows.push({ label, key: matchLabel(label), values: values.slice(0, 12) })
  }
  return { rows, skipped }
}

/* ───────────── Filters ───────────── */

/** The kinds of place a metric comes from, the first level of the filter. */
export type MetricGroup = 'social' | 'web' | 'audio' | 'shop' | 'other'
/** What a metric tells, across sources: the third level of the filter. */
export type MetricFacet = 'audience' | 'reach' | 'engagement' | 'conversion' | 'other'

export const METRIC_GROUPS: MetricGroup[] = ['social', 'web', 'audio', 'shop', 'other']
export const METRIC_FACETS: MetricFacet[] = ['audience', 'reach', 'engagement', 'conversion', 'other']

const FACET: Partial<Record<MetricType, MetricFacet>> = {
  followers: 'audience', subscribers: 'audience', newFollowers: 'audience', users: 'audience',
  reach: 'reach', views: 'reach', plays: 'reach', visits: 'reach', watchHours: 'reach', posts: 'reach',
  interactions: 'engagement', engagementRate: 'engagement', shares: 'engagement', saves: 'engagement', avgWatchTime: 'engagement', completionRate: 'engagement', profileVisits: 'engagement',
  likes: 'engagement', comments: 'engagement', reposts: 'engagement', accountsEngaged: 'engagement', shareRate: 'engagement', likeRate: 'engagement', skipRate: 'engagement',
  follows: 'audience', unfollows: 'audience', nonFollowerReach: 'reach',
  newUsers: 'audience', pageViews: 'reach', fromSearch: 'reach', engagementTime: 'engagement',
  fromInstagram: 'conversion', fromFacebook: 'conversion', socialConversions: 'conversion', keyEventRate: 'conversion',
  linkClicks: 'conversion', ctr: 'conversion', fromSocial: 'conversion', conversions: 'conversion', orders: 'conversion', revenue: 'conversion', aov: 'conversion', conversionRate: 'conversion',
}

/** "instagram", "web", "shop"…, or "other" for a custom metric. */
export const sourceOf = (def: Pick<MetricDef, 'key'>): MetricSource => (entryOf(def.key)?.source ?? 'other')
export const groupOf = (source: MetricSource): MetricGroup =>
  source === 'web' ? 'web' : source === 'spotify' || source === 'podcast' ? 'audio' : source === 'shop' ? 'shop' : source === 'other' ? 'other' : 'social'
export const facetOf = (def: Pick<MetricDef, 'key'>): MetricFacet => {
  const e = entryOf(def.key)
  return (e && FACET[e.type]) ?? 'other'
}

/** Empty lists mean "all". Sources only narrow the groups they belong to. */
export interface MetricFilter {
  groups: MetricGroup[]
  sources: MetricSource[]
  facets: MetricFacet[]
}
export const NO_FILTER: MetricFilter = { groups: [], sources: [], facets: [] }
export const isFiltered = (f: MetricFilter) => f.groups.length + f.sources.length + f.facets.length > 0

export function matchesFilter(def: Pick<MetricDef, 'key'>, f: MetricFilter): boolean {
  const source = sourceOf(def)
  const group = groupOf(source)
  if (f.groups.length && !f.groups.includes(group)) return false
  // A source picked in a group narrows that group only: Instagram + Website shows both.
  const pickedHere = f.sources.filter((s) => groupOf(s) === group)
  if (pickedHere.length && !pickedHere.includes(source)) return false
  if (f.facets.length && !f.facets.includes(facetOf(def))) return false
  return true
}
