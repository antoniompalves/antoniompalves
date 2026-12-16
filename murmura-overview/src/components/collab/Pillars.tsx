import { createContext, useContext, useState } from 'react'
import { Plus, Sparkles, Trash2 } from 'lucide-react'
import { Modal } from '../Modal'
import { useToast } from '../Toast'
import { Button, IconButton, cn, toneFill } from '../ui'
import { can } from '../../data/access'
import { PILLAR_TONES, STARTER_PILLARS, pillarOf } from '../../data/pillars'
import { brandsFor } from '../../data/scope'
import { STATUS_TONE } from '../../data/selectors'
import { useWorkspace } from '../../data/store'
import type { Pillar, Post, Tone } from '../../data/types'
import { useI18n } from '../../i18n'

const field = 'h-[42px] w-full min-w-0 rounded-[12px] border border-line-2 bg-glass-2 px-3 text-sm text-text outline-none focus-visible:border-text'

export const editsPillars = (ws: Parameters<typeof can>[0], me: string) => can(ws, me, 'calendar.edit') || can(ws, me, 'settings.manage')

/** The calendar paints posts by status (the default) or by pillar. */
export const ColourBy = createContext<'status' | 'pillar'>('status')

/** A post's colour on the calendar: its status's, or its pillar's when the calendar is coloured by pillar. */
export function useTileTone(post: Post): Tone {
  const by = useContext(ColourBy)
  const { ws } = useWorkspace()
  return (by === 'pillar' && pillarOf(ws, post)?.tone) || STATUS_TONE[post.status]
}

export function PillarDot({ pillar, className }: { pillar: Pillar; className?: string }) {
  return <i aria-hidden className={cn('inline-block size-2 shrink-0 rounded-full', toneFill[pillar.tone], className)} />
}

/** Add, rename, recolour and remove the pillars; or start from the usual set. */
export function PillarsDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const p = t.pillars
  const { ws, dispatch, undoable } = useWorkspace()
  const toast = useToast()
  const brands = brandsFor(ws)
  const [name, setName] = useState('')
  const [brandId, setBrandId] = useState<string>('')
  const list = ws.pillars ?? []
  const nextTone = () => PILLAR_TONES[list.length % PILLAR_TONES.length]!
  const add = () => {
    if (!name.trim()) return
    dispatch({ type: 'savePillar', pillar: { id: `pl-${Date.now().toString(36)}`, brandId: brandId || null, name: name.trim().slice(0, 40), tone: nextTone() } })
    setName('')
  }
  const starter = () =>
    STARTER_PILLARS.forEach((k, i) => dispatch({ type: 'savePillar', pillar: { id: `pl-${k}-${Date.now().toString(36)}`, brandId: null, name: p.starterNames[k]!, tone: PILLAR_TONES[i % PILLAR_TONES.length]! } }))
  return (
    <Modal
      open
      onClose={onClose}
      title={p.title}
      sub={p.sub}
      onSubmit={onClose}
      footer={
        <Button type="submit" onClick={onClose}>
          {p.done}
        </Button>
      }
    >
      {list.length === 0 ? (
        <div className="grid justify-items-start gap-2">
          <p className="text-xs text-muted">{p.empty}</p>
          <Button variant="ghost" size="sm" icon={Sparkles} onClick={starter}>
            {p.starter}
          </Button>
        </div>
      ) : (
        <ul className="grid gap-1.5">
          {list.map((x) => (
            <li key={x.id} className="flex min-w-0 flex-wrap items-center gap-2 rounded-[14px] border border-line bg-glass-2 p-1.5 pl-2.5">
              <div role="radiogroup" aria-label={`${p.colour} · ${x.name}`} className="flex gap-1">
                {PILLAR_TONES.map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    role="radio"
                    aria-checked={x.tone === tone}
                    aria-label={tone}
                    onClick={() => dispatch({ type: 'savePillar', pillar: { ...x, tone } })}
                    className={cn('size-5 cursor-pointer rounded-full', toneFill[tone], x.tone === tone && 'ring-2 ring-text ring-offset-2 ring-offset-[var(--solid)]')}
                  />
                ))}
              </div>
              <input aria-label={p.name} value={x.name} onChange={(e) => dispatch({ type: 'savePillar', pillar: { ...x, name: e.target.value.slice(0, 40) } })} className={cn(field, 'h-9 min-w-[140px] flex-1')} />
              <select aria-label={p.brand} value={x.brandId ?? ''} onChange={(e) => dispatch({ type: 'savePillar', pillar: { ...x, brandId: e.target.value || null } })} className={cn(field, 'h-9 w-auto')}>
                <option value="">{p.everyBrand}</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <IconButton label={p.remove(x.name)} icon={Trash2} size="sm" onClick={() => toast({ text: p.remove(x.name), undo: undoable({ type: 'deletePillar', id: x.id }) })} />
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid min-w-[180px] flex-1 gap-1">
          <span className="px-0.5 text-2xs font-semibold text-muted">{p.add}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} className={field} />
        </label>
        <select aria-label={p.brand} value={brandId} onChange={(e) => setBrandId(e.target.value)} className={cn(field, 'w-auto')}>
          <option value="">{p.everyBrand}</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <Button variant="ghost" icon={Plus} onClick={add}>
          {p.add.split(' ')[0]}
        </Button>
      </div>
    </Modal>
  )
}
