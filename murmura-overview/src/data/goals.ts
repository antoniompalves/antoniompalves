import type { Brand, NetworkId, Post, Workspace, WorkSession } from './types.ts'

/* Weekly posting goal (per brand, per network) and work sessions on the timetable. */

export interface GoalRow {
  brandId: string
  network: NetworkId
  goal: number
  /** Posts that week on that network (anything but drafts). */
  count: number
}

const dayOf = (iso: string) => iso.slice(0, 10)

/** Progress against each brand's weekly goal, for the week [first, last] (YYYY-MM-DD). */
export function goalRows(brands: Brand[], posts: Post[], first: string, last: string): GoalRow[] {
  const rows: GoalRow[] = []
  for (const b of brands) {
    for (const [net, goal] of Object.entries(b.postingGoal ?? {}) as [NetworkId, number][]) {
      if (!goal) continue
      const count = posts.filter((p) => p.brandId === b.id && p.status !== 'draft' && p.networks.includes(net) && dayOf(p.scheduledAt) >= first && dayOf(p.scheduledAt) <= last).length
      rows.push({ brandId: b.id, network: net, goal, count })
    }
  }
  return rows
}

export interface OpenSlot {
  brandId: string
  network: NetworkId
  /** Suggested day, YYYY-MM-DD. */
  day: string
}

/**
 * Where the missing posts could go: the days still ahead this week that have no
 * post for that brand and network, spread out across the week.
 */
export function openSlots(rows: GoalRow[], posts: Post[], days: string[], today: string): OpenSlot[] {
  const out: OpenSlot[] = []
  for (const r of rows) {
    const missing = r.goal - r.count
    if (missing <= 0) continue
    const taken = new Set(posts.filter((p) => p.brandId === r.brandId && p.status !== 'draft' && p.networks.includes(r.network)).map((p) => dayOf(p.scheduledAt)))
    const free = days.filter((d) => d >= today && !taken.has(d))
    if (!free.length) continue
    const n = Math.min(missing, free.length)
    // Evenly spaced picks from the free days.
    const picks = new Set(Array.from({ length: n }, (_, i) => free[Math.floor(((i + 0.5) * free.length) / n)]!))
    picks.forEach((day) => out.push({ brandId: r.brandId, network: r.network, day }))
  }
  return out.sort((a, b) => a.day.localeCompare(b.day))
}

/* ── sessions ── */

export const SESSION_KINDS = ['shoot', 'edit', 'write', 'plan', 'other'] as const

export const sessionsIn = (ws: Workspace, first: string, last: string) => (ws.sessions ?? []).filter((s) => dayOf(s.start) >= first && dayOf(s.start) <= last)

/** The same session moved to a new start, keeping its length. */
export function moveSession(s: WorkSession, start: Date): WorkSession {
  const len = Date.parse(s.end) - Date.parse(s.start)
  return { ...s, start: start.toISOString(), end: new Date(start.getTime() + Math.max(len, 15 * 60_000)).toISOString() }
}

export interface Placed<T> {
  item: T
  lane: number
  lanes: number
}

/** Side-by-side lanes for overlapping blocks in one day column. */
export function lay<T>(items: T[], range: (x: T) => [number, number]): Placed<T>[] {
  const sorted = [...items].sort((a, b) => range(a)[0] - range(b)[0] || range(b)[1] - range(a)[1])
  const placed: Placed<T>[] = []
  let group: Placed<T>[] = []
  let ends: number[] = []
  let groupEnd = -Infinity
  const close = () => {
    group.forEach((g) => (g.lanes = ends.length))
    group = []
    ends = []
  }
  for (const it of sorted) {
    const [s, e] = range(it)
    if (s >= groupEnd) {
      close()
      groupEnd = -Infinity
    }
    let lane = ends.findIndex((x) => x <= s)
    if (lane < 0) lane = ends.push(e) - 1
    else ends[lane] = e
    groupEnd = Math.max(groupEnd, e)
    const p = { item: it, lane, lanes: 1 }
    group.push(p)
    placed.push(p)
  }
  close()
  return placed
}
