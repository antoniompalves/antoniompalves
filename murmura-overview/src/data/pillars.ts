import type { Pillar, Post, Tone, Workspace } from './types.ts'

/**
 * Content pillars: the few themes a brand's posts rotate through, so the
 * mix stays balanced (and the calendar can be read by theme, not only by
 * network). Shared by every brand, or a brand's own.
 *
 * Nothing here may import anything but types: the server loads this file.
 */

export const PILLAR_TONES: Tone[] = ['sea', 'lilac', 'butter', 'pine', 'coral', 'ink', 'plain']

/** The usual starting set, named in the workspace's language by the caller. */
export const STARTER_PILLARS = ['educate', 'inspire', 'behind', 'engage', 'promote', 'community', 'trend'] as const

/** The pillars a brand's posts can use: shared ones, then its own. */
export const pillarsFor = (ws: Pick<Workspace, 'pillars'>, brandId: string | null) => (ws.pillars ?? []).filter((p) => !p.brandId || p.brandId === brandId)

export const pillarOf = (ws: Pick<Workspace, 'pillars'>, post: Pick<Post, 'pillarId'>): Pillar | undefined => (post.pillarId ? (ws.pillars ?? []).find((p) => p.id === post.pillarId) : undefined)
