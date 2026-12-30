import { useState } from 'react'
import { Plus, Recycle, Rows3, X } from 'lucide-react'
import { Modal } from '../Modal'
import { useToast } from '../Toast'
import { Button, IconButton, NetIcon, cn } from '../ui'
import { dayKey, fromKey } from '../../data/calendar'
import { FORMATS } from '../../data/formats'
import { pillarsFor } from '../../data/pillars'
import { NETWORK_LABEL } from '../../data/selectors'
import { useWorkspace } from '../../data/store'
import type { NetworkId, Post, PostFormat } from '../../data/types'
import { useI18n } from '../../i18n'

const field = 'h-[40px] w-full min-w-0 rounded-[12px] border border-line-2 bg-glass-2 px-2.5 text-sm text-text outline-none focus-visible:border-text'
const caption = 'px-0.5 text-2xs font-semibold text-muted'
const ALL_FORMATS: PostFormat[] = ['post', 'reel', 'story', 'short', 'video', 'photos', 'document']
const DAY = 86_400_000

/** Adds posts in one go, with one undo that takes them all out again. */
function useAddPosts() {
  const { ws, dispatch } = useWorkspace()
  const toast = useToast()
  return (posts: Post[], text: string) => {
    const at = new Date().toISOString()
    posts.forEach((post) => dispatch({ type: 'savePost', post, by: ws.currentUserId, at }))
    toast({ text, icon: Recycle, undo: () => posts.forEach((p) => dispatch({ type: 'delete', id: p.id })) })
  }
}

const draftBase = (id: string, brandId: string, me: string, at: number, now: Date): Post => ({
  id,
  brandId,
  authorId: me,
  text: '',
  media: [],
  networks: [],
  status: 'draft',
  scheduledAt: new Date(at).toISOString(),
  createdAt: now.toISOString(),
  reviews: [],
})

/**
 * Repurpose (post drawer): one post into the other networks and formats it
 * could also be — a matrix of the brand's networks by format; each tick is a
 * draft with the same copy and media, spread over the days ahead.
 */
export function RepurposeDialog({ post, now, onClose }: { post: Post; now: Date; onClose: () => void }) {
  const { ws } = useWorkspace()
  const { t } = useI18n()
  const r = t.repurpose
  const add = useAddPosts()
  const nets = [...new Set(ws.channels.filter((c) => c.brandId === post.brandId && c.status !== 'disconnected').map((c) => c.network))]
  const networks: NetworkId[] = nets.length ? nets : post.networks
  const formats = ALL_FORMATS.filter((f) => networks.some((n) => FORMATS[n].includes(f)))
  const original = (n: NetworkId, f: PostFormat) => post.networks.includes(n) && (post.formats?.[n] ?? FORMATS[n][0]) === f
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const tomorrow = dayKey(new Date(Math.max(now.getTime(), Date.parse(post.scheduledAt)) + DAY))
  const [first, setFirst] = useState(tomorrow)
  const [every, setEvery] = useState(1)
  const [error, setError] = useState('')
  const toggle = (k: string) => {
    setError('')
    setPicked((cur) => {
      const next = new Set(cur)
      if (next.has(k)) next.delete(k)
      else next.add(k)
      return next
    })
  }
  const hour = new Date(post.scheduledAt).getUTCHours() * 3_600_000 + new Date(post.scheduledAt).getUTCMinutes() * 60_000
  const submit = () => {
    if (!picked.size) return setError(r.pickOne)
    const stamp = Date.now().toString(36)
    const cells = [...picked].map((k) => k.split(':') as [NetworkId, PostFormat])
    const posts = cells.map(([n, f], i): Post => {
      const p: Post = {
        ...draftBase(`p${stamp}${i}`, post.brandId, ws.currentUserId, fromKey(first).getTime() + i * every * DAY + hour, now),
        text: post.versions?.[n] ?? post.text,
        media: [...post.media],
        networks: [n],
        repurposedFrom: post.id,
        contentType: t.compose.formats.label[f],
      }
      if (f !== FORMATS[n][0]) p.formats = { [n]: f }
      if (post.pillarId) p.pillarId = post.pillarId
      if (post.campaignId) p.campaignId = post.campaignId
      if (post.link) p.link = post.link
      if (post.brief) p.brief = post.brief
      if (post.imageText) p.imageText = post.imageText
      if (post.carousel) p.carousel = post.carousel
      if (post.titles?.[n]) p.titles = { [n]: post.titles[n] }
      if (post.alt) p.alt = { ...post.alt }
      return p
    })
    add(posts, r.made(posts.length))
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={r.title}
      sub={r.sub}
      onSubmit={submit}
      error={error}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t.campaigns.cancel}
          </Button>
          <Button type="submit">{r.create(picked.size)}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="overflow-x-auto rounded-[16px] border border-line">
          <table className="w-full min-w-[460px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="p-2" />
                {formats.map((f) => (
                  <th key={f} scope="col" className="p-2 text-2xs font-semibold text-muted">
                    {t.compose.formats.label[f]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {networks.map((n) => (
                <tr key={n} className="border-t border-line">
                  <th scope="row" className="p-2 text-left">
                    <span className="flex items-center gap-2 font-semibold">
                      <NetIcon network={n} size="sm" />
                      {NETWORK_LABEL[n]}
                    </span>
                  </th>
                  {formats.map((f) => {
                    const k = `${n}:${f}`
                    if (!FORMATS[n].includes(f)) return <td key={f} className="p-2 text-center text-muted">·</td>
                    if (original(n, f))
                      return (
                        <td key={f} className="p-2 text-center">
                          <span className="rounded-full bg-well px-2 py-0.5 text-[11px] font-semibold text-muted">{r.original}</span>
                        </td>
                      )
                    return (
                      <td key={f} className="p-2 text-center">
                        <input type="checkbox" aria-label={`${NETWORK_LABEL[n]} · ${t.compose.formats.label[f]}`} checked={picked.has(k)} onChange={() => toggle(k)} className="size-[18px] cursor-pointer accent-[var(--pine)]" />
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid grid-cols-2 gap-3 max-mobile:grid-cols-1">
          <label className="grid gap-1.5">
            <span className={caption}>{r.first}</span>
            <input type="date" value={first} onChange={(e) => setFirst(e.target.value || tomorrow)} className={field} />
          </label>
          <label className="grid gap-1.5">
            <span className={caption}>{r.spacing}</span>
            <select value={every} onChange={(e) => setEvery(Number(e.target.value))} className={field}>
              {[0, 1, 2, 3, 7].map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? r.sameDay : `${n} ${r.days(n)}`}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </Modal>
  )
}

interface Row {
  key: number
  day: string
  time: string
  brandId: string
  network: NetworkId | ''
  type: string
  pillarId: string
  text: string
}

/**
 * Batch (calendar): a sheet of rows — day, time, brand, network, type, pillar,
 * copy — that become drafts in one go, for planning a week or a month at once.
 */
export function BatchDialog({ now, onClose }: { now: Date; onClose: () => void }) {
  const { ws } = useWorkspace()
  const { t } = useI18n()
  const b = t.batch
  const add = useAddPosts()
  const brands = ws.brands
  const start = Date.parse(`${dayKey(now)}T00:00:00Z`) + DAY
  const row = (i: number, prev?: Row): Row => ({ key: Date.now() + i, day: dayKey(new Date(start + i * DAY)), time: prev?.time ?? '10:00', brandId: prev?.brandId ?? ws.brandScope ?? brands[0]?.id ?? '', network: prev?.network ?? '', type: '', pillarId: '', text: '' })
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: 5 }, (_, i) => row(i)))
  const [every, setEvery] = useState(1)
  const [error, setError] = useState('')
  const set = (key: number, patch: Partial<Row>) => (setRows((cur) => cur.map((x) => (x.key === key ? { ...x, ...patch } : x))), setError(''))
  const filled = rows.filter((x) => x.text.trim() || x.type.trim())
  const netsOf = (brandId: string) => [...new Set(ws.channels.filter((c) => c.brandId === brandId && c.status !== 'disconnected').map((c) => c.network))]
  const spread = () => {
    const base = Date.parse(`${rows[0]?.day ?? dayKey(new Date(start))}T00:00:00Z`)
    setRows((cur) => cur.map((x, i) => ({ ...x, day: dayKey(new Date(base + i * every * DAY)) })))
  }
  const submit = () => {
    if (!filled.length) return setError(b.empty)
    const stamp = Date.now().toString(36)
    const posts = filled.map((x, i): Post => {
      const at = Date.parse(`${x.day}T${x.time || '10:00'}:00Z`)
      const p: Post = { ...draftBase(`p${stamp}b${i}`, x.brandId, ws.currentUserId, Number.isFinite(at) ? at : start, now), text: x.text.trim(), networks: x.network ? [x.network] : netsOf(x.brandId) }
      if (x.type.trim()) p.contentType = x.type.trim().slice(0, 40)
      if (x.pillarId) p.pillarId = x.pillarId
      return p
    })
    add(posts, b.made(posts.length))
    onClose()
  }
  const types = t.compose.editor.contentTypes
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={b.title}
      sub={b.sub}
      onSubmit={submit}
      error={error}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t.campaigns.cancel}
          </Button>
          <Button type="submit">{b.create(filled.length)}</Button>
        </>
      }
    >
      <datalist id="batch-types">
        {types.map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
      <div className="grid gap-2.5">
        <ol className="grid gap-2.5">
          {rows.map((x, i) => (
            <li key={x.key} className="relative grid grid-cols-3 items-end gap-2 rounded-[16px] border border-line bg-glass-2 p-2.5 pr-12 max-mobile:grid-cols-2">
              <label className="grid gap-1">
                <span className={caption}>{b.date}</span>
                <input type="date" value={x.day} onChange={(e) => set(x.key, { day: e.target.value })} className={field} />
              </label>
              <label className="grid gap-1">
                <span className={caption}>{b.time}</span>
                <input type="time" value={x.time} onChange={(e) => set(x.key, { time: e.target.value })} className={field} />
              </label>
              <label className="grid gap-1">
                <span className={caption}>{b.brand}</span>
                <select value={x.brandId} onChange={(e) => set(x.key, { brandId: e.target.value, network: '', pillarId: '' })} className={field}>
                  {brands.map((br) => (
                    <option key={br.id} value={br.id}>
                      {br.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1">
                <span className={caption}>{b.network}</span>
                <select value={x.network} onChange={(e) => set(x.key, { network: e.target.value as NetworkId | '' })} className={field}>
                  <option value="">{b.allNetworks}</option>
                  {netsOf(x.brandId).map((n) => (
                    <option key={n} value={n}>
                      {NETWORK_LABEL[n]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1">
                <span className={caption}>{b.type}</span>
                <input list="batch-types" value={x.type} onChange={(e) => set(x.key, { type: e.target.value })} className={field} />
              </label>
              <label className="grid gap-1">
                <span className={caption}>{b.pillar}</span>
                <select value={x.pillarId} onChange={(e) => set(x.key, { pillarId: e.target.value })} className={field}>
                  <option value="">{b.noPillar}</option>
                  {pillarsFor(ws, x.brandId).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <span className="absolute right-2 top-2">
                <IconButton label={b.removeRow} icon={X} size="sm" onClick={() => setRows((cur) => (cur.length > 1 ? cur.filter((y) => y.key !== x.key) : cur))} />
              </span>
              <label className="col-span-full grid gap-1">
                <span className={cn(caption, 'sr-only')}>{b.text}</span>
                <input value={x.text} onChange={(e) => set(x.key, { text: e.target.value })} placeholder={`${i + 1}. ${b.text}`} className={field} />
              </label>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setRows((cur) => [...cur, row(cur.length, cur[cur.length - 1])])} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-line-2 bg-glass-2 px-3.5 text-xs font-semibold">
            <Plus size={16} aria-hidden />
            {b.addRow}
          </button>
          <span className="flex-1" />
          <select aria-label={b.spread} value={every} onChange={(e) => setEvery(Number(e.target.value))} className="h-10 rounded-full border border-line-2 bg-glass-2 px-3 text-xs font-semibold">
            {[1, 2, 3, 7].map((n) => (
              <option key={n} value={n}>
                {b.spreadEvery(n)}
              </option>
            ))}
          </select>
          <button type="button" onClick={spread} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-line-2 bg-glass-2 px-3.5 text-xs font-semibold">
            <Rows3 size={16} aria-hidden />
            {b.spread}
          </button>
        </div>
      </div>
    </Modal>
  )
}
