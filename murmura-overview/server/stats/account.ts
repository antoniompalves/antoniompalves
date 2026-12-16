import type { MetricType } from '../../src/data/metrics.ts'
import type { Channel } from '../../src/data/types.ts'
import { accountFor } from './channels.ts'
import { ReadError, getJson, num, q } from './read.ts'
import type { ReadContext } from './read.ts'

/**
 * A profile's whole month from Meta's account insights (docs/PLANNER.md):
 * everything the account did, stories and reels included, whether or not
 * the posts were logged in Kataru with their link.
 *
 * - Instagram (`/{ig-user}/insights`, metric_type=total_value): reach, views,
 *   total_interactions, accounts_engaged, likes, comments, shares, saves,
 *   reposts; follows_and_unfollows by follow_type; reach by follow_type for
 *   the share of reach beyond followers.
 * - Facebook Page (`/{page}/insights`, period=day): page_media_view,
 *   page_total_media_view_unique, page_post_engagements,
 *   page_daily_follows_unique, page_daily_unfollows_unique, summed by day.
 *
 * Metric names as of December 2026 (impressions and page_impressions are retired).
 * A metric Meta refuses is left out rather than failing the month.
 */

export type MonthNumbers = Partial<Record<MetricType, number>>

const DAY = 86_400_000
const IG_TOTALS: [string, MetricType][] = [
  ['reach', 'reach'],
  ['views', 'views'],
  ['total_interactions', 'interactions'],
  ['accounts_engaged', 'accountsEngaged'],
  ['likes', 'likes'],
  ['comments', 'comments'],
  ['shares', 'shares'],
  ['saves', 'saves'],
  ['reposts', 'reposts'],
]
const FB_DAILY: [string, MetricType][] = [
  ['page_media_view', 'views'],
  ['page_total_media_view_unique', 'reach'],
  ['page_post_engagements', 'interactions'],
  ['page_daily_follows_unique', 'follows'],
  ['page_daily_unfollows_unique', 'unfollows'],
]

/** [since, until) in seconds for a "YYYY-MM", cut at `now`, in pieces of at most 30 days (Instagram's limit). */
export function monthRanges(month: string, now: number): [number, number][] {
  const start = Date.parse(`${month}-01T00:00:00Z`)
  const [y, m] = month.split('-').map(Number) as [number, number]
  const end = Math.min(Date.UTC(y, m, 1), Math.floor(now / DAY) * DAY)
  const out: [number, number][] = []
  for (let a = start; a < end; a += 30 * DAY) out.push([a / 1000, Math.min(end, a + 30 * DAY) / 1000])
  return out
}

const add = (o: MonthNumbers, k: MetricType, v: number | undefined) => {
  if (v !== undefined) o[k] = (o[k] ?? 0) + v
}

/** total_value rows: { metric: value } and { metric: { dimension: value } }. */
function totals(body: any) {
  const value: Record<string, number | undefined> = {}
  const split: Record<string, Record<string, number>> = {}
  for (const row of body?.data ?? []) {
    value[row.name] = num(row.total_value?.value)
    for (const b of row.total_value?.breakdowns ?? [])
      for (const r of b.results ?? []) (split[row.name] ??= {})[String(r.dimension_values?.[0] ?? '').toUpperCase()] = num(r.value) ?? 0
  }
  return { value, split }
}

/** Batches Meta refused once: asked metric by metric from then on (fewer calls on every later month). */
const refused = new Set<string>()

/** One request for several metrics; if Meta refuses it, each metric on its own (a retired one only drops itself). */
async function each(ctx: ReadContext, names: string[], url: (metrics: string) => string): Promise<any[]> {
  const batch = names.join(',')
  try {
    if (refused.has(batch)) throw new ReadError('notFound', 'batch refused before')
    return [await getJson(ctx, url(batch))]
  } catch (e) {
    if (!(e instanceof ReadError) || e.code === 'auth' || names.length === 1) throw e
    refused.add(batch)
    const out: any[] = []
    for (const n of names)
      try {
        out.push(await getJson(ctx, url(n)))
      } catch (err) {
        if (!(err instanceof ReadError) || err.code === 'auth') throw err
        ctx.report?.(`${n}: ${err.message}`)
      }
    return out
  }
}

async function instagramMonth(ctx: ReadContext, id: string, token: string, month: string): Promise<MonthNumbers> {
  const graph = `https://graph.facebook.com/${ctx.metaVersion}`
  const out: MonthNumbers = {}
  let fol = 0
  let non = 0
  for (const [since, until] of monthRanges(month, ctx.now)) {
    const base = { metric_type: 'total_value', period: 'day', since: String(since), until: String(until), access_token: token }
    for (const body of await each(ctx, IG_TOTALS.map(([n]) => n), (metric) => `${graph}/${id}/insights?${q({ ...base, metric })}`)) {
      const t = totals(body)
      for (const [name, type] of IG_TOTALS) add(out, type, t.value[name])
    }
    // Under 100 followers Meta gives no follows, and reach by audience can be missing: skip those quietly.
    try {
      const t = totals(await getJson(ctx, `${graph}/${id}/insights?${q({ ...base, metric: 'follows_and_unfollows', breakdown: 'follow_type' })}`))
      add(out, 'follows', t.split.follows_and_unfollows?.FOLLOWER)
      add(out, 'unfollows', t.split.follows_and_unfollows?.NON_FOLLOWER)
    } catch (e) {
      if (!(e instanceof ReadError) || e.code === 'auth') throw e
    }
    try {
      const t = totals(await getJson(ctx, `${graph}/${id}/insights?${q({ ...base, metric: 'reach', breakdown: 'follow_type' })}`))
      fol += t.split.reach?.FOLLOWER ?? 0
      non += t.split.reach?.NON_FOLLOWER ?? 0
    } catch (e) {
      if (!(e instanceof ReadError) || e.code === 'auth') throw e
    }
  }
  if (fol + non > 0) out.nonFollowerReach = Math.round((non / (fol + non)) * 1000) / 10
  return out
}

async function facebookMonth(ctx: ReadContext, id: string, token: string, month: string): Promise<MonthNumbers> {
  const graph = `https://graph.facebook.com/${ctx.metaVersion}`
  const out: MonthNumbers = {}
  for (const [since, until] of monthRanges(month, ctx.now))
    for (const body of await each(ctx, FB_DAILY.map(([n]) => n), (metric) => `${graph}/${id}/insights?${q({ metric, period: 'day', since: String(since), until: String(until), access_token: token })}`))
      for (const row of body?.data ?? []) {
        const type = FB_DAILY.find(([n]) => n === row.name)?.[1]
        if (!type || row.period !== 'day') continue
        add(out, type, (row.values ?? []).reduce((s: number, v: { value?: unknown }) => s + (num(v.value) ?? 0), 0))
      }
  return out
}

/** The month's numbers for a profile read through Meta, or null when it isn't one (or nothing came back). */
export async function readAccountMonth(channel: Channel, month: string, ctx: ReadContext): Promise<MonthNumbers | null> {
  if (channel.network !== 'instagram' && channel.network !== 'facebook') return null
  const own = accountFor(channel, ctx.connections)
  if (!own?.account.token || own.connection.provider !== 'meta') return null
  try {
    const n = channel.network === 'instagram' ? await instagramMonth(ctx, own.account.remoteId, own.account.token, month) : await facebookMonth(ctx, own.account.remoteId, own.account.token, month)
    return Object.keys(n).length ? n : null
  } catch (e) {
    if (!(e instanceof ReadError)) throw e
    ctx.report?.(`${channel.network} ${channel.handle} ${month}: ${e.message}`)
    return null
  }
}
