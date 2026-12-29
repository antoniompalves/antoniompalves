import { useEffect, useRef, useState } from 'react'
import { Check, PenLine, TriangleAlert } from 'lucide-react'
import { overLimits } from '../../data/compose'
import { can } from '../../data/permissions'
import { NETWORK_LABEL } from '../../data/selectors'
import { useWorkspace } from '../../data/store'
import type { NetworkId, Post } from '../../data/types'
import { useI18n } from '../../i18n'
import { useToast } from '../Toast'
import { Button } from '../ui'

/**
 * The post's text, edited straight from the calendar drawer: the main text,
 * or the network's own version when the post has one for the network on
 * show. Saved with an undo; the post's history keeps the old text.
 */
export function DrawerText({ post, network, now }: { post: Post; network: NetworkId | null; now: Date }) {
  const { t } = useI18n()
  const k = t.drawer.text
  const { ws, undoable } = useWorkspace()
  const toast = useToast()
  const me = ws.currentUserId
  const own = network && post.versions?.[network] !== undefined ? network : null
  const current = own ? post.versions![own]! : post.text
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(current)
  const area = useRef<HTMLTextAreaElement>(null)

  // Another post, network or someone else's save: start from what's there.
  useEffect(() => {
    setValue(current)
    setEditing(false)
  }, [post.id, own, current])

  useEffect(() => {
    const a = area.current
    if (!editing || !a) return
    a.focus()
    a.setSelectionRange(a.value.length, a.value.length)
  }, [editing])

  // Grows with the text.
  useEffect(() => {
    const a = area.current
    if (!a) return
    a.style.height = 'auto'
    a.style.height = `${Math.min(a.scrollHeight + 2, 420)}px`
  }, [value, editing])

  const mayEdit = can(ws, me, 'post.create')
  const changed = value.trim() !== current.trim()
  // The networks this text goes to (just this one for its own version), past their limits.
  const over = overLimits(value, own ? undefined : post.versions, own ? [own] : post.networks)
  const overText = over.map((o) => t.compose.issues.over(t.numbers.int(o.by), NETWORK_LABEL[o.network], t.numbers.int(o.limit))).join(' · ')

  const save = () => {
    if (!changed) return setEditing(false)
    const text = value.replace(/\s+$/, '')
    const next: Post = own ? { ...post, versions: { ...post.versions, [own]: text } } : { ...post, text }
    const at = new Date(Math.floor(now.getTime() / 60_000) * 60_000).toISOString()
    setEditing(false)
    // undoable applies the change and offers to take it back.
    toast({ text: overText || k.saved, icon: overText ? TriangleAlert : Check, ...(overText && { tone: 'danger' as const }), undo: undoable({ type: 'savePost', post: next, by: me, at }) })
  }

  return (
    <section aria-label={k.label} className="grid gap-2 rounded-[22px] border border-line p-4">
      <h3 className="flex items-center gap-2 text-sm font-bold">
        <PenLine size={17} aria-hidden />
        {k.label}
        {own && <small className="font-normal text-muted">{k.ownVersion(NETWORK_LABEL[own])}</small>}
        <span className="flex-1" />
        {mayEdit && !editing && (
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            {k.edit}
          </Button>
        )}
      </h3>
      {editing ? (
        <>
          <textarea
            ref={area}
            value={value}
            aria-label={k.label}
            placeholder={k.placeholder}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                save()
              }
              // Esc leaves the text, not the drawer.
              if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                setValue(current)
                setEditing(false)
              }
            }}
            rows={4}
            className="min-h-[110px] w-full resize-none rounded-2xl border border-line-2 bg-glass-2 px-3.5 py-3 text-sm leading-[1.5] text-text outline-none focus-visible:border-text"
          />
          <div className="flex flex-wrap items-center gap-2">
            <small className={over.length ? 'text-2xs font-semibold tabular-nums text-bad' : 'text-2xs tabular-nums text-muted'}>{overText || k.count(value.length)}</small>
            <span className="flex-1" />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setValue(current)
                setEditing(false)
              }}
            >
              {k.cancel}
            </Button>
            <Button size="sm" icon={Check} disabled={!changed} onClick={save}>
              {k.save}
            </Button>
          </div>
        </>
      ) : (
        <button
          type="button"
          disabled={!mayEdit}
          onClick={() => setEditing(true)}
          className="cursor-text whitespace-pre-wrap break-words rounded-xl text-left text-sm leading-[1.5] disabled:cursor-default"
        >
          {current.trim() ? current : <span className="text-muted">{k.empty}</span>}
        </button>
      )}
    </section>
  )
}
