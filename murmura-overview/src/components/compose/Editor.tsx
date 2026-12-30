import { useRef, useState } from 'react'
import type { ClipboardEvent, ReactNode, RefObject } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Copy, FileText, Hash, Image as ImageIcon, Layers, Lock, Play, Plus, RotateCcw, Sparkles, Undo2, X } from 'lucide-react'
import { MenuDivider, MenuItem, Popover } from '../Popover'
import { BrandMark, Button, NetIcon, NetworkGlyph, Segmented, cn } from '../ui'
import { HashtagPicker, MediaPicker, TemplatePicker } from './Pickers'
import { ASSIST_ACTIONS, MAX_MEDIA, MAX_SLIDES, NETWORK_SPEC, charsLeft, slideLimit, slidesOf, splitSlides } from '../../data/compose'
import type { AssistAction, Draft, Issue } from '../../data/compose'
import { ALT_LIMIT, FORMATS, TITLE_LIMIT, clock, formatOn, hasTitle, isVertical, mediaInfo, showsCaption, textOn } from '../../data/formats'
import { photo } from '../../data/assets'
import { NETWORK_LABEL } from '../../data/selectors'
import type { Brand, Campaign, Channel, HashtagSet, MediaAsset, NetworkId, PostFormat, Template, Pillar } from '../../data/types'
import { useI18n } from '../../i18n'
import type { Messages } from '../../i18n'

const ICON = 'size-[18px]'

/** Characters left on one network (".cm-ring"): a 32px dial that turns butter near the limit and coral past it. */
function Ring({ network, text }: { network: NetworkId; text: string }) {
  const { t } = useI18n()
  const limit = NETWORK_SPEC[network].limit
  const left = charsLeft(network, text)
  const used = Math.min(1, Math.max(0, (limit - left) / limit))
  const C = 2 * Math.PI * 15
  const near = left >= 0 && used >= 0.8
  const label = left < 0 ? `−${t.numbers.int(-left)}` : left >= 10_000 ? t.numbers.compact(left) : t.numbers.int(left)
  return (
    <li
      title={left < 0 ? t.compose.editor.over(NETWORK_LABEL[network], t.numbers.int(-left)) : t.compose.editor.left(NETWORK_LABEL[network], t.numbers.int(left), t.numbers.int(limit))}
      className={cn('inline-flex items-center gap-1.5 text-2xs font-bold tabular-nums', left < 0 ? 'text-bad' : near ? 'text-warn' : 'text-muted')}
    >
      <span className="relative grid size-8 place-items-center max-mobile:size-7">
        <svg viewBox="0 0 36 36" aria-hidden className="absolute inset-0 size-full -rotate-90">
          <circle cx="18" cy="18" r="15" className="fill-none stroke-line-2 [stroke-width:3]" />
          <circle
            cx="18"
            cy="18"
            r="15"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - used)}
            className={cn(
              'fill-none [stroke-linecap:round] [stroke-width:3] transition-[stroke-dashoffset,stroke] duration-300 ease-soft',
              left < 0 ? 'stroke-coral' : near ? 'stroke-butter' : 'stroke-text',
            )}
          />
        </svg>
        <span className="relative grid" style={{ color: `var(--n-${network})` }}>
          <NetworkGlyph network={network} className="size-3.5 stroke-2" />
        </span>
      </span>
      <b className="font-bold">{label}</b>
    </li>
  )
}

/** What an issue says, in the interface language. */
export function issueText(t: Messages, issue: Issue) {
  const i = t.compose.issues
  switch (issue.kind) {
    case 'noChannel':
      return i.noChannel
    case 'empty':
      return i.empty
    case 'past':
      return i.past
    case 'link':
      return i.link
    case 'over':
      return i.over(t.numbers.int(issue.by), NETWORK_LABEL[issue.network], t.numbers.int(NETWORK_SPEC[issue.network].limit))
    case 'needsPhoto':
      return i.needsPhoto(NETWORK_LABEL[issue.network])
    case 'needsVideo':
      return i.needsVideo(NETWORK_LABEL[issue.network])
    case 'expires':
      return i.expires(NETWORK_LABEL[issue.network], issue.days)
    case 'slides':
      return i.slides(NETWORK_LABEL[issue.network], issue.max, issue.count)
    case 'cover':
      return i.cover(t.compose.formats.on(NETWORK_LABEL[issue.network], issue.format))
    case 'mediaLater':
      return (issue.video ? i.videoLater : i.photoLater)(NETWORK_LABEL[issue.network])
    case 'format': {
      const what = t.compose.formats.on(NETWORK_LABEL[issue.network], issue.format)
      return issue.problem === 'max' ? i.format.max(what, issue.max) : i.format[issue.problem](what)
    }
    case 'ready':
      return i.ready(issue.networks)
  }
}

const areaCls = 'w-full resize-y rounded-[14px] border border-line-2 bg-glass-2 px-3.5 py-2.5 text-[15px] leading-[1.5] text-text outline-none placeholder:text-muted focus-visible:border-text'
const rowsFor = (v: string, min = 2) => Math.min(18, Math.max(min, v.split('\n').length + 1))

/**
 * The words that go on the image, kept apart from the caption so they don't
 * use up its characters. Ticking "Carousel" plans it slide by slide: a tab per
 * slide with what goes on it and, if chosen, its own description.
 */
function ImageTextField({ draft, nets, onChange }: { draft: Draft; nets: NetworkId[]; onChange: (patch: Partial<Draft>) => void }) {
  const { t } = useI18n()
  const e = t.compose.imageText
  const carousel = draft.carousel
  const [at, setAt] = useState(0)
  const offered = carousel !== null || nets.some((n) => n === 'instagram' || n === 'facebook' || n === 'linkedin')
  const slides = carousel?.slides ?? []
  const index = Math.min(at, Math.max(0, slides.length - 1))
  const slide = slides[index]
  const setSlides = (next: typeof slides, perSlide = carousel?.perSlide) => onChange({ carousel: { slides: next, ...(perSlide && { perSlide: true }) } })
  const editSlide = (patch: Partial<(typeof slides)[number]>) => setSlides(slides.map((s, i) => (i === index ? { ...s, ...patch } : s)))

  const toggle = (on: boolean) => {
    if (on) {
      // What was already written for the image becomes the first slides.
      const parts = splitSlides(draft.imageText)
      onChange({ carousel: { slides: (parts.length ? parts : ['', '']).map((text) => ({ text })) }, imageText: '' })
      setAt(0)
    } else {
      // Nothing is lost: the slides go back into the image text, one heading each.
      const text = slides.filter((s) => s.text.trim()).map((s, i) => `SLIDE ${i + 1}\n${s.text.trim()}`).join('\n\n')
      onChange({ carousel: null, imageText: text })
    }
  }
  // Several slides pasted into one: spread them over this slide and the next ones.
  const onPaste = (ev: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = ev.clipboardData.getData('text')
    if (!/^[ \t]*slide[ \t]*\d+/im.test(pasted)) return
    const parts = splitSlides(pasted)
    if (parts.length < 2 || slide?.text.trim()) return
    ev.preventDefault()
    const next = [...slides.slice(0, index), ...parts.map((text) => ({ text })), ...slides.slice(index + 1).filter((s) => s.text.trim() || s.caption?.trim())].slice(0, MAX_SLIDES)
    setSlides(next)
  }

  const count = carousel ? slides.length : slidesOf(draft.imageText)
  const limit = slideLimit(nets)
  return (
    <section className="mt-3 grid gap-1.5" aria-label={e.label}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-0.5 text-2xs font-semibold text-muted">
        <span>{e.label}</span>
        {count > 0 && <span className={cn('font-medium', carousel && count > limit.max ? 'text-bad' : 'text-text')}>{count > 1 ? e.carousel(count) : e.single}</span>}
        {carousel && <span className={cn('font-medium', count > limit.max ? 'text-bad' : 'text-muted')}>{limit.by ? e.limitBy(limit.max, NETWORK_LABEL[limit.by]) : e.limit(limit.max)}</span>}
        {offered && (
          <label className="ml-auto inline-flex cursor-pointer items-center gap-2 font-semibold text-text">
            <input type="checkbox" checked={carousel !== null} onChange={(ev) => toggle(ev.target.checked)} className="size-4 accent-[var(--text)]" />
            {e.isCarousel}
          </label>
        )}
      </div>
      {!carousel ? (
        <>
          <textarea aria-label={e.label} rows={rowsFor(draft.imageText)} value={draft.imageText} onChange={(ev) => onChange({ imageText: ev.target.value })} placeholder={e.placeholder} className={areaCls} />
          <small className="px-0.5 text-[12.5px] leading-[1.45] text-muted">{e.hint}</small>
        </>
      ) : (
        <div className="grid gap-2.5 rounded-[18px] border border-line-2 p-2.5">
          <div role="tablist" aria-label={e.slides} className="flex flex-wrap items-center gap-1.5">
            {slides.map((s, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === index}
                onClick={() => setAt(i)}
                className={cn(
                  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-2xs font-semibold tabular-nums transition-colors',
                  i >= limit.max ? (i === index ? 'bg-coral text-white' : 'bg-coral/15 text-bad') : i === index ? 'bg-text text-bg' : 'bg-well text-text hover:bg-glass-3',
                )}
              >
                {e.slide(i + 1)}
                {!s.text.trim() && <span aria-hidden className={cn('size-1.5 rounded-full', i === index ? 'bg-bg/60' : 'bg-faint')} />}
              </button>
            ))}
            {slides.length < limit.max && (
              <button
                type="button"
                onClick={() => {
                  setSlides([...slides, { text: '' }])
                  setAt(slides.length)
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-dashed border-line-2 px-3 text-2xs font-semibold text-muted hover:text-text"
              >
                <Plus size={15} aria-hidden />
                {e.addSlide}
              </button>
            )}
          </div>
          {slide && (
            <div role="tabpanel" className="grid gap-2">
              <label className="grid gap-1">
                <span className="flex items-center gap-2 px-0.5 text-2xs font-semibold text-muted">
                  {e.slideText(index + 1)}
                  {slides.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSlides(slides.filter((_, i) => i !== index))
                        setAt(Math.max(0, index - 1))
                      }}
                      className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-muted hover:bg-well hover:text-bad"
                    >
                      <X size={14} aria-hidden />
                      {e.removeSlide}
                    </button>
                  )}
                </span>
                <textarea rows={rowsFor(slide.text, 3)} value={slide.text} onChange={(ev) => editSlide({ text: ev.target.value })} onPaste={onPaste} placeholder={e.slidePlaceholder} className={areaCls} />
              </label>
              {carousel.perSlide && (
                <label className="grid gap-1">
                  <span className="px-0.5 text-2xs font-semibold text-muted">{e.slideCaption(index + 1)}</span>
                  <textarea rows={rowsFor(slide.caption ?? '')} value={slide.caption ?? ''} onChange={(ev) => editSlide({ caption: ev.target.value })} placeholder={e.slideCaptionPlaceholder} className={areaCls} />
                </label>
              )}
            </div>
          )}
          <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-0.5 pt-2.5 text-2xs font-semibold">
            <legend className="sr-only">{e.captions}</legend>
            <span className="text-muted">{e.captions}</span>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="radio" name="cm-captions" checked={!carousel.perSlide} onChange={() => setSlides(slides, false)} className="accent-[var(--text)]" />
              {e.captionSingle}
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="radio" name="cm-captions" checked={!!carousel.perSlide} onChange={() => setSlides(slides, true)} className="accent-[var(--text)]" />
              {e.captionPerSlide}
            </label>
          </fieldset>
          <small className="px-0.5 text-[12.5px] leading-[1.45] text-muted">{e.carouselHint}</small>
        </div>
      )}
    </section>
  )
}

/** A blocking issue, a warning or the all-clear (".cm-prob"). */
function IssueChip({ issue }: { issue: Issue }) {
  const { t } = useI18n()
  const net = 'network' in issue ? issue.network : null
  const text = issueText(t, issue)
  const tone = issue.kind === 'ready' ? 'pine' : issue.kind === 'expires' || issue.kind === 'mediaLater' || issue.kind === 'cover' || (issue.kind === 'format' && issue.soft) ? 'butter' : issue.kind === 'empty' ? 'plain' : 'coral'
  return (
    <li
      className={cn(
        'inline-flex h-[34px] items-center gap-2 rounded-full pl-[7px] pr-[13px] text-2xs font-semibold',
        tone === 'pine' && 'bg-good/13 text-good',
        tone === 'butter' && 'bg-butter/20 text-warn',
        tone === 'coral' && 'bg-well text-bad',
        tone === 'plain' && 'bg-well',
      )}
    >
      {tone === 'pine' ? (
        <Check size={16} aria-hidden className="ml-1" />
      ) : net ? (
        <NetIcon network={net} size="xs" surface="chip" />
      ) : (
        <i aria-hidden className={cn('mx-1 ml-1.5 size-2 rounded-full', tone === 'coral' ? 'bg-coral' : 'bg-faint')} />
      )}
      {text}
    </li>
  )
}

interface EditorProps {
  title: string
  titleExtra?: ReactNode
  notes?: ReactNode
  brands: Brand[]
  brand: Brand
  onBrand: (id: string) => void
  channels: Channel[]
  canFixChannels: boolean
  draft: Draft
  onChange: (patch: Partial<Draft>) => void
  readOnly: boolean
  nets: NetworkId[]
  issues: Issue[]
  /** Bumped to shake the box after a refused action. */
  shake: number
  media: MediaAsset[]
  hashtagSets: HashtagSet[]
  suggestedTags: string[]
  templates: Template[]
  campaigns: Campaign[]
  /** Post types the brand used before, offered next to the usual ones. */
  usedTypes: string[]
  pillars: Pillar[]
  link: string
  onAssist: (action: AssistAction) => void
  undoLabel: string | null
  onUndoAssist: () => void
  onHashtags: (name: string, tags: string[]) => void
  onTemplate: (tpl: Template) => void
  onRemovePhoto: (seed: string) => void
  /** Photos and videos from this device, kept as light copies (lightMedia.ts). */
  onUpload?: (files: File[], keep: boolean) => void
  uploading?: boolean
  onCopyLink: () => void
  onInsertLink: () => void
  /** The text box edits the main text ('all') or one network's own version. */
  tab: NetworkId | 'all'
  onTab: (tab: NetworkId | 'all') => void
  /** What the text box shows: the main text, or the active network's. */
  text: string
  onText: (text: string) => void
  onResetVersion: (n: NetworkId) => void
}

/** "Alt text · photo 2": a short description kept with the post for screen readers. */
function AltPopover({ open, anchor, n, value, onChange, onClose }: { open: boolean; anchor: RefObject<HTMLButtonElement | null>; n: number; value: string; onChange: (v: string) => void; onClose: () => void }) {
  const { t } = useI18n()
  const a = t.compose.editor.alt
  return (
    <Popover open={open} onClose={onClose} anchor={anchor} label={a.title(n)} className="w-[min(340px,calc(100vw-24px))] p-3">
      <label className="grid gap-2">
        <span className="text-sm font-semibold">{a.title(n)}</span>
        <textarea
          rows={3}
          autoFocus
          maxLength={ALT_LIMIT}
          value={value}
          onChange={(ev) => onChange(ev.target.value)}
          placeholder={a.placeholder}
          className="w-full resize-y rounded-[14px] border border-line-2 bg-glass-2 px-3 py-2.5 text-sm text-text outline-none focus-visible:border-text"
        />
      </label>
      <p className="mt-1.5 flex justify-between gap-3 text-[12.5px] text-muted">
        <span>{a.hint}</span>
        <span className="shrink-0 tabular-nums">
          {value.length}/{ALT_LIMIT}
        </span>
      </p>
      <div className="mt-2.5 flex justify-end gap-2">
        {value && (
          <Button variant="ghost" size="sm" onClick={() => (onChange(''), onClose())}>
            {a.remove}
          </Button>
        )}
        <Button size="sm" onClick={onClose}>
          {a.done}
        </Button>
      </div>
    </Popover>
  )
}

/** "New post" / "Edit post": brand, channels, the text box with photos and tools, character dials, issues and extra options. */
export function Editor(props: EditorProps) {
  const { draft, onChange, readOnly, brand, channels, nets, tab } = props
  const { t } = useI18n()
  const e = t.compose.editor
  const [menu, setMenu] = useState<'brand' | 'media' | 'tags' | 'template' | 'assist' | null>(null)
  const [altFor, setAltFor] = useState<string | null>(null)
  const altBtn = useRef<HTMLButtonElement | null>(null)
  const items = mediaInfo(props.media, draft.media)
  const formatFor = (n: NetworkId) => formatOn(n, draft.formats, items)
  const net = tab === 'all' ? null : tab
  const format = net ? formatFor(net) : null
  const own = net ? draft.versions[net] !== undefined : false
  const [extras, setExtras] = useState(false)
  const brandBtn = useRef<HTMLButtonElement>(null)
  const mediaBtn = useRef<HTMLButtonElement>(null)
  const tagsBtn = useRef<HTMLButtonElement>(null)
  const tplBtn = useRef<HTMLButtonElement>(null)
  const assistBtn = useRef<HTMLButtonElement>(null)
  const live = channels.filter((c) => c.status !== 'disconnected')
  const hasIg = nets.includes('instagram')
  const close = () => setMenu(null)
  const toggle = (m: NonNullable<typeof menu>) => setMenu((cur) => (cur === m ? null : m))

  const togglePhoto = (seed: string) => {
    if (draft.media.includes(seed)) onChange({ media: draft.media.filter((s) => s !== seed) })
    else if (draft.media.length < MAX_MEDIA) onChange({ media: [...draft.media, seed] })
  }
  const move = (i: number, by: -1 | 1) => {
    const media = [...draft.media]
    ;[media[i], media[i + by]] = [media[i + by], media[i]]
    onChange({ media })
  }

  const extrasSummary = [props.pillars.find((x) => x.id === draft.pillarId)?.name ?? '', draft.contentType.trim(), draft.promote ? e.promote.split(' (')[0]! : '', draft.brief.trim() ? e.brief : '', draft.firstComment.trim() && hasIg ? e.firstComment : '', draft.link.trim() ? e.link : '', props.campaigns.find((c) => c.id === draft.campaignId)?.name ?? ''].filter(Boolean)

  const tool =
    'inline-flex h-10 cursor-pointer items-center gap-[7px] rounded-full px-[13px] text-2xs font-semibold aria-expanded:bg-well hover:bg-well disabled:cursor-not-allowed disabled:opacity-45 pointer-coarse:min-h-11 pointer-coarse:min-w-11 max-mobile:px-[11px]'
  const label = 'text-2xs font-semibold text-muted'
  const field = 'w-full rounded-[14px] border border-line-2 bg-glass-2 px-3 py-2.5 text-sm text-text outline-none focus-visible:border-text disabled:cursor-not-allowed disabled:opacity-55'

  return (
    <section aria-labelledby="cm-ed-t" className="rounded-card border border-rim bg-glass p-5 shadow-card [grid-area:ed] max-mobile:p-4">
      <header className="mb-3.5 flex min-h-[42px] flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h2 id="cm-ed-t" className="text-[22px] font-bold tracking-[-0.02em] max-mobile:text-xl">
            {props.title}
          </h2>
          {props.titleExtra}
        </div>
        <button
          ref={brandBtn}
          type="button"
          disabled={readOnly || props.brands.length < 2}
          aria-haspopup="menu"
          aria-expanded={menu === 'brand'}
          aria-label={`${e.brand}: ${brand.name}`}
          onClick={() => toggle('brand')}
          className="group inline-flex h-[50px] min-w-0 max-w-[280px] cursor-pointer items-center gap-2.5 rounded-full border border-rim bg-glass-2 pl-1.5 pr-3.5 text-left enabled:hover:bg-glass-3 disabled:cursor-default max-mobile:h-[46px] max-mobile:max-w-[220px]"
        >
          <BrandMark brand={brand} size="md" />
          <span className="grid min-w-0 leading-[1.15]">
            <small className="text-[12.5px] font-semibold text-muted max-mobile:hidden">{e.brand}</small>
            <b className="truncate text-sm font-bold">{brand.name}</b>
          </span>
          <ChevronDown size={16} aria-hidden className="text-muted group-disabled:hidden" />
        </button>
        <Popover open={menu === 'brand'} onClose={close} anchor={brandBtn} placement="bottom-end" label={e.pickBrand}>
          <div role="menu" aria-label={e.pickBrand}>
            {props.brands.map((b) => (
              <MenuItem
                key={b.id}
                lead={<BrandMark brand={b} size="xs" />}
                checked={b.id === brand.id}
                onClick={() => {
                  close()
                  props.onBrand(b.id)
                }}
              >
                {b.name}
              </MenuItem>
            ))}
          </div>
        </Popover>
      </header>

      {props.notes && <div className="mb-4 grid gap-2">{props.notes}</div>}

      <fieldset disabled={readOnly} className="m-0 min-w-0 border-0 p-0">
        <div className="mb-4 grid gap-[9px]">
          <span className={label}>
            {e.postTo} <span className="font-medium text-faint">· {e.picked(draft.channels.length, live.length)}</span>
          </span>
          {channels.length ? (
            <div className="flex flex-wrap gap-2">
              {channels.map((c) => {
                const on = draft.channels.includes(c.id)
                const dead = c.status === 'disconnected'
                return dead ? (
                  <span
                    key={c.id}
                    title={e.disconnected(NETWORK_LABEL[c.network])}
                    className="inline-flex h-[42px] min-w-0 items-center gap-2 rounded-full border-[1.5px] border-dashed border-line-2 pl-1.5 pr-1.5 text-2xs font-semibold text-muted"
                  >
                    <NetIcon network={c.network} size="sm" surface="chip" className="opacity-50" />
                    <b className="font-bold">{NETWORK_LABEL[c.network]}</b>
                    <Lock size={14} aria-hidden />
                    {props.canFixChannels ? (
                      <a href="#/channels" className="inline-flex h-[30px] items-center rounded-full bg-coral px-[11px] text-[12.5px] font-bold text-on-coral pointer-coarse:h-9">
                        {e.fix}
                      </a>
                    ) : (
                      <span className="pr-1.5 text-[12.5px] text-faint">{e.askAdmin}</span>
                    )}
                  </span>
                ) : (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${NETWORK_LABEL[c.network]} ${c.handle}`}
                    onClick={() => onChange({ channels: on ? draft.channels.filter((id) => id !== c.id) : [...draft.channels, c.id] })}
                    className={cn(
                      'relative inline-flex h-[42px] min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-full border pl-1.5 pr-3 text-2xs font-semibold pointer-coarse:min-h-11',
                      on ? 'border-transparent bg-pill text-on-pill' : 'border-line bg-glass-2 hover:bg-glass-3',
                    )}
                  >
                    <NetIcon network={c.network} size="sm" surface="chip" className={cn('bg-float', !on && 'opacity-72')} />
                    <b className="font-bold">{NETWORK_LABEL[c.network]}</b>
                    <span className={cn('min-w-0 truncate font-medium max-mobile:hidden', on ? 'text-on-pill/66' : 'text-muted')}>{c.handle}</span>
                    {on && (
                      <span className="inline-grid size-5 place-items-center rounded-full bg-butter text-[#16191d]">
                        <Check size={13} strokeWidth={2.6} aria-hidden />
                      </span>
                    )}
                    {c.status === 'expiring' && (
                      <i title={e.expiring(NETWORK_LABEL[c.network])} className="absolute -right-0.5 -top-0.5 size-[11px] rounded-full bg-butter shadow-[0_0_0_2.5px_var(--bg)]" />
                    )}
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="flex items-center gap-2 text-xs text-muted">
              {e.noChannels}{' '}
              {props.canFixChannels && (
                <a href="#/channels" className="font-semibold text-text underline">
                  {e.noChannelsLink}
                </a>
              )}
            </p>
          )}
        </div>

        <div className={cn('relative rounded-[22px] border border-line-2 bg-glass-2 focus-within:border-text', props.shake > 0 && 'animate-shake')} key={props.shake}>
          {nets.length > 0 && (
            <div role="tablist" aria-label={e.versions.label} className="flex gap-0.5 overflow-x-auto border-b border-line px-2.5 pt-1.5 [scrollbar-width:none]">
              {(['all', ...nets] as const).map((k) => {
                const on = tab === k
                const f = k === 'all' ? null : formatFor(k)
                const custom = k !== 'all' && draft.versions[k] !== undefined
                return (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    aria-controls="cm-text"
                    onClick={() => props.onTab(k)}
                    className={cn(
                      'relative inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap px-2.5 text-2xs font-semibold after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full pointer-coarse:h-11',
                      on ? 'text-text after:bg-text' : 'text-muted hover:text-text',
                    )}
                  >
                    {k === 'all' ? (
                      e.versions.all
                    ) : (
                      <>
                        <span style={{ color: `var(--n-${k})` }}>
                          <NetworkGlyph network={k} className="size-4 stroke-2" />
                        </span>
                        {NETWORK_LABEL[k]}
                        {f && FORMATS[k].length > 1 && f !== FORMATS[k][0] && !(k === 'tiktok' && f === 'photos') && (
                          <span className="rounded-full bg-well px-1.5 text-[11.5px] font-bold text-text">{t.compose.formats.label[f]}</span>
                        )}
                        {custom && <i title={e.versions.custom} aria-label={e.versions.custom} className="size-1.5 rounded-full bg-lilac" />}
                      </>
                    )}
                  </button>
                )
              })}
            </div>
          )}
          {net && format && (
            <div className="grid gap-2 px-5 pt-3 max-mobile:px-[15px]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                {FORMATS[net].length > 1 && (
                  <Segmented
                    label={e.format(NETWORK_LABEL[net])}
                    value={format}
                    onChange={(f: PostFormat) => onChange({ formats: { ...draft.formats, [net]: f } })}
                    options={FORMATS[net].map((f) => ({ value: f, label: t.compose.formats.label[f] }))}
                  />
                )}
                <p className="min-w-[200px] flex-1 text-[12.5px] text-muted">{t.compose.formats.hint(net, format)}</p>
              </div>
              {format === 'post' && isVertical(items) && FORMATS[net].includes('story') && (
                <p className="flex flex-wrap items-center gap-2 rounded-[14px] bg-glass-2 px-3 py-2 text-[12.5px] font-semibold">
                  {t.drawer.artwork.vertical}
                  <button type="button" onClick={() => onChange({ formats: { ...draft.formats, [net]: items.every((m) => m.kind === 'video') ? 'reel' : 'story' } })} className="cursor-pointer underline">
                    {items.every((m) => m.kind === 'video') ? t.drawer.artwork.asReel : t.drawer.artwork.asStory}
                  </button>
                </p>
              )}
              {hasTitle(net, format) && (
                <label className="grid gap-1">
                  <span className="sr-only">{e.title[net as 'youtube' | 'pinterest' | 'linkedin']}</span>
                  <input
                    value={draft.titles[net] ?? ''}
                    maxLength={TITLE_LIMIT[net as keyof typeof TITLE_LIMIT]}
                    onChange={(ev) => onChange({ titles: { ...draft.titles, [net]: ev.target.value } })}
                    placeholder={e.title[net as 'youtube' | 'pinterest' | 'linkedin']}
                    className="h-11 w-full rounded-[14px] border border-line-2 bg-glass px-3 text-sm font-semibold text-text outline-none placeholder:font-medium placeholder:text-faint focus-visible:border-text"
                  />
                  <small className="text-[12.5px] text-muted">{e.titleHint[net as 'youtube' | 'pinterest' | 'linkedin']}</small>
                </label>
              )}
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
                {!showsCaption(format) ? e.versions.story : own ? e.versions.own(NETWORK_LABEL[net]) : e.versions.same(NETWORK_LABEL[net])}
                {own && !readOnly && (
                  <button type="button" onClick={() => props.onResetVersion(net)} className="inline-flex cursor-pointer items-center gap-1 font-semibold text-text underline underline-offset-2 pointer-coarse:min-h-11">
                    <RotateCcw size={13} aria-hidden />
                    {e.versions.reset}
                  </button>
                )}
              </p>
            </div>
          )}
          <label htmlFor="cm-text" className="sr-only">
            {e.text}
          </label>
          <textarea
            id="cm-text"
            value={props.text}
            onChange={(ev) => props.onText(ev.target.value)}
            placeholder={e.placeholder(brand.name)}
            readOnly={readOnly}
            className="block max-h-[62vh] min-h-[220px] w-full resize-none border-0 bg-transparent px-5 pb-2.5 pt-[18px] text-lg leading-[1.55] text-text outline-none [field-sizing:content] placeholder:text-faint max-mobile:min-h-[168px] max-mobile:px-[15px] max-mobile:pb-2 max-mobile:pt-3.5 max-mobile:text-base"
          />
          {draft.media.length > 0 && (
            <ol aria-label={e.photos} className="flex gap-2.5 overflow-x-auto px-3.5 pb-3.5 pt-1 [scrollbar-width:thin]">
              {items.map(({ seed, kind, duration, pages }, i) => (
                <li key={seed} className="group relative size-[104px] flex-none overflow-hidden rounded-2xl bg-well max-mobile:size-[88px]">
                  <img src={photo(seed, 240)} alt={draft.alt[seed] ?? ''} className="size-full object-cover" />
                  <span className="absolute left-[7px] top-[7px] grid h-[22px] min-w-[22px] place-items-center rounded-full bg-pill px-1.5 text-[12px] font-bold text-on-pill">{i + 1}</span>
                  {kind === 'image' ? (
                    readOnly ? (
                      draft.alt[seed] && <span className="absolute bottom-1.5 left-1.5 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#16191d]">{e.alt.short}</span>
                    ) : (
                      <button
                        type="button"
                        aria-label={draft.alt[seed] ? e.alt.edit(i + 1) : e.alt.add(i + 1)}
                        title={draft.alt[seed] || e.alt.add(i + 1)}
                        aria-haspopup="dialog"
                        aria-expanded={altFor === seed}
                        onClick={(ev) => {
                          altBtn.current = ev.currentTarget
                          setAltFor(altFor === seed ? null : seed)
                        }}
                        className={cn(
                          'absolute bottom-1.5 left-1.5 z-[1] inline-flex h-[22px] cursor-pointer items-center gap-0.5 rounded-full px-2 text-[11px] font-bold tracking-[0.03em] pointer-coarse:h-7',
                          draft.alt[seed] ? 'bg-white text-[#16191d]' : 'bg-[#16191d]/66 text-[#f6f7f5]',
                        )}
                      >
                        {draft.alt[seed] && <Check size={11} strokeWidth={3} aria-hidden />}
                        {e.alt.short}
                      </button>
                    )
                  ) : (
                    <span className="absolute bottom-1.5 left-1.5 inline-flex h-[22px] items-center gap-1 rounded-full bg-[#16191d]/72 px-2 text-[11px] font-bold text-[#f6f7f5]">
                      {kind === 'video' ? <Play size={10} aria-hidden className="fill-current" /> : <FileText size={11} aria-hidden />}
                      {kind === 'video' ? clock(duration ?? 0) : e.pdf(pages ?? 1)}
                    </span>
                  )}
                  {!readOnly && (
                    <span className="pointer-fine:opacity-0 pointer-fine:transition-opacity pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100">
                      {[
                        { label: e.removePhoto(i + 1), icon: X, cls: 'right-1.5 top-1.5', run: () => props.onRemovePhoto(seed), show: true },
                        { label: e.moveEarlier(i + 1), icon: ArrowLeft, cls: 'left-1.5 top-1/2 -translate-y-1/2', run: () => move(i, -1), show: i > 0 },
                        { label: e.moveLater(i + 1), icon: ArrowRight, cls: 'right-1.5 top-1/2 -translate-y-1/2', run: () => move(i, 1), show: i < draft.media.length - 1 },
                      ]
                        .filter((b) => b.show)
                        .map(({ label: l, icon: Icon, cls, run }) => (
                          <button
                            key={l}
                            type="button"
                            aria-label={l}
                            title={l}
                            onClick={run}
                            className={cn('absolute grid size-7 cursor-pointer place-items-center rounded-full bg-[#16191d]/66 text-[#f6f7f5] pointer-coarse:size-8', cls)}
                          >
                            <Icon size={15} strokeWidth={2.2} aria-hidden />
                          </button>
                        ))}
                    </span>
                  )}
                </li>
              ))}
              {!readOnly && draft.media.length < MAX_MEDIA && (
                <li className="flex-none">
                  <button
                    type="button"
                    onClick={() => toggle('media')}
                    className="grid size-[104px] cursor-pointer place-content-center justify-items-center gap-1 rounded-2xl border-[1.5px] border-dashed border-line-2 text-2xs font-semibold text-muted hover:bg-well hover:text-text max-mobile:size-[88px]"
                  >
                    <Plus size={18} aria-hidden />
                    {e.addMedia}
                  </button>
                </li>
              )}
            </ol>
          )}
          <div className="flex flex-wrap items-center gap-1 border-t border-line px-2.5 pb-2.5 pt-2 max-mobile:p-1.5">
            <button ref={mediaBtn} type="button" aria-haspopup="dialog" aria-expanded={menu === 'media'} aria-label={e.media} onClick={() => toggle('media')} className={tool}>
              <ImageIcon className={ICON} aria-hidden />
              <span className="max-mobile:hidden">{e.media}</span>
              {draft.media.length > 0 && <span className="inline-grid h-5 min-w-5 place-items-center rounded-full bg-pill px-1.5 text-[12px] font-bold text-on-pill">{draft.media.length}</span>}
            </button>
            <button ref={tagsBtn} type="button" aria-haspopup="menu" aria-expanded={menu === 'tags'} aria-label={e.hashtags} onClick={() => toggle('tags')} className={tool}>
              <Hash className={ICON} aria-hidden />
              <span className="max-mobile:hidden">{e.hashtags}</span>
            </button>
            <button ref={tplBtn} type="button" aria-haspopup="menu" aria-expanded={menu === 'template'} aria-label={e.template} onClick={() => toggle('template')} className={tool}>
              <FileText className={ICON} aria-hidden />
              <span className="max-mobile:hidden">{e.template}</span>
            </button>
            <button
              ref={assistBtn}
              type="button"
              aria-haspopup="menu"
              aria-expanded={menu === 'assist'}
              onClick={() => toggle('assist')}
              className={cn(tool, 'ml-1 bg-lilac text-on-lilac hover:bg-lilac hover:brightness-110 aria-expanded:bg-lilac')}
            >
              <Sparkles className={ICON} aria-hidden />
              <span>{e.assist}</span>
            </button>
            <span className="flex-1 max-mobile:h-0 max-mobile:basis-full" />
            {nets.length > 0 && (
              <ul className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-1 pr-1 max-mobile:ml-0 max-mobile:justify-start max-mobile:gap-x-2.5 max-mobile:px-1.5 max-mobile:pb-0.5 max-mobile:pt-1">
                {nets
                  .filter((n) => showsCaption(formatFor(n)))
                  .map((n) => (
                    <Ring key={n} network={n} text={textOn(draft.text, draft.versions, n)} />
                  ))}
              </ul>
            )}
          </div>
        </div>

        {altFor && draft.media.includes(altFor) && (
          <AltPopover
            open
            anchor={altBtn}
            n={draft.media.indexOf(altFor) + 1}
            value={draft.alt[altFor] ?? ''}
            onChange={(v) => onChange({ alt: { ...draft.alt, [altFor]: v } })}
            onClose={() => setAltFor(null)}
          />
        )}
        <MediaPicker open={menu === 'media'} onClose={close} anchor={mediaBtn} brand={brand.name} assets={props.media.filter((a) => !a.postOnly || draft.media.includes(a.seed))} picked={draft.media} onToggle={togglePhoto} onUpload={props.onUpload} uploading={props.uploading} />
        <HashtagPicker
          open={menu === 'tags'}
          onClose={close}
          anchor={tagsBtn}
          sets={props.hashtagSets}
          suggested={props.suggestedTags}
          onPick={(name, tags) => {
            close()
            props.onHashtags(name, tags)
          }}
        />
        <TemplatePicker
          open={menu === 'template'}
          onClose={close}
          anchor={tplBtn}
          templates={props.templates}
          onPick={(tpl) => {
            close()
            props.onTemplate(tpl)
          }}
        />
        <Popover open={menu === 'assist'} onClose={close} anchor={assistBtn} label={e.assist}>
          <div role="menu" aria-label={e.assist}>
            {ASSIST_ACTIONS.map((a) => (
              <MenuItem
                key={a}
                onClick={() => {
                  close()
                  props.onAssist(a)
                }}
              >
                {t.compose.assist[a].label}
              </MenuItem>
            ))}
            {props.undoLabel && (
              <>
                <MenuDivider />
                <MenuItem
                  icon={Undo2}
                  onClick={() => {
                    close()
                    props.onUndoAssist()
                  }}
                >
                  {t.compose.assist.undo(props.undoLabel)}
                </MenuItem>
              </>
            )}
          </div>
        </Popover>

        <ImageTextField draft={draft} nets={nets} onChange={onChange} />

        <ul aria-live="polite" className="mt-3 flex min-h-[34px] flex-wrap gap-2 max-mobile:min-h-0">
          {props.issues.map((issue) => (
            <IssueChip key={issue.key} issue={issue} />
          ))}
        </ul>

        <div className="mt-4 border-t border-line pt-3">
          <button
            type="button"
            aria-expanded={extras}
            onClick={() => setExtras((x) => !x)}
            className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-[14px] px-2 text-left text-xs font-semibold hover:bg-well"
          >
            <Layers size={18} aria-hidden className={extrasSummary.length ? 'text-lilac' : 'text-muted'} />
            {e.more}
            <small className={cn('min-w-0 flex-1 truncate text-2xs font-medium', extrasSummary.length ? 'text-text' : 'text-muted')}>
              {extrasSummary.length ? extrasSummary.join(' · ') : e.moreSub}
            </small>
            <ChevronDown size={18} aria-hidden className={cn('text-muted transition-transform', extras && 'rotate-180')} />
          </button>
          {extras && (
            <div className="grid gap-3.5 px-2 pb-1 pt-3">
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3 max-mobile:grid-cols-1">
                <label className="grid gap-1.5">
                  <span className={label}>{t.pillars.pillar}</span>
                  <select value={draft.pillarId} onChange={(ev) => onChange({ pillarId: ev.target.value })} className={cn(field, 'cursor-pointer')}>
                    <option value="">{t.pillars.none}</option>
                    {props.pillars.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5">
                  <span className={label}>{e.contentType}</span>
                  <input list="cm-types" value={draft.contentType} onChange={(ev) => onChange({ contentType: ev.target.value })} className={field} />
                  <datalist id="cm-types">
                    {[...new Set([...e.contentTypes, ...props.usedTypes])].map((x) => (
                      <option key={x} value={x} />
                    ))}
                  </datalist>
                </label>
                <label className="flex h-[46px] cursor-pointer items-center gap-2.5 text-xs font-semibold">
                  <input type="checkbox" checked={draft.promote} onChange={(ev) => onChange({ promote: ev.target.checked })} className="size-4 accent-[var(--text)]" />
                  {e.promote}
                </label>
              </div>
              <label className="grid gap-1.5">
                <span className={label}>{e.brief}</span>
                <textarea rows={2} value={draft.brief} onChange={(ev) => onChange({ brief: ev.target.value })} placeholder={e.briefPlaceholder} className={cn(field, 'resize-y')} />
              </label>
              <label className="grid gap-1.5">
                <span className={cn(label, 'inline-flex items-center gap-[7px]')}>
                  <NetIcon network="instagram" size="xs" />
                  {e.firstComment}
                </span>
                <textarea
                  rows={2}
                  value={draft.firstComment}
                  disabled={!hasIg}
                  onChange={(ev) => onChange({ firstComment: ev.target.value })}
                  placeholder={e.firstCommentPlaceholder}
                  className={cn(field, 'resize-y')}
                />
                <small className="text-[12.5px] text-muted">{hasIg ? e.firstCommentHint : e.firstCommentNeedsIg}</small>
              </label>
              <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-3 max-mobile:grid-cols-1">
                <label className="grid gap-1.5">
                  <span className={label}>{e.link}</span>
                  <input type="url" value={draft.link} onChange={(ev) => onChange({ link: ev.target.value })} placeholder={`${brand.handle}.com/…`} className={field} spellCheck={false} />
                </label>
                <label className="grid gap-1.5">
                  <span className={label}>{e.campaign}</span>
                  <select value={draft.campaignId} onChange={(ev) => onChange({ campaignId: ev.target.value })} className={cn(field, 'cursor-pointer')}>
                    <option value="">{props.campaigns.length ? e.noCampaign : e.noCampaigns}</option>
                    {props.campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="flex cursor-pointer items-center gap-3 text-xs font-semibold" title={e.utmHint}>
                <input type="checkbox" checked={draft.utm} onChange={(ev) => onChange({ utm: ev.target.checked })} className="size-4 accent-[var(--text)]" />
                {e.utm}
              </label>
              {props.link && (
                <div className="flex min-w-0 items-center gap-2 rounded-2xl bg-well py-1.5 pl-3.5 pr-1.5">
                  <code className="min-w-0 flex-1 font-mono text-2xs leading-[1.4] text-muted [overflow-wrap:anywhere]">{props.link}</code>
                  <Button variant="ghost" size="sm" icon={Copy} onClick={props.onCopyLink} aria-label={e.copyLink}>
                    <span className="max-mobile:hidden">{e.copyLink}</span>
                  </Button>
                  <Button size="sm" onClick={props.onInsertLink}>
                    {e.insertLink}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </fieldset>
    </section>
  )
}
