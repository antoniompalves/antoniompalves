import { useMemo, useState } from 'react'
import { Check, ClipboardPaste, Plus } from 'lucide-react'
import { Modal } from '../Modal'
import { useToast } from '../Toast'
import { Button, cn } from '../ui'
import { CATALOG, alertRule, monthKey, parsePasted } from '../../data/metrics'
import type { AlertRule } from '../../data/metrics'
import type { MetricDef, MetricKind } from '../../data/types'
import { useWorkspace } from '../../data/store'
import { useMetricText } from './Report'

const field = 'h-[46px] w-full min-w-0 rounded-[14px] border border-line-2 bg-glass-2 px-3 text-sm text-text outline-none focus-visible:border-text'

/**
 * Metrics from the list, grouped by network (the recommended ones marked
 * and ticked for networks the brand is on), and one of the brand's own.
 */
export function AddMetricDialog({ brandId, defs, recommended, onAdd, onClose }: { brandId: string; defs: MetricDef[]; recommended: string[]; onAdd: (d: MetricDef[]) => void; onClose: () => void }) {
  const { m, keyName } = useMetricText()
  const free = CATALOG.filter((c) => !defs.some((d) => d.key === c.key))
  const groups = [...new Set(free.map((c) => c.source))]
  const [picked, setPicked] = useState<Set<string>>(() => new Set(free.filter((c) => recommended.includes(c.key)).map((c) => c.key)))
  const [name, setName] = useState('')
  const [kind, setKind] = useState<MetricKind>('sum')
  const [money, setMoney] = useState(false)
  const [error, setError] = useState('')
  const toggle = (key: string) => setPicked((s) => (s.has(key) ? new Set([...s].filter((k) => k !== key)) : new Set([...s, key])))
  const submit = () => {
    if (!picked.size && !name.trim()) return setError(m.needPick)
    let order = Math.max(-1, ...defs.map((d) => d.order)) + 1
    const stamp = Date.now().toString(36)
    const out: MetricDef[] = CATALOG.filter((c) => picked.has(c.key)).map((c) => ({ id: `m-${brandId}-${c.key.replace('.', '-')}-${stamp}`, brandId, key: c.key, kind: c.kind, order: order++ }))
    if (name.trim()) out.push({ id: `m-${brandId}-custom-${stamp}`, brandId, key: 'custom', name: name.trim().slice(0, 60), kind, order: order++, ...(money && { money: true }) })
    onAdd(out)
    onClose()
  }
  const count = picked.size + (name.trim() ? 1 : 0)
  return (
    <Modal
      open
      onClose={onClose}
      title={m.addTitle}
      onSubmit={submit}
      error={error}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {m.cancel}
          </Button>
          <Button type="submit" icon={Plus}>
            {m.addSelected(count)}
          </Button>
        </>
      }
    >
      {free.length === 0 ? (
        <p className="text-xs text-muted">{m.noneLeft}</p>
      ) : (
        <div className="grid max-h-[46vh] gap-3 overflow-auto pr-1">
          {groups.map((g) => (
            <fieldset key={g} className="grid gap-1">
              <legend className="mb-1 text-2xs font-bold text-muted">{keyName(free.find((c) => c.source === g)!.key).split(' · ')[0]}</legend>
              <div className="grid gap-1 [grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr))]">
                {free
                  .filter((c) => c.source === g)
                  .map((c) => (
                    <label key={c.key} className={cn('flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-xs', picked.has(c.key) ? 'border-text bg-glass-3' : 'border-line bg-glass-2')}>
                      <input type="checkbox" checked={picked.has(c.key)} onChange={() => toggle(c.key)} className="size-4 shrink-0 accent-[var(--text)]" />
                      <span className="min-w-0 flex-1 truncate">{keyName(c.key).split(' · ')[1]}</span>
                      {c.core && <span className="shrink-0 rounded-full bg-[color-mix(in_srgb,var(--pine)_14%,transparent)] px-1.5 text-[11px] font-semibold text-good">{m.recommended}</span>}
                    </label>
                  ))}
              </div>
            </fieldset>
          ))}
        </div>
      )}
      <fieldset className="grid gap-2 rounded-[14px] border border-line p-3">
        <legend className="px-1 text-2xs font-bold text-muted">{m.custom}</legend>
        <div className="grid gap-2 tablet:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <label className="grid gap-1.5">
            <span className="px-0.5 text-2xs font-semibold text-muted">{m.customName}</span>
            <input value={name} onChange={(e) => (setName(e.target.value), setError(''))} className={field} />
          </label>
          <label className="grid gap-1.5">
            <span className="px-0.5 text-2xs font-semibold text-muted">{m.customKind}</span>
            <select value={kind} onChange={(e) => setKind(e.target.value as MetricKind)} className={field}>
              {(['total', 'sum', 'average'] as const).map((k) => (
                <option key={k} value={k}>
                  {m.kind[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold">
          <input type="checkbox" checked={money} onChange={(e) => setMoney(e.target.checked)} className="size-4 accent-[var(--text)]" />
          {m.money}
        </label>
      </fieldset>
    </Modal>
  )
}

export interface PastedPlan {
  /** Existing metric id, or a new metric to add first. */
  defs: MetricDef[]
  values: { defId: string; month: string; value: number }[]
}

/**
 * Rows pasted from the spreadsheet the team keeps today: each row's name
 * is matched to a metric (or becomes a new one), and its numbers fill the
 * months from the one picked. Email rows are left out.
 */
export function ImportDialog({ brandId, defs, year, onImport, onClose }: { brandId: string; defs: MetricDef[]; year: number; onImport: (p: PastedPlan) => void; onClose: () => void }) {
  const { m, name, keyName } = useMetricText()
  const [text, setText] = useState('')
  const [from, setFrom] = useState(monthKey(year, 0))
  const [error, setError] = useState('')
  const parsed = useMemo(() => parsePasted(text), [text])
  const plan = useMemo<PastedPlan>(() => {
    const out: PastedPlan = { defs: [], values: [] }
    let order = Math.max(-1, ...defs.map((d) => d.order)) + 1
    const [fy, fm] = from.split('-').map(Number) as [number, number]
    parsed.rows.forEach((r, i) => {
      const lower = r.label.toLowerCase()
      let def = r.key ? defs.find((d) => d.key === r.key) : defs.find((d) => d.key === 'custom' && d.name?.toLowerCase() === lower)
      def ??= out.defs.find((d) => (r.key ? d.key === r.key : d.name?.toLowerCase() === lower))
      if (!def) {
        const c = r.key ? CATALOG.find((x) => x.key === r.key) : undefined
        def = { id: `m-${brandId}-${Date.now().toString(36)}${i}`, brandId, key: r.key ?? 'custom', ...(!r.key && { name: r.label.slice(0, 60) }), kind: c?.kind ?? 'total', order: order++ }
        out.defs.push(def)
      }
      const target = def
      r.values.forEach((v, k) => {
        if (v === null) return
        const total = fm - 1 + k
        out.values.push({ defId: target.id, month: monthKey(fy + Math.floor(total / 12), total % 12), value: v })
      })
    })
    return out
  }, [parsed, defs, from, brandId])
  const submit = () => {
    if (!plan.values.length) return setError(m.nothing)
    onImport(plan)
    onClose()
  }
  const years = [year - 2, year - 1, year, year + 1]
  return (
    <Modal
      open
      onClose={onClose}
      title={m.importTitle}
      sub={m.importSub}
      onSubmit={submit}
      error={error}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {m.cancel}
          </Button>
          <Button type="submit" icon={ClipboardPaste}>
            {m.importDo}
          </Button>
        </>
      }
    >
      <label className="grid gap-1.5">
        <span className="px-0.5 text-2xs font-semibold text-muted">{m.importFrom}</span>
        <select value={from} onChange={(e) => setFrom(e.target.value)} className={field}>
          {years.flatMap((y) => Array.from({ length: 12 }, (_, k) => monthKey(y, k))).map((mo) => (
            <option key={mo} value={mo}>
              {mo}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1.5">
        <span className="px-0.5 text-2xs font-semibold text-muted">{m.paste}</span>
        <textarea
          value={text}
          onChange={(e) => (setText(e.target.value), setError(''))}
          rows={7}
          spellCheck={false}
          className="w-full resize-y rounded-[14px] border border-line-2 bg-glass-2 px-3 py-2.5 font-mono text-xs text-text outline-none focus-visible:border-text"
        />
      </label>
      {parsed.rows.length > 0 && (
        <div className="grid gap-1.5">
          <p className="text-2xs font-semibold text-muted">{m.preview(parsed.rows.length, parsed.skipped.length)}</p>
          <ul className="grid max-h-[180px] gap-1 overflow-auto rounded-[14px] border border-line p-2 text-xs">
            {parsed.rows.map((r, i) => {
              const known = r.key ? defs.find((d) => d.key === r.key) : undefined
              return (
                <li key={i} className="flex min-w-0 items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">{r.label}</span>
                  <span className="shrink-0 text-muted">→</span>
                  <span className={cn('min-w-0 flex-1 truncate font-semibold', !known && 'text-good')}>
                    {known ? name(known) : r.key ? keyName(r.key) : r.label}
                    {!known && ` (${m.newMetric})`}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted">{r.values.filter((v) => v !== null).length}</span>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </Modal>
  )
}

/** The brand's alert thresholds (they apply to the whole company). */
export function ThresholdsDialog({ onClose }: { onClose: () => void }) {
  const { m } = useMetricText()
  const { all, dispatch } = useWorkspace()
  const toast = useToast()
  const [rule, setRule] = useState<AlertRule>(alertRule(all))
  const set = (k: keyof AlertRule) => (e: React.ChangeEvent<HTMLInputElement>) => setRule({ ...rule, [k]: Math.max(0, Math.min(1000, Number(e.target.value) || 0)) })
  return (
    <Modal
      open
      onClose={onClose}
      title={m.thresholds}
      onSubmit={() => (dispatch({ type: 'settings', patch: { metricAlerts: rule } }), toast({ text: m.saved }), onClose())}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {m.cancel}
          </Button>
          <Button type="submit" icon={Check}>
            {m.save}
          </Button>
        </>
      }
    >
      {(
        [
          ['growth', m.growthAt],
          ['decline', m.declineAt],
          ['streak', m.streakAt],
        ] as const
      ).map(([k, label]) => (
        <label key={k} className="grid gap-1.5">
          <span className="px-0.5 text-2xs font-semibold text-muted">{label}</span>
          <input type="number" min={0} value={rule[k]} onChange={set(k)} className={field} />
        </label>
      ))}
    </Modal>
  )
}
