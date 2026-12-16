import { X } from 'lucide-react'
import { METRIC_FACETS, METRIC_GROUPS, facetOf, groupOf, matchesFilter, isFiltered, sourceOf } from '../../data/metrics'
import type { MetricFacet, MetricFilter, MetricGroup, MetricSource } from '../../data/metrics'
import { NETWORK_LABEL } from '../../data/selectors'
import type { MetricDef, NetworkId } from '../../data/types'
import { NetIcon, cn } from '../ui'
import { useMetricText } from './Report'

const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])

/**
 * The metrics' filter, above the chart and the table (nothing moves when it
 * changes): what kind of place (social networks, website, podcast, shop),
 * then which of them (Instagram, Facebook…), then what the number tells
 * (audience, reach, engagement, conversions). Several picks per row; each
 * option shows how many metrics it holds with the other rows applied, and
 * options with none are left out.
 */
export function MetricFilters({ defs, value, onChange }: { defs: MetricDef[]; value: MetricFilter; onChange: (f: MetricFilter) => void }) {
  const { m } = useMetricText()
  const f = m.filter
  const count = (next: MetricFilter) => defs.filter((d) => matchesFilter(d, next)).length

  const groups = METRIC_GROUPS.filter((g) => defs.some((d) => groupOf(sourceOf(d)) === g))
  // Sources of the groups in view (all groups when none is picked), in the order the metrics are listed.
  const sources = [...new Set(defs.map(sourceOf))].filter((s) => (!value.groups.length || value.groups.includes(groupOf(s))) && s !== 'other')
  const facets = METRIC_FACETS.filter((x) => defs.some((d) => facetOf(d) === x))

  const pickGroup = (g: MetricGroup) => {
    const groupsNext = toggle(value.groups, g)
    // Leaving a group drops the sources picked in it.
    onChange({ ...value, groups: groupsNext, sources: value.sources.filter((s) => !groupsNext.length || groupsNext.includes(groupOf(s))) })
  }
  const label = (s: MetricSource) => NETWORK_LABEL[s as NetworkId] ?? m.sources[s] ?? s

  return (
    <div role="group" aria-label={f.label} className="grid gap-2.5">
      <Row title={f.group}>
        {groups.map((g) => (
          <Chip key={g} on={value.groups.includes(g)} onClick={() => pickGroup(g)} n={count({ ...value, groups: [g], sources: value.sources.filter((s) => groupOf(s) === g) })}>
            {f.groups[g]}
          </Chip>
        ))}
      </Row>
      {sources.length > 1 && (
        <Row title={f.source}>
          {sources.map((s) => (
            <Chip key={s} on={value.sources.includes(s)} onClick={() => onChange({ ...value, sources: toggle(value.sources, s) })} n={count({ ...value, groups: [groupOf(s)], sources: [s] })} icon={s in NETWORK_LABEL ? <NetIcon network={s as NetworkId} size="xs" /> : undefined}>
              {label(s)}
            </Chip>
          ))}
        </Row>
      )}
      {facets.length > 1 && (
        <Row title={f.facet}>
          {facets.map((x: MetricFacet) => (
            <Chip key={x} on={value.facets.includes(x)} onClick={() => onChange({ ...value, facets: toggle(value.facets, x) })} n={count({ ...value, facets: [x] })} hint={f.facetHints[x]}>
              {f.facets[x]}
            </Chip>
          ))}
        </Row>
      )}
      {isFiltered(value) && (
        <p className="flex flex-wrap items-center gap-2 text-2xs text-muted">
          {f.showing(count(value), defs.length)}
          <button type="button" onClick={() => onChange({ groups: [], sources: [], facets: [] })} className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 font-semibold text-text hover:bg-glass-2">
            <X className="size-3.5" aria-hidden />
            {f.clear}
          </button>
        </p>
      )}
    </div>
  )
}

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-[86px] shrink-0 text-2xs font-semibold text-muted max-mobile:w-full">{title}</span>
      {children}
    </div>
  )
}

function Chip({ on, onClick, n, icon, hint, children }: { on: boolean; onClick: () => void; n: number; icon?: React.ReactNode; hint?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={hint}
      onClick={onClick}
      className={cn('inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-2xs font-semibold', on ? 'border-transparent bg-pill text-on-pill' : 'border-rim bg-glass-2 hover:bg-glass-3')}
    >
      {icon && <span aria-hidden className="contents">{icon}</span>}
      {children}
      <span className={cn('tabular-nums', on ? 'opacity-70' : 'text-muted')}>{n}</span>
    </button>
  )
}
