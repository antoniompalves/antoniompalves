import { useState } from 'react'
import { Check, Palette, RotateCcw, TriangleAlert } from 'lucide-react'
import { Modal } from '../Modal'
import { useToast } from '../Toast'
import { BrandMark, Button, cn } from '../ui'
import { HEX, PRESETS, onColour, paletteOf, primaryOk } from '../../data/brandTheme'
import { useWorkspace } from '../../data/store'
import type { Brand, BrandPalette } from '../../data/types'
import { useI18n } from '../../i18n'

const DEFAULT: BrandPalette = { primary: '#16191d', secondary: '#cde9e4', accent: '#f3e3c8' }
const caption = 'px-0.5 text-2xs font-semibold text-muted'

/**
 * Brand colours: each brand's scheme — a primary (buttons, its mark) and two
 * background tints — from a preset or picked by hand, previewed live. The app
 * takes it on while the brand is picked in the top bar.
 */
export function BrandColorsDialog({ brandId, onClose }: { brandId?: string | null; onClose: () => void }) {
  const { all, undoable } = useWorkspace()
  const { t } = useI18n()
  const toast = useToast()
  const c = t.brandColors
  const [id, setId] = useState(brandId && all.brands.some((b) => b.id === brandId) ? brandId : (all.brands[0]?.id ?? ''))
  const brand = all.brands.find((b) => b.id === id)
  const [drafts, setDrafts] = useState<Record<string, BrandPalette | null>>({})
  const current = id in drafts ? drafts[id] : paletteOf(brand)
  const shown = current ?? DEFAULT
  const set = (p: BrandPalette | null) => setDrafts((d) => ({ ...d, [id]: p }))
  const setOne = (k: keyof BrandPalette, v: string) => HEX.test(v) && set({ ...shown, [k]: v.toLowerCase() })

  const submit = () => {
    const changed = all.brands.filter((b) => b.id in drafts && JSON.stringify(drafts[b.id]) !== JSON.stringify(paletteOf(b)))
    for (const b of changed) {
      const next: Brand = { ...b }
      const p = drafts[b.id]
      if (p) next.palette = p
      else delete next.palette
      undoable({ type: 'saveBrand', brand: next })
    }
    if (changed.length) toast({ text: c.saved, icon: Palette })
    onClose()
  }

  if (!brand) return null
  const readable = primaryOk(shown.primary)
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={c.title}
      sub={c.sub}
      onSubmit={submit}
      footer={
        <>
          <Button variant="ghost" icon={RotateCcw} onClick={() => set(null)} className="mr-auto" disabled={!current}>
            {c.reset}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            {t.campaigns.cancel}
          </Button>
          <Button type="submit">{c.save}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        {all.brands.length > 1 && (
          <div role="radiogroup" aria-label={c.brand} className="flex flex-wrap gap-1.5">
            {all.brands.map((b) => {
              const p = b.id in drafts ? drafts[b.id] : paletteOf(b)
              return (
                <button
                  key={b.id}
                  type="button"
                  role="radio"
                  aria-checked={b.id === id}
                  onClick={() => setId(b.id)}
                  className={cn('inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border pl-1.5 pr-3.5 text-xs font-semibold', b.id === id ? 'border-text bg-solid' : 'border-line-2 bg-glass-2')}
                >
                  <BrandMark brand={{ ...b, palette: p ?? undefined }} size="xs" />
                  {b.name}
                </button>
              )
            })}
          </div>
        )}

        <div className="grid gap-4 tablet:grid-cols-[minmax(0,1fr)_260px]">
          <div className="grid content-start gap-4">
            <fieldset className="grid gap-2">
              <legend className={cn(caption, 'mb-1.5')}>{c.presets}</legend>
              <div className="grid grid-cols-4 gap-2 max-mobile:grid-cols-2">
                {PRESETS.map(({ key, palette }) => {
                  const on = JSON.stringify(current) === JSON.stringify(palette)
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => set(palette)}
                      className={cn('grid cursor-pointer gap-1.5 rounded-[14px] border p-2 text-left text-[11.5px] font-semibold', on ? 'border-text bg-solid' : 'border-line-2 bg-glass-2')}
                    >
                      <span className="flex h-6 overflow-hidden rounded-lg">
                        <i className="flex-[2]" style={{ background: palette.primary }} />
                        <i className="flex-1" style={{ background: palette.secondary }} />
                        <i className="flex-1" style={{ background: palette.accent }} />
                      </span>
                      <span className="flex items-center justify-between gap-1">
                        {c.presetNames[key]}
                        {on && <Check size={13} aria-hidden />}
                      </span>
                    </button>
                  )
                })}
              </div>
            </fieldset>
            <fieldset className="grid gap-2">
              <legend className={cn(caption, 'mb-1.5')}>{c.custom}</legend>
              <div className="grid grid-cols-3 gap-2 max-mobile:grid-cols-1">
                {(['primary', 'secondary', 'accent'] as const).map((k) => (
                  <label key={k} className="grid gap-1.5 rounded-[14px] border border-line-2 bg-glass-2 p-2 max-mobile:flex max-mobile:items-center">
                    <input type="color" value={shown[k]} onChange={(e) => setOne(k, e.target.value)} aria-label={c.roles[k]} className="h-9 w-full min-w-9 shrink-0 cursor-pointer rounded-[10px] border-0 bg-transparent p-0 max-mobile:w-9" />
                    <span className="grid min-w-0">
                      <b className="truncate text-xs font-semibold">{c.roles[k]}</b>
                      <input
                        key={`${id}-${k}-${shown[k]}`}
                        defaultValue={shown[k]}
                        aria-label={`${c.roles[k]} · HEX`}
                        onBlur={(e) => setOne(k, e.target.value.trim().startsWith('#') ? e.target.value.trim() : `#${e.target.value.trim()}`)}
                        className="w-full bg-transparent font-mono text-[11.5px] text-muted outline-none"
                      />
                    </span>
                  </label>
                ))}
              </div>
              {!readable && (
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-warn">
                  <TriangleAlert size={14} aria-hidden />
                  {c.lowContrast}
                </p>
              )}
            </fieldset>
          </div>

          {/* Live preview: what the app looks like with this scheme. */}
          <figure aria-label={c.preview} className="relative grid min-h-[230px] content-between overflow-hidden rounded-[20px] border border-line bg-bg p-4">
            <i aria-hidden className="absolute -left-10 -top-12 size-44 rounded-full opacity-90 blur-2xl" style={{ background: shown.secondary }} />
            <i aria-hidden className="absolute -bottom-14 -right-10 size-48 rounded-full opacity-90 blur-2xl" style={{ background: shown.accent }} />
            <figcaption className="relative flex items-center gap-2 text-xs font-bold">
              <BrandMark brand={{ ...brand, palette: shown }} size="sm" />
              {brand.name}
            </figcaption>
            <div className="relative grid gap-2 rounded-[16px] border border-rim bg-glass p-3 shadow-card">
              <b className="text-xs font-semibold">{c.sampleTitle}</b>
              <span className="block h-2 w-3/4 rounded-full bg-well" />
              <span className="block h-2 w-1/2 rounded-full bg-well" />
              <span className="mt-1 inline-flex h-8 w-fit items-center rounded-full px-3.5 text-[11.5px] font-semibold" style={{ background: shown.primary, color: onColour(shown.primary) }}>
                {c.sampleButton}
              </span>
            </div>
            <small className="relative text-[11px] text-muted">{c.previewHint}</small>
          </figure>
        </div>
      </div>
    </Modal>
  )
}
