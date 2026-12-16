import { useState } from 'react'
import { ArrowUp, Trash2, TrendingDown, TrendingUp } from 'lucide-react'
import { BrandMark, Card, IconButton, NetIcon, cn } from '../ui'
import { brandsFor } from '../../data/scope'
import { useWorkspace } from '../../data/store'
import { alertsFor, change, entryOf, monthsOf, valueId, yearChange, yearSum } from '../../data/metrics'
import type { MetricAlert } from '../../data/metrics'
import type { MetricDef, MetricValue, NetworkId } from '../../data/types'
import { NETWORK_LABEL } from '../../data/selectors'
import { useI18n } from '../../i18n'

const NETWORKS = Object.keys(NETWORK_LABEL) as NetworkId[]

export function useMetricText() {
  const { t, locale } = useI18n()
  const m = t.metrics
  const keyName = (key: string) => {
    const e = entryOf(key)
    if (!e) return key
    const src = (NETWORK_LABEL as Record<string, string>)[e.source] ?? m.sources[e.source] ?? e.source
    return `${src} · ${m.types[e.type] ?? e.type}`
  }
  const name = (d: MetricDef) => d.name || keyName(d.key)
  const short = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' })
  const long = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const monthShort = (month: string) => short.format(new Date(`${month}-15T12:00:00Z`)).replace('.', '')
  const monthLong = (month: string) => long.format(new Date(`${month}-15T12:00:00Z`))
  return { t, m, locale, name, keyName, monthShort, monthLong }
}

/** A metric's mark: its network's icon, or a dot for the rest (podcast, website, shop, custom). */
export function MetricMark({ def }: { def: MetricDef }) {
  const net = def.key.split('.')[0] as NetworkId
  return NETWORKS.includes(net) ? <NetIcon network={net} size="sm" /> : <span aria-hidden className="grid size-[26px] shrink-0 place-items-center rounded-full bg-well text-[11px] font-bold uppercase text-muted">{(def.name || def.key)[0]}</span>
}

export function formatValue(t: ReturnType<typeof useI18n>['t'], def: MetricDef, v: number, currency: 'USD' | 'EUR' | 'GBP', compact = false) {
  const unit = entryOf(def.key)?.unit ?? (def.money ? 'money' : 'count')
  if (unit === 'money') return t.numbers.money(v, currency, def.kind === 'average' ? 2 : 0)
  if (unit === 'percent') return `${t.numbers.decimal(v)}%`
  if (unit === 'seconds') return `${t.numbers.decimal(v)} ${t.metrics.unit.seconds}`
  if (unit === 'hours') return `${t.numbers.int(Math.round(v))} ${t.metrics.unit.hours}`
  if (!Number.isInteger(v)) return t.numbers.decimal(v)
  return compact && Math.abs(v) >= 1_000_000 ? t.numbers.compact(v) : t.numbers.int(v)
}

/** The change chip: green up, red down, the thresholds' alerts filled. */
export function ChangeChip({ value, strong }: { value: number | null; strong?: boolean }) {
  const { t } = useI18n()
  if (value === null) return <span className="text-[11.5px] text-muted">—</span>
  const up = value >= 0
  return (
    <span
      className={cn(
        'inline-block whitespace-nowrap rounded-full px-1.5 py-px text-[11.5px] font-semibold tabular-nums',
        strong ? (up ? 'bg-pine text-on-pine' : 'bg-coral text-on-coral') : up ? 'bg-[color-mix(in_srgb,var(--pine)_14%,transparent)] text-good' : 'bg-[color-mix(in_srgb,var(--coral)_16%,transparent)] text-bad',
      )}
    >
      {t.numbers.signedPct1(value)}
    </span>
  )
}

/** Alerts for the brand's latest month per metric. */
export function AlertsCard({ alerts, defs, onPick, tools }: { alerts: MetricAlert[]; defs: MetricDef[]; onPick: (id: string) => void; tools?: React.ReactNode }) {
  const { t, m, name, monthLong } = useMetricText()
  const rule = t.metrics
  return (
    <Card title={m.alertsTitle} tools={tools}>
      {alerts.length === 0 ? (
        <p className="rounded-[18px] border border-dashed border-line-2 p-4 text-center text-xs text-muted">{rule.noAlerts}</p>
      ) : (
        <ul className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr))]">
          {alerts.map((a) => {
            const d = defs.find((x) => x.id === a.defId)
            if (!d) return null
            const up = a.kind === 'growth'
            const Icon = up ? TrendingUp : TrendingDown
            return (
              <li key={`${a.defId}-${a.kind}`}>
                <button
                  type="button"
                  onClick={() => onPick(a.defId)}
                  className={cn('flex w-full cursor-pointer items-center gap-3 rounded-[18px] border p-3 text-left transition-colors hover:bg-glass-3', up ? 'border-[color-mix(in_srgb,var(--pine)_35%,transparent)]' : 'border-[color-mix(in_srgb,var(--coral)_40%,transparent)]')}
                >
                  <span className={cn('grid size-10 shrink-0 place-items-center rounded-[13px]', up ? 'bg-pine text-on-pine' : 'bg-coral text-on-coral')}>
                    <Icon size={19} aria-hidden />
                  </span>
                  <span className="grid min-w-0">
                    <b className="truncate text-xs font-semibold">{name(d)}</b>
                    <small className={cn('text-2xs font-semibold', up ? 'text-good' : 'text-bad')}>
                      {a.kind === 'streak' ? m.alert.streak(a.value, monthLong(a.month)) : a.kind === 'growth' ? m.alert.growth(t.numbers.pct1(a.value), monthLong(a.month)) : m.alert.decline(t.numbers.signedPct1(a.value), monthLong(a.month))}
                    </small>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

/**
 * One metric over the year: a line for counts at the end of the month
 * (followers), bars for monthly totals; last year faint behind it.
 */
export function MetricChart({ def, values, year, currency }: { def: MetricDef; values: Map<string, MetricValue>; year: number; currency: 'USD' | 'EUR' | 'GBP' }) {
  const { t, m, name, monthShort } = useMetricText()
  const months = monthsOf(year)
  const now = months.map((mo) => values.get(valueId(def.id, mo))?.value)
  const before = monthsOf(year - 1).map((mo) => values.get(valueId(def.id, mo))?.value)
  const known = [...now, ...before].filter((v): v is number => v !== undefined)
  const [hover, setHover] = useState<number | null>(null)
  if (!known.length) return null
  const line = def.kind === 'total'
  const hi = Math.max(...known)
  // Counts start near their lowest value, so the growth shows; totals start at zero.
  const lo = line ? Math.min(...known) * 0.96 : 0
  const y = (v: number) => (hi > lo ? (v - lo) / (hi - lo) : 0.5)
  const pts = (arr: (number | undefined)[]) => arr.map((v, i) => (v === undefined ? null : `${(i + 0.5) * (100 / 12)},${100 - y(v) * 92}`)).filter(Boolean).join(' ')
  const yc = yearChange(values, def.id, year)
  const shown = hover ?? now.reduce<number>((last, v, i) => (v !== undefined ? i : last), -1)
  const shownValue = shown >= 0 ? now[shown] : undefined
  return (
    <Card
      title={name(def)}
      tools={
        <span className="flex items-center gap-3 text-2xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <i className="h-[3px] w-4 rounded-full bg-pine" />
            {year}
          </span>
          {before.some((v) => v !== undefined) && (
            <span className="inline-flex items-center gap-1.5">
              <i className="h-[3px] w-4 rounded-full bg-line-2" />
              {m.previousYear(year - 1)}
            </span>
          )}
        </span>
      }
    >
      <p className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <b className="text-[clamp(26px,3vw,36px)] font-semibold leading-none tracking-[-0.03em] tabular-nums">{shownValue !== undefined ? formatValue(t, def, shownValue, currency) : '—'}</b>
        <span className="text-xs text-muted">{shown >= 0 ? monthShort(months[shown]!) : ''}</span>
        {shown >= 0 && <ChangeChip value={change(values, def.id, months[shown]!)} />}
        <span className="ml-auto text-2xs text-muted">
          {m.kind[def.kind]}
          {yc !== null && ` · ${m.total} ${t.numbers.signedPct1(yc)}`}
          {def.kind === 'sum' && ` · ${m.sum(formatValue(t, def, yearSum(values, def.id, year), currency, true))}`}
        </span>
      </p>
      <div className="relative h-[220px]" onMouseLeave={() => setHover(null)}>
        {line ? (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[196px] w-full overflow-visible" aria-hidden>
            <polyline points={pts(before)} fill="none" className="stroke-line-2" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeDasharray="4 4" />
            <polyline points={pts(now)} fill="none" className="stroke-pine" strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          </svg>
        ) : null}
        <ol className="absolute inset-0 grid grid-cols-12">
          {months.map((mo, i) => {
            const v = now[i]
            const p = before[i]
            return (
              <li key={mo} className="relative flex flex-col items-center justify-end" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={v === undefined ? -1 : 0} aria-label={`${monthShort(mo)}: ${v !== undefined ? formatValue(t, def, v, currency) : '—'}`}>
                <div className="relative flex h-[196px] w-full items-end justify-center gap-[3px] px-[12%]">
                  {!line && p !== undefined && <span className="w-full max-w-[22px] rounded-t-[5px] bg-line-2" style={{ height: `${Math.max(2, y(p) * 92)}%` }} />}
                  {!line && v !== undefined && <span className={cn('w-full max-w-[22px] rounded-t-[5px]', hover === i ? 'bg-pine' : 'bg-pine/75')} style={{ height: `${Math.max(2, y(v) * 92)}%` }} />}
                  {line && v !== undefined && <span className={cn('absolute size-2.5 -translate-y-1/2 rounded-full border-2 border-[var(--float)] bg-pine', hover === i && 'size-3.5')} style={{ bottom: `${y(v) * 92 - 0}%`, transform: 'translateY(50%)' }} />}
                </div>
                <small className={cn('mt-1.5 text-[11.5px] tabular-nums', hover === i ? 'font-semibold text-text' : 'text-muted')}>{monthShort(mo)}</small>
              </li>
            )
          })}
        </ol>
      </div>
    </Card>
  )
}

/** The spreadsheet: a row per metric, a value and its change per month, and the year's change. */
export function MetricsTable({
  defs,
  values,
  year,
  currency,
  alerts,
  selected,
  editable,
  onSelect,
  onSave,
  onRemove,
  onUp,
}: {
  defs: MetricDef[]
  values: Map<string, MetricValue>
  year: number
  currency: 'USD' | 'EUR' | 'GBP'
  alerts: MetricAlert[]
  selected: string | null
  editable: boolean
  onSelect: (id: string) => void
  onSave: (def: MetricDef, month: string, value: number | null) => void
  onRemove: (def: MetricDef) => void
  onUp: (def: MetricDef) => void
}) {
  const { t, m, name, monthShort, monthLong } = useMetricText()
  const months = monthsOf(year)
  const [editing, setEditing] = useState<{ id: string; month: string; text: string } | null>(null)
  const strong = new Set(alerts.filter((a) => a.kind !== 'streak').map((a) => `${a.defId}|${a.month}`))
  const commit = () => {
    if (!editing) return
    const def = defs.find((d) => d.id === editing.id)!
    const raw = editing.text.trim().replace(/\s/g, '')
    const n = raw === '' ? null : Number(raw.includes(',') && !raw.includes('.') ? raw.replace(',', '.') : raw.replace(/,/g, ''))
    setEditing(null)
    if (n !== null && !Number.isFinite(n)) return
    const was = values.get(valueId(def.id, editing.month))?.value ?? null
    if (n !== was) onSave(def, editing.month, n)
  }
  return (
    <section aria-labelledby="mt-table" className="relative min-w-0 rounded-card border border-rim bg-glass shadow-card">
      <h2 id="mt-table" className="px-5 pb-2 pt-5 text-base font-semibold tracking-[-0.005em] max-mobile:px-4">
        {t.routes.metrics.sections[2]}
      </h2>
      <div className="overflow-x-auto rounded-b-card">
        <table className="w-full min-w-[1040px] border-separate border-spacing-0 text-xs">
          <thead>
            <tr className="text-2xs text-muted">
              <th scope="col" className="sticky left-0 z-[1] bg-solid px-4 py-2.5 text-left font-semibold">
                {m.metric}
              </th>
              {months.map((mo) => (
                <th key={mo} scope="col" className="px-1.5 py-2.5 text-right font-semibold capitalize">
                  {monthShort(mo)}
                </th>
              ))}
              <th scope="col" title={m.totalHint} className="px-4 py-2.5 text-right font-semibold">
                {m.total}
              </th>
            </tr>
          </thead>
          <tbody>
            {defs.map((d, row) => (
              <tr key={d.id} className={cn('group', selected === d.id && '[&>*]:bg-[color-mix(in_srgb,var(--pine)_7%,var(--solid))]')}>
                <th scope="row" className="sticky left-0 z-[1] border-t border-line bg-solid px-3 py-2 text-left font-semibold">
                  <span className="flex w-[210px] min-w-0 items-center gap-2 max-mobile:w-[160px]">
                    <MetricMark def={d} />
                    <button type="button" onClick={() => onSelect(d.id)} aria-pressed={selected === d.id} className="min-w-0 flex-1 cursor-pointer truncate text-left hover:underline">
                      {name(d)}
                    </button>
                    {editable && (
                      <span className="hidden group-focus-within:flex group-hover:flex pointer-coarse:flex">
                        {row > 0 && <IconButton label={m.up(name(d))} icon={ArrowUp} size="sm" onClick={() => onUp(d)} />}
                        <IconButton label={m.remove(name(d))} icon={Trash2} size="sm" onClick={() => onRemove(d)} />
                      </span>
                    )}
                  </span>
                </th>
                {months.map((mo) => {
                  const v = values.get(valueId(d.id, mo))
                  const isEditing = editing?.id === d.id && editing.month === mo
                  return (
                    <td key={mo} className="border-t border-line px-1 py-1.5 text-right align-middle">
                      {isEditing ? (
                        <input
                          autoFocus
                          inputMode="decimal"
                          aria-label={m.edit(name(d), monthLong(mo))}
                          value={editing.text}
                          onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                          onBlur={commit}
                          onKeyDown={(e) => (e.key === 'Enter' ? commit() : e.key === 'Escape' ? setEditing(null) : undefined)}
                          className="h-8 w-[88px] rounded-lg border border-line-2 bg-glass-2 px-2 text-right text-xs tabular-nums outline-none focus-visible:border-text"
                        />
                      ) : (
                        <button
                          type="button"
                          disabled={!editable || !!v?.derived}
                          title={v ? (v.derived ? m.worked : m.source[v.source]) : undefined}
                          aria-label={m.edit(name(d), monthLong(mo))}
                          onClick={() => setEditing({ id: d.id, month: mo, text: v ? String(v.value) : '' })}
                          className="grid w-full min-w-[62px] justify-items-end gap-0.5 rounded-lg px-1 py-0.5 enabled:cursor-text enabled:hover:bg-well"
                        >
                          <span className={cn('tabular-nums', v ? 'font-semibold' : 'text-muted')}>{v ? formatValue(t, d, v.value, currency, true) : '·'}</span>
                          {v && <ChangeChip value={change(values, d.id, mo)} strong={strong.has(`${d.id}|${mo}`)} />}
                        </button>
                      )}
                    </td>
                  )
                })}
                <td className="border-t border-line px-4 py-1.5 text-right">
                  <ChangeChip value={yearChange(values, d.id, year)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** The overview's card: every brand's metric alerts, linking to the report. */
export function OverviewAlerts({ className }: { className?: string }) {
  const { t, m, name, monthLong } = useMetricText()
  const { ws } = useWorkspace()
  const list = brandsFor(ws).flatMap((b) => alertsFor(ws, b.id).map((a) => ({ a, b, d: ws.metricDefs.find((x) => x.id === a.defId)! })))
  if (!list.length) return null
  return (
    <Card title={m.overviewTitle} tools={<IconButton label={m.openReport} icon={TrendingUp} href="#/metrics" />} className={className}>
      <ul className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr))]">
        {list.slice(0, 6).map(({ a, b, d }) => {
          const up = a.kind === 'growth'
          return (
            <li key={`${b.id}-${a.defId}-${a.kind}`}>
              <a href="#/metrics" className="flex min-w-0 items-center gap-3 rounded-[18px] border border-line bg-glass-2 p-3 hover:bg-glass-3">
                <BrandMark brand={b} size="sm" />
                <span className="grid min-w-0">
                  <b className="truncate text-xs font-semibold">{name(d)}</b>
                  <small className={cn('truncate text-2xs font-semibold', up ? 'text-good' : 'text-bad')}>
                    {a.kind === 'streak' ? m.alert.streak(a.value, monthLong(a.month)) : up ? m.alert.growth(t.numbers.pct1(a.value), monthLong(a.month)) : m.alert.decline(t.numbers.signedPct1(a.value), monthLong(a.month))}
                  </small>
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
