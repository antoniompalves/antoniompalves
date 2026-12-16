import { useMemo, useState } from 'react'
import { ClipboardPaste, Download, Plus, SlidersHorizontal, Sparkles } from 'lucide-react'
import { PageTitle } from '../components/PageHead'
import { useToast } from '../components/Toast'
import { download } from '../components/analytics/exportCsv'
import { AddMetricDialog, ImportDialog, ThresholdsDialog } from '../components/metrics/Dialogs'
import type { PastedPlan } from '../components/metrics/Dialogs'
import { MetricFilters } from '../components/metrics/Filters'
import { AlertsCard, MetricChart, MetricsTable, useMetricText } from '../components/metrics/Report'
import { BrandMark, Button, Card, IconButton, cn } from '../components/ui'
import { can } from '../data/access'
import { CATALOG, NO_FILTER, alertRule, alertsFor, change, defsOf, isFiltered, matchesFilter, monthsOf, suggestedKeys, valueId, valueMap, yearChange } from '../data/metrics'
import type { MetricFilter } from '../data/metrics'
import { brandsFor } from '../data/scope'
import { useWorkspace } from '../data/store'
import type { MetricDef, MetricValue, Notice } from '../data/types'

const FILTER_KEY = 'kataru.metrics.filter'
/** The viewer's last filter, kept in this browser only (a convenience: it may come back empty). */
function loadFilter(): MetricFilter {
  try {
    const f = JSON.parse(localStorage.getItem(FILTER_KEY) ?? 'null')
    if (f && Array.isArray(f.groups) && Array.isArray(f.sources) && Array.isArray(f.facets)) return f
  } catch {
    /* private window or blocked storage */
  }
  return NO_FILTER
}

/** Who keeps the numbers: clients and others only look. */
export const editsMetrics = (ws: Parameters<typeof can>[0], me: string) => ['analytics.export', 'channels.manage', 'settings.manage'].some((p) => can(ws, me, p as 'settings.manage'))

/**
 * Metrics (#/metrics), not in the reference: each brand's monthly report, as
 * teams keep it in a spreadsheet — a row per metric, the value at the end of
 * each month (or the month's total) and its change against the month before,
 * the year's change — with a chart per metric, alerts past the thresholds,
 * values typed in or pasted, and the server filling in what it records.
 */
export function Metrics({ now }: { now: Date }) {
  const { m, name, monthLong } = useMetricText()
  const { ws, all, dispatch, undoable } = useWorkspace()
  const toast = useToast()
  const me = ws.currentUserId
  const editable = editsMetrics(ws, me)
  const brands = brandsFor(ws)
  const [picked, setPicked] = useState<string | null>(null)
  const brandId = ws.brandScope ?? (picked && brands.some((b) => b.id === picked) ? picked : brands[0]?.id) ?? ''
  const brand = all.brands.find((b) => b.id === brandId)
  const allDefs = defsOf(ws, brandId)
  const [filter, setFilterState] = useState<MetricFilter>(loadFilter)
  const setFilter = (f: MetricFilter) => {
    setFilterState(f)
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify(f))
    } catch {
      /* not kept: fine */
    }
  }
  const defs = isFiltered(filter) ? allDefs.filter((d) => matchesFilter(d, filter)) : allDefs
  const values = useMemo(() => valueMap(ws, brandId), [ws, brandId])
  const years = useMemo(() => [...new Set([now.getUTCFullYear(), ...[...values.values()].map((v) => Number(v.month.slice(0, 4)))])].sort((a, b) => b - a), [values, now])
  const latestYear = Math.max(...[...values.values()].map((v) => Number(v.month.slice(0, 4))), 0) || now.getUTCFullYear()
  const [yearPick, setYearPick] = useState<number | null>(null)
  const year = yearPick ?? latestYear
  const alerts = alertsFor(ws, brandId).filter((a) => defs.some((d) => d.id === a.defId))
  const rule = alertRule(all)
  const [selectedId, setSelected] = useState<string | null>(null)
  const selected = defs.find((d) => d.id === selectedId) ?? defs.find((d) => alerts[0]?.defId === d.id) ?? defs[0]
  const [dialog, setDialog] = useState<'add' | 'import' | 'thresholds' | null>(null)
  const iso = new Date(Math.floor(now.getTime() / 60_000) * 60_000).toISOString()

  /** A big move in a value just typed in goes to the bell too. */
  const noticesFor = (after: MetricValue[], def: MetricDef, month: string): Notice[] => {
    const map = new Map(values)
    for (const v of after) map.set(v.id, v)
    const c = change(map, def.id, month)
    if (c === null) return []
    const kind = c * 100 >= rule.growth ? 'growth' : -c * 100 >= rule.decline ? 'decline' : null
    return kind ? [{ id: `n-m-${def.id}-${month}`, at: iso, href: '#/metrics', read: false, event: { type: 'metric', brandId, name: name(def), kind, value: c, month: monthLong(month) } }] : []
  }

  const saveValue = (def: MetricDef, month: string, value: number | null) => {
    const id = valueId(def.id, month)
    if (value === null) return toast({ text: m.valueCleared, undo: undoable({ type: 'setMetricValues', values: [], clear: [id] }) })
    const v: MetricValue = { id, brandId, defId: def.id, month, value, source: 'manual' }
    toast({ text: m.valueSaved, undo: undoable({ type: 'setMetricValues', values: [v] }) })
    const notices = noticesFor([v], def, month)
    if (notices.length) dispatch({ type: 'notify', notices })
  }

  const start = () => {
    const keys = suggestedKeys(ws.channels, brandId)
    const list = keys.length ? keys : ['instagram.followers', 'instagram.views', 'instagram.interactions']
    const made = list.map((key, order): MetricDef => {
      const c = CATALOG.find((x) => x.key === key)!
      return { id: `m-${brandId}-${key.replace('.', '-')}`, brandId, key, kind: c.kind, order }
    })
    toast({ text: m.started(made.length), undo: undoable(...made.map((def) => ({ type: 'saveMetric' as const, def }))) })
  }

  const importPlan = (p: PastedPlan) => {
    const vals: MetricValue[] = p.values.map((v) => ({ id: valueId(v.defId, v.month), brandId, defId: v.defId, month: v.month, value: v.value, source: 'import' }))
    toast({ text: m.imported(vals.length), icon: ClipboardPaste, undo: undoable(...p.defs.map((def) => ({ type: 'saveMetric' as const, def })), { type: 'setMetricValues', values: vals }) })
    const last = vals.map((v) => v.month).sort().at(-1)
    if (last) setYearPick(Number(last.slice(0, 4)))
  }

  const exportCsv = () => {
    const months = monthsOf(year)
    const sep = ';'
    const head = [m.metric, ...months.flatMap((mo) => [mo, `${mo} %`]), m.total]
    const rows = defs.map((d) => [
      name(d),
      ...months.flatMap((mo) => {
        const v = values.get(valueId(d.id, mo))?.value
        const c = change(values, d.id, mo)
        return [v === undefined ? '' : String(v).replace('.', ','), c === null ? '' : `${(c * 100).toFixed(2).replace('.', ',')}%`]
      }),
      (() => {
        const c = yearChange(values, d.id, year)
        return c === null ? '' : `${(c * 100).toFixed(1).replace('.', ',')}%`
      })(),
    ])
    download(`kataru-metricas-${brand?.handle ?? brandId}-${year}.csv`, [head, ...rows].map((r) => r.map((x) => (/[;"\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x)).join(sep)).join('\n'))
  }

  return (
    <>
      <header className="mb-6 flex flex-wrap items-center gap-x-[clamp(28px,4vw,72px)] gap-y-[18px] max-mobile:mb-[18px] max-mobile:gap-y-3">
        <PageTitle lines={[m.title]} label={m.title} />
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {!ws.brandScope && brands.length > 1 && (
            <div role="radiogroup" aria-label={m.brand} className="flex max-w-full flex-wrap gap-1.5">
              {brands.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  role="radio"
                  aria-checked={b.id === brandId}
                  onClick={() => (setPicked(b.id), setSelected(null), setYearPick(null))}
                  className={cn('inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-2xs font-semibold', b.id === brandId ? 'border-transparent bg-pill text-on-pill' : 'border-rim bg-glass-2 hover:bg-glass-3')}
                >
                  <BrandMark brand={b} size="xs" />
                  {b.name}
                </button>
              ))}
            </div>
          )}
          <label className="inline-flex items-center gap-2 text-2xs font-semibold text-muted">
            {m.year}
            <select value={year} onChange={(e) => setYearPick(Number(e.target.value))} className="h-9 rounded-full border border-rim bg-glass-2 px-3 text-2xs font-semibold text-text">
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2 max-mobile:ml-0">
          {defs.length > 0 && (
            <Button variant="ghost" size="sm" icon={Download} onClick={exportCsv}>
              {m.export}
            </Button>
          )}
          {editable && (
            <Button variant="ghost" size="sm" icon={ClipboardPaste} onClick={() => setDialog('import')}>
              {m.import}
            </Button>
          )}
          {editable && (
            <Button size="sm" icon={Plus} onClick={() => setDialog('add')}>
              {m.add}
            </Button>
          )}
        </div>
      </header>

      {allDefs.length > 1 && (
        <Card className="mb-4" title={m.filter.label}>
          <MetricFilters defs={allDefs} value={filter} onChange={(f) => (setFilter(f), setSelected(null))} />
        </Card>
      )}

      {allDefs.length > 0 && defs.length === 0 ? (
        <Card title={m.filter.none}>
          <button type="button" onClick={() => setFilter(NO_FILTER)} className="cursor-pointer text-xs font-semibold underline">
            {m.filter.clear}
          </button>
        </Card>
      ) : defs.length === 0 ? (
        <Card title={m.empty}>
          <p className="mb-4 max-w-[640px] text-xs text-muted">{m.emptySub}</p>
          {editable && (
            <div className="flex flex-wrap gap-2">
              <Button icon={Sparkles} onClick={start}>
                {m.suggest}
              </Button>
              <Button variant="ghost" icon={ClipboardPaste} onClick={() => setDialog('import')}>
                {m.import}
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <div className="grid gap-4">
          <AlertsCard
            alerts={alerts}
            defs={defs}
            onPick={(id) => setSelected(id)}
            tools={
              <span className="flex items-center gap-2">
                <span className="hidden max-w-[460px] text-right text-2xs text-muted desk:inline">{m.alertsSub(rule.growth, rule.decline, rule.streak)}</span>
                {can(ws, me, 'settings.manage') && <IconButton label={m.thresholds} icon={SlidersHorizontal} onClick={() => setDialog('thresholds')} />}
              </span>
            }
          />
          {selected && <MetricChart key={`${selected.id}-${year}`} def={selected} values={values} year={year} currency={all.settings.currency} />}
          <MetricsTable
            defs={defs}
            values={values}
            year={year}
            currency={all.settings.currency}
            alerts={alerts}
            selected={selected?.id ?? null}
            editable={editable}
            onSelect={setSelected}
            onSave={saveValue}
            onRemove={(d) => toast({ text: m.removed, undo: undoable({ type: 'deleteMetric', id: d.id }) })}
            onUp={(d) => {
              const i = defs.findIndex((x) => x.id === d.id)
              const above = defs[i - 1]
              if (above) undoable({ type: 'saveMetric', def: { ...d, order: above.order } }, { type: 'saveMetric', def: { ...above, order: d.order } })
            }}
          />
        </div>
      )}

      {dialog === 'add' && <AddMetricDialog brandId={brandId} defs={allDefs} recommended={suggestedKeys(ws.channels, brandId)} onAdd={(made) => made.length && toast({ text: m.added(made.length), undo: undoable(...made.map((def) => ({ type: 'saveMetric' as const, def }))) })} onClose={() => setDialog(null)} />}
      {dialog === 'import' && <ImportDialog brandId={brandId} defs={allDefs} year={year} onImport={importPlan} onClose={() => setDialog(null)} />}
      {dialog === 'thresholds' && <ThresholdsDialog onClose={() => setDialog(null)} />}
    </>
  )
}
