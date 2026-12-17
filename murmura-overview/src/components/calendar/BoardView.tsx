import { useState } from 'react'
import type { DragEvent } from 'react'
import { Lightbulb } from 'lucide-react'
import { BOARD_COLUMNS, columnOf, onBoard, planMove } from '../../data/board'
import type { BoardColumn } from '../../data/board'
import { coverPhoto } from '../../data/assets'
import { pillarOf } from '../../data/pillars'
import { isPlanner } from '../../data/planner'
import { useWorkspace } from '../../data/store'
import type { Brand, Post } from '../../data/types'
import { useI18n } from '../../i18n'
import { MarkPublishedDialog } from '../collab/Planner'
import { PillarDot } from '../collab/Pillars'
import { useToast } from '../Toast'
import { usePostActions } from '../usePostActions'
import { BrandMark, NetStack, Thumb, cn } from '../ui'

/**
 * Calendar → Board: a column per stage (and the ideas waiting to be drafted).
 * Dragging a card moves the post through the same steps as the rest of the
 * app; the card's menu does the same without a mouse.
 */
export function BoardView({ posts, brands, now, onOpen }: { posts: Post[]; brands: Map<string, Brand>; now: Date; onOpen: (id: string) => void }) {
  const { t } = useI18n()
  const k = t.calendar.board
  const { ws, all, dispatch } = useWorkspace()
  const toast = useToast()
  const [over, setOver] = useState<BoardColumn | null>(null)
  const [marking, setMarking] = useState<Post | null>(null)
  const { publish } = usePostActions(now, () => undefined)
  const nowMs = now.getTime()
  const shown = posts.filter((p) => onBoard(p, nowMs))
  const ideas = (ws.ideas ?? []).filter((i) => i.status !== 'declined' && !i.postId)

  const move = (p: Post, to: BoardColumn) => {
    const plan = planMove(all, p, to, ws.currentUserId, nowMs)
    if ('refuse' in plan) return plan.refuse !== 'same' && toast({ text: k.refuse[plan.refuse] ?? '' })
    if ('mark' in plan) return isPlanner(all) ? setMarking(p) : publish(p.id)
    dispatch({ type: 'savePost', post: plan.post })
    if (plan.notices.length) dispatch({ type: 'notify', notices: plan.notices })
    toast({ text: k.moved(k.columns[to]!) })
  }

  const drop = (to: BoardColumn) => (e: DragEvent) => {
    e.preventDefault()
    setOver(null)
    const p = shown.find((x) => x.id === e.dataTransfer.getData('text/kataru-post'))
    if (p) move(p, to)
  }

  return (
    <div className="overflow-x-auto pb-2">
      <p className="mb-2 text-2xs text-muted">{k.dragHint}</p>
      <ol className="grid min-w-[1180px] grid-cols-6 gap-3 max-[760px]:min-w-0 max-[760px]:grid-cols-1">
        <li className="grid min-w-0 content-start gap-2 rounded-[18px] bg-well p-2">
          <h3 className="flex items-center justify-between px-1 text-2xs font-bold uppercase tracking-[0.08em] text-muted">
            {k.columns.ideas}
            <span className="tabular-nums">{ideas.length}</span>
          </h3>
          {ideas.slice(0, 30).map((i) => (
            <article key={i.id} className="grid gap-1.5 rounded-[14px] border border-line bg-solid p-2.5">
              <b className="flex items-start gap-1.5 text-xs font-semibold">
                <Lightbulb size={14} aria-hidden className="mt-px shrink-0 text-muted" />
                {i.title}
              </b>
              <a href={`#/compose?idea=${i.id}`} className="justify-self-start text-2xs font-semibold text-good hover:underline">
                {k.fromIdea} →
              </a>
            </article>
          ))}
        </li>
        {BOARD_COLUMNS.map((col) => {
          const list = shown.filter((p) => columnOf(p) === col).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
          return (
            <li
              key={col}
              onDragOver={(e) => (e.preventDefault(), setOver(col))}
              onDragLeave={() => setOver((o) => (o === col ? null : o))}
              onDrop={drop(col)}
              aria-label={k.columns[col]}
              className={cn('grid min-w-0 content-start gap-2 rounded-[18px] p-2 transition-colors', over === col ? 'bg-[color-mix(in_srgb,var(--pine)_14%,var(--well))]' : 'bg-well')}
            >
              <h3 className="flex items-center justify-between px-1 text-2xs font-bold uppercase tracking-[0.08em] text-muted">
                {k.columns[col]}
                <span className="tabular-nums">{list.length}</span>
              </h3>
              {list.length === 0 && <p className="rounded-[14px] border border-dashed border-line-2 p-3 text-center text-2xs text-muted">{k.empty}</p>}
              {list.map((p) => {
                const brand = brands.get(p.brandId)
                const pillar = pillarOf(all, p)
                const when = new Date(p.scheduledAt)
                return (
                  <article
                    key={p.id}
                    draggable={col !== 'published'}
                    onDragStart={(e) => (e.dataTransfer.setData('text/kataru-post', p.id), (e.dataTransfer.effectAllowed = 'move'))}
                    className={cn('grid gap-1.5 rounded-[14px] border border-line bg-solid p-2.5', col !== 'published' && 'cursor-grab active:cursor-grabbing')}
                  >
                    <button type="button" onClick={() => onOpen(p.id)} className="flex min-w-0 cursor-pointer items-start gap-2 text-left">
                      <Thumb src={p.media.length ? coverPhoto(p, 120) : undefined} brand={brand} className="size-10 shrink-0 rounded-[10px]" />
                      <span className="line-clamp-3 min-w-0 text-xs font-semibold leading-[1.35]">{p.text || '—'}</span>
                    </button>
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11.5px] text-muted">
                      {brand && <BrandMark brand={brand} size="xs" />}
                      <NetStack networks={p.networks} />
                      {pillar && (
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <PillarDot pillar={pillar} />
                          <span className="truncate">{pillar.name}</span>
                        </span>
                      )}
                      {p.contentType && <span className="rounded-full bg-well px-1.5">{p.contentType}</span>}
                      <span className="ml-auto tabular-nums">{t.dates.monthDay(when)}</span>
                    </div>
                    {col !== 'published' && (
                      <label className="flex items-center gap-1.5 text-[11.5px] text-muted">
                        <span className="sr-only">{k.moveTo}</span>
                        <select
                          aria-label={`${k.moveTo} · ${p.text.slice(0, 30)}`}
                          value=""
                          onChange={(e) => e.target.value && move(p, e.target.value as BoardColumn)}
                          className="h-7 w-full cursor-pointer rounded-lg border border-line bg-glass-2 px-1.5 text-[11.5px] text-text"
                        >
                          <option value="">{k.moveTo}…</option>
                          {BOARD_COLUMNS.filter((c) => c !== col).map((c) => (
                            <option key={c} value={c}>
                              {k.columns[c]}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </article>
                )
              })}
            </li>
          )
        })}
      </ol>
      <MarkPublishedDialog post={marking} onClose={() => setMarking(null)} onDone={(id, url) => publish(id, url)} />
    </div>
  )
}
