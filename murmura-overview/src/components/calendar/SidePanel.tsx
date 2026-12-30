import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, GripVertical } from 'lucide-react'
import type { Brand, Post, TeamMember } from '../../data/types'
import {
  addMonths,
  dayKey,
  monthGrid,
  networkCounts,
  startOfMonth,
} from '../../data/calendar'
import { NETWORK_LABEL } from '../../data/selectors'
import { useI18n } from '../../i18n'
import { Badge, BrandMark, Card, IconButton, NetIcon, cn } from '../ui'
import { Modal } from '../Modal'
import type { DragApi } from './WeekView'

/* ───────────────────────── mini calendar ───────────────────────── */

interface MiniCalendarProps {
  anchor: Date
  now: Date
  /** Inclusive YYYY-MM-DD range currently shown by the main view. */
  range: [string, string] | null
  counts: Map<string, number>
  onPick: (day: Date) => void
}

/** "Jump to a date" (".cl-mini"): month grid with post-density dots and the visible range shaded. */
export function MiniCalendar({ anchor, now, range, counts, onPick }: MiniCalendarProps) {
  const { t } = useI18n()
  const [month, setMonth] = useState(() => startOfMonth(anchor))
  useEffect(() => setMonth(startOfMonth(anchor)), [anchor])
  const today = dayKey(now)

  return (
    <section aria-labelledby="cl-mini-t" className="relative min-w-0 rounded-card border border-rim bg-glass p-[18px] shadow-card max-desk:hidden">
      <h2 id="cl-mini-t" className="sr-only">
        {t.calendar.jumpToDate}
      </h2>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <b className="text-base font-bold tracking-[-0.01em]">{t.dates.monthYear(month)}</b>
        <span className="flex gap-1.5">
          <IconButton size="sm" label={t.calendar.previousMonth} icon={ChevronLeft} onClick={() => setMonth(addMonths(month, -1))} />
          <IconButton size="sm" label={t.calendar.nextMonth} icon={ChevronRight} onClick={() => setMonth(addMonths(month, 1))} />
        </span>
      </div>
      <div aria-hidden className="grid grid-cols-7">
        {t.dates.weekdayInitials.map((d, i) => (
          <span key={i} className="pb-1 text-center text-[12.5px] font-bold text-faint">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-[3px]">
        {monthGrid(month).map((d) => {
          const k = dayKey(d)
          const n = counts.get(k) ?? 0
          const inRange = range && k >= range[0] && k <= range[1]
          return (
            <button
              key={k}
              type="button"
              aria-label={t.calendar.dayPosts(t.dates.dayFull(d), n)}
              onClick={() => onPick(d)}
              className={cn(
                'group relative grid h-9 cursor-pointer place-items-center text-2xs font-semibold tabular-nums',
                d.getUTCMonth() !== month.getUTCMonth() && 'text-faint',
                inRange && 'bg-[color-mix(in_srgb,var(--sea)_13%,transparent)]',
                // Each shaded week reads as its own pill: round at range ends and at Mon/Sun.
                inRange && (k === range[0] || d.getUTCDay() === 1) && 'rounded-l-full',
                inRange && (k === range[1] || d.getUTCDay() === 0) && 'rounded-r-full',
              )}
            >
              <span className={cn('grid size-[30px] place-items-center rounded-full', k === today ? 'bg-pill text-on-pill' : 'group-hover:bg-well')}>
                {d.getUTCDate()}
              </span>
              {n > 0 && (
                <i
                  className="absolute inset-x-0 bottom-px mx-auto size-1 rounded-full bg-sea dark:bg-[#7ab8e8]"
                  style={{ opacity: 0.3 + Math.min(3, n) * 0.23 }}
                />
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}

/* ───────────────────────── unscheduled drafts ───────────────────────── */

interface DraftsCardProps {
  drafts: Post[]
  brands: Map<string, Brand>
  team: Map<string, TeamMember>
  drag: DragApi
  onOpen: (id: string) => void
}

/** How many drafts the card lists before "Show all". */
const DRAFTS_SHOWN = 4

export function DraftsCard({ drafts, brands, team, drag, onOpen }: DraftsCardProps) {
  const { t } = useI18n()
  const [all, setAll] = useState(false)
  const shown = all ? drafts : drafts.slice(0, DRAFTS_SHOWN)
  return (
    <Card
      title={t.calendar.unscheduledDrafts}
      sub={t.calendar.draftsHint}
      tools={<Badge tone="plain">{drafts.length}</Badge>}
      pad="p-[18px]"
    >
      {drafts.length === 0 ? (
        <p className="px-2 py-[18px] text-center text-xs text-muted">{t.calendar.noDrafts}</p>
      ) : (
        <>
        <ul className="grid gap-1.5">
          {shown.map((p) => {
            const when = new Date(p.scheduledAt)
            return (
              <li key={p.id}>
                <button
                  type="button"
                  data-drag-id={p.id}
                  aria-label={t.calendar.draftLabel(p.text)}
                  onPointerDown={(e) => drag.onPointerDown(e, p.id)}
                  onClick={() => !drag.wasDragged() && onOpen(p.id)}
                  className={cn(
                    'grid w-full cursor-grab touch-none select-none grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-2xl border-[1.5px] border-dashed border-line-2 bg-glass-2 py-[9px] pl-2.5 pr-2 text-left transition-colors hover:bg-glass-3 dark:hover:bg-white/11',
                    drag.dragId === p.id && 'opacity-28',
                  )}
                >
                  <BrandMark brand={brands.get(p.brandId)!} size="sm" />
                  <span className="min-w-0">
                    <b className="block truncate text-xs font-semibold max-mobile:text-sm">{draftTitle(p) || t.compose.untitled}</b>
                    <small className="mt-0.5 block truncate text-[12.5px] text-muted">
                      {t.calendar.pencilled(team.get(p.authorId)?.name.split(' ')[0] ?? '', t.dates.dayLong(when), <span data-time>{t.dates.time(when)}</span>)}
                    </small>
                  </span>
                  <span aria-hidden className="grid w-7 place-items-center text-faint">
                    <GripVertical size={18} />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        {drafts.length > DRAFTS_SHOWN && (
          <button type="button" onClick={() => setAll(!all)} className="mt-2 w-full cursor-pointer rounded-full py-1.5 text-xs font-semibold text-muted hover:bg-well hover:text-text">
            {all ? t.calendar.draftsFewer : t.calendar.draftsAll(drafts.length)}
          </button>
        )}
        </>
      )}
    </Card>
  )
}

/** A draft's first line: its text, else a network version's, the image text or the first slide. */
export const draftTitle = (p: Post) =>
  [p.text, ...Object.values(p.versions ?? {}), p.imageText, p.carousel?.slides[0]?.text]
    .find((x) => typeof x === 'string' && x.trim())
    ?.trim()
    .split('\n')[0] ?? ''

/* ───────────────────────── every draft ───────────────────────── */

/** Every draft, old ones too, to look through: search by text, filter by brand, open one. */
export function AllDraftsDialog({ drafts, brands, team, now, onOpen, onClose }: { drafts: Post[]; brands: Map<string, Brand>; team: Map<string, TeamMember>; now: Date; onOpen: (id: string) => void; onClose: () => void }) {
  const { t } = useI18n()
  const d = t.calendar.allDrafts
  const [q, setQ] = useState('')
  const [brandId, setBrandId] = useState('')
  const [when, setWhen] = useState<'all' | 'coming' | 'past'>('all')
  const stale = now.getTime() - 2 * 86_400_000
  const fold = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const words = fold(q).split(/\s+/).filter(Boolean)
  const textOf = (p: Post) => fold([p.text, ...Object.values(p.versions ?? {}), p.imageText ?? '', ...(p.carousel?.slides.map((x) => x.text) ?? []), p.brief ?? '', p.contentType ?? ''].join(' '))
  const list = [...drafts]
    .filter((p) => !brandId || p.brandId === brandId)
    .filter((p) => when === 'all' || (when === 'past') === Date.parse(p.scheduledAt) < stale)
    .filter((p) => !words.length || words.every((w) => textOf(p).includes(w)))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
  const field = 'h-10 rounded-xl border border-line bg-glass-2 px-3 text-sm outline-none focus:border-line-2'
  return (
    <Modal open onClose={onClose} title={d.title} sub={d.sub(drafts.length)} size="lg">
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2 max-mobile:grid-cols-1">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={d.search} aria-label={d.search} className={field} />
        <select value={brandId} onChange={(e) => setBrandId(e.target.value)} aria-label={d.brand} className={field}>
          <option value="">{d.allBrands}</option>
          {[...brands.values()].map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <select value={when} onChange={(e) => setWhen(e.target.value as 'all')} aria-label={d.when} className={field}>
          <option value="all">{d.whenAll}</option>
          <option value="coming">{d.whenComing}</option>
          <option value="past">{d.whenPast}</option>
        </select>
      </div>
      {list.length === 0 ? (
        <p className="px-2 py-6 text-center text-sm text-muted">{d.none}</p>
      ) : (
        <ul className="grid max-h-[min(60vh,560px)] gap-1.5 overflow-y-auto pr-1">
          {list.map((p) => {
            const at = new Date(p.scheduledAt)
            const past = at.getTime() < stale
            const brand = brands.get(p.brandId)
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => (onClose(), onOpen(p.id))}
                  className="grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-2xl border border-line bg-glass-2 py-2 pl-2.5 pr-3 text-left transition-colors hover:bg-glass-3"
                >
                  {brand && <BrandMark brand={brand} size="sm" />}
                  <span className="min-w-0">
                    <b className="block truncate text-sm font-semibold">{draftTitle(p) || t.compose.untitled}</b>
                    <small className="mt-0.5 block truncate text-xs text-muted">
                      {t.calendar.pencilled(team.get(p.authorId)?.name.split(' ')[0] ?? '', t.dates.dayLong(at), t.dates.time(at))}
                    </small>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {p.networks.slice(0, 3).map((n) => <NetIcon key={n} network={n} size="sm" />)}
                    {past && <Badge tone="plain">{d.pastBadge}</Badge>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Modal>
  )
}

/* ───────────────────────── this week by network ───────────────────────── */

export function NetworkCard({ posts, period }: { posts: Post[]; period: string }) {
  const { t } = useI18n()
  const rows = networkCounts(posts)
  const max = rows[0]?.count ?? 1
  return (
    <Card title={t.calendar.thisWeekByNetwork} sub={`${period} · ${t.common.post(posts.length)}`} pad="p-[18px]">
      {rows.length === 0 ? (
        <p className="px-1.5 py-3.5 text-center text-xs text-muted">{t.calendar.nothingThisWeek}</p>
      ) : (
        <ul className="grid gap-2.5">
          {rows.map(({ network, count }) => (
            <li key={network} className="grid grid-cols-[auto_84px_minmax(0,1fr)_26px] items-center gap-2.5 text-xs font-semibold max-mobile:text-sm">
              <NetIcon network={network} size="sm" />
              <span className="truncate">{NETWORK_LABEL[network]}</span>
              <span className="block h-2 overflow-hidden rounded-full bg-well">
                <span
                  className="block h-full origin-left rounded-full transition-transform duration-700 ease-soft"
                  style={{ background: `var(--n-${network})`, transform: `scaleX(${count / max})` }}
                />
              </span>
              <b className="text-right font-bold tabular-nums">{count}</b>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
