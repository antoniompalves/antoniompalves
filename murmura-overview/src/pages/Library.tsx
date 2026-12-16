import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Copy, FileText, Hash, Image as ImageIcon, MessageSquareText, Pencil, Play, Plus, Search, Star, Trash2, Upload } from 'lucide-react'
import { Modal } from '../components/Modal'
import { SectionNav, SectionPage, sectionOf } from '../components/SectionNav'
import type { SectionItem } from '../components/SectionNav'
import { useToast } from '../components/Toast'
import { BrandMark, Button, IconButton, cn } from '../components/ui'
import { useLibraryUpload } from '../components/library/useUpload'
import { photo } from '../data/assets'
import { can } from '../data/permissions'
import { isPlanner } from '../data/planner'
import { useWorkspace } from '../data/store'
import type { Brand, HashtagSet, MediaAsset, SavedReply, Template, Workspace } from '../data/types'
import { useI18n } from '../i18n'

type Section = 'media' | 'templates' | 'hashtags' | 'replies'

const box = 'h-[44px] min-w-0 rounded-[14px] border border-line-2 bg-glass-2 text-sm text-text outline-none focus-visible:border-text'
const field = `${box} w-full px-3`
const area = 'min-h-[132px] w-full min-w-0 resize-y rounded-[14px] border border-line-2 bg-glass-2 px-3 py-2.5 text-sm leading-[1.5] text-text outline-none focus-visible:border-text'
const caption = 'grid gap-1.5 text-2xs font-semibold text-muted'
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** What the person may change here: files (writers too, as in the composer), the rest, and saved replies (whoever answers the inbox). */
export const libraryRights = (ws: Workspace, me: string) => ({
  media: can(ws, me, 'library.manage') || can(ws, me, 'post.create'),
  remove: can(ws, me, 'library.manage'),
  edit: can(ws, me, 'library.manage'),
  replies: can(ws, me, 'library.manage') || can(ws, me, 'inbox.reply'),
})

/**
 * Library (#/library): each brand's photos and videos, the caption templates
 * and hashtag sets the composer offers, and the inbox's saved replies (not in
 * planner mode, which has no inbox). The brand picked in the top bar narrows
 * everything here, as on the other pages.
 */
export function Library({ now, hash }: { now: Date; hash: string }) {
  const { t } = useI18n()
  const l = t.library
  const { ws } = useWorkspace()
  const planner = isPlanner(ws)
  const items: SectionItem<Section>[] = [
    { id: 'media', label: l.sections.media, icon: ImageIcon },
    { id: 'templates', label: l.sections.templates, icon: FileText },
    { id: 'hashtags', label: l.sections.hashtags, icon: Hash },
    ...(planner ? [] : [{ id: 'replies' as const, label: l.sections.replies, icon: MessageSquareText }]),
  ]
  const section = sectionOf(
    hash,
    items.map((i) => i.id),
    'media',
  )
  return (
    <SectionPage title={l.title} sub={l.sub} nav={<SectionNav label={l.title} base="#/library" items={items} current={section} />}>
      {section === 'media' && <Media now={now} />}
      {section === 'templates' && <Templates />}
      {section === 'hashtags' && <Hashtags />}
      {section === 'replies' && <Replies />}
    </SectionPage>
  )
}

/* ───────────── shared bits ───────────── */

function BrandFilter({ brands, value, onChange, all = true }: { brands: Brand[]; value: string; onChange: (v: string) => void; all?: boolean }) {
  const { t } = useI18n()
  if (brands.length < 2) return null
  return (
    <select aria-label={t.library.brand} value={value} onChange={(e) => onChange(e.target.value)} className={`${box} w-auto max-w-[240px] px-3`}>
      {all && <option value="all">{t.library.everyBrand}</option>}
      {brands.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name}
        </option>
      ))}
    </select>
  )
}

function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useI18n()
  return (
    <label className="relative min-w-[180px] flex-1">
      <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={t.library.search} aria-label={t.library.search} className={`${box} w-full pl-9 pr-3`} />
    </label>
  )
}

function Empty({ icon: Icon, title, text }: { icon: typeof ImageIcon; title: string; text: string }) {
  return (
    <div className="grid justify-items-start gap-1.5 rounded-card border border-dashed border-line-2 p-6">
      <Icon size={22} aria-hidden className="text-muted" />
      <b className="font-semibold">{title}</b>
      <p className="max-w-[520px] text-xs text-muted">{text}</p>
    </div>
  )
}

function Bar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>
}

const matches = (q: string, ...parts: string[]) => !q.trim() || parts.join(' ').toLowerCase().includes(q.trim().toLowerCase())
const firstBrand = (brands: Brand[]) => (brands.length === 1 ? brands[0].id : 'all')

/* ───────────── media ───────────── */

function Media({ now }: { now: Date }) {
  const { t } = useI18n()
  const l = t.library
  const m = l.media
  const { ws, all, dispatch, undoable } = useWorkspace()
  const toast = useToast()
  const rights = libraryRights(all, ws.currentUserId)
  const [brand, setBrand] = useState(firstBrand(ws.brands))
  const [q, setQ] = useState('')
  const [starred, setStarred] = useState(false)
  const [editing, setEditing] = useState<MediaAsset | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const { upload, uploading } = useLibraryUpload()
  const shownBrand = ws.brands.some((b) => b.id === brand) ? brand : firstBrand(ws.brands)
  const list = ws.media
    .filter((a) => !a.postOnly && (shownBrand === 'all' || a.brandId === shownBrand) && (!starred || a.starred) && matches(q, a.title, ...a.tags))
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
  const uses = (seed: string) => ws.posts.filter((p) => p.media.includes(seed)).length

  const remove = (a: MediaAsset) => {
    const undo = undoable({ type: 'deleteMedia', seed: a.seed })
    setEditing(null)
    toast({ text: l.removed(a.title), icon: Trash2, undo })
  }

  return (
    <>
      <Bar>
        <BrandFilter brands={ws.brands} value={shownBrand} onChange={setBrand} />
        <SearchBox value={q} onChange={setQ} />
        <button
          type="button"
          aria-pressed={starred}
          onClick={() => setStarred((v) => !v)}
          className={cn('inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-semibold', starred ? 'border-transparent bg-pill text-on-pill' : 'border-line-2 bg-glass')}
        >
          <Star size={15} aria-hidden className={starred ? 'fill-current' : undefined} />
          {m.starred}
        </button>
        {rights.media && (
          <>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              multiple
              hidden
              aria-label={t.data.upload.label}
              onChange={async (e) => {
                const files = [...(e.target.files ?? [])]
                e.target.value = ''
                if (files.length && shownBrand !== 'all') await upload(files, shownBrand, now, { keep: true })
              }}
            />
            <Button icon={Upload} disabled={uploading || shownBrand === 'all'} title={shownBrand === 'all' ? m.pickBrand : undefined} onClick={() => fileRef.current?.click()} className="ml-auto">
              {uploading ? t.data.upload.working : m.upload}
            </Button>
          </>
        )}
      </Bar>
      {rights.media && shownBrand === 'all' && ws.brands.length > 1 && <p className="text-2xs text-muted">{m.pickBrand}</p>}
      <p className="text-2xs text-muted">{m.count(list.length)}</p>
      {ws.media.filter((a) => !a.postOnly).length === 0 ? (
        <Empty icon={ImageIcon} title={m.empty} text={m.emptyText} />
      ) : list.length === 0 ? (
        <p className="text-sm text-muted">{m.noMatch}</p>
      ) : (
        <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,180px),1fr))]">
          {list.map((a) => {
            const b = ws.brands.find((x) => x.id === a.brandId)
            return (
              <li key={a.seed} className="group relative grid content-start gap-2 rounded-[20px] border border-rim bg-glass p-2 shadow-card">
                <button type="button" onClick={() => setEditing(a)} aria-label={l.edit(a.title)} className="relative aspect-square cursor-pointer overflow-hidden rounded-[14px] bg-well outline-none focus-visible:outline-2 focus-visible:outline-text">
                  <img src={photo(a.seed, 360)} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                  {a.kind && a.kind !== 'image' && (
                    <span className="absolute bottom-2 right-2 inline-flex h-6 items-center gap-1 rounded-full bg-[#16191d]/72 px-2 text-[11px] font-bold text-[#f6f7f5]">
                      {a.kind === 'video' ? <Play size={10} aria-hidden className="fill-current" /> : <FileText size={11} aria-hidden />}
                      {a.kind === 'video' ? m.video : m.document}
                    </span>
                  )}
                </button>
                <div className="flex min-w-0 items-center gap-1.5 px-1">
                  {b && shownBrand === 'all' && <BrandMark brand={b} size="xs" />}
                  <b className="min-w-0 flex-1 truncate text-xs font-semibold" title={a.title}>
                    {a.title}
                  </b>
                  {rights.media && (
                    <button
                      type="button"
                      aria-pressed={!!a.starred}
                      aria-label={a.starred ? m.unstar(a.title) : m.star(a.title)}
                      onClick={() => dispatch({ type: 'saveMedia', asset: { ...a, starred: !a.starred } })}
                      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-well"
                    >
                      <Star size={16} aria-hidden className={a.starred ? 'fill-butter text-butter' : 'text-muted'} />
                    </button>
                  )}
                </div>
                <small className="truncate px-1 pb-1 text-[12px] text-muted">{a.tags.length ? a.tags.map((x) => `#${x}`).join(' ') : m.inUse(uses(a.seed))}</small>
              </li>
            )
          })}
        </ul>
      )}
      {editing && (
        <MediaDialog
          asset={editing}
          uses={uses(editing.seed)}
          canEdit={rights.media}
          canRemove={rights.remove}
          onClose={() => setEditing(null)}
          onRemove={() => remove(editing)}
          onSave={(next) => {
            dispatch({ type: 'saveMedia', asset: next })
            setEditing(null)
            toast({ text: l.saved, icon: ImageIcon })
          }}
        />
      )}
    </>
  )
}

function MediaDialog({ asset, uses, canEdit, canRemove, onClose, onSave, onRemove }: { asset: MediaAsset; uses: number; canEdit: boolean; canRemove: boolean; onClose: () => void; onSave: (a: MediaAsset) => void; onRemove: () => void }) {
  const { t } = useI18n()
  const l = t.library
  const m = l.media
  const { ws } = useWorkspace()
  const [title, setTitle] = useState(asset.title)
  const [tags, setTags] = useState(asset.tags.join(', '))
  const who = ws.team.find((x) => x.id === asset.addedBy)?.name ?? '—'
  return (
    <Modal
      open
      onClose={onClose}
      title={asset.title}
      sub={m.by(who, t.dates.monthDay(new Date(asset.addedAt)))}
      onSubmit={canEdit ? () => title.trim() && onSave({ ...asset, title: title.trim(), tags: tags.split(',').map((x) => x.trim().replace(/^#/, '')).filter(Boolean) }) : undefined}
      footer={
        <>
          {canRemove && (
            <Button variant="ghost" icon={Trash2} onClick={onRemove} className="mr-auto">
              {l.remove}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {l.cancel}
          </Button>
          {canEdit && (
            <Button type="submit" disabled={!title.trim()}>
              {l.save}
            </Button>
          )}
        </>
      }
    >
      <img src={photo(asset.seed, 720)} alt="" className="max-h-[320px] w-full rounded-[16px] bg-well object-contain" />
      <p className="text-2xs text-muted">
        {m.size(asset.width, asset.height, asset.bytes ? t.data.bytes(asset.bytes) : '')} · {m.inUse(uses)}
      </p>
      {canEdit && (
        <>
          <label className={caption}>
            {m.name}
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={field} maxLength={80} />
          </label>
          <label className={caption}>
            {m.tags}
            <input value={tags} onChange={(e) => setTags(e.target.value)} className={field} placeholder={m.tagsHint} />
          </label>
        </>
      )}
      {canRemove && uses > 0 && <p className="text-2xs text-muted">{m.keeps}</p>}
    </Modal>
  )
}

/* ───────────── templates ───────────── */

function Templates() {
  const { t } = useI18n()
  const l = t.library
  const x = l.templates
  const { ws, all, dispatch, undoable } = useWorkspace()
  const toast = useToast()
  const editable = libraryRights(all, ws.currentUserId).edit
  const [brand, setBrand] = useState(firstBrand(ws.brands))
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Template | 'new' | null>(null)
  const shownBrand = ws.brands.some((b) => b.id === brand) ? brand : firstBrand(ws.brands)
  const list = ws.templates.filter((tpl) => (shownBrand === 'all' || tpl.brandId === null || tpl.brandId === shownBrand) && matches(q, tpl.name, tpl.text))
  return (
    <>
      <Bar>
        <BrandFilter brands={ws.brands} value={shownBrand} onChange={setBrand} />
        <SearchBox value={q} onChange={setQ} />
        {editable && (
          <Button icon={Plus} onClick={() => setEditing('new')} className="ml-auto">
            {x.add}
          </Button>
        )}
      </Bar>
      {!editable && <p className="text-2xs text-muted">{l.readOnly}</p>}
      {ws.templates.length === 0 ? (
        <Empty icon={FileText} title={x.empty} text={x.emptyText} />
      ) : (
        <>
          <p className="text-2xs text-muted">{x.count(list.length)}</p>
          <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]">
            {list.map((tpl) => (
              <ItemCard
                key={tpl.id}
                title={tpl.name}
                brand={ws.brands.find((b) => b.id === tpl.brandId)}
                everyBrand={tpl.brandId === null}
                onEdit={editable ? () => setEditing(tpl) : undefined}
                onRemove={editable ? () => toast({ text: l.removed(tpl.name), icon: Trash2, undo: undoable({ type: 'deleteTemplate', id: tpl.id }) }) : undefined}
              >
                <p className="line-clamp-5 whitespace-pre-line text-xs leading-[1.5]">{tpl.text}</p>
              </ItemCard>
            ))}
          </ul>
        </>
      )}
      {editing && (
        <TextItemDialog
          title={editing === 'new' ? x.add : l.edit(editing.name)}
          nameLabel={x.name}
          textLabel={x.text}
          textHint={x.textHint}
          name={editing === 'new' ? '' : editing.name}
          text={editing === 'new' ? '' : editing.text}
          brandId={editing === 'new' ? (shownBrand === 'all' ? null : shownBrand) : editing.brandId}
          brands={ws.brands}
          brandLabel={x.forBrand}
          allowEveryBrand
          onClose={() => setEditing(null)}
          onSave={(name, text, brandId) => {
            dispatch({ type: 'saveTemplate', template: { id: editing === 'new' ? newId('tpl') : editing.id, brandId, name, text } })
            toast({ text: editing === 'new' ? x.added(name) : l.saved, icon: FileText })
            setEditing(null)
          }}
        />
      )}
    </>
  )
}

/* ───────────── hashtag sets ───────────── */

const parseTags = (s: string) => [...new Set(s.split(/[\s,]+/).map((x) => x.replace(/^#+/, '').trim()).filter(Boolean))]

function Hashtags() {
  const { t } = useI18n()
  const l = t.library
  const h = l.hashtags
  const { ws, all, dispatch, undoable } = useWorkspace()
  const toast = useToast()
  const editable = libraryRights(all, ws.currentUserId).edit
  const [brand, setBrand] = useState(firstBrand(ws.brands))
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<HashtagSet | 'new' | null>(null)
  const shownBrand = ws.brands.some((b) => b.id === brand) ? brand : firstBrand(ws.brands)
  const list = ws.hashtagSets.filter((s) => (shownBrand === 'all' || s.brandId === shownBrand) && matches(q, s.name, ...s.tags))
  const copy = (s: HashtagSet) => {
    void navigator.clipboard?.writeText(s.tags.map((x) => `#${x}`).join(' ')).catch(() => undefined)
    toast({ text: h.copied, icon: Copy })
  }
  return (
    <>
      <Bar>
        <BrandFilter brands={ws.brands} value={shownBrand} onChange={setBrand} />
        <SearchBox value={q} onChange={setQ} />
        {editable && (
          <Button icon={Plus} onClick={() => setEditing('new')} className="ml-auto">
            {h.add}
          </Button>
        )}
      </Bar>
      {!editable && <p className="text-2xs text-muted">{l.readOnly}</p>}
      {ws.hashtagSets.length === 0 ? (
        <Empty icon={Hash} title={h.empty} text={h.emptyText} />
      ) : (
        <>
          <p className="text-2xs text-muted">{h.count(list.length)}</p>
          <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]">
            {list.map((s) => (
              <ItemCard
                key={s.id}
                title={s.name}
                meta={h.tagCount(s.tags.length)}
                brand={ws.brands.find((b) => b.id === s.brandId)}
                onCopy={() => copy(s)}
                onEdit={editable ? () => setEditing(s) : undefined}
                onRemove={editable ? () => toast({ text: l.removed(s.name), icon: Trash2, undo: undoable({ type: 'deleteHashtagSet', id: s.id }) }) : undefined}
              >
                <p className="flex flex-wrap gap-1.5">
                  {s.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-well px-2.5 py-1 text-[12.5px] font-medium">
                      #{tag}
                    </span>
                  ))}
                </p>
              </ItemCard>
            ))}
          </ul>
        </>
      )}
      {editing && (
        <TextItemDialog
          title={editing === 'new' ? h.add : l.edit(editing.name)}
          nameLabel={h.name}
          textLabel={h.tags}
          textHint={h.tagsHint}
          name={editing === 'new' ? '' : editing.name}
          text={editing === 'new' ? '' : editing.tags.map((x) => `#${x}`).join(' ')}
          brandId={editing === 'new' ? (shownBrand === 'all' ? (ws.brands[0]?.id ?? null) : shownBrand) : editing.brandId}
          brands={ws.brands}
          brandLabel={l.brand}
          onClose={() => setEditing(null)}
          onSave={(name, text, brandId) => {
            const tags = parseTags(text)
            if (!brandId || !tags.length) return
            dispatch({ type: 'saveHashtagSet', set: { id: editing === 'new' ? newId('hs') : editing.id, brandId, name, tags } })
            toast({ text: editing === 'new' ? h.added(name) : l.saved, icon: Hash })
            setEditing(null)
          }}
        />
      )}
    </>
  )
}

/* ───────────── saved replies ───────────── */

function Replies() {
  const { t } = useI18n()
  const l = t.library
  const r = l.replies
  const { ws, all, dispatch, undoable } = useWorkspace()
  const toast = useToast()
  const editable = libraryRights(all, ws.currentUserId).replies
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<SavedReply | 'new' | null>(null)
  const list = ws.savedReplies.filter((x) => matches(q, x.title, x.text))
  return (
    <>
      <Bar>
        <SearchBox value={q} onChange={setQ} />
        {editable && (
          <Button icon={Plus} onClick={() => setEditing('new')} className="ml-auto">
            {r.add}
          </Button>
        )}
      </Bar>
      {!editable && <p className="text-2xs text-muted">{l.readOnly}</p>}
      {ws.savedReplies.length === 0 ? (
        <Empty icon={MessageSquareText} title={r.empty} text={r.emptyText} />
      ) : (
        <>
          <p className="text-2xs text-muted">{r.count(list.length)}</p>
          <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]">
            {list.map((x) => (
              <ItemCard
                key={x.id}
                title={x.title}
                onEdit={editable ? () => setEditing(x) : undefined}
                onRemove={editable ? () => toast({ text: l.removed(x.title), icon: Trash2, undo: undoable({ type: 'deleteReply', id: x.id }) }) : undefined}
              >
                <p className="line-clamp-5 whitespace-pre-line text-xs leading-[1.5]">{x.text}</p>
              </ItemCard>
            ))}
          </ul>
        </>
      )}
      {editing && (
        <TextItemDialog
          title={editing === 'new' ? r.add : l.edit(editing.title)}
          nameLabel={r.title}
          textLabel={r.text}
          name={editing === 'new' ? '' : editing.title}
          text={editing === 'new' ? '' : editing.text}
          onClose={() => setEditing(null)}
          onSave={(title, text) => {
            dispatch({ type: 'saveReply', reply: { id: editing === 'new' ? newId('sr') : editing.id, title, text } })
            toast({ text: editing === 'new' ? r.added(title) : l.saved, icon: MessageSquareText })
            setEditing(null)
          }}
        />
      )}
    </>
  )
}

/* ───────────── cards and the form ───────────── */

function ItemCard(p: { title: string; meta?: string; brand?: Brand; everyBrand?: boolean; onCopy?: () => void; onEdit?: () => void; onRemove?: () => void; children: ReactNode }) {
  const { t } = useI18n()
  const l = t.library
  return (
    <li className="grid content-start gap-3 rounded-card border border-rim bg-glass p-4 shadow-card">
      <header className="flex items-start gap-2">
        <div className="grid min-w-0 flex-1 gap-1">
          <h3 className="truncate text-sm font-semibold">{p.title}</h3>
          <p className="flex min-w-0 items-center gap-1.5 text-2xs text-muted">
            {p.brand && <BrandMark brand={p.brand} size="xs" />}
            <span className="truncate">{p.brand?.name ?? (p.everyBrand ? l.everyBrand : '')}</span>
            {p.meta && <span className="shrink-0">· {p.meta}</span>}
          </p>
        </div>
        {p.onCopy && <IconButton label={l.hashtags.copy} icon={Copy} size="sm" onClick={p.onCopy} />}
        {p.onEdit && <IconButton label={l.edit(p.title)} icon={Pencil} size="sm" onClick={p.onEdit} />}
        {p.onRemove && <IconButton label={l.removeThis(p.title)} icon={Trash2} size="sm" onClick={p.onRemove} />}
      </header>
      {p.children}
    </li>
  )
}

function TextItemDialog(p: {
  title: string
  nameLabel: string
  textLabel: string
  textHint?: string
  name: string
  text: string
  brandId?: string | null
  brands?: Brand[]
  brandLabel?: string
  allowEveryBrand?: boolean
  onClose: () => void
  onSave: (name: string, text: string, brandId: string | null) => void
}) {
  const { t } = useI18n()
  const l = t.library
  const [name, setName] = useState(p.name)
  const [text, setText] = useState(p.text)
  const [brandId, setBrandId] = useState<string | null>(p.brandId ?? null)
  const ok = !!name.trim() && !!text.trim() && (!p.brands || p.allowEveryBrand || !!brandId)
  return (
    <Modal
      open
      onClose={p.onClose}
      title={p.title}
      onSubmit={() => ok && p.onSave(name.trim(), text.trim(), brandId)}
      footer={
        <>
          <Button variant="ghost" onClick={p.onClose}>
            {l.cancel}
          </Button>
          <Button type="submit" disabled={!ok}>
            {l.save}
          </Button>
        </>
      }
    >
      <label className={caption}>
        {p.nameLabel}
        <input value={name} onChange={(e) => setName(e.target.value)} className={field} maxLength={80} autoFocus />
      </label>
      {p.brands && p.brands.length > 0 && (
        <label className={caption}>
          {p.brandLabel}
          <select value={brandId ?? ''} onChange={(e) => setBrandId(e.target.value || null)} className={field}>
            {p.allowEveryBrand && <option value="">{l.everyBrand}</option>}
            {p.brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className={caption}>
        {p.textLabel}
        <textarea value={text} onChange={(e) => setText(e.target.value)} className={area} />
        {p.textHint && <small className="font-normal">{p.textHint}</small>}
      </label>
    </Modal>
  )
}
