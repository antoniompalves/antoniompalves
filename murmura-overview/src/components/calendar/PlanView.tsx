import { ExternalLink, Plus } from 'lucide-react'
import { dayKey, postsByDay } from '../../data/calendar'
import { slidesOf } from '../../data/compose'
import { coverPhoto } from '../../data/assets'
import { NETWORK_LABEL } from '../../data/selectors'
import type { Brand, Post } from '../../data/types'
import { useWorkspace } from '../../data/store'
import { pillarOf } from '../../data/pillars'
import { PillarDot } from '../collab/Pillars'
import { useI18n } from '../../i18n'
import { BrandMark, NetStack, NoImage, PostStatusPill, cn } from '../ui'

interface PlanViewProps {
  days: Date[]
  posts: Post[]
  brands: Map<string, Brand>
  now: Date
  editable: (p: Post) => boolean
  onOpen: (id: string) => void
  onCreateAt: (when: Date) => void
}

const row = 'grid gap-0.5 border-t border-line px-2.5 py-1.5 text-xs'
const head = 'text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted'
const cell = 'min-w-0'

/**
 * The week as the team plans it on paper: a column a day, and for each post
 * its network, type, whether to promote it, the picture, the brief, the copy
 * and the call to action — a card per post, opened in the drawer on click.
 */
export function PlanView({ days, posts, brands, now, editable, onOpen, onCreateAt }: PlanViewProps) {
  const { t, locale } = useI18n()
  const p = t.calendar.plan
  const long = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })
  const { all, dispatch } = useWorkspace()
  const byDay = postsByDay(posts)
  const today = dayKey(now)
  const weekday = (d: Date) => long.format(d)
  return (
    <div className="overflow-x-auto pb-2">
      <ol className="grid min-w-[1260px] grid-cols-7 gap-3 max-[760px]:min-w-0 max-[760px]:grid-cols-1">
        {days.map((d) => {
          const list = (byDay.get(dayKey(d)) ?? []).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
          const isToday = dayKey(d) === today
          return (
            <li key={dayKey(d)} className="grid min-w-0 content-start gap-3">
              <header className={cn('grid justify-items-center rounded-[16px] border px-2 py-2.5 text-center', isToday ? 'border-transparent bg-pill text-on-pill' : 'border-line bg-glass-2')}>
                <b className="text-[12px] font-bold uppercase tracking-[0.16em]">{weekday(d)}</b>
                <span className="text-xs tabular-nums opacity-80">{String(d.getUTCDate()).padStart(2, '0')}</span>
              </header>
              {list.map((post, i) => {
                const brand = brands.get(post.brandId)
                const cover = coverPhoto(post, 480)
                return (
                  <article key={post.id} className="overflow-hidden rounded-[16px] border border-line bg-solid shadow-[0_1px_0_var(--line)]">
                    <header className="flex items-center gap-2 bg-well px-2.5 py-2">
                      <b className="text-[11px] font-bold uppercase tracking-[0.14em]">{p.post(i + 1)}</b>
                      <span className="ml-auto flex min-w-0 items-center gap-1.5 text-[11px] text-muted">
                        {brand && <BrandMark brand={brand} size="xs" />}
                        {t.dates.time(new Date(post.scheduledAt))}
                      </span>
                    </header>
                    <div className={row}>
                      <span className={head}>{p.network}</span>
                      <span className={cn(cell, 'flex min-w-0 items-center gap-1.5')} title={post.networks.map((n) => NETWORK_LABEL[n]).join(' / ')}>
                        <NetStack networks={post.networks} />
                        {post.networks.length <= 2 && <span className="truncate">{post.networks.map((n) => NETWORK_LABEL[n]).join('/')}</span>}
                      </span>
                    </div>
                    {pillarOf(all, post) && (
                      <div className={row}>
                        <span className={head}>{t.pillars.pillar}</span>
                        <span className={cn(cell, 'flex items-center gap-1.5')}>
                          <PillarDot pillar={pillarOf(all, post)!} />
                          {pillarOf(all, post)!.name}
                        </span>
                      </div>
                    )}
                    <div className={row}>
                      <span className={head}>{p.type}</span>
                      <span className={cell}>{post.contentType || (post.formats?.[post.networks[0]!] ? t.compose.formats.label[post.formats[post.networks[0]!]!] : null) || <span className="text-muted">{p.none}</span>}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-line px-2.5 py-1.5 text-xs">
                      <span className={head}>{p.promote}</span>
                      <label className="flex items-center">
                        <input
                          type="checkbox"
                          checked={!!post.promote}
                          disabled={!editable(post)}
                          aria-label={`${p.promote} · ${p.post(i + 1)}`}
                          onChange={(e) => {
                            const next: Post = { ...post, promote: e.target.checked }
                            if (!e.target.checked) delete next.promote
                            dispatch({ type: 'savePost', post: next })
                          }}
                          className="size-4 accent-[var(--text)]"
                        />
                      </label>
                    </div>
                    <button type="button" onClick={() => onOpen(post.id)} aria-label={p.open} className="relative block aspect-[4/5] w-full cursor-pointer border-t border-line bg-well">
                      {cover ? <img src={cover} alt="" className="absolute inset-0 size-full object-cover" /> : <span className="absolute inset-0"><NoImage brand={brand} /></span>}
                      <span className="absolute left-2 top-2 rounded-full bg-solid/90 px-1 shadow-sm backdrop-blur">
                        <PostStatusPill status={post.status} />
                      </span>
                    </button>
                    {post.carousel?.slides.length ? (
                      <div className={row}>
                        <span className={head}>{p.imageText(post.carousel.slides.length)}</span>
                        <ol className={cn(cell, 'grid gap-1.5 text-[12px] leading-[1.45]')}>
                          {post.carousel.slides.map((s, i) => (
                            <li key={i} className="grid gap-0.5">
                              <span className="line-clamp-3 whitespace-pre-line">
                                <b className="tabular-nums">{i + 1}.</b> {s.text || <span className="text-muted">{p.none}</span>}
                              </span>
                              {post.carousel!.perSlide && s.caption && <span className="line-clamp-2 whitespace-pre-line text-muted">{s.caption}</span>}
                            </li>
                          ))}
                        </ol>
                      </div>
                    ) : post.imageText ? (
                      <div className={row}>
                        <span className={head}>{p.imageText(slidesOf(post.imageText))}</span>
                        <span className={cn(cell, 'line-clamp-[6] whitespace-pre-line text-[12px] leading-[1.45]')}>{post.imageText}</span>
                      </div>
                    ) : null}
                    <div className={row}>
                      <span className={head}>{p.notes}</span>
                      <span className={cn(cell, 'whitespace-pre-line text-[12px] leading-[1.45]')}>{post.brief || <span className="text-muted">{p.none}</span>}</span>
                    </div>
                    <div className={row}>
                      <span className={head}>{p.copy}</span>
                      <button type="button" onClick={() => onOpen(post.id)} className={cn(cell, 'line-clamp-[8] cursor-pointer whitespace-pre-line text-left text-[12px] leading-[1.45]')}>
                        {post.text || <span className="text-muted">{p.none}</span>}
                      </button>
                    </div>
                    <div className={row}>
                      <span className={head}>{p.cta}</span>
                      <span className={cn(cell, 'truncate text-[12px]')}>
                        {post.link ? (
                          <a href={post.link} target="_blank" rel="noreferrer noopener" className="inline-flex min-w-0 max-w-full items-center gap-1 font-semibold hover:underline">
                            <ExternalLink size={13} aria-hidden className="shrink-0" />
                            <span className="truncate">{post.link.replace(/^https?:\/\/(www\.)?/, '')}</span>
                          </a>
                        ) : (
                          <span className="text-muted">{p.none}</span>
                        )}
                      </span>
                    </div>
                  </article>
                )
              })}
              <button
                type="button"
                onClick={() => onCreateAt(new Date(d.getTime() + 10 * 3_600_000))}
                className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[16px] border border-dashed border-line-2 px-2 text-2xs font-semibold text-muted hover:bg-well hover:text-text"
              >
                <Plus size={15} aria-hidden />
                {list.length ? p.add : `${p.empty} · ${p.add}`}
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
