import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LucideProvider } from 'lucide-react'
import { CloudOff, Wifi } from 'lucide-react'
import { AuthGate, Unreachable } from './components/auth/AuthGate'
import { AppFrame, Dock, Mesh, MobileNav, TopBar } from './components/AppShell'
import { IdeaDialog } from './components/collab/Ideas'
import { Welcome, welcomeSeen } from './components/shell/Welcome'
import { THEME_KEYS, paletteOf, themeVars } from './data/brandTheme'
import { Card } from './components/ui'
import { ShortcutsDrawer } from './components/Drawer'
import type { ThemePref } from './components/shell/Account'
import { Finder } from './components/shell/Finder'
import { SignIn } from './components/shell/SignIn'
import { ToastProvider, useToast } from './components/Toast'
import { PostDrawer } from './components/calendar/PostDrawer'
import { usePostActions } from './components/usePostActions'
import { I18nProvider, useI18n } from './i18n'
import { workspace } from './data/mock'
import { loadSetting, saveSetting } from './storage'
import { isPlanner, routeShown } from './data/planner'
import { canOpen } from './data/permissions'
import { matchRoute, tabRoutes } from './data/routes'
import type { RouteId } from './data/routes'
import { selectOverview } from './data/selectors'
import { WorkspaceProvider, useWorkspace } from './data/store'
import type { ClockOrigin } from './data/store'
import { detect } from './data/server'
import type { Backend } from './data/server'
import { Ga4Provider, withSavedWebsites } from './data/ga4Store'
import type { NavItem } from './data/types'
import { Analytics } from './pages/Analytics'
import { Approvals } from './pages/Approvals'
import { Calendar } from './pages/Calendar'
import { Channels } from './pages/Channels'
import { Compose } from './pages/Compose'
import { Creators } from './pages/Creators'
import { Inbox } from './pages/Inbox'
import { Listening } from './pages/Listening'
import { Metrics } from './pages/Metrics'
import { Campaigns } from './pages/Campaigns'
import { Overview } from './pages/Overview'

type Theme = 'light' | 'dark'

/** Pages behind "G then …", as in the reference. */
const GO: Record<string, RouteId> = { o: 'overview', c: 'compose', l: 'calendar', i: 'inbox', a: 'analytics', n: 'listening', s: 'settings', p: 'approvals', t: 'team' }

function useHash() {
  const [hash, setHash] = useState(() => window.location.hash || '#/overview')
  useEffect(() => {
    const onChange = () => setHash(window.location.hash || '#/overview')
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return hash
}

/** Light, dark or the system's; the dock's toggle sets the opposite of what shows. */
function useTheme() {
  const [pref, setPref] = useState<ThemePref>(() => (loadSetting('theme') as ThemePref) || 'light')
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = () => setSystemDark(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const theme: Theme = pref === 'system' ? (systemDark ? 'dark' : 'light') : pref
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  useEffect(() => saveSetting('theme', pref), [pref])
  return { theme, pref, setPref, toggle: () => setPref(theme === 'dark' ? 'light' : 'dark') }
}

/** Mock "now": the workspace clock, ticking along with real time in whole seconds. */
function useMockNow(origin: ClockOrigin) {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 15_000)
    return () => clearInterval(id)
  }, [])
  return new Date(origin.mock + Math.floor((Date.now() - origin.real) / 1000) * 1000)
}

export default function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <LucideProvider size={20} strokeWidth={1.7}>
          <Root />
        </LucideProvider>
      </ToastProvider>
    </I18nProvider>
  )
}

/** The sample workspace, for "Start with sample data" on a new server. */
const sample = async () => workspace

/**
 * The demo (everything in this browser) or a Kataru server (accounts, one
 * workspace shared by the team): whichever answers (data/server.ts).
 */
function Root() {
  const [backend, setBackend] = useState<Backend | null>(null)
  const probe = useCallback(() => {
    setBackend(null)
    void detect().then(setBackend)
  }, [])
  useEffect(probe, [probe])
  if (!backend) return <Mesh />
  if (backend.kind === 'unreachable')
    return (
      <>
        <Mesh />
        <Unreachable onRetry={probe} />
      </>
    )
  if (backend.kind === 'server')
    return (
      <AuthGate initial={backend.session} sample={sample}>
        <Ga4Provider>
          <Shell />
          <SyncNotices />
        </Ga4Provider>
      </AuthGate>
    )
  return (
    <WorkspaceProvider seed={workspace} withSettings={withSavedWebsites}>
      <Ga4Provider>
        <Shell />
      </Ga4Provider>
    </WorkspaceProvider>
  )
}

/** Says so when changes can't reach the server, and when they get through again. */
function SyncNotices() {
  const { server } = useWorkspace()
  const { t } = useI18n()
  const toast = useToast()
  const was = useRef(server?.status)
  useEffect(() => {
    const now = server?.status
    if (now === 'offline' && was.current !== 'offline') toast({ text: t.auth.sync.offline, icon: CloudOff })
    else if (was.current === 'offline' && now !== 'offline') toast({ text: t.auth.sync.back, icon: Wifi })
    was.current = now
  }, [server?.status, t, toast])
  return null
}

function Shell() {
  const { ws, all, clock } = useWorkspace()
  const { t } = useI18n()
  const hash = useHash()
  const { theme, pref, setPref, toggle: toggleTheme } = useTheme()
  const [finder, setFinder] = useState(false)
  const [capture, setCapture] = useState(false)
  const [tour, setTour] = useState(false)
  const [shortcuts, setShortcuts] = useState(false)

  // The picked brand's own colours, while it is picked (brandTheme.ts).
  const palette = paletteOf(all.brands.find((b) => b.id === all.brandScope))
  const paletteKey = palette ? `${palette.primary}${palette.secondary}${palette.accent}${theme}` : ''
  useEffect(() => {
    if (!palette) return
    const root = document.documentElement
    Object.entries(themeVars(palette, theme === 'dark')).forEach(([k, v]) => root.style.setProperty(k, v))
    return () => THEME_KEYS.forEach((k) => root.style.removeProperty(k))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paletteKey])

  // ⌘K / Ctrl+K anywhere; elsewhere single keys, not while typing or with a dialog open, and not when a page already used the key.
  useEffect(() => {
    if (!ws.signedIn) return
    let g = 0
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setFinder((v) => !v)
        return
      }
      const typing = (e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')
      if (e.defaultPrevented || typing || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
      const k = e.key.toLowerCase()
      if (g && Date.now() - g < 1200 && GO[k]) {
        window.location.hash = `#/${GO[k]}`
        g = 0
        return
      }
      g = 0
      if (k === 'g') g = Date.now()
      else if (e.key === '/') {
        e.preventDefault()
        setFinder(true)
      } else if (k === 'n') {
        e.preventDefault()
        window.location.hash = '#/compose'
      } else if (e.key === '?') setShortcuts(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ws.signedIn])
  const now = useMockNow(clock)
  const minuteKey = Math.floor(now.getTime() / 60_000)
  // Recompute once a minute (or when the data changes): countdowns and "x min ago" only change that often.
  const model = useMemo(() => selectOverview(ws, new Date(minuteKey * 60_000), t, all.brands), [ws, all.brands, minuteKey, t])

  // Posts opened from the shell (Today's queue, search) show in the same drawer as on the calendar.
  const [openPost, setOpenPost] = useState<string | null>(null)

  const route = matchRoute(hash)
  // Planner mode has no inbox, analytics or listening: those links land on the overview.
  const routeId = routeShown(ws, route.id) ? route.id : 'overview'
  const planner = isPlanner(ws)
  const page = t.routes[routeId]

  const openContact = routeId === 'inbox' ? ws.conversations.find((c) => c.id === hash.split('/')[2])?.contact.name : undefined

  useEffect(() => {
    document.title = t.shell.documentTitle(page.label, openContact)
  }, [t, page, openContact])

  // Only the pages this person can use (a client has no composer).
  const tabs: NavItem[] = tabRoutes.filter((r) => canOpen(ws, ws.currentUserId, r.id)).map((r) => ({
    id: r.id,
    label: t.routes[r.id].label,
    href: r.path,
    badge: r.path === '#/inbox' ? model.badges.inbox : r.path === '#/approvals' ? model.badges.approvals : undefined,
  }))

  if (!ws.signedIn)
    return (
      <>
        <Mesh />
        <SignIn />
      </>
    )

  return (
    <>
      <Mesh />
      <AppFrame>
        <TopBar tabs={tabs} activeTab={routeId} user={model.user} now={now} theme={pref} onTheme={setPref} onSearch={() => setFinder(true)} onShortcuts={() => setShortcuts(true)} onIdea={() => setCapture(true)} onTutorial={() => setTour(true)} />
        <main id="main" className="relative">
          {routeId === 'overview' ? (
            <Overview model={model} now={now} />
          ) : routeId === 'calendar' ? (
            <Calendar now={now} hash={hash} />
          ) : routeId === 'inbox' ? (
            <Inbox now={now} hash={hash} />
          ) : routeId === 'analytics' ? (
            <Analytics now={now} hash={hash} />
          ) : routeId === 'metrics' ? (
            <Metrics now={now} />
          ) : routeId === 'approvals' ? (
            <Approvals now={now} />
          ) : routeId === 'compose' ? (
            <Compose now={now} hash={hash} />
          ) : routeId === 'listening' ? (
            <Listening now={now} />
          ) : routeId === 'channels' ? (
            <Channels now={now} hash={hash} />
          ) : routeId === 'campaigns' ? (
            <Campaigns now={now} />
          ) : routeId === 'creators' ? (
            <Creators now={now} />
          ) : (
            <Card title={page.title} className="max-w-3xl">
              <p className="text-sm text-muted">
                {t.shell.notRecreated(
                  ['#/overview', '#/compose', '#/calendar', '#/inbox', '#/approvals', '#/analytics', '#/listening', '#/channels', '#/creators'].map((r) => (
                    <code key={r} className="font-semibold text-text">
                      {r}
                    </code>
                  )),
                )}
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {page.sections.map((s) => (
                  <li key={s} className="rounded-full border border-line bg-glass-2 px-3 py-1.5 text-2xs font-semibold">
                    {s}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </main>
      </AppFrame>
      <Dock route={routeId} theme={theme} onToggleTheme={toggleTheme} channelsNeedAttention={model.badges.channelsNeedAttention} now={now} onOpenPost={setOpenPost} onSearch={() => setFinder(true)} />
      <MobileNav
        route={routeId}
        theme={theme}
        onToggleTheme={toggleTheme}
        inboxUnread={model.badges.inbox}
        approvals={model.badges.approvals}
        planner={planner}
        now={now}
        onOpenPost={setOpenPost}
        onSearch={() => setFinder(true)}
      />
      <PostDrawerHost id={openPost} now={now} onClose={() => setOpenPost(null)} />
      <Finder open={finder} onClose={() => setFinder(false)} onOpenPost={setOpenPost} />
      {(tour || !welcomeSeen(ws.currentUserId)) && <Welcome onClose={() => setTour(false)} />}
      {capture && <IdeaDialog now={now} defaultBrand={null} onClose={() => setCapture(false)} />}
      <ShortcutsDrawer open={shortcuts} onClose={() => setShortcuts(false)} />
    </>
  )
}

/** The post drawer for posts opened outside a page. */
function PostDrawerHost({ id, now, onClose }: { id: string | null; now: Date; onClose: () => void }) {
  const { ws } = useWorkspace()
  const { publish, duplicate, remove } = usePostActions(now, onClose)
  const post = id ? (ws.posts.find((p) => p.id === id) ?? null) : null
  return (
    <PostDrawer
      post={post}
      brand={post ? ws.brands.find((b) => b.id === post.brandId) : undefined}
      author={post ? ws.team.find((m) => m.id === post.authorId) : undefined}
      now={now}
      onClose={onClose}
      onPublish={publish}
      onDuplicate={duplicate}
      onDelete={remove}
    />
  )
}
