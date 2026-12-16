import { Fragment, useState } from 'react'
import { Check, History, KeyRound, Minus, Users } from 'lucide-react'
import { People } from '../components/auth/TeamDialog'
import { SectionNav, SectionPage, sectionOf } from '../components/SectionNav'
import type { SectionItem } from '../components/SectionNav'
import { Avatar, Badge, BrandMark, Card, cn } from '../components/ui'
import { NETWORK_LABEL } from '../data/selectors'
import { PERMISSIONS, PERMISSION_GROUP, roleName, roleOf } from '../data/permissions'
import type { PermissionGroup } from '../data/permissions'
import { useWorkspace } from '../data/store'
import type { AuditKind } from '../data/types'
import { useI18n } from '../i18n'

type Section = 'members' | 'roles' | 'audit'

const select = 'h-[44px] min-w-0 rounded-[14px] border border-line-2 bg-glass-2 px-3 text-sm text-text outline-none focus-visible:border-text'

/**
 * Team & roles (#/team): the people (invites, roles, brands — the same
 * controls as the account menu's "Team & access"), what each role can do,
 * and the whole audit log. For whoever runs the team or the settings.
 */
export function Team({ now, hash }: { now: Date; hash: string }) {
  const { t } = useI18n()
  const p = t.teamPage
  const { all } = useWorkspace()
  const items: SectionItem<Section>[] = [
    { id: 'members', label: p.sections.members, icon: Users },
    { id: 'roles', label: p.sections.roles, icon: KeyRound },
    { id: 'audit', label: p.sections.audit, icon: History },
  ]
  const section = sectionOf(
    hash,
    items.map((i) => i.id),
    'members',
  )
  const active = all.team.filter((m) => m.status !== 'suspended').length
  return (
    <SectionPage title={p.title} sub={p.sub(active)} nav={<SectionNav label={p.title} base="#/team" items={items} current={section} />}>
      {section === 'members' && <Members />}
      {section === 'roles' && <Roles />}
      {section === 'audit' && <Audit now={now} />}
    </SectionPage>
  )
}

function Members() {
  const { t } = useI18n()
  const p = t.teamPage
  const { all, mode } = useWorkspace()
  if (mode === 'server')
    return (
      <Card title={p.sections.members} sub={t.auth.team.sub(all.settings.name)}>
        <div className="grid gap-3.5">
          <People />
        </div>
      </Card>
    )
  // The demo has no accounts to invite: the made-up team, as it is.
  return (
    <Card title={p.sections.members} sub={p.demo}>
      <ul className="grid gap-1">
        {all.team.map((m) => (
          <li key={m.id} className="flex items-center gap-3 rounded-[16px] px-2 py-2">
            <Avatar src={m.avatar} name={m.name} size="md" />
            <span className="min-w-0 flex-1">
              <b className="block truncate text-xs font-semibold">
                {m.name}
                {m.id === all.currentUserId && <span className="font-normal text-muted"> · {p.you}</span>}
              </b>
              <small className="flex items-center gap-1.5 truncate text-[12.5px] text-muted">
                {m.title && <span className="truncate">{m.title} ·</span>}
                {m.brands === 'all' ? p.allBrands : m.brands.map((id) => all.brands.find((b) => b.id === id)).filter(Boolean).map((b) => <BrandMark key={b!.id} brand={b!} size="xs" />)}
              </small>
            </span>
            {m.status !== 'active' && <Badge tone="plain">{p.status[m.status] ?? m.status}</Badge>}
            <Badge tone={roleOf(all, m)?.tone ?? 'plain'}>{roleName(t, all, m.role)}</Badge>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Roles() {
  const { t } = useI18n()
  const r = t.teamPage.roles
  const { all } = useWorkspace()
  // Kataru isn't sold, so there's no billing to allow.
  const shown = PERMISSIONS.filter((x) => x !== 'billing.manage')
  const groups = [...new Set(shown.map((x) => PERMISSION_GROUP[x]))] as PermissionGroup[]
  const count = (id: string) => all.team.filter((m) => m.role === id && m.status !== 'suspended').length
  return (
    <Card title={t.teamPage.sections.roles} sub={r.intro}>
      <div className="-mx-1 overflow-x-auto px-1">
        <table className="w-full min-w-[720px] border-separate border-spacing-0 text-xs">
          <thead>
            <tr>
              <th scope="col" className="py-2 pr-3 text-left text-2xs font-semibold text-muted">
                {r.permission}
              </th>
              {all.roles.map((role) => (
                <th key={role.id} scope="col" className="px-2 py-2 text-center align-bottom">
                  <span className="grid justify-items-center gap-1">
                    <Badge tone={role.tone}>{roleName(t, all, role.id)}</Badge>
                    <small className="text-[11.5px] font-normal text-muted">{r.people(count(role.id))}</small>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Fragment key={g}>
                <tr>
                  <th colSpan={all.roles.length + 1} scope="colgroup" className="pb-1 pt-4 text-left text-2xs font-bold uppercase tracking-[0.04em] text-muted">
                    {t.permissionGroups[g]}
                  </th>
                </tr>
                {shown.filter((x) => PERMISSION_GROUP[x] === g).map((perm) => (
                  <tr key={perm}>
                    <th scope="row" className="border-t border-line py-2 pr-3 text-left font-normal">
                      <b className="block font-semibold">{t.permissions[perm].label}</b>
                      <small className="block text-[12px] text-muted">{t.permissions[perm].hint}</small>
                    </th>
                    {all.roles.map((role) => {
                      const yes = role.perms.includes(perm)
                      return (
                        <td key={role.id} className="border-t border-line px-2 py-2 text-center">
                          <span role="img" aria-label={`${roleName(t, all, role.id)}: ${yes ? r.yes : r.no}`} className={cn('inline-grid size-7 place-items-center rounded-full', yes ? 'bg-[color-mix(in_srgb,var(--pine)_18%,transparent)] text-good' : 'text-faint')}>
                            {yes ? <Check size={15} aria-hidden /> : <Minus size={15} aria-hidden />}
                          </span>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-4 grid gap-1.5 text-2xs text-muted">
        {all.roles.map((role) => (
          <li key={role.id}>
            <b className="font-semibold text-text">{roleName(t, all, role.id)}</b> — {role.description ?? (role.system ? t.roleDescriptions[role.id as keyof typeof t.roleDescriptions] : '')}
          </li>
        ))}
      </ul>
    </Card>
  )
}

const PAGE = 50

function Audit({ now }: { now: Date }) {
  const { t } = useI18n()
  const a = t.teamPage.audit
  const { all } = useWorkspace()
  const [kind, setKind] = useState<AuditKind | 'all'>('all')
  const [who, setWho] = useState<string>('all')
  const [shown, setShown] = useState(PAGE)
  const kinds = [...new Set(all.audit.map((e) => e.kind))]
  const people = all.team.filter((m) => all.audit.some((e) => e.actorId === m.id))
  const list = all.audit.filter((e) => (kind === 'all' || e.kind === kind) && (who === 'all' || e.actorId === who)).sort((x, y) => y.at.localeCompare(x.at))
  const brand = (id: string) => all.brands.find((b) => b.id === id)?.name ?? ''
  return (
    <Card
      title={t.teamPage.sections.audit}
      sub={a.intro}
      tools={
        <>
          <select aria-label={a.kind} value={kind} onChange={(e) => (setKind(e.target.value as AuditKind | 'all'), setShown(PAGE))} className={select}>
            <option value="all">{a.everything}</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {a.kinds[k] ?? k}
              </option>
            ))}
          </select>
          <select aria-label={a.person} value={who} onChange={(e) => (setWho(e.target.value), setShown(PAGE))} className={select}>
            <option value="all">{a.everyone}</option>
            {people.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </>
      }
    >
      {list.length === 0 ? (
        <p className="text-sm text-muted">{a.empty}</p>
      ) : (
        <ol className="grid">
          {list.slice(0, shown).map((e) => {
            const m = all.team.find((x) => x.id === e.actorId)
            return (
              <li key={e.id} className="flex items-start gap-3 border-b border-line py-2.5 last:border-b-0">
                <Avatar src={m?.avatar} name={m?.name ?? '?'} size="sm" />
                <p className="min-w-0 flex-1 text-xs leading-[1.45]">
                  <b className="font-bold">{m?.name.split(' ')[0] ?? '—'}</b> {t.activity(e.action, brand, (n) => NETWORK_LABEL[n])}
                  <small className="mt-0.5 block text-[12.5px] text-muted">
                    {a.kinds[e.kind] ?? e.kind} · <time dateTime={e.at}>{t.dates.ago(e.at, now)}</time>
                  </small>
                </p>
              </li>
            )
          })}
        </ol>
      )}
      {list.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className="mt-3 h-11 w-full cursor-pointer rounded-full border border-line-2 bg-glass text-xs font-semibold hover:bg-glass-2">
          {a.more(Math.min(PAGE, list.length - shown))}
        </button>
      )}
    </Card>
  )
}
