import { CATALOG, monthKey, suggestedKeys, valueId } from './metrics.ts'
import type { Channel, MetricDef, MetricValue } from './types.ts'

/**
 * The demo's monthly report: for each brand, its suggested metrics (plus a
 * website and, for the furniture shop, the shop's numbers) from January 2025
 * to the demo's month, with a little seasonality and a few jumps and dips
 * so the alerts have something to say.
 */
export function sampleMetrics(channels: Channel[], brands: { id: string }[], until: string): { defs: MetricDef[]; values: MetricValue[] } {
  const defs: MetricDef[] = []
  const values: MetricValue[] = []
  const [endY, endM] = until.split('-').map(Number) as [number, number]
  let seed = 41
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (const b of brands) {
    const keys = [...suggestedKeys(channels, b.id), ...(b.id === 'hh' ? ['shop.orders', 'shop.revenue', 'shop.aov', 'shop.conversionRate'] : [])]
    keys.forEach((key, order) => {
      const entry = CATALOG.find((c) => c.key === key)!
      const def: MetricDef = { id: `m-${b.id}-${key.replace('.', '-')}`, brandId: b.id, key, kind: entry.kind, order }
      defs.push(def)
      // Worked-out metrics (rates, new followers, posts) need no values.
      if (entry.derive) return
      const followers = channels.find((c) => c.brandId === b.id && key.startsWith(`${c.network}.`))?.followers ?? 4000
      let total = followers * 0.82
      for (let y = 2025; y <= endY; y++)
        for (let m = 0; m < 12; m++) {
          if (y === endY && m >= endM) break
          const season = 1 + 0.25 * Math.sin(((m + 2) / 12) * 2 * Math.PI)
          // A big month now and then, and a slump in last month's views on Instagram.
          const jolt = rnd() < 0.12 ? 1.6 + rnd() : rnd() < 0.1 ? 0.45 : 1
          const last = y === endY && m === endM - 1
          let v: number
          if (entry.kind === 'total') {
            total *= 1 + (0.004 + rnd() * 0.018) * (last ? 0.3 : 1)
            v = Math.round(total)
          } else if (entry.unit === 'percent') v = Math.round((entry.type === 'ctr' ? 4 + rnd() * 4 : 35 + rnd() * 30) * 10) / 10
          else if (entry.unit === 'seconds') v = Math.round((entry.source === 'youtube' ? 150 + rnd() * 90 : 6 + rnd() * 8) * 10) / 10
          else {
            const per: Record<string, number> = { views: 3.2, reach: 1.4, interactions: 0.09, shares: 0.012, saves: 0.01, profileVisits: 0.05, linkClicks: 0.008, watchHours: 0.6, visits: 0.18, fromSocial: 0.07, users: 0.14, conversions: 0.004 }
            const base = entry.type === 'orders' ? 140 : entry.type === 'revenue' ? 6200 : followers * (per[entry.type] ?? 0.05)
            v = Math.round(base * season * jolt * (last && key === 'instagram.views' ? 0.38 : 1) * (0.85 + rnd() * 0.3))
          }
          const month = monthKey(y, m)
          values.push({ id: valueId(def.id, month), brandId: b.id, defId: def.id, month, value: v, source: 'import' })
        }
    })
  }
  return { defs, values }
}
