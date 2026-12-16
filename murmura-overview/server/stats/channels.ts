import type { Channel } from '../../src/data/types.ts'
import type { Account, Connection } from '../providers/types.ts'
import { ReadError, getJson, num, q } from './read.ts'
import type { ReadContext } from './read.ts'

/**
 * A profile's follower count today, for the channels' real history
 * (data/history.ts): through the brand's connected account where there is
 * one (Instagram, Facebook Page, Threads, TikTok, YouTube), or YouTube's
 * public subscriber count with YOUTUBE_API_KEY. LinkedIn, X and Pinterest,
 * and every profile in planner mode but YouTube, are logged by hand.
 */

const THREADS = 'https://graph.threads.com/v1.0'
const TIKTOK = 'https://open.tiktokapis.com/v2'
const YOUTUBE = 'https://www.googleapis.com/youtube/v3'

const norm = (s: string | undefined) => (s ?? '').toLowerCase().replace(/^@/, '').replace(/[\s._-]/g, '')

/** The last part of a profile link: "facebook.com/emotygames" → "emotygames". */
export const slugOf = (url?: string) => url?.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop()

/** The connected account behind a profile: same network, and its handle or page name (or the link's last part) matches. */
export function accountFor(channel: Channel, connections: Connection[]): { connection: Connection; account: Account } | null {
  const wants = [norm(channel.handle), norm(slugOf(channel.url))].filter(Boolean)
  for (const connection of connections) {
    if (connection.status === 'expired') continue
    for (const account of connection.accounts)
      if (account.network === channel.network && (wants.includes(norm(account.handle)) || wants.includes(norm(account.name)) || wants.includes(norm(account.remoteId)))) return { connection, account }
  }
  return null
}

/** The YouTube channel a profile names: its UC… id from the link, or its @handle. */
function youtubeTarget(channel: Channel): Record<string, string> {
  const id = channel.url?.match(/youtube\.com\/channel\/(UC[\w-]{20,})/)?.[1]
  if (id) return { id }
  const handle = channel.url?.match(/youtube\.com\/(@[\w.-]+)/)?.[1] ?? (channel.handle.startsWith('@') ? channel.handle : `@${channel.handle.replace(/\s+/g, '')}`)
  return { forHandle: handle }
}

export async function readFollowers(channel: Channel, ctx: ReadContext): Promise<{ count: number; source: 'own' | 'public' } | null> {
  const graph = `https://graph.facebook.com/${ctx.metaVersion}`
  const own = accountFor(channel, ctx.connections)
  try {
    switch (channel.network) {
      case 'instagram': {
        if (!own?.account.token) return null
        const b = await getJson(ctx, `${graph}/${own.account.remoteId}?${q({ fields: 'followers_count', access_token: own.account.token })}`)
        return num(b.followers_count) === undefined ? null : { count: num(b.followers_count)!, source: 'own' }
      }
      case 'facebook': {
        if (!own?.account.token) return null
        // fan_count (Page likes) is being retired: followers first, on its own, so a refused field can't sink the read.
        let n: number | undefined
        try {
          n = num((await getJson(ctx, `${graph}/${own.account.remoteId}?${q({ fields: 'followers_count', access_token: own.account.token })}`)).followers_count)
        } catch (e) {
          if (!(e instanceof ReadError) || e.code === 'auth') throw e
        }
        if (n === undefined) n = num((await getJson(ctx, `${graph}/${own.account.remoteId}?${q({ fields: 'fan_count', access_token: own.account.token })}`)).fan_count)
        return n === undefined ? null : { count: n, source: 'own' }
      }
      case 'threads': {
        if (!own) return null
        const b = await getJson(ctx, `${THREADS}/${own.account.remoteId}/threads_insights?${q({ metric: 'followers_count', access_token: own.connection.tokens.accessToken })}`)
        const n = num(b.data?.[0]?.total_value?.value)
        return n === undefined ? null : { count: n, source: 'own' }
      }
      case 'tiktok': {
        if (!own) return null
        const b = await getJson(ctx, `${TIKTOK}/user/info/?${q({ fields: 'follower_count' })}`, { headers: { authorization: `Bearer ${own.connection.tokens.accessToken}` } })
        const n = num(b.data?.user?.follower_count)
        return n === undefined ? null : { count: n, source: 'own' }
      }
      case 'youtube': {
        let b: any
        if (own) b = await getJson(ctx, `${YOUTUBE}/channels?${q({ part: 'statistics', id: own.account.remoteId })}`, { headers: { authorization: `Bearer ${own.connection.tokens.accessToken}` } })
        else if (ctx.youtubeKey) b = await getJson(ctx, `${YOUTUBE}/channels?${q({ part: 'statistics', ...youtubeTarget(channel), key: ctx.youtubeKey })}`)
        else return null
        const s = b.items?.[0]?.statistics
        if (!s || s.hiddenSubscriberCount) return null
        return { count: Number(s.subscriberCount), source: own ? 'own' : 'public' }
      }
      default:
        return null
    }
  } catch (e) {
    if (e instanceof ReadError) {
      ctx.report?.(`${channel.network} ${channel.handle}: ${e.message}`)
      return null
    }
    throw e
  }
}
