import { useEffect, useState } from 'react'
import { Check, Eye, Link, Lock, RefreshCw, Unlink } from 'lucide-react'
import { useToast } from '../Toast'
import { ConfirmDialog } from '../Modal'
import { Badge, Button, Card, NetIcon } from '../ui'
import { can, lockTitle } from '../../data/permissions'
import { ApiError, api } from '../../data/server'
import { useWorkspace } from '../../data/store'
import { useI18n } from '../../i18n'

/**
 * Planner mode, #/channels: a read-only Meta sign-in. The server keeps the
 * Page tokens and reads Instagram and Facebook followers and post numbers
 * with them; nothing can be posted (server/providers/meta.ts, readOnly).
 */
export function MetaReadCard() {
  const { t } = useI18n()
  const k = t.planner.metaRead
  const { ws, mode } = useWorkspace()
  const toast = useToast()
  const me = ws.currentUserId
  const manage = can(ws, me, 'channels.manage')
  const lock = lockTitle(t, ws, me, 'channels.manage')
  const read = ws.settings.metaRead
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [ready, setReady] = useState<boolean | null>(null)
  const [version, setVersion] = useState('')
  const reads = can(ws, me, 'channels.manage') || can(ws, me, 'analytics.view')

  // Does the server have a Meta app? (/health lists what's configured.)
  useEffect(() => {
    if (mode !== 'server') return
    fetch('health')
      .then((r) => r.json())
      .then((h: { providers?: { meta?: boolean }; app?: string }) => (setReady(!!h.providers?.meta), setVersion(h.app ?? '')))
      .catch(() => setReady(null))
  }, [mode])

  if (mode !== 'server') return null

  const connect = async () => {
    // Open the popup inside the click so the browser doesn't block it.
    const popup = window.open('about:blank', 'kataru-meta', 'popup,width=600,height=760')
    setBusy(true)
    try {
      const { url } = await api<{ url: string }>('POST', '/connect/meta')
      if (!popup) throw new ApiError(0, 'popup_blocked', k.popupBlocked)
      popup.location.href = url
    } catch (e) {
      popup?.close()
      setBusy(false)
      const err = e as ApiError
      return toast({ text: err.code === 'not_configured' ? k.notConfigured : err.code === 'popup_blocked' ? k.popupBlocked : err.message, icon: Lock })
    }
    const done = (ok: boolean, error?: string) => {
      window.removeEventListener('message', onMessage)
      window.clearInterval(watch)
      setBusy(false)
      toast(ok ? { text: k.connected, icon: Check } : { text: error ? k.failed(error) : k.closed, icon: Lock })
    }
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== 'kataru:publisher') return
      done(!!e.data.ok, e.data.error)
    }
    const watch = window.setInterval(() => popup?.closed && done(false), 700)
    window.addEventListener('message', onMessage)
  }

  const readNow = async () => {
    try {
      await api('POST', '/stats/meta')
      toast({ text: k.reading, icon: RefreshCw })
    } catch (e) {
      toast({ text: (e as Error).message, icon: Lock })
    }
  }

  const disconnect = async () => {
    setLeaving(false)
    const ids = [...new Set(read?.accounts.map((a) => a.connectionId) ?? [])]
    try {
      for (const id of ids) await api('DELETE', `/connections/${id}`)
      toast({ text: k.disconnected, icon: Unlink })
    } catch (e) {
      toast({ text: (e as Error).message, icon: Lock })
    }
  }

  return (
    <Card title={k.title} tools={<Badge tone={read ? 'pine' : 'plain'}>{read ? k.on : k.off}</Badge>} className="mb-4">
      <div className="grid gap-3">
        <p className="max-w-[760px] text-xs text-muted">{read ? k.onSub(read.label) : k.offSub}</p>
        {read && read.accounts.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {read.accounts.map((a) => (
              <li key={`${a.network}-${a.name}`} className="flex items-center gap-2 rounded-full border border-line bg-glass-2 py-1 pl-1 pr-3 text-2xs">
                <NetIcon network={a.network} />
                <span className="font-semibold">{a.handle ? `@${a.handle}` : a.name}</span>
              </li>
            ))}
          </ul>
        )}
        {read && !read.accounts.length && <p className="text-2xs text-coral">{k.noAccounts}</p>}
        {read && (
          <p className="text-2xs font-semibold text-muted" aria-live="polite">
            {read.reading ? k.reading : read.checkedAt ? k.lastRead(t.dates.ago(read.checkedAt, new Date()), read.months ?? 0, read.metrics ?? 0) : k.neverRead}
          </p>
        )}
        {read?.issues && read.issues.length > 0 && (
          <details className="rounded-2xl border border-line bg-glass-2 px-3.5 py-2.5 text-2xs">
            <summary className="cursor-pointer font-semibold">{k.issues(read.issues.length)}</summary>
            <ul className="mt-1.5 grid gap-1 text-muted">
              {read.issues.map((s) => (
                <li key={s} className="break-words font-mono text-[11.5px]">{s}</li>
              ))}
            </ul>
          </details>
        )}
        {ready === false && !read && <p className="text-2xs text-muted">{k.notConfigured}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Button icon={manage ? (read ? Link : Eye) : Lock} disabled={!manage || busy || ready === false} title={lock} onClick={() => void connect()}>
            {busy ? k.waiting : read ? k.again : k.connect}
          </Button>
          {read && reads && (
            <Button variant="ghost" icon={RefreshCw} disabled={!!read.reading} onClick={() => void readNow()}>
              {k.readNow}
            </Button>
          )}
          {read && manage && (
            <Button variant="ghost" icon={Unlink} onClick={() => setLeaving(true)}>
              {k.disconnect}
            </Button>
          )}
        </div>
        <small className="text-2xs text-muted">
          {k.privacy}
          {version && ` · Kataru ${version}`}
        </small>
      </div>
      <ConfirmDialog open={leaving} title={k.disconnectTitle} text={k.disconnectBody} confirm={k.disconnect} cancel={k.cancel} onConfirm={() => void disconnect()} onClose={() => setLeaving(false)} />
    </Card>
  )
}
