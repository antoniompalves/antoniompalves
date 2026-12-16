import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { PageTitle } from './PageHead'
import { cn } from './ui'

export interface SectionItem<T extends string> {
  id: T
  label: string
  icon: LucideIcon
}

/** The sections of a page with several (library, team, settings), as links so `#/page/section` opens one. */
export function SectionNav<T extends string>({ label, base, items, current }: { label: string; base: string; items: SectionItem<T>[]; current: T }) {
  return (
    <nav aria-label={label} className="min-w-0 min-[900px]:sticky min-[900px]:top-[18px] min-[900px]:self-start">
      <ul className="flex gap-1 overflow-x-auto pb-1 min-[900px]:grid min-[900px]:overflow-visible min-[900px]:pb-0">
        {items.map(({ id, label: name, icon: Icon }) => (
          <li key={id} className="shrink-0">
            <a
              href={`${base}/${id}`}
              aria-current={current === id ? 'page' : undefined}
              className={cn(
                'flex items-center gap-2.5 whitespace-nowrap rounded-full px-3.5 py-2.5 text-xs font-semibold outline-none focus-visible:outline-2 focus-visible:outline-text pointer-coarse:min-h-11',
                current === id ? 'bg-pill text-on-pill' : 'text-muted hover:bg-glass-2 hover:text-text',
              )}
            >
              <Icon size={16} aria-hidden />
              {name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** A page with a title, a line under it, the section links on the left and the section on the right. */
export function SectionPage({ title, sub, tools, nav, children }: { title: string; sub: ReactNode; tools?: ReactNode; nav: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className="mb-6 flex flex-wrap items-center gap-x-[clamp(28px,4vw,72px)] gap-y-[18px] max-mobile:mb-[18px]">
        <PageTitle lines={[title]} label={title} />
        <p className="text-xs text-muted">{sub}</p>
        {tools && <div className="ml-auto flex flex-wrap items-center gap-2">{tools}</div>}
      </header>
      <div className="grid gap-5 min-[900px]:grid-cols-[224px_minmax(0,1fr)] min-[900px]:gap-7">
        {nav}
        <div className="grid min-w-0 content-start gap-4">{children}</div>
      </div>
    </>
  )
}

/** Which section a hash such as "#/settings/approvals?x" asks for, if it's one of `ids`. */
export function sectionOf<T extends string>(hash: string, ids: T[], fallback: T): T {
  const part = hash.split('?')[0].split('/')[2] as T | undefined
  return part && ids.includes(part) ? part : ids.includes(fallback) ? fallback : ids[0]
}
