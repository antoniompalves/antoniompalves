import type { AccountRange, NetworkSeries, Range } from './analyticsData.ts'
import type { AnalyticsHistory, Channel, NetworkId } from './types.ts'

/**
 * The channels' real history, built from what Kataru has recorded (the
 * server's kt_stats): one follower count per profile per day, and each live
 * post's running numbers per day. Fills the same shape the demo's sample
 * history has, so the overview's audience growth, the analytics page and the
 * channels page draw real data.
 *
 * Nothing here may import anything but types: the server loads this file.
 */

export const HISTORY_DAYS = 180
const NETWORKS: NetworkId[] = ['instagram', 'facebook', 'tiktok', 'threads', 'pinterest', 'youtube', 'x', 'linkedin']
const RANGES: Range[] = [7, 30, 90]
const DAY = 86_400_000

/** A profile's follower count on a day ("YYYY-MM-DD"). */
export interface FollowerDay {
  channelId: string
  day: string
  followers: number
}

/** A live post's running totals on a day. */
export interface PostDay {
  postId: string
  brandId: string
  network: NetworkId
  day: string
  views?: number
  engagements?: number
  reach?: number
  shares?: number
  saves?: number
}

const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10)
/** The HISTORY_DAYS days ending `today`, oldest first. */
export const historyDays = (today: string) => Array.from({ length: HISTORY_DAYS }, (_, i) => dayOf(Date.parse(`${today}T00:00:00Z`) - (HISTORY_DAYS - 1 - i) * DAY))

/** min → 0, max → 1000; `points` evenly spaced samples (the last is today). */
function curve(values: number[], points: number) {
  const pick = values.length <= points ? values : Array.from({ length: points }, (_, i) => values[Math.round((i * (values.length - 1)) / (points - 1))]!)
  const lo = Math.min(...pick)
  const hi = Math.max(...pick)
  return pick.map((v) => (hi > lo ? Math.round(((v - lo) / (hi - lo)) * 1000) : 0))
}

/** A profile's count on each day: the last one recorded on or before it (undefined before the first). */
function carried(days: string[], rows: FollowerDay[]) {
  const sorted = [...rows].sort((a, b) => a.day.localeCompare(b.day))
  let i = 0
  let last: number | undefined
  return days.map((d) => {
    while (i < sorted.length && sorted[i]!.day <= d) last = sorted[i++]!.followers
    return last
  })
}

export function buildHistory(o: { channels: Channel[]; followers: FollowerDay[]; posts: PostDay[]; today: string; heat?: AnalyticsHistory['heat'] }): AnalyticsHistory {
  const days = historyDays(o.today)
  const index = new Map(days.map((d, i) => [d, i]))
  const zeros = () => days.map(() => 0)
  const series = Object.fromEntries(NETWORKS.map((n) => [n, { followers: zeros(), impressions: zeros(), engagements: zeros(), clicks: zeros() }])) as Record<NetworkId, NetworkSeries>
  const accounts: AnalyticsHistory['accounts'] = {}

  // Posts: each day's growth of its running totals, added to its network (and its brand's profile there).
  const perAccount = new Map<string, number[]>()
  const byPost = new Map<string, PostDay[]>()
  for (const r of o.posts) byPost.set(r.postId, [...(byPost.get(r.postId) ?? []), r])
  for (const rows of byPost.values()) {
    rows.sort((a, b) => a.day.localeCompare(b.day))
    let views = 0
    let eng = 0
    for (const r of rows) {
      const i = index.get(r.day)
      const dv = r.views !== undefined ? Math.max(0, r.views - views) : 0
      const de = r.engagements !== undefined ? Math.max(0, r.engagements - eng) : 0
      if (r.views !== undefined) views = r.views
      if (r.engagements !== undefined) eng = r.engagements
      if (i === undefined) continue
      series[r.network].impressions[i]! += dv
      series[r.network].engagements[i]! += de
      const key = `${r.brandId}|${r.network}`
      const arr = perAccount.get(key) ?? zeros()
      arr[i]! += dv
      perAccount.set(key, arr)
    }
  }

  // Followers: each profile's day-to-day change, added to its network.
  const counts = new Map<string, (number | undefined)[]>()
  for (const c of o.channels) {
    const v = carried(days, o.followers.filter((f) => f.channelId === c.id))
    counts.set(c.id, v)
    for (let i = 1; i < days.length; i++) if (v[i] !== undefined && v[i - 1] !== undefined) series[c.network].followers[i]! += v[i]! - v[i - 1]!
    const views = perAccount.get(`${c.brandId}|${c.network}`) ?? zeros()
    accounts[c.id] = Object.fromEntries(
      RANGES.map((r): [Range, AccountRange] => {
        const window = v.slice(-r)
        const known = window.filter((x): x is number => x !== undefined)
        const gained = known.length ? known[known.length - 1]! - known[0]! : 0
        return [r, { gained, impressions: views.slice(-r).reduce((s, x) => s + x, 0), trend: known.length ? curve(window.map((x) => x ?? known[0]!), r === 7 ? 7 : 24) : [] }]
      }),
    ) as Record<Range, AccountRange>
  }

  // A network's curve: its profiles' counts added up.
  const networkTrends = Object.fromEntries(
    NETWORKS.map((n) => {
      const mine = o.channels.filter((c) => c.network === n).map((c) => counts.get(c.id)!)
      const total = days.map((_, i) => mine.reduce((s, v) => s + (v[i] ?? 0), 0))
      return [n, Object.fromEntries(RANGES.map((r) => [r, mine.length ? curve(total.slice(-r), r === 7 ? 7 : 24) : []]))]
    }),
  ) as AnalyticsHistory['networkTrends']

  const heat = o.heat ?? (Object.fromEntries([...NETWORKS, 'all'].map((n) => [n, Array.from({ length: 7 * 24 }, () => 0)])) as AnalyticsHistory['heat'])
  return { series, accounts, networkTrends, heat }
}
