import { useEffect, useState } from 'react'
import { Copy, Lock, Plus, RefreshCw, Save, Trash2 } from 'lucide-react'
import { useToast } from '../Toast'
import { Badge, Button, Card, IconButton, cn } from '../ui'
import { can } from '../../data/permissions'
import { cleanPropertyId, isPropertyId } from '../../data/ga4'
import { api } from '../../data/server'
import { useWorkspace } from '../../data/store'
import type { Website } from '../../data/types'
import { useI18n } from '../../i18n'

interface Row {
  id: string
  brandId: string
  domain: string
  propertyId: string
}

const cleanDomain = (s: string) => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')
const field = 'h-10 w-full min-w-0 rounded-[14px] border border-line-2 bg-glass-2 px-3 text-sm text-text outline-none focus-visible:border-text'

/**
 * Planner mode, #/channels: Google Analytics 4 read by the server with a
 * service account (server/stats/ga4.ts). Each brand's site gets its GA4
 * property here; the service account's email goes in GA4 as a Viewer.
 */
export function WebReadCard() {
  const { t } = useI18n()
  const k = t.planner.webRead
  const { ws, all, dispatch, mode } = useWorkspace()
  const toast = useToast()
  const me = ws.currentUserId
  const edit = can(ws, me, 'settings.manage') || can(ws, me, 'analytics.export')
  const reads = can(ws, me, 'channels.manage') || can(ws, me, 'analytics.view')
  const read = ws.settings.webRead
  const saved = (all.websites ?? []).filter((w) => !w.demo)
  const toRows = (list: Website[]): Row[] => list.map((w) => ({ id: w.id, brandId: w.brandId, domain: w.domain, propertyId: w.propertyId ?? '' }))
  const [rows, setRows] = useState<Row[]>(() => toRows(saved))
  const key = JSON.stringify(toRows(saved))
  // Someone else saved meanwhile: show theirs.
  useEffect(() => setRows(JSON.parse(key) as Row[]), [key])

  if (mode !== 'server') return null

  const update = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const bad = rows.map((r) => !cleanDomain(r.domain) || (!!r.propertyId.trim() && !isPropertyId(r.propertyId)))
  const changed = JSON.stringify(rows) !== key

  const save = async () => {
    if (bad.some(Boolean)) return toast({ text: k.invalid, icon: Lock })
    const websites: Website[] = [
      ...(all.websites ?? []).filter((w) => w.demo),
      ...rows.map((r) => {
        const propertyId = r.propertyId.trim() ? cleanPropertyId(r.propertyId) : undefined
        return { id: r.id, brandId: r.brandId, domain: cleanDomain(r.domain), ...(propertyId && { propertyId }) }
      }),
    ]
    dispatch({ type: 'setWebsites', websites })
    toast({ text: k.saved, icon: Save })
    // A new property: read its year straight away.
    const before = new Set(saved.map((w) => w.propertyId).filter(Boolean))
    if (read && websites.some((w) => w.propertyId && !before.has(w.propertyId))) window.setTimeout(() => void readNow(true), 1500)
  }

  const readNow = async (quiet = false) => {
    try {
      await api('POST', '/stats/web')
      if (!quiet) toast({ text: k.reading, icon: RefreshCw })
    } catch (e) {
      if (!quiet) toast({ text: (e as Error).message, icon: Lock })
    }
  }

  const copy = () => {
    if (!read) return
    void navigator.clipboard?.writeText(read.email).then(() => toast({ text: k.copied, icon: Copy }), () => undefined)
  }

  return (
    <Card title={k.title} tools={<Badge tone={read ? 'pine' : 'plain'}>{read ? k.on : k.off}</Badge>} className="mb-4">
      <div className="grid gap-3">
        <p className="max-w-[760px] text-xs text-muted">{read ? k.onSub : k.offSub}</p>
        {read && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-glass-2 px-3.5 py-2.5 text-2xs">
            <span className="text-muted">{k.viewer}</span>
            <code className="break-all font-mono text-[12px] font-semibold">{read.email}</code>
            <IconButton label={k.copy} icon={Copy} size="sm" onClick={copy} />
          </div>
        )}
        <div className="grid gap-2">
          <div aria-hidden className="grid grid-cols-[10em_minmax(0,1fr)_9.5em_36px] gap-2 px-0.5 text-[12px] font-semibold text-muted max-mobile:hidden">
            <span>{k.brand}</span>
            <span>{k.domain}</span>
            <span>{k.property}</span>
          </div>
          {!rows.length && <p className="text-2xs text-muted">{k.noSites}</p>}
          <ul className="grid gap-2">
            {rows.map((r, i) => (
              <li key={r.id} className="grid grid-cols-[10em_minmax(0,1fr)_9.5em_36px] items-center gap-2 max-mobile:grid-cols-[minmax(0,1fr)_36px] max-mobile:rounded-2xl max-mobile:border max-mobile:border-line max-mobile:p-2">
                <select aria-label={k.brand} value={r.brandId} disabled={!edit} onChange={(e) => update(i, { brandId: e.target.value })} className={cn(field, 'cursor-pointer')}>
                  {all.brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <input aria-label={k.domain} value={r.domain} disabled={!edit} placeholder="exemplo.pt" spellCheck={false} onChange={(e) => update(i, { domain: e.target.value })} className={cn(field, 'max-mobile:col-span-2 max-mobile:row-start-2')} />
                <input
                  aria-label={`${k.property} · ${r.domain}`}
                  aria-invalid={bad[i]}
                  value={r.propertyId}
                  disabled={!edit}
                  inputMode="numeric"
                  placeholder={k.propertyPlaceholder}
                  spellCheck={false}
                  onChange={(e) => update(i, { propertyId: e.target.value })}
                  className={cn(field, 'max-mobile:col-span-2 max-mobile:row-start-3')}
                />
                {edit ? <IconButton label={k.remove} icon={Trash2} size="sm" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} /> : <span />}
                {!r.propertyId.trim() && r.domain.trim() && <small className="col-span-4 text-2xs font-semibold text-coral max-mobile:col-span-2">{k.noProperty}</small>}
              </li>
            ))}
          </ul>
          {edit && (
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" icon={Plus} onClick={() => setRows((rs) => [...rs, { id: `web-${Date.now().toString(36)}`, brandId: all.brands[0]?.id ?? '', domain: '', propertyId: '' }])}>
                {k.add}
              </Button>
              {changed && (
                <Button icon={Save} onClick={() => void save()}>
                  {k.save}
                </Button>
              )}
            </div>
          )}
          <small className="text-2xs text-muted">{k.propertyHint}</small>
        </div>
        {read && (
          <p className="text-2xs font-semibold text-muted" aria-live="polite">
            {read.reading ? k.reading : read.checkedAt ? k.lastRead(t.dates.ago(read.checkedAt, new Date()), read.months ?? 0) : k.neverRead}
          </p>
        )}
        {read?.issues && read.issues.length > 0 && (
          <details className="rounded-2xl border border-line bg-glass-2 px-3.5 py-2.5 text-2xs">
            <summary className="cursor-pointer font-semibold">{k.issues(read.issues.length)}</summary>
            <ul className="mt-1.5 grid gap-1 text-muted">
              {read.issues.map((s) => (
                <li key={s} className="break-words font-mono text-[11.5px]">{s}</li>
              ))}
            </ul>
          </details>
        )}
        {read && reads && (
          <div>
            <Button variant="ghost" icon={RefreshCw} disabled={!!read.reading || !saved.some((w) => w.propertyId)} onClick={() => void readNow()}>
              {k.readNow}
            </Button>
          </div>
        )}
      </div>
    </Card>
  )
}
