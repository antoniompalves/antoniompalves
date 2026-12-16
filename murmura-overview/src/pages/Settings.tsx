import { useState } from 'react'
import { Bell, Building2, CreditCard, Database, Languages, MonitorSmartphone, Moon, Palette, Pencil, ShieldCheck, SlidersHorizontal, Sun, UserRound, Workflow } from 'lucide-react'
import { AccountSections } from '../components/auth/AccountDialog'
import { Brands, Security as SignInRules } from '../components/auth/TeamDialog'
import { ClientCard } from '../components/approvals/Side'
import { DataPanel } from '../components/collab/DataDialog'
import { ModeDialog } from '../components/collab/Planner'
import { SectionNav, SectionPage, sectionOf } from '../components/SectionNav'
import type { SectionItem } from '../components/SectionNav'
import type { ThemePref } from '../components/shell/Account'
import { BrandColorsDialog } from '../components/shell/BrandColors'
import { useToast } from '../components/Toast'
import { Avatar, Badge, BrandMark, Button, Card, IconButton, SettingRow, Switch, cn } from '../components/ui'
import { can, roleName, roleOf } from '../data/permissions'
import { isPlanner } from '../data/planner'
import { useWorkspace } from '../data/store'
import type { ApprovalRule, WorkspaceSettings } from '../data/types'
import { LOCALES, useI18n } from '../i18n'

type Section = 'profile' | 'notifications' | 'workspace' | 'approvals' | 'security' | 'billing' | 'appearance' | 'data'

const field = 'h-[44px] w-full min-w-0 rounded-[14px] border border-line-2 bg-glass-2 px-3 text-sm text-text outline-none focus-visible:border-text disabled:opacity-60'

/**
 * Settings (#/settings/:section): the person's own profile, sign-in security
 * and look (everyone), and the workspace's — notifications, name and mode,
 * brands, the approval rule, backups and the archive (admins). Billing only
 * says there's nothing to pay: Kataru runs on the team's own hosting.
 */
export function Settings({ now, hash, theme, onTheme }: { now: Date; hash: string; theme: ThemePref; onTheme: (t: ThemePref) => void }) {
  const { t } = useI18n()
  const s = t.settingsPage
  const { all } = useWorkspace()
  const me = all.currentUserId
  const admin = can(all, me, 'settings.manage')
  const items: SectionItem<Section>[] = [
    { id: 'profile', label: s.sections.profile, icon: UserRound },
    { id: 'notifications', label: s.sections.notifications, icon: Bell },
    ...(admin
      ? ([
          { id: 'workspace', label: s.sections.workspace, icon: Building2 },
          { id: 'approvals', label: s.sections.approvals, icon: Workflow },
        ] as SectionItem<Section>[])
      : []),
    { id: 'security', label: s.sections.security, icon: ShieldCheck },
    ...(can(all, me, 'billing.manage') ? [{ id: 'billing' as const, label: s.sections.billing, icon: CreditCard }] : []),
    { id: 'appearance', label: s.sections.appearance, icon: Palette },
    ...(admin ? [{ id: 'data' as const, label: s.sections.data, icon: Database }] : []),
  ]
  const section = sectionOf(
    hash,
    items.map((i) => i.id),
    'profile',
  )
  return (
    <SectionPage title={s.title} sub={s.sub} nav={<SectionNav label={s.title} base="#/settings" items={items} current={section} />}>
      {section === 'profile' && <Profile />}
      {section === 'notifications' && <Notifications />}
      {section === 'workspace' && <WorkspaceSection />}
      {section === 'approvals' && <Approvals />}
      {section === 'security' && <SecuritySection />}
      {section === 'billing' && <Billing />}
      {section === 'appearance' && <Appearance theme={theme} onTheme={onTheme} />}
      {section === 'data' && (
        <Card title={t.data.title} sub={t.data.sub}>
          <div className="grid gap-3.5">
            <DataPanel now={now} />
          </div>
        </Card>
      )}
    </SectionPage>
  )
}

function Profile() {
  const { t } = useI18n()
  const s = t.settingsPage
  const { all, mode } = useWorkspace()
  const me = all.team.find((m) => m.id === all.currentUserId)
  if (!me) return null
  const brands = me.brands === 'all' ? null : all.brands.filter((b) => me.brands.includes(b.id))
  return (
    <>
      <Card title={s.sections.profile}>
        <div className="flex items-center gap-4">
          <Avatar src={me.avatar} name={me.name} size="lg" />
          <span className="grid min-w-0 gap-1">
            <b className="truncate text-base font-semibold">{me.name}</b>
            {me.title && <small className="truncate text-xs text-muted">{me.title}</small>}
          </span>
        </div>
        <dl className="mt-4 grid grid-cols-[96px_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 text-xs">
          <dt className="text-muted">{s.profile.role}</dt>
          <dd>
            <Badge tone={roleOf(all, me)?.tone ?? 'plain'}>{roleName(t, all, me.role)}</Badge>
          </dd>
          <dt className="text-muted">{s.profile.brands}</dt>
          <dd className="flex flex-wrap items-center gap-1.5">
            {brands
              ? brands.map((b) => (
                  <span key={b.id} className="inline-flex items-center gap-1.5">
                    <BrandMark brand={b} size="xs" />
                    {b.name}
                  </span>
                ))
              : t.teamPage.allBrands}
          </dd>
        </dl>
      </Card>
      {mode === 'server' ? (
        <div className="grid gap-3.5">
          <AccountSections part="profile" />
        </div>
      ) : (
        <p className="text-2xs text-muted">{s.profile.demo}</p>
      )}
    </>
  )
}

function useSettings() {
  const { t } = useI18n()
  const { all, dispatch } = useWorkspace()
  const toast = useToast()
  const admin = can(all, all.currentUserId, 'settings.manage')
  const patch = (p: Partial<WorkspaceSettings>) => {
    dispatch({ type: 'settings', patch: p })
    toast({ text: t.settingsPage.saved, icon: SlidersHorizontal })
  }
  return { settings: all.settings, admin, patch }
}

function Notifications() {
  const { t } = useI18n()
  const n = t.settingsPage.notifications
  const { all } = useWorkspace()
  const { settings, admin, patch } = useSettings()
  const keys = (['approvals', 'mentions', 'failures'] as const).filter((k) => k !== 'failures' || !isPlanner(all))
  return (
    <Card title={t.settingsPage.sections.notifications} sub={n.intro}>
      <div className="grid gap-2.5">
        {keys.map((k) => (
          <SettingRow key={k} title={n[k].title} hint={n[k].hint}>
            <Switch on={settings.notify?.[k] !== false} label={n[k].title} disabled={!admin} onChange={(on) => patch({ notify: { ...settings.notify, [k]: on } })} />
          </SettingRow>
        ))}
      </div>
      <p className="mt-3 text-2xs text-muted">
        {n.always}
        {!admin && ` ${t.settingsPage.adminOnly}`}
      </p>
    </Card>
  )
}

function WorkspaceSection() {
  const { t } = useI18n()
  const w = t.settingsPage.workspace
  const { settings, patch } = useSettings()
  const [name, setName] = useState(settings.name)
  const [mode, setMode] = useState(false)
  return (
    <>
      <Card title={t.settingsPage.sections.workspace}>
        <div className="grid gap-2.5">
          <SettingRow title={w.name}>
            <form
              className="flex w-full max-w-[360px] gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (name.trim() && name.trim() !== settings.name) patch({ name: name.trim() })
              }}
            >
              <input aria-label={w.name} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={field} />
              <Button type="submit" size="sm" variant="ghost" disabled={!name.trim() || name.trim() === settings.name}>
                {t.settingsPage.save}
              </Button>
            </form>
          </SettingRow>
          <SettingRow title={w.weekStart}>
            <select aria-label={w.weekStart} value={settings.weekStart} onChange={(e) => patch({ weekStart: Number(e.target.value) as 0 | 1 })} className={cn(field, 'w-auto')}>
              <option value={1}>{w.monday}</option>
              <option value={0}>{w.sunday}</option>
            </select>
          </SettingRow>
          <SettingRow title={w.currency} hint={w.currencyHint}>
            <select aria-label={w.currency} value={settings.currency} onChange={(e) => patch({ currency: e.target.value as WorkspaceSettings['currency'] })} className={cn(field, 'w-auto')}>
              {(['EUR', 'USD', 'GBP'] as const).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </SettingRow>
          <SettingRow title={w.mode} hint={isPlanner({ settings }) ? t.planner.plannerSub : t.planner.connectedSub}>
            <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setMode(true)}>
              {isPlanner({ settings }) ? t.planner.plannerName : t.planner.connectedName}
            </Button>
          </SettingRow>
        </div>
      </Card>
      <Card title={w.brands} sub={w.brandsHint}>
        <div className="grid gap-3.5">
          <Brands />
        </div>
      </Card>
      {mode && <ModeDialog open onClose={() => setMode(false)} />}
    </>
  )
}

function Approvals() {
  const { t } = useI18n()
  const s = t.settingsPage
  const r = t.approvals.rule
  const { all, dispatch } = useWorkspace()
  const toast = useToast()
  const { settings, admin } = useSettings()
  const options: { value: ApprovalRule; title: string; text: string }[] = (['perm', 'all', 'off'] as const).map((v) => ({ value: v, ...r[v] }))
  return (
    <>
      <Card title={s.sections.approvals} sub={s.approvals.intro}>
        <div role="radiogroup" aria-label={s.sections.approvals} className="grid gap-2">
          {options.map((o) => (
            <label
              key={o.value}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-[18px] border p-3.5 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-text',
                settings.approval === o.value ? 'border-text bg-glass-3' : 'border-line-2 bg-glass-2',
                !admin && 'cursor-not-allowed opacity-70',
              )}
            >
              <input
                type="radio"
                name="kataru-approval"
                className="mt-1 accent-[var(--text)]"
                checked={settings.approval === o.value}
                disabled={!admin}
                onChange={() => {
                  dispatch({ type: 'settings', patch: { approval: o.value } })
                  toast({ text: s.approvals.change, icon: Workflow })
                }}
              />
              <span className="grid min-w-0 gap-1">
                <b className="text-sm font-semibold">{o.title}</b>
                <small className="text-2xs leading-[1.45] text-muted">{o.text}</small>
              </span>
            </label>
          ))}
        </div>
      </Card>
      <ClientCard
        ws={all}
        me={all.currentUserId}
        onToggle={(b, on) => {
          dispatch({ type: 'saveBrand', brand: { ...b, clientApproval: on } })
          toast({ text: on ? t.collab.client.on(b.name) : t.collab.client.off(b.name), icon: ShieldCheck })
        }}
      />
    </>
  )
}

function SecuritySection() {
  const { t } = useI18n()
  const s = t.settingsPage
  const { all, mode } = useWorkspace()
  if (mode !== 'server')
    return (
      <Card title={s.sections.security}>
        <p className="text-sm text-muted">{s.security.demo}</p>
      </Card>
    )
  return (
    <>
      <div className="grid gap-3.5">
        <AccountSections part="security" />
      </div>
      {can(all, all.currentUserId, 'settings.manage') && (
        <Card title={s.security.workspace}>
          <SignInRules />
        </Card>
      )}
    </>
  )
}

function Billing() {
  const { t } = useI18n()
  const b = t.settingsPage.billing
  const { all } = useWorkspace()
  return (
    <Card title={t.settingsPage.sections.billing}>
      <div className="grid gap-2 rounded-[18px] border border-line bg-glass-2 p-4">
        <b className="text-sm font-semibold">{b.title}</b>
        <p className="text-xs leading-[1.5] text-muted">{b.text}</p>
        <p className="text-2xs font-semibold">
          {b.people(all.team.filter((m) => m.status === 'active').length)} · {b.brands(all.brands.length)}
        </p>
      </div>
    </Card>
  )
}

function Appearance({ theme, onTheme }: { theme: ThemePref; onTheme: (t: ThemePref) => void }) {
  const { t, locale, setLocale } = useI18n()
  const a = t.settingsPage.appearance
  const { all } = useWorkspace()
  const [colours, setColours] = useState<string | null>(null)
  const themes: { id: ThemePref; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: t.shell.themeLight, icon: Sun },
    { id: 'dark', label: t.shell.themeDark, icon: Moon },
    { id: 'system', label: t.shell.themeSystem, icon: MonitorSmartphone },
  ]
  const choice = 'inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-semibold'
  return (
    <>
      <Card title={t.settingsPage.sections.appearance}>
        <div className="grid gap-2.5">
          <SettingRow title={a.theme}>
            <div role="radiogroup" aria-label={a.theme} className="flex flex-wrap gap-2">
              {themes.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" role="radio" aria-checked={theme === id} onClick={() => onTheme(id)} className={cn(choice, theme === id ? 'border-transparent bg-pill text-on-pill' : 'border-line-2 bg-glass')}>
                  <Icon size={15} aria-hidden />
                  {label}
                </button>
              ))}
            </div>
          </SettingRow>
          <SettingRow title={a.language} hint={a.languageHint}>
            <div role="radiogroup" aria-label={a.language} className="flex flex-wrap gap-2">
              {LOCALES.map((l) => (
                <button key={l.id} type="button" role="radio" lang={l.id} aria-checked={locale === l.id} onClick={() => setLocale(l.id)} className={cn(choice, locale === l.id ? 'border-transparent bg-pill text-on-pill' : 'border-line-2 bg-glass')}>
                  <Languages size={15} aria-hidden />
                  {l.name}
                </button>
              ))}
            </div>
          </SettingRow>
        </div>
      </Card>
      {can(all, all.currentUserId, 'settings.manage') && (
        <Card title={a.colours} sub={a.coloursHint}>
          <ul className="grid gap-1">
            {all.brands.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-[16px] px-2 py-2">
                <BrandMark brand={b} size="md" />
                <b className="min-w-0 flex-1 truncate text-xs font-semibold">{b.name}</b>
                {b.palette && (
                  <span className="flex gap-1" aria-hidden>
                    {[b.palette.primary, b.palette.secondary, b.palette.accent].map((c, i) => (
                      <i key={i} className="size-5 rounded-full border border-line" style={{ background: c }} />
                    ))}
                  </span>
                )}
                <IconButton label={`${t.brandColors.menu} · ${b.name}`} icon={Palette} size="sm" onClick={() => setColours(b.id)} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      {colours && <BrandColorsDialog brandId={colours} onClose={() => setColours(null)} />}
    </>
  )
}
