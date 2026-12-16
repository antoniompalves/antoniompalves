import type { Campaign, Post, Workspace } from './types.ts'

const DAY = 86_400_000

/** A campaign's posts: those tagged with it, and the brand's untagged posts inside its window. */
export const postsOf = (ws: Pick<Workspace, 'posts'>, c: Campaign): Post[] =>
  ws.posts.filter((p) => p.campaignId === c.id || (!p.campaignId && p.brandId === c.brandId && p.scheduledAt.slice(0, 10) >= c.start && p.scheduledAt.slice(0, 10) <= c.end))

export function campaignState(c: Campaign, now: number): { state: 'active' | 'upcoming' | 'ended'; days: number } {
  const start = Date.parse(`${c.start}T00:00:00Z`)
  const end = Date.parse(`${c.end}T23:59:59Z`)
  if (now < start) return { state: 'upcoming', days: Math.ceil((start - now) / DAY) }
  if (now > end) return { state: 'ended', days: 0 }
  return { state: 'active', days: Math.max(0, Math.ceil((end - now) / DAY)) }
}
