import type { Post, Workspace } from './types.ts'

const DAY = 86_400_000
/** How long a published post keeps a picture that was only for it (settings.postMediaDays; 0 keeps them). */
export const DEFAULT_POST_MEDIA_DAYS = 30
/** A picture taken off every post goes after this, so an undo still finds it. */
const ORPHAN_GRACE = DAY

/**
 * The library keeps what the team marks to keep. A picture uploaded onto an
 * everyday post is that post's alone (`postOnly`): it stays off the library,
 * and once the post has been out for `days` (or nothing uses the picture any
 * more) it is let go — taken off the post and its file removed — so the
 * install doesn't grow with every daily post. The post's text, date and
 * numbers stay.
 */
export function releasable(ws: Pick<Workspace, 'media' | 'posts'>, now: number, days: number = DEFAULT_POST_MEDIA_DAYS) {
  const seeds: string[] = []
  const posts = new Map<string, Post>()
  for (const m of ws.media) {
    if (!m.postOnly) continue
    const uses = ws.posts.filter((p) => p.media.includes(m.seed))
    if (!uses.length) {
      if (now - Date.parse(m.addedAt) > ORPHAN_GRACE) seeds.push(m.seed)
      continue
    }
    // Every post using it is out, and long enough ago.
    if (!days || !uses.every((p) => p.status === 'published' && now - Date.parse(p.scheduledAt) > days * DAY)) continue
    seeds.push(m.seed)
    for (const p of uses) {
      const cur = posts.get(p.id) ?? p
      posts.set(p.id, { ...cur, media: cur.media.filter((s) => s !== m.seed) })
    }
  }
  return { seeds, posts: [...posts.values()] }
}
