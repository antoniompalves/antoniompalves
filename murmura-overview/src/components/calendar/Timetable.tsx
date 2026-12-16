import { useState } from 'react'
import type { DragEvent } from 'react'
import { Check, Trash2 } from 'lucide-react'
import { Modal } from '../Modal'
import { useToast } from '../Toast'
import { Button, cn } from '../ui'
import { can } from '../../data/access'
import { DAY_HOURS, DAY_START, dayKey, statusGroup } from '../../data/calendar'
import { SESSION_KINDS, lay, moveSession } from '../../data/goals'
import { useWorkspace } from '../../data/store'
import type { Brand, Post, SessionKind, Workspace, WorkSession } from '../../data/types'
import { useI18n } from '../../i18n'
import { StatusDot } from './parts'

const ROW = 52
const MIME = 'text/kataru-session'
const KIND_TONE: Record<SessionKind, string> = {
  shoot: 'bg-coral text-on-coral',
  edit: 'bg-lilac text-on-lilac',
  write: 'bg-butter text-on-butter',
  plan: 'bg-sea text-on-sea',
  other: 'bg-pill text-on-pill',
}
const field = 'h-[44px] w-full min-w-0 rounded-[14px] border border-line-2 bg-glass-2 px-3 text-sm text-text outline-none focus-visible:border-text'
const caption = 'px-0.5 text-2xs font-semibold text-muted'

export const editsSessions = (ws: Workspace, me: string) => can(ws, me, 'post.create') || can(ws, me, 'calendar.edit')

const minutesOf = (iso: string) => {
  const d = new Date(iso)
  return d.getUTCHours() * 60 + d.getUTCMinutes()
}
const hhmm = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

type Block = { kind: 'session'; s: WorkSession } | { kind: 'post'; p: Post }

/**
 * Calendar → Timetable: the week by the hour, with the posts at their times and
 * the work sessions set aside to make them (shoot, edit, write…). An empty hour
 * starts a session; a session is dragged to another time or day.
 */
export function TimetableView({ days, posts, brands, now, onOpen }: { days: Date[]; posts: Post[]; brands: Map<string, Brand>; now: Date; onOpen: (id: string) => void }) {
  const { ws, undoable } = useWorkspace()
  const { t } = useI18n()
  const toast = useToast()
  const s = t.sessions
  const editable = editsSessions(ws, ws.currentUserId)
  const [editing, setEditing] = useState<WorkSession | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const today = dayKey(now)
  const first = dayKey(days[0]!)
  const last = dayKey(days[days.length - 1]!)
  const sessions = (ws.sessions ?? []).filter((x) => x.start.slice(0, 10) >= first && x.start.slice(0, 10) <= last && (!ws.brandScope || !x.brandId || x.brandId === ws.brandScope))

  const blank = (at: Date): WorkSession => ({
    id: `ws-${Date.now().toString(36)}`,
    brandId: ws.brandScope ?? null,
    kind: 'shoot',
    title: '',
    start: at.toISOString(),
    end: new Date(at.getTime() + 60 * 60_000).toISOString(),
    by: ws.currentUserId,
  })

  const drop = (e: DragEvent<HTMLDivElement>, day: Date) => {
    e.preventDefault()
    setOver(null)
    const id = e.dataTransfer.getData(MIME)
    const x = sessions.find((y) => y.id === id)
    if (!x) return
    const top = e.currentTarget.getBoundingClientRect().top
    const min = DAY_START * 60 + Math.max(0, Math.floor(((e.clientY - top) / ROW) * 2)) * 30
    const at = new Date(day.getTime() + Math.min(min, (DAY_START + DAY_HOURS) * 60 - 30) * 60_000)
    if (at.toISOString() === x.start) return
    const undo = undoable({ type: 'saveSession', session: moveSession(x, at) })
    toast({ text: s.moved(`${t.dates.relativeDay(at, now)} ${t.dates.time(at)}`), undo })
  }

  return (
    <div className="grid gap-2">
      {editable && <p className="text-2xs text-muted">{s.hint}</p>}
      <div className="max-h-[min(72vh,760px)] overflow-auto rounded-[18px] border border-line">
        <div className="grid min-w-[780px]" style={{ gridTemplateColumns: `52px repeat(${days.length}, minmax(0, 1fr))` }}>
          {/* header */}
          <div className="sticky top-0 z-[4] border-b border-line bg-solid" />
          {days.map((d) => (
            <div key={dayKey(d)} className={cn('sticky top-0 z-[4] border-b border-l border-line bg-solid px-2 py-2 text-center', dayKey(d) === today && 'text-coral')}>
              <b className="block text-2xs font-semibold uppercase tracking-[0.04em]">{t.dates.weekdayHead(d)}</b>
              <span className="text-sm font-bold">{d.getUTCDate()}</span>
            </div>
          ))}
          {/* hour gutter */}
          <div className="relative" style={{ height: DAY_HOURS * ROW }}>
            {Array.from({ length: DAY_HOURS }, (_, h) => (
              <span key={h} className="absolute right-2 -translate-y-1/2 text-[11px] font-semibold text-muted" style={{ top: h * ROW }}>
                {h > 0 && t.dates.hour(DAY_START + h)}
              </span>
            ))}
          </div>
          {days.map((d) => {
            const key = dayKey(d)
            const items: Block[] = [
              ...sessions.filter((x) => x.start.slice(0, 10) === key).map((x) => ({ kind: 'session' as const, s: x })),
              ...posts.filter((p) => p.scheduledAt.slice(0, 10) === key).map((p) => ({ kind: 'post' as const, p })),
            ]
            const range = (b: Block): [number, number] => {
              if (b.kind === 'post') {
                const m = minutesOf(b.p.scheduledAt)
                return [m, m + 30]
              }
              const a = minutesOf(b.s.start)
              return [a, Math.max(a + 15, a + (Date.parse(b.s.end) - Date.parse(b.s.start)) / 60_000)]
            }
            return (
              <div
                key={key}
                data-day={key}
                className={cn('relative border-l border-line', over === key && 'bg-well')}
                style={{ height: DAY_HOURS * ROW }}
                onDragOver={(e) => {
                  if (!e.dataTransfer.types.includes(MIME)) return
                  e.preventDefault()
                  setOver(key)
                }}
                onDragLeave={() => setOver((o) => (o === key ? null : o))}
                onDrop={(e) => drop(e, d)}
              >
                {Array.from({ length: DAY_HOURS }, (_, h) => {
                  const at = new Date(d.getTime() + (DAY_START + h) * 3_600_000)
                  return editable ? (
                    <button
                      key={h}
                      type="button"
                      aria-label={s.newAt(`${t.dates.weekdayTitle(d)} ${t.dates.hour(DAY_START + h)}`)}
                      onClick={() => setEditing(blank(at))}
                      className="absolute inset-x-0 cursor-pointer border-t border-line/60 hover:bg-well focus-visible:bg-well focus-visible:outline-none"
                      style={{ top: h * ROW, height: ROW }}
                    />
                  ) : (
                    <span key={h} aria-hidden className="absolute inset-x-0 border-t border-line/60" style={{ top: h * ROW, height: ROW }} />
                  )
                })}
                {lay(items, range).map(({ item, lane, lanes }) => {
                  const [a, b] = range(item)
                  const top = ((a - DAY_START * 60) / 60) * ROW
                  const height = Math.max(22, ((b - a) / 60) * ROW - 3)
                  const style = { top: Math.max(0, top) + 1, height, left: `calc(${(lane / lanes) * 100}% + 3px)`, width: `calc(${100 / lanes}% - 6px)` }
                  if (item.kind === 'post') {
                    const p = item.p
                    const brand = brands.get(p.brandId)
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onOpen(p.id)}
                        title={p.text}
                        className="absolute z-[2] flex cursor-pointer items-center gap-1.5 overflow-hidden rounded-[10px] border border-line-2 bg-solid px-2 text-left text-[11.5px] font-semibold shadow-sm"
                        style={style}
                      >
                        <StatusDot status={statusGroup(p.status)} />
                        <span className="shrink-0 text-muted">{t.dates.time(new Date(p.scheduledAt))}</span>
                        <span className="truncate">{brand?.name ?? ''}</span>
                      </button>
                    )
                  }
                  const x = item.s
                  const brand = x.brandId ? brands.get(x.brandId) : undefined
                  return (
                    <button
                      key={x.id}
                      type="button"
                      draggable={editable}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(MIME, x.id)
                        e.dataTransfer.effectAllowed = 'move'
                      }}
                      onClick={() => setEditing(x)}
                      className={cn('absolute z-[3] grid cursor-pointer content-start overflow-hidden rounded-[12px] px-2 py-1 text-left shadow-card', KIND_TONE[x.kind], x.done && 'opacity-60')}
                      style={style}
                    >
                      <span className="truncate text-[10.5px] font-bold uppercase tracking-[0.04em]">
                        {x.done && <Check size={11} aria-hidden className="mr-0.5 inline align-[-1px]" />}
                        {s.kinds[x.kind]} · {hhmm(a)}–{hhmm(Math.round(b))}
                      </span>
                      <span className={cn('truncate text-xs font-semibold', x.done && 'line-through')}>{x.title}</span>
                      {brand && height > 50 && <span className="truncate text-[11px] opacity-80">{brand.name}</span>}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
      {editing && <SessionDialog session={editing} isNew={!sessions.some((x) => x.id === editing.id)} editable={editable} onClose={() => setEditing(null)} />}
    </div>
  )
}

function SessionDialog({ session, isNew, editable, onClose }: { session: WorkSession; isNew: boolean; editable: boolean; onClose: () => void }) {
  const { ws, undoable } = useWorkspace()
  const { t } = useI18n()
  const toast = useToast()
  const s = t.sessions
  const [x, setX] = useState(session)
  const [day, setDay] = useState(session.start.slice(0, 10))
  const [from, setFrom] = useState(hhmm(minutesOf(session.start)))
  const [to, setTo] = useState(hhmm(minutesOf(session.end)))
  const [error, setError] = useState('')
  const set = (patch: Partial<WorkSession>) => (setX({ ...x, ...patch }), setError(''))
  const brands = ws.brands
  const nearPosts = ws.posts
    .filter((p) => (!x.brandId || p.brandId === x.brandId) && Math.abs(Date.parse(p.scheduledAt) - Date.parse(`${day}T12:00:00Z`)) < 21 * 86_400_000)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
    .slice(0, 60)

  const submit = () => {
    if (!editable) return onClose()
    if (!x.title.trim()) return setError(s.titlePh)
    const start = new Date(`${day}T${from}:00Z`)
    const end = new Date(`${day}T${to}:00Z`)
    if (!(end > start)) return setError(s.badTime)
    const clean: WorkSession = { ...x, title: x.title.trim().slice(0, 120), start: start.toISOString(), end: end.toISOString() }
    if (!clean.postId) delete clean.postId
    if (!clean.done) delete clean.done
    const undo = undoable({ type: 'saveSession', session: clean })
    toast({ text: s.saved, undo })
    onClose()
  }
  const remove = () => {
    const undo = undoable({ type: 'deleteSession', id: x.id })
    toast({ text: s.removed, icon: Trash2, undo })
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? s.newTitle : s.editTitle}
      onSubmit={submit}
      error={error}
      footer={
        <>
          {!isNew && editable && (
            <Button variant="ghost" icon={Trash2} onClick={remove} className="mr-auto">
              {s.remove}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {t.campaigns.cancel}
          </Button>
          {editable && <Button type="submit">{s.save}</Button>}
        </>
      }
    >
      <fieldset disabled={!editable} className="grid gap-3">
        <div role="radiogroup" aria-label={s.kind} className="flex flex-wrap gap-1.5">
          {SESSION_KINDS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={x.kind === k} onClick={() => set({ kind: k })} className={cn('h-9 cursor-pointer rounded-full px-3.5 text-xs font-semibold', x.kind === k ? KIND_TONE[k] : 'border border-line-2 bg-glass-2')}>
              {s.kinds[k]}
            </button>
          ))}
        </div>
        <label className="grid gap-1.5">
          <span className={caption}>{s.title}</span>
          <input value={x.title} onChange={(e) => set({ title: e.target.value })} placeholder={s.titlePh} className={field} />
        </label>
        <div className="grid grid-cols-3 gap-3 max-mobile:grid-cols-1">
          <label className="grid gap-1.5">
            <span className={caption}>{s.day}</span>
            <input type="date" value={day} onChange={(e) => (setDay(e.target.value), setError(''))} className={field} />
          </label>
          <label className="grid gap-1.5">
            <span className={caption}>{s.from}</span>
            <input type="time" step={900} value={from} onChange={(e) => (setFrom(e.target.value), setError(''))} className={field} />
          </label>
          <label className="grid gap-1.5">
            <span className={caption}>{s.to}</span>
            <input type="time" step={900} value={to} onChange={(e) => (setTo(e.target.value), setError(''))} className={field} />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3 max-mobile:grid-cols-1">
          <label className="grid gap-1.5">
            <span className={caption}>{s.brand}</span>
            <select value={x.brandId ?? ''} onChange={(e) => set({ brandId: e.target.value || null, postId: undefined })} className={field}>
              <option value="">{s.anyBrand}</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5">
            <span className={caption}>{s.post}</span>
            <select value={x.postId ?? ''} onChange={(e) => set({ postId: e.target.value || undefined })} className={field}>
              <option value="">{s.noPost}</option>
              {nearPosts.map((p) => (
                <option key={p.id} value={p.id}>
                  {`${p.scheduledAt.slice(5, 10).split('-').reverse().join('/')} · ${(p.text || '…').slice(0, 50)}`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={!!x.done} onChange={(e) => set({ done: e.target.checked })} className="size-4 accent-[var(--pine)]" />
          {s.done}
        </label>
      </fieldset>
    </Modal>
  )
}
