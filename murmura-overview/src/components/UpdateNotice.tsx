import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useI18n } from '../i18n'

declare const __APP_VERSION__: string

/**
 * A tab left open across an update keeps running the old code. Every few
 * minutes, and whenever the tab comes back into view, ask the server which
 * version it runs; when it's a different one, offer to reload.
 */
export function UpdateNotice() {
  const { t } = useI18n()
  const [next, setNext] = useState<string | null>(null)
  useEffect(() => {
    let stop = false
    const check = () => {
      if (document.hidden) return
      fetch(new URL('health', document.baseURI), { cache: 'no-store' })
        .then((r) => (r.ok ? (r.json() as Promise<{ app?: string }>) : null))
        .then((h) => {
          if (!stop && h?.app && h.app !== __APP_VERSION__) setNext(h.app)
        })
        .catch(() => undefined)
    }
    check()
    const timer = window.setInterval(check, 5 * 60_000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => {
      stop = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [])
  if (!next) return null
  return (
    <div role="alert" className="fixed inset-x-0 top-3 z-[96] flex justify-center px-3">
      <div className="flex w-fit max-w-[calc(100vw-24px)] items-center gap-3 rounded-[20px] bg-pill py-2.5 pl-4 pr-2.5 text-xs font-semibold text-on-pill shadow-pop">
        <RefreshCw size={18} aria-hidden className="shrink-0" />
        <span className="min-w-0">{t.common.updateReady(next)}</span>
        <button type="button" onClick={() => window.location.reload()} className="cursor-pointer rounded-full bg-butter px-[13px] py-[7px] font-bold text-[#16191d]">
          {t.common.reload}
        </button>
      </div>
    </div>
  )
}
