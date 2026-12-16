import { useState } from 'react'
import { Check, Target } from 'lucide-react'
import { Modal } from '../Modal'
import { useToast } from '../Toast'
import { BrandMark, Button, Card, NetIcon, cn } from '../ui'
import { can } from '../../data/access'
import { dayKey, fromKey } from '../../data/calendar'
import { goalRows, openSlots } from '../../data/goals'
import { NETWORK_LABEL } from '../../data/selectors'
import { useWorkspace } from '../../data/store'
import type { Brand, NetworkId, Post } from '../../data/types'
import { useI18n } from '../../i18n'

/**
 * Weekly goal (planner): each brand's posts a week per network against what is
 * planned this week, and open slots — the free days ahead for the missing posts,
 * each starting a post for that brand and network on that day.
 */
export function GoalCard({ week, posts, brands, now }: { week: Date[]; posts: Post[]; brands: Brand[]; now: Date }) {
  const { ws } = useWorkspace()
  const { t } = useI18n()
  const g = t.goals
  const [editing, setEditing] = useState(false)
  const days = week.map(dayKey)
  const rows = goalRows(brands, posts, days[0]!, days[6]!)
  const slots = openSlots(rows, posts, days, dayKey(now))
  const editable = can(ws, ws.currentUserId, 'settings.manage')
  const byBrand = brands.map((b) => ({ b, rows: rows.filter((r) => r.brandId === b.id) })).filter((x) => x.rows.length)

  return (
    <Card
      title={g.title}
      sub={g.sub}
      pad="p-[18px]"
      tools={
        editable ? (
          <Button size="sm" variant="ghost" icon={Target} onClick={() => setEditing(true)}>
            {g.edit}
          </Button>
        ) : undefined
      }
    >
      {byBrand.length === 0 ? (
        <p className="px-1.5 py-2 text-xs text-muted">{g.none}</p>
      ) : (
        <div className="grid gap-3.5">
          {byBrand.map(({ b, rows }) => (
            <div key={b.id} className="grid gap-2">
              <span className="flex items-center gap-2 text-xs font-bold">
                <BrandMark brand={b} size="xs" />
                {b.name}
              </span>
              <ul className="grid gap-1.5">
                {rows.map((r) => {
                  const met = r.count >= r.goal
                  return (
                    <li key={r.network} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-xs font-semibold">
                      <NetIcon network={r.network} size="sm" />
                      <span className="block h-2 overflow-hidden rounded-full bg-well" title={NETWORK_LABEL[r.network]}>
                        <span className={cn('block h-full rounded-full', met ? 'bg-pine' : 'bg-butter')} style={{ width: `${Math.min(100, (r.count / r.goal) * 100)}%` }} />
                      </span>
                      <b className={cn('inline-flex items-center gap-1 tabular-nums', met && 'text-pine')}>
                        {met && <Check size={13} aria-label={g.done} />}
                        {r.count}/{r.goal}
                      </b>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          {slots.length > 0 && (
            <div className="grid gap-2 border-t border-line pt-3">
              <b className="text-xs font-bold">{g.open(slots.length)}</b>
              <p className="text-[11.5px] text-muted">{g.slotsHint}</p>
              <ul className="flex flex-wrap gap-1.5">
                {slots.map((s) => {
                  const at = fromKey(s.day).getTime() + 10 * 3_600_000
                  const brand = brands.find((b) => b.id === s.brandId)
                  return (
                    <li key={`${s.brandId}-${s.network}-${s.day}`}>
                      <a
                        href={`#/compose?at=${at}&brand=${s.brandId}&net=${s.network}`}
                        title={`${brand?.name ?? ''} · ${NETWORK_LABEL[s.network]}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-line-2 bg-glass-2 px-2.5 text-[11.5px] font-semibold hover:border-text"
                      >
                        <NetIcon network={s.network} size="xs" />
                        {t.dates.weekdayHead(fromKey(s.day))} {fromKey(s.day).getUTCDate()}
                        {brands.length > 1 && brand && <span className="text-muted">· {brand.initials}</span>}
                      </a>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>
      )}
      {editing && <GoalDialog brands={brands} onClose={() => setEditing(false)} />}
    </Card>
  )
}

function GoalDialog({ brands, onClose }: { brands: Brand[]; onClose: () => void }) {
  const { ws, undoable } = useWorkspace()
  const { t } = useI18n()
  const toast = useToast()
  const g = t.goals
  // Networks each brand has channels on (and any it already has a goal for).
  const netsOf = (b: Brand) => [...new Set([...ws.channels.filter((c) => c.brandId === b.id).map((c) => c.network), ...(Object.keys(b.postingGoal ?? {}) as NetworkId[])])]
  const [goals, setGoals] = useState<Record<string, Partial<Record<NetworkId, number>>>>(() => Object.fromEntries(brands.map((b) => [b.id, { ...(b.postingGoal ?? {}) }])))
  const submit = () => {
    for (const b of brands) {
      const next = Object.fromEntries(Object.entries(goals[b.id] ?? {}).filter(([, n]) => (n ?? 0) > 0)) as Partial<Record<NetworkId, number>>
      const same = JSON.stringify(next) === JSON.stringify(Object.fromEntries(Object.entries(b.postingGoal ?? {}).filter(([, n]) => (n ?? 0) > 0)))
      if (same) continue
      const brand: Brand = { ...b, postingGoal: next }
      if (!Object.keys(next).length) delete brand.postingGoal
      undoable({ type: 'saveBrand', brand })
    }
    toast({ text: g.saved, icon: Target })
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={g.dialogTitle}
      sub={g.dialogSub}
      onSubmit={submit}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t.campaigns.cancel}
          </Button>
          <Button type="submit">{t.campaigns.save}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        {brands.map((b) => (
          <fieldset key={b.id} className="grid gap-2">
            <legend className="mb-1 flex items-center gap-2 text-sm font-bold">
              <BrandMark brand={b} size="xs" />
              {b.name}
            </legend>
            <div className="grid grid-cols-2 gap-2 max-mobile:grid-cols-1">
              {netsOf(b).map((n) => (
                <label key={n} className="flex items-center gap-2 rounded-[14px] border border-line-2 bg-glass-2 px-3 py-1.5 text-sm font-semibold">
                  <NetIcon network={n} size="sm" />
                  <span className="min-w-0 flex-1 truncate">{NETWORK_LABEL[n]}</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    inputMode="numeric"
                    aria-label={`${b.name} · ${NETWORK_LABEL[n]}`}
                    value={goals[b.id]?.[n] ?? 0}
                    onChange={(e) => setGoals((cur) => ({ ...cur, [b.id]: { ...cur[b.id], [n]: Math.max(0, Math.min(50, Math.round(Number(e.target.value) || 0))) } }))}
                    className="h-9 w-16 rounded-[10px] border border-line-2 bg-solid px-2 text-right tabular-nums outline-none focus-visible:border-text"
                  />
                  <span className="text-2xs text-muted">{g.perWeek}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </Modal>
  )
}
