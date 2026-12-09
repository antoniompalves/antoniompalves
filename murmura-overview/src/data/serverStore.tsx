import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { revertOf } from './reducer'
import type { WorkspaceAction } from './reducer'
import { plannerView } from './planner'
import { personal, scopeView } from './scope'
import { api } from './server'
import type { SessionInfo, SessionUser, Snapshot } from './server'
import { WorkspaceContext } from './store'
import type { ClockOrigin, ServerLink } from './store'
import { SyncEngine } from './syncEngine'
import type { SyncEvents } from './syncEngine'

interface Props {
  first: Snapshot
  user: SessionUser
  session: SessionInfo
  events: SyncEvents
  signOut: () => Promise<void>
  children: ReactNode
}

/**
 * The shared workspace on a Kataru server, offered to the pages exactly as the
 * demo's (useWorkspace), so every page works the same: changes are applied
 * at once and sent to the server, and everyone's changes stream back in
 * (syncEngine.ts). The brand switcher stays in this browser.
 */
export function ServerWorkspaceProvider({ first, user, session, events, signOut, children }: Props) {
  // The engine calls back through refs, so it lives as long as the session.
  const handlers = useRef(events)
  handlers.current = events
  const [engine] = useState(
    () =>
      new SyncEngine(first, {
        refused: (m, c) => handlers.current.refused(m, c),
        signedOut: (c) => handlers.current.signedOut(c),
        mfaRequired: () => handlers.current.mfaRequired(),
        restored: (n) => handlers.current.restored?.(n),
      }),
  )
  useEffect(() => {
    engine.connect()
    return () => engine.close()
  }, [engine])

  const shared = useSyncExternalStore(engine.subscribe, engine.view)
  const status = useSyncExternalStore(engine.subscribe, () => engine.status)
  const settled = useSyncExternalStore(engine.subscribe, () => engine.settled)
  const everyone = useSyncExternalStore(engine.subscribe, () => engine.presence)
  const presence = useMemo(() => everyone.filter((p) => p.memberId !== user.memberId), [everyone, user.memberId])

  // Where this person is: said on every page change and every 20 s while the app is open.
  useEffect(() => {
    const say = () => void api('POST', '/presence', { where: window.location.hash || '#/overview' }).catch(() => undefined)
    say()
    const id = window.setInterval(say, 20_000)
    window.addEventListener('hashchange', say)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('hashchange', say)
    }
  }, [])
  const [brandScope, setBrandScope] = useState<string | null>(null)

  // Leaving with changes still on their way that this browser can't keep: the browser asks first.
  const kept = useSyncExternalStore(engine.subscribe, () => engine.persisted)
  useEffect(() => {
    if (settled || kept) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [settled, kept])

  const all = useMemo(() => {
    // A brand they no longer see (access changed) falls back to every brand.
    const scope = brandScope && shared.brands.some((b) => b.id === brandScope) ? brandScope : null
    return { ...shared, currentUserId: user.memberId, brandScope: scope, signedIn: true }
  }, [shared, brandScope, user.memberId])

  const dispatch = useCallback(
    (a: WorkspaceAction) => {
      if (a.type === 'scope') setBrandScope(a.brandId)
      else if (a.type === 'signOut') void signOut()
      else engine.dispatch(a)
    },
    [engine, signOut],
  )

  // The workspace started requiring two-step verification and this person has none yet.
  const mine = all.team.find((m) => m.id === user.memberId)
  const mustEnroll = all.settings.requireMfa && !mine?.mfa && !user.method.startsWith('sso:')
  useEffect(() => {
    if (mustEnroll) handlers.current.mfaRequired()
  }, [mustEnroll])

  const latest = useRef(all)
  latest.current = all
  const undoable = useCallback(
    (...actions: WorkspaceAction[]) => {
      const { after, undo } = revertOf(latest.current, actions)
      latest.current = after
      actions.forEach(dispatch)
      return () => dispatch(undo)
    },
    [dispatch],
  )

  // Real time: the server's clock is the clock.
  const [clock] = useState<ClockOrigin>(() => ({ mock: Date.now(), real: Date.now() }))
  const reset = useCallback(() => undefined, [])
  const server: ServerLink = useMemo(() => ({ status, settled, user, company: all.settings.name, sso: session.sso, mail: session.mail, signOut, presence }), [status, settled, user, all.settings.name, session.sso, session.mail, signOut, presence])
  const view = useMemo(() => plannerView(personal(scopeView(all))), [all])
  return <WorkspaceContext.Provider value={{ ws: view, all, dispatch, undoable, clock, reset, mode: 'server', server }}>{children}</WorkspaceContext.Provider>
}
