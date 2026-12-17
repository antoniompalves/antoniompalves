import type { CSSProperties, ComponentProps, ComponentPropsWithoutRef, MouseEventHandler, ReactNode } from 'react'
import { useState } from 'react'
import { onColour, paletteOf } from '../data/brandTheme'
import type { LucideIcon } from 'lucide-react'
import { ImageOff, Star } from 'lucide-react'
import type { Brand, InboxSource, NetworkId, PostStatus, Tone } from '../data/types'
import { SOURCE_LABEL, STATUS_TONE } from '../data/selectors'
import { useI18n } from '../i18n'

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

/* ───────────────────────── tones ───────────────────────── */

export const toneFill: Record<Tone, string> = {
  butter: 'bg-butter text-on-butter',
  pine: 'bg-pine text-on-pine',
  coral: 'bg-coral text-on-coral',
  sea: 'bg-sea text-on-sea',
  lilac: 'bg-lilac text-on-lilac',
  ink: 'bg-ink text-on-ink',
  plain: 'bg-glass-2 text-text',
}

const toneDot: Record<Tone, string> = {
  butter: 'bg-butter shadow-[0_0_0_1px_rgb(0_0_0/0.12)]',
  pine: 'bg-good',
  coral: 'bg-coral',
  sea: 'bg-sea',
  lilac: 'bg-lilac',
  ink: 'bg-ink',
  plain: 'bg-faint',
}

/* ───────────────────────── card ───────────────────────── */

interface CardProps extends Omit<ComponentPropsWithoutRef<'section'>, 'title'> {
  title: ReactNode
  /** Muted line under the title; aligns the header to the top. */
  sub?: ReactNode
  tools?: ReactNode
  /** Padding utility; side-panel cards use 18px instead of the default 20px. */
  pad?: string
}

export function Card({ title, sub, tools, pad = 'p-5 max-mobile:p-4', className, children, ...rest }: CardProps) {
  return (
    <section
      className={cn('relative min-w-0 rounded-card border border-rim bg-glass shadow-card', pad, className)}
      {...rest}
    >
      <header className={cn('mb-3.5 flex min-h-[42px] justify-between gap-3', sub ? 'items-start' : 'items-center')}>
        {sub ? (
          <div>
            <h2 className="text-base font-semibold tracking-[-0.005em]">{title}</h2>
            <p className="text-2xs text-muted">{sub}</p>
          </div>
        ) : (
          <h2 className="text-base font-semibold tracking-[-0.005em]">{title}</h2>
        )}
        {tools && <div className="flex items-center gap-2">{tools}</div>}
      </header>
      {children}
    </section>
  )
}

/** Pill-shaped segmented control (".seg"): muted options, the pressed one lifted. */
export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 rounded-full bg-well p-[3px]">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'cursor-pointer whitespace-nowrap rounded-full px-[15px] py-2 text-2xs font-semibold transition-[background-color,color,box-shadow] duration-300 ease-soft pointer-coarse:min-h-11',
            value === o.value ? 'bg-glass-3 text-text shadow-[0_2px_8px_rgb(0_0_0/0.08)] dark:bg-white/14' : 'text-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ───────────────────────── buttons ───────────────────────── */

type ButtonVariant = 'ink' | 'ghost' | 'pine' | 'butter' | 'danger'

const buttonVariant: Record<ButtonVariant, string> = {
  ink: 'border-transparent bg-pill text-on-pill hover:brightness-115 dark:hover:brightness-90',
  ghost: 'border-line-2 bg-glass hover:bg-glass-2',
  pine: 'border-transparent bg-pine text-on-pine',
  butter: 'border-transparent bg-butter text-on-butter',
  danger: 'border-transparent bg-coral text-on-coral',
}

interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant
  size?: 'md' | 'sm'
  icon?: LucideIcon
  href?: string
}

export function Button({ variant = 'ink', size = 'md', icon: Icon, href, className, children, ...rest }: ButtonProps) {
  const cls = cn(
    'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border font-semibold transition-[filter,background-color] duration-150 disabled:cursor-not-allowed disabled:opacity-45 disabled:filter-none',
    // Small buttons grow to 44px touch targets on touch screens, as in the reference.
    size === 'md' ? 'h-11 px-[19px] text-sm' : 'h-9 px-[15px] text-2xs pointer-coarse:h-11 pointer-coarse:px-4',
    buttonVariant[variant],
    className,
  )
  const inner = (
    <>
      {Icon && <Icon size={size === 'md' ? 18 : 16} aria-hidden />}
      {children}
    </>
  )
  return href ? (
    <a href={href} className={cls} onClick={rest.onClick as MouseEventHandler | undefined}>
      {inner}
    </a>
  ) : (
    <button type="button" className={cls} {...rest}>
      {inner}
    </button>
  )
}

interface IconButtonProps extends ComponentProps<'button'> {
  label: string
  icon: LucideIcon
  href?: string
  variant?: 'line' | 'glass' | 'on-dark'
  /** sm 34px · md 42px · lg 44px (touch screens always get 44px). */
  size?: 'md' | 'sm' | 'lg'
}

export function IconButton({ label, icon: Icon, href, variant = 'line', size = 'md', className, ...rest }: IconButtonProps) {
  const cls = cn(
    'relative inline-grid shrink-0 cursor-pointer place-items-center rounded-full border transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40',
    variant === 'line' && 'border-line-2 text-text hover:bg-glass-2',
    variant === 'glass' && 'size-[46px] border-rim bg-glass-2 text-text hover:bg-glass-3',
    variant === 'on-dark' && 'border-on-ink/28 text-inherit hover:bg-on-ink/12',
    variant !== 'glass' && (size === 'sm' ? 'size-[34px]' : size === 'lg' ? 'size-11' : 'size-[42px]'),
    // Touch screens get 44px targets, as in the reference.
    variant !== 'glass' && 'pointer-coarse:size-11',
    className,
  )
  const icon = <Icon size={size === 'sm' ? 17 : 20} aria-hidden />
  return href ? (
    <a href={href} className={cls} aria-label={label} title={label}>
      {icon}
    </a>
  ) : (
    <button type="button" className={cls} aria-label={label} title={label} {...rest}>
      {icon}
      {rest.children}
    </button>
  )
}

/* ───────────────────────── badges & pills ───────────────────────── */

export function Badge({ tone, size = 'md', className, children }: { tone: Tone; size?: 'md' | 'tight' | 'sm'; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full font-bold tracking-[0.01em]',
        size === 'md' ? 'px-2.5 py-[3px] text-[12.5px]' : size === 'tight' ? 'px-2 py-0.5 text-[12.5px]' : 'h-[21px] px-2 text-[11.5px]',
        tone === 'plain' ? 'border border-line bg-glass-2 text-text' : toneFill[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

/** "spill" in the reference: a soft pill with a coloured status dot. */
export function StatusPill({ tone, size = 'sm', className, children }: { tone: Tone; size?: 'sm' | 'md'; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-[7px] whitespace-nowrap rounded-full bg-well font-semibold',
        size === 'sm' ? 'py-0.5 pl-[7px] pr-[9px] text-[12.5px]' : 'py-1 pl-[9px] pr-[11px] text-2xs',
        tone === 'coral' && 'text-bad',
        className,
      )}
    >
      <i className={cn('size-2 shrink-0 rounded-full', toneDot[tone])} />
      {children}
    </span>
  )
}

export function PostStatusPill({ status, size, className }: { status: PostStatus; size?: 'sm' | 'md'; className?: string }) {
  const { t } = useI18n()
  return (
    <StatusPill tone={STATUS_TONE[status]} size={size} className={className}>
      {t.status[status]}
    </StatusPill>
  )
}

export const LegendDot = ({ tone, className }: { tone: Tone | 'faint'; className?: string }) => (
  <i className={cn('inline-block size-[9px] rounded-full', tone === 'faint' ? 'bg-faint' : toneFill[tone], className)} />
)

/* ───────────────────────── brand mark & avatar ───────────────────────── */

const markSize = {
  '3xs': 'size-4 rounded-[5px] text-[8px]',
  '2xs': 'size-5 rounded-md text-[9px]',
  xs: 'size-[22px] rounded-[7px] text-[11.5px]',
  sm: 'size-[30px] rounded-[9px] text-[12.5px]',
  md: 'size-[38px] rounded-[11px] text-sm',
} as const

export function BrandMark({ brand, size = 'sm', className }: { brand: Brand; size?: keyof typeof markSize; className?: string }) {
  const own = paletteOf(brand)
  return (
    <span
      aria-hidden
      title={brand.name}
      style={own ? { background: own.primary, color: onColour(own.primary) } : undefined}
      className={cn(
        'inline-grid shrink-0 place-items-center font-bold tracking-[-0.02em]',
        markSize[size],
        !own && toneFill[brand.tone],
        !own && brand.tone === 'plain' && 'border border-line',
        className,
      )}
    >
      {brand.initials}
    </span>
  )
}

const avatarSize = { xs: 'size-5 text-[9px]', menu: 'size-[22px] text-[9.5px]', xsm: 'size-[26px] text-[10px]', sm: 'size-7 text-[11px]', md: 'size-9 text-[13px]', lg: 'size-[42px] text-sm', fill: 'size-full text-[13px]' } as const

const AVATAR_TONES = ['bg-[#f4dba8]', 'bg-[#cde8de]', 'bg-[#f3cdbf]', 'bg-[#cfe3f1]'] as const

/** People without a photo get their initials on a tint picked from the name, so it is the same on every render. */
export function Initials({ name, className }: { name: string; className?: string }) {
  const tone = AVATAR_TONES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_TONES.length]
  const letters = name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <span aria-hidden className={cn('inline-grid shrink-0 place-items-center rounded-full font-bold text-[#16191d]', tone, className)}>
      {letters}
    </span>
  )
}

export function Avatar({ src, name, size = 'md', className }: { src?: string; name: string; size?: keyof typeof avatarSize; className?: string }) {
  if (!src) return <Initials name={name} className={cn(avatarSize[size], className)} />
  return (
    <img
      src={src}
      alt=""
      title={name}
      loading="lazy"
      decoding="async"
      className={cn('shrink-0 rounded-full bg-well object-cover', avatarSize[size], className)}
    />
  )
}

export function Thumb({ src, className, brand }: { src?: string; className?: string; /** Whose post: the stand-in takes its colour. */ brand?: Brand }) {
  return (
    <span className={cn('block shrink-0 overflow-hidden bg-well', className)}>
      <Cover src={src} brand={brand} />
    </span>
  )
}

/** A post's cover image, or the stand-in when there's none yet or it can't be loaded. */
export function Cover({ src, onTile, title, brand }: { src?: string; onTile?: boolean; title?: string; brand?: Brand }) {
  const [broken, setBroken] = useState<string | null>(null)
  if (!src || broken === src) return <NoImage onTile={onTile} title={title} brand={brand} />
  return <img src={src} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBroken(src)} className="size-full object-cover" />
}

/** A brand's colour as CSS: its own primary colour, else its tone's. */
const brandColour = (brand?: Brand) => {
  const own = paletteOf(brand)
  if (own) return own.primary
  return brand && brand.tone !== 'plain' ? `var(--${brand.tone})` : 'var(--faint)'
}

/**
 * The stand-in for a post whose image isn't there yet: an "image to come"
 * icon on stripes in the brand's colour (its own palette, else its tone).
 * On a calendar tile it's a solid square in the brand's colour, like its mark.
 */
export function NoImage({ className, title, onTile, brand }: { className?: string; title?: string; /** On a coloured calendar tile. */ onTile?: boolean; brand?: Brand }) {
  const own = paletteOf(brand)
  const solid = onTile && brand
  return (
    <span
      role={title ? 'img' : undefined}
      aria-label={title}
      title={title}
      style={{ '--b': brandColour(brand), ...(solid && own && { background: own.primary, color: onColour(own.primary) }) } as CSSProperties}
      className={cn(
        'grid size-full place-items-center',
        solid
          ? !own && cn(toneFill[brand.tone], brand.tone === 'plain' && 'border border-line')
          : onTile
            ? 'bg-[color-mix(in_srgb,currentColor_16%,transparent)] text-current'
            : 'bg-[repeating-linear-gradient(45deg,color-mix(in_srgb,var(--b)_24%,var(--well))_0_6px,color-mix(in_srgb,var(--b)_10%,var(--well))_6px_12px)] text-[color-mix(in_srgb,var(--b)_78%,var(--text))]',
        className,
      )}
    >
      <ImageOff aria-hidden className="size-[46%] max-h-7 max-w-7 min-h-3 min-w-3" strokeWidth={1.8} />
    </span>
  )
}

/* ───────────────────────── networks ───────────────────────── */

/* Lucide ships no brand glyphs, so these are drawn on the same 24px grid
   with round caps/joins to sit naturally next to Lucide icons. */
const NETWORK_GLYPH: Record<InboxSource, ReactNode> = {
  instagram: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="5" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="M16.5 7.5h.01" />
    </>
  ),
  facebook: <path d="M14 20.5V13h2.7l.4-3H14V8.3c0-.9.3-1.5 1.6-1.5h1.6V4.2a19 19 0 0 0-2.4-.1c-2.4 0-4 1.5-4 4.1V10H8.2v3h2.6v7.5" />,
  tiktok: (
    <>
      <path d="M14 4v10.6a3.6 3.6 0 1 1-3.6-3.6" />
      <path d="M14 4c.5 2.3 2.1 3.9 4.6 4.1" />
    </>
  ),
  threads: <path d="M16.6 9.3C16 6.4 14.2 4.9 12 4.9c-3.4 0-5.3 2.9-5.3 7.1s1.9 7.1 5.5 7.1c2.6 0 4.6-1.5 4.6-3.8 0-3.7-6.1-4.2-6.1-1.4 0 1.3 1.2 2 2.4 1.9 2.2-.2 2.8-2.4 2.8-4.7" />,
  pinterest: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M11.3 9.6c.8-1.6 4.2-1.5 4.2 1.2 0 2.3-1.4 3.6-2.8 3.6-1.1 0-1.6-.9-1.4-1.6M11.9 10.9 10 19.4" />
    </>
  ),
  youtube: (
    <>
      <rect x="2.8" y="5.8" width="18.4" height="12.4" rx="4" />
      <path d="m10.4 9.4 4.6 2.6-4.6 2.6z" />
    </>
  ),
  x: (
    <>
      <path d="M5 4.5h4l10 15h-4z" />
      <path d="M18.4 4.5 13.4 10.3M5.6 19.5l5-5.8" />
    </>
  ),
  linkedin: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
      <path d="M8 10.5v6M8 7.6v.01M11.5 16.5v-6M11.5 13c0-1.7 1-2.6 2.3-2.6s2.2.9 2.2 2.6v3.5" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M4 20l1.2-3.9A8.4 8.4 0 1 1 8.1 19z" />
      <path d="M9.2 8.6c.2-.5.6-.6 1-.5l1 2.1-.8.9c.6 1.2 1.4 2 2.6 2.6l.9-.8 2.1 1c.1.4 0 .8-.5 1-1.6.9-4.2-.4-5.6-1.8s-2.6-3.6-.7-4.5z" />
    </>
  ),
  messenger: (
    <>
      <path d="M12 3.6c-4.7 0-8.4 3.4-8.4 7.9 0 2.4 1.1 4.6 2.9 6v3l2.9-1.6c.8.2 1.7.4 2.6.4 4.7 0 8.4-3.4 8.4-7.8S16.7 3.6 12 3.6z" />
      <path d="m7.4 13.6 3.2-3.4 2 2 3.6-3.4-3.2 3.4-2-2z" />
    </>
  ),
  google: (
    <>
      <path d="M19.6 12.3A7.6 7.6 0 1 1 17.3 6.7" />
      <path d="M12.3 12.3h7.3" />
    </>
  ),
}

const netColor: Record<InboxSource, string> = {
  whatsapp: 'text-n-whatsapp',
  messenger: 'text-n-messenger',
  google: 'text-n-google',
  instagram: 'text-n-instagram',
  facebook: 'text-n-facebook',
  tiktok: 'text-n-tiktok',
  threads: 'text-n-threads',
  pinterest: 'text-n-pinterest',
  youtube: 'text-n-youtube',
  x: 'text-n-x',
  linkedin: 'text-n-linkedin',
}

export function NetworkGlyph({ network, className }: { network: InboxSource; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn('fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round]', className)}
    >
      {NETWORK_GLYPH[network]}
    </svg>
  )
}

const netSize = { '3xs': 'size-[18px]', '2xs': 'size-5', xs: 'size-[22px]', sm: 'size-7', md: 'size-9', lg: 'size-[46px]' } as const

interface NetIconProps {
  network: InboxSource
  size?: keyof typeof netSize
  /** Surface the badge sits on; tunes background + ring so stacks read cleanly. */
  surface?: 'default' | 'stack' | 'on-ink' | 'on-ink-soft' | 'on-photo' | 'badge' | 'chip' | 'on-pill'
  className?: string
}

export function NetIcon({ network, size = 'xs', surface = 'default', className }: NetIconProps) {
  const mono = network === 'x' || network === 'tiktok' || network === 'threads'
  return (
    <span
      role="img"
      aria-label={SOURCE_LABEL[network]}
      title={SOURCE_LABEL[network]}
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full border',
        netSize[size],
        surface !== 'on-pill' && surface !== 'on-ink-soft' && netColor[network],
        surface === 'default' && 'border-line bg-glass-2',
        surface === 'stack' && 'border-transparent bg-solid shadow-[0_0_0_2px_var(--solid)]',
        surface === 'on-ink' && 'border-transparent bg-on-ink shadow-[0_0_0_2px_var(--ink)]',
        surface === 'on-photo' && cn('border-transparent bg-white/92 shadow-[0_0_0_2px_var(--solid)]', mono && 'text-[#16191d]'),
        surface === 'badge' && 'border-transparent bg-float shadow-[0_0_0_2px_var(--float)]',
        surface === 'chip' && 'border-line bg-solid',
        surface === 'on-pill' && 'border-transparent bg-white/14 text-inherit dark:bg-black/10',
        surface === 'on-ink-soft' && 'border-white/12 bg-white/8 text-inherit dark:border-black/10 dark:bg-black/6',
        className,
      )}
    >
      <NetworkGlyph network={network} className="size-[58%] stroke-[1.9]" />
    </span>
  )
}

export function NetStack({ networks, size = 'xs', surface = 'stack' }: { networks: NetworkId[]; size?: keyof typeof netSize; surface?: NetIconProps['surface'] }) {
  return (
    <span className="inline-flex">
      {networks.map((n, i) => (
        <NetIcon key={n} network={n} size={size} surface={surface} className={i > 0 ? '-ml-1.5' : undefined} />
      ))}
    </span>
  )
}

export function Meter({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('block h-1.5 overflow-hidden rounded-full bg-well', className)}>
      <span
        className="block h-full w-full origin-left rounded-full bg-sea transition-transform duration-700 ease-soft"
        style={{ transform: `scaleX(${value})` }}
      />
    </span>
  )
}

/** A Google rating: five stars, the first `n` filled. */
export function Stars({ n, size = 14, className }: { n: number; size?: number; className?: string }) {
  const { t } = useI18n()
  return (
    <span role="img" aria-label={t.inbox.sources.stars(n)} title={t.inbox.sources.stars(n)} className={cn('inline-flex shrink-0 gap-px', className)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} strokeWidth={1.8} aria-hidden className={i <= n ? 'fill-butter text-butter' : 'text-faint'} />
      ))}
    </span>
  )
}

/** On/off switch (a button with role="switch"). */
export function Switch({ on, label, onChange, disabled }: { on: boolean; label: string; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn('relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50', on ? 'bg-pine' : 'bg-line-2')}
    >
      <span className={cn('absolute top-1 size-5 rounded-full bg-white shadow transition-[left]', on ? 'left-6' : 'left-1')} />
    </button>
  )
}

/** A setting: its name and a line of explanation, with the control on the right (or under it on phones). */
export function SettingRow({ title, hint, children }: { title: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[18px] border border-line bg-glass-2 p-4 max-mobile:flex-wrap">
      <span className="grid min-w-0 gap-1">
        <b className="text-xs font-bold">{title}</b>
        {hint && <small className="text-[12.5px] leading-[1.45] text-muted">{hint}</small>}
      </span>
      {children}
    </div>
  )
}
