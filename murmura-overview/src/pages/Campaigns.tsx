import { useState } from 'react'
import { Copy, FileText, Kanban, PenLine, Plus, Trash2 } from 'lucide-react'
import { Modal } from '../components/Modal'
import { PageTitle } from '../components/PageHead'
import { useToast } from '../components/Toast'
import { BrandMark, Button, IconButton, NetStack, cn } from '../components/ui'
import { can } from '../data/access'
import { campaignState, postsOf } from '../data/campaigns'
import { brandsFor } from '../data/scope'
import { useWorkspace } from '../data/store'
import type { Campaign, NetworkId, PostStatus } from '../data/types'
import { useI18n } from '../i18n'

const field = 'h-[44px] w-full min-w-0 rounded-[14px] border border-line-2 bg-glass-2 px-3 text-sm text-text outline-none focus-visible:border-text'
const SEGMENT: Record<PostStatus, string> = { draft: 'bg-line-2', awaiting_approval: 'bg-butter', changes_requested: 'bg-coral', scheduled: 'bg-sea', published: 'bg-pine', failed: 'bg-coral' }

export const editsCampaigns = (ws: Parameters<typeof can>[0], me: string) => can(ws, me, 'calendar.edit') || can(ws, me, 'settings.manage')

/**
 * Campaigns (#/campaigns), not in the reference: a launch, a season or a
 * promotion — what it should achieve, for whom, when — with its posts'
 * progress (a stripe per post's stage), a brief for the team, and shortcuts
 * to its posts on the calendar and to a new post in it.
 */
export function Campaigns({ now }: { now: Date }) {
  const { t } = useI18n()
  const c = t.campaigns
  const { ws, undoable, dispatch } = useWorkspace()
  const toast = useToast()
  const editable = editsCampaigns(ws, ws.currentUserId)
  const [editing, setEditing] = useState<Campaign | 'new' | null>(null)
  const [brief, setBrief] = useState<Campaign | null>(null)
  const nowMs = now.getTime()
  const order = { active: 0, upcoming: 1, ended: 2 }
  const list = [...ws.campaigns].sort((a, b) => order[campaignState(a, nowMs).state] - order[campaignState(b, nowMs).state] || a.start.localeCompare(b.start))
  const day = (k: string) => t.dates.monthDay(new Date(`${k}T12:00:00Z`))

  return (
    <>
      <header className="mb-6 flex flex-wrap items-center gap-x-[clamp(28px,4vw,72px)] gap-y-[18px] max-mobile:mb-[18px]">
        <PageTitle lines={[c.title]} label={c.title} />
        <p className="text-xs text-muted">
          {c.count(list.length)} · {c.sub}
        </p>
        {editable && (
          <Button icon={Plus} onClick={() => setEditing('new')} className="ml-auto">
            {c.add}
          </Button>
        )}
      </header>
      {list.length === 0 ? (
        <div className="grid max-w-[620px] gap-1 rounded-card border border-dashed border-line-2 p-6">
          <b className="font-semibold">{c.empty}</b>
          <p className="text-xs text-muted">{c.emptySub}</p>
        </div>
      ) : (
        <ul className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr))]">
          {list.map((x) => {
            const brand = ws.brands.find((b) => b.id === x.brandId)
            const posts = postsOf(ws, x).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
            const done = posts.filter((p) => p.status === 'published').length
            const st = campaignState(x, nowMs)
            const nets = [...new Set(posts.flatMap((p) => p.networks))] as NetworkId[]
            return (
              <li key={x.id} className="grid content-start gap-3 rounded-card border border-rim bg-glass p-5 shadow-card">
                <header className="flex items-start gap-2">
                  <div className="grid min-w-0 flex-1 gap-1">
                    <h2 className="truncate text-base font-semibold">{x.name}</h2>
                    <p className="flex flex-wrap items-center gap-2 text-2xs text-muted">
                      <span className={cn('rounded-full px-2 py-px font-semibold', st.state === 'active' ? 'bg-[color-mix(in_srgb,var(--pine)_16%,transparent)] text-good' : st.state === 'upcoming' ? 'bg-[color-mix(in_srgb,var(--lilac)_18%,transparent)] text-text' : 'bg-well')}>{c.status[st.state]}</span>
                      {st.state === 'active' ? c.daysLeft(st.days) : st.state === 'upcoming' ? c.startsIn(st.days) : c.endedAgo}
                    </p>
                  </div>
                  {editable && <IconButton label={c.edit(x.name)} icon={PenLine} size="sm" onClick={() => setEditing(x)} />}
                </header>
                <dl className="grid grid-cols-[84px_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
                  <dt className="text-muted">{c.brand}</dt>
                  <dd className="flex min-w-0 items-center gap-1.5">
                    {brand && <BrandMark brand={brand} size="xs" />}
                    <span className="truncate">{brand?.name}</span>
                  </dd>
                  {x.goal && (
                    <>
                      <dt className="text-muted">{c.goal}</dt>
                      <dd>{x.goal}</dd>
                    </>
                  )}
                  {x.audience && (
                    <>
                      <dt className="text-muted">{c.audience}</dt>
                      <dd>{x.audience}</dd>
                    </>
                  )}
                  <dt className="text-muted">{c.window}</dt>
                  <dd className="tabular-nums">
                    {day(x.start)} → {day(x.end)}
                  </dd>
                </dl>
                <div className="grid gap-1.5">
                  <p className="flex justify-between text-2xs">
                    <b className="font-semibold">{c.progress}</b>
                    <span className="text-muted">{c.published(done, posts.length)}</span>
                  </p>
                  <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-well" aria-hidden>
                    {posts.map((p) => (
                      <i key={p.id} className={cn('h-full flex-1', SEGMENT[p.status])} title={t.status[p.status]} />
                    ))}
                  </div>
                </div>
                {nets.length > 0 && <NetStack networks={nets} />}
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="ghost" icon={Kanban} href={`#/calendar?campaign=${x.id}`}>
                    {c.posts}
                  </Button>
                  <Button size="sm" variant="ghost" icon={FileText} onClick={() => setBrief(x)}>
                    {c.briefBtn}
                  </Button>
                  {can(ws, ws.currentUserId, 'post.create') && (
                    <Button size="sm" variant="ghost" icon={Plus} href={`#/compose?campaign=${x.id}&at=${Math.max(Date.parse(`${x.start}T10:00:00Z`), nowMs + 3_600_000)}`}>
                      {c.post}
                    </Button>
                  )}
                  {editable && (
                    <span className="ml-auto">
                      <IconButton label={c.remove(x.name)} icon={Trash2} size="sm" onClick={() => toast({ text: c.removed, undo: undoable({ type: 'deleteCampaign', id: x.id }) })} />
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {editing && (
        <CampaignDialog
          campaign={editing === 'new' ? null : editing}
          onSave={(x) => (dispatch({ type: 'saveCampaign', campaign: x }), toast({ text: c.saved }))}
          onClose={() => setEditing(null)}
          today={now}
          brands={brandsFor(ws)}
        />
      )}
      {brief && <BriefDialog campaign={brief} onClose={() => setBrief(null)} />}
    </>
  )
}

function CampaignDialog({ campaign, today, brands, onSave, onClose }: { campaign: Campaign | null; today: Date; brands: { id: string; name: string }[]; onSave: (c: Campaign) => void; onClose: () => void }) {
  const { t } = useI18n()
  const c = t.campaigns
  const iso = (d: Date) => d.toISOString().slice(0, 10)
  const [x, setX] = useState<Campaign>(campaign ?? { id: `cp-${Date.now().toString(36)}`, brandId: brands[0]?.id ?? '', name: '', start: iso(today), end: iso(new Date(today.getTime() + 30 * 86_400_000)) })
  const [error, setError] = useState('')
  const set = (patch: Partial<Campaign>) => (setX({ ...x, ...patch }), setError(''))
  const submit = () => {
    if (!x.name.trim()) return setError(c.needName)
    if (x.end < x.start) return setError(c.badDates)
    const clean: Campaign = { ...x, name: x.name.trim().slice(0, 80) }
    for (const k of ['goal', 'audience', 'brief'] as const) {
      const v = clean[k]?.trim()
      if (v) clean[k] = v.slice(0, k === 'brief' ? 4000 : 200)
      else delete clean[k]
    }
    onSave(clean)
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={campaign ? c.edit(campaign.name) : c.add}
      onSubmit={submit}
      error={error}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {c.cancel}
          </Button>
          <Button type="submit">{c.save}</Button>
        </>
      }
    >
      <div className="grid gap-3 tablet:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="px-0.5 text-2xs font-semibold text-muted">{c.name}</span>
          <input value={x.name} onChange={(e) => set({ name: e.target.value })} className={field} />
        </label>
        <label className="grid gap-1.5">
          <span className="px-0.5 text-2xs font-semibold text-muted">{c.brand}</span>
          <select value={x.brandId} onChange={(e) => set({ brandId: e.target.value })} className={field}>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5">
          <span className="px-0.5 text-2xs font-semibold text-muted">{c.start}</span>
          <input type="date" value={x.start} onChange={(e) => set({ start: e.target.value })} className={field} />
        </label>
        <label className="grid gap-1.5">
          <span className="px-0.5 text-2xs font-semibold text-muted">{c.end}</span>
          <input type="date" value={x.end} onChange={(e) => set({ end: e.target.value })} className={field} />
        </label>
        <label className="grid gap-1.5">
          <span className="px-0.5 text-2xs font-semibold text-muted">{c.goal}</span>
          <input value={x.goal ?? ''} onChange={(e) => set({ goal: e.target.value })} className={field} />
        </label>
        <label className="grid gap-1.5">
          <span className="px-0.5 text-2xs font-semibold text-muted">{c.audience}</span>
          <input value={x.audience ?? ''} onChange={(e) => set({ audience: e.target.value })} className={field} />
        </label>
      </div>
      <label className="grid gap-1.5">
        <span className="px-0.5 text-2xs font-semibold text-muted">{c.brief}</span>
        <textarea rows={4} value={x.brief ?? ''} onChange={(e) => set({ brief: e.target.value })} className="w-full resize-y rounded-[14px] border border-line-2 bg-glass-2 px-3 py-2.5 text-sm text-text outline-none focus-visible:border-text" />
      </label>
    </Modal>
  )
}

/** The brief: goal, audience, window, the team's brief and the posts, ready to read or copy. */
function BriefDialog({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const { t } = useI18n()
  const c = t.campaigns
  const { ws } = useWorkspace()
  const toast = useToast()
  const brand = ws.brands.find((b) => b.id === campaign.brandId)
  const posts = postsOf(ws, campaign).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
  const day = (iso: string) => t.dates.monthDay(new Date(iso))
  const text = [
    `${campaign.name} — ${brand?.name ?? ''}`,
    campaign.goal && `${c.goal}: ${campaign.goal}`,
    campaign.audience && `${c.audience}: ${campaign.audience}`,
    `${c.window}: ${campaign.start} → ${campaign.end}`,
    campaign.brief && `\n${campaign.brief}`,
    `\n${c.briefPosts}:`,
    ...posts.map((p) => `- ${day(p.scheduledAt)} · ${p.networks.join('/')} · ${t.status[p.status]}${p.contentType ? ` · ${p.contentType}` : ''}: ${p.text.split('\n')[0]!.slice(0, 90)}`),
  ]
    .filter(Boolean)
    .join('\n')
  return (
    <Modal
      open
      onClose={onClose}
      title={c.briefTitle(campaign.name)}
      size="lg"
      footer={
        <>
          <Button variant="ghost" icon={Copy} onClick={() => void navigator.clipboard?.writeText(text).then(() => toast({ text: c.copied }), () => undefined)}>
            {c.copy}
          </Button>
          <Button onClick={onClose}>{c.close}</Button>
        </>
      }
    >
      <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-muted">{c.brand}</dt>
        <dd>{brand?.name}</dd>
        {campaign.goal && (
          <>
            <dt className="text-muted">{c.goal}</dt>
            <dd>{campaign.goal}</dd>
          </>
        )}
        {campaign.audience && (
          <>
            <dt className="text-muted">{c.audience}</dt>
            <dd>{campaign.audience}</dd>
          </>
        )}
        <dt className="text-muted">{c.window}</dt>
        <dd className="tabular-nums">
          {campaign.start} → {campaign.end}
        </dd>
      </dl>
      {campaign.brief && <p className="whitespace-pre-line rounded-[14px] bg-well p-3 text-sm">{campaign.brief}</p>}
      <h3 className="text-sm font-bold">{c.briefPosts}</h3>
      {posts.length === 0 ? (
        <p className="text-xs text-muted">{c.noPosts}</p>
      ) : (
        <ol className="grid gap-1.5 text-xs">
          {posts.map((p) => (
            <li key={p.id} className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-start gap-2 rounded-[12px] border border-line p-2">
              <span className="tabular-nums text-muted">{day(p.scheduledAt)}</span>
              <span className="line-clamp-2">{p.text}</span>
              <span className="whitespace-nowrap text-muted">{t.status[p.status]}</span>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  )
}
