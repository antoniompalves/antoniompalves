import { approveStep, canReview, sendBack, withdraw } from './approvals.ts'
import { can } from './access.ts'
import { needsApproval } from './permissions.ts'
import type { Notice, Post, Workspace } from './types.ts'
import { approvedNotices, changesNotices, clientNotices, submittedNotices } from './notices.ts'
import { firstStage, mayGoOut, needsClient } from './workflow.ts'

/**
 * The board (Calendar → Board): posts as cards in a column per stage, moved
 * by dragging. Each move is the same step the rest of the app takes (submit
 * for approval, approve, ask for changes, withdraw, mark published), so the
 * rules hold: a client's sign-off, who may approve, who may publish.
 */

export type BoardColumn = 'draft' | 'approval' | 'changes' | 'scheduled' | 'published'
export const BOARD_COLUMNS: BoardColumn[] = ['draft', 'approval', 'changes', 'scheduled', 'published']

export const columnOf = (p: Post): BoardColumn =>
  p.status === 'awaiting_approval' ? 'approval' : p.status === 'changes_requested' ? 'changes' : p.status === 'failed' ? 'scheduled' : (p.status as BoardColumn)

/** Published posts stay on the board for 30 days. */
export const onBoard = (p: Post, now: number) => p.status !== 'published' || now - Date.parse(p.scheduledAt) < 30 * 86_400_000

export type MoveRefusal = 'published' | 'needsApproval' | 'cantApprove' | 'cantPublish' | 'clientFirst' | 'same'

export type MovePlan = { post: Post; notices: Notice[] } | { mark: true } | { refuse: MoveRefusal }

/** What moving `p` into column `to` does, for `me` at `now`. */
export function planMove(ws: Workspace, p: Post, to: BoardColumn, me: string, now: number): MovePlan {
  const from = columnOf(p)
  if (from === to) return { refuse: 'same' }
  if (from === 'published') return { refuse: 'published' }
  const iso = new Date(now).toISOString()
  if (to === 'draft') return { post: withdraw(p, me, now, ''), notices: [] }
  if (to === 'approval') {
    const sent: Post = { ...p, status: 'awaiting_approval', stage: firstStage(ws, me, p.brandId), reviews: [...p.reviews, { by: me, at: iso, decision: 'submitted' }] }
    return { post: sent, notices: sent.stage === 'client' ? clientNotices(ws, me, sent, now) : submittedNotices(ws, me, sent, now) }
  }
  if (to === 'changes') {
    if (from !== 'approval' || !canReview(ws, me, p)) return { refuse: 'cantApprove' }
    const back = sendBack(p, me, '', now)
    return { post: back, notices: changesNotices(me, back, now) }
  }
  if (to === 'scheduled') {
    if (from === 'approval') {
      if (!canReview(ws, me, p)) return { refuse: 'cantApprove' }
      const step = approveStep(ws, p, me, now)
      return { post: step.post, notices: step.toClient ? clientNotices(ws, me, step.post, now) : approvedNotices(me, p, now) }
    }
    if (needsClient(ws, p.brandId)) return { refuse: 'clientFirst' }
    if (needsApproval(ws, me)) return { refuse: 'needsApproval' }
    const { stage: _s, ...rest } = p
    void _s
    return { post: { ...rest, status: 'scheduled' }, notices: [] }
  }
  // to === 'published'
  if (!can(ws, me, 'post.publish')) return { refuse: 'cantPublish' }
  if (!mayGoOut(ws, { ...p, status: 'published' })) return { refuse: 'clientFirst' }
  if (from !== 'scheduled') return { refuse: 'needsApproval' }
  return { mark: true }
}
