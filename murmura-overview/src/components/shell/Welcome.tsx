import { useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ArrowLeft, ArrowRight, BarChart3, CalendarDays, Check, Hand, Keyboard, Layers, Lightbulb, PenLine, ShieldCheck, Sparkles } from 'lucide-react'
import { Modal } from '../Modal'
import { Button, cn } from '../ui'
import { isPlanner } from '../../data/planner'
import { useWorkspace } from '../../data/store'
import { loadSetting, saveSetting } from '../../storage'
import { useI18n } from '../../i18n'

const ICONS: Record<string, LucideIcon> = {
  hello: Sparkles,
  brands: Layers,
  calendar: CalendarDays,
  create: PenLine,
  approvals: ShieldCheck,
  byHand: Hand,
  ideas: Lightbulb,
  numbers: BarChart3,
  keys: Keyboard,
}

const seenKey = (memberId: string) => `welcome-seen-${memberId}`
/** Whether this person has been through (or skipped) the tutorial on this browser. */
export const welcomeSeen = (memberId: string) => loadSetting(seenKey(memberId)) === '1'

/**
 * Welcome screen: shown once to each person on their first visit, and again
 * from the account menu → Tutorial. A short tour, step by step, of what they
 * can do — the team's version, or the client's — each step with a shortcut to
 * that page.
 */
export function Welcome({ onClose }: { onClose: () => void }) {
  const { all } = useWorkspace()
  const { t } = useI18n()
  const w = t.welcome
  const me = all.team.find((m) => m.id === all.currentUserId)
  const client = me?.role === 'client'
  const steps = (client ? w.client : w.team).filter((s) => s.key !== 'byHand' || isPlanner(all))
  const [i, setI] = useState(0)
  const step = steps[i]!
  const last = i === steps.length - 1
  const Icon = ICONS[step.key] ?? Sparkles
  const first = me?.name.split(' ')[0] ?? ''
  const title = typeof step.title === 'function' ? step.title(first) : step.title

  const done = () => {
    if (me) saveSetting(seenKey(me.id), '1')
    onClose()
  }
  const go = (href: string) => {
    done()
    window.location.hash = href
  }

  return (
    <Modal
      open
      onClose={done}
      size="lg"
      title={title}
      sub={w.step(i + 1, steps.length)}
      onSubmit={() => (last ? done() : setI(i + 1))}
      footer={
        <>
          {!last && (
            <Button variant="ghost" onClick={done} className="mr-auto">
              {w.skip}
            </Button>
          )}
          {i > 0 && (
            <Button variant="ghost" icon={ArrowLeft} onClick={() => setI(i - 1)} className={cn(last && 'mr-auto')}>
              {w.back}
            </Button>
          )}
          <Button type="submit" icon={last ? Check : ArrowRight}>
            {last ? w.start : w.next}
          </Button>
        </>
      }
    >
      <div className="grid gap-5 tablet:grid-cols-[230px_minmax(0,1fr)]">
        {/* The step's picture: its icon over the app's own colours, and what it covers. */}
        <div aria-hidden className="relative grid min-h-[200px] place-items-center overflow-hidden rounded-[22px] border border-line bg-bg p-5 max-tablet:min-h-[150px]">
          <i className="absolute -left-12 -top-14 size-44 rounded-full opacity-90 blur-2xl" style={{ background: 'var(--mesh-a)' }} />
          <i className="absolute -bottom-16 -right-12 size-48 rounded-full opacity-90 blur-2xl" style={{ background: 'var(--mesh-b)' }} />
          <div key={step.key} className="relative grid animate-rise justify-items-center gap-3">
            <span className="grid size-[74px] place-items-center rounded-[24px] bg-pill text-on-pill shadow-pop">
              <Icon size={34} strokeWidth={1.75} />
            </span>
            <span className="flex max-w-[200px] flex-wrap justify-center gap-1.5">
              {step.chips.map((c) => (
                <span key={c} className="rounded-full border border-rim bg-glass px-2.5 py-1 text-[11.5px] font-semibold shadow-card">
                  {c}
                </span>
              ))}
            </span>
          </div>
        </div>

        <div className="grid content-start gap-3.5">
          <p className="text-md leading-[1.5]">{step.text}</p>
          <ul className="grid gap-2">
            {step.points.map((p) => (
              <li key={p} className="flex items-start gap-2 text-sm leading-[1.45] text-muted">
                <Check size={16} aria-hidden className="mt-0.5 shrink-0 text-pine" />
                {p}
              </li>
            ))}
          </ul>
          {'href' in step && step.href && (
            <Button variant="ghost" size="sm" icon={ArrowRight} onClick={() => go(step.href!)} className="w-fit">
              {w.open}
            </Button>
          )}
          <nav aria-label={w.dots} className="mt-1 flex flex-wrap gap-1.5">
            {steps.map((s, n) => (
              <button
                key={s.key}
                type="button"
                aria-label={w.goTo(n + 1)}
                aria-current={n === i ? 'step' : undefined}
                onClick={() => setI(n)}
                className={cn('h-2 cursor-pointer rounded-full transition-[width,background] duration-200', n === i ? 'w-6 bg-pill' : 'w-2 bg-line-2 hover:bg-muted')}
              />
            ))}
          </nav>
        </div>
      </div>
    </Modal>
  )
}
