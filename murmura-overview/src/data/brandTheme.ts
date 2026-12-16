import type { Brand, BrandPalette } from './types.ts'

/* Brand colour schemes: each brand can have its own palette, which the app
   takes on (buttons, brand mark, background glow) while that brand is picked
   in the top bar. "All brands" keeps Kataru's own colours. */

export const HEX = /^#[0-9a-f]{6}$/i

export const isPalette = (p: unknown): p is BrandPalette => {
  const x = p as BrandPalette | undefined
  return !!x && HEX.test(x.primary ?? '') && HEX.test(x.secondary ?? '') && HEX.test(x.accent ?? '')
}

/** Ready-made schemes to start from (names are translated in the UI by key). */
export const PRESETS: { key: string; palette: BrandPalette }[] = [
  { key: 'ocean', palette: { primary: '#1f5fa8', secondary: '#bfe0f5', accent: '#c9efe6' } },
  { key: 'forest', palette: { primary: '#1c6b4a', secondary: '#cfe8d6', accent: '#efe6c4' } },
  { key: 'sunset', palette: { primary: '#c2410c', secondary: '#fbd9b8', accent: '#f8c9d4' } },
  { key: 'berry', palette: { primary: '#9d2a6c', secondary: '#f2cce0', accent: '#dcd0f5' } },
  { key: 'violet', palette: { primary: '#5b3fc4', secondary: '#dcd3fb', accent: '#c8e7f7' } },
  { key: 'sun', palette: { primary: '#b7791f', secondary: '#fbe7b0', accent: '#f6d5c0' } },
  { key: 'teal', palette: { primary: '#0f766e', secondary: '#c4ece6', accent: '#d7e6f8' } },
  { key: 'graphite', palette: { primary: '#2b3036', secondary: '#dfe3e6', accent: '#ece6da' } },
]

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const lum = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
export const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x! + 0.05) / (y! + 0.05)
}

/** Text that reads on a colour: near-black or near-white, whichever contrasts more. */
export const onColour = (hex: string) => (contrast(hex, '#16191d') >= contrast(hex, '#f6f7f5') ? '#16191d' : '#f6f7f5')

/** The primary stands out from the page (light and dark backgrounds), so buttons don't fade into it. */
export const primaryOk = (hex: string) => contrast(hex, '#f1f2ef') >= 1.6 && contrast(hex, '#101214') >= 1.6

/** CSS custom properties for a brand's palette (applied on <html> while the brand is picked). */
export function themeVars(p: BrandPalette, dark: boolean): Record<string, string> {
  const glow = (hex: string) => (dark ? `${hex}40` : hex)
  return {
    '--pill': p.primary,
    '--on-pill': onColour(p.primary),
    '--mesh-a': glow(p.secondary),
    '--mesh-b': glow(p.accent),
    '--mesh-c': dark ? `${p.primary}40` : `color-mix(in srgb, ${p.secondary} 60%, ${p.primary})`,
    '--brand': p.primary,
    '--on-brand': onColour(p.primary),
  }
}

export const THEME_KEYS = ['--pill', '--on-pill', '--mesh-a', '--mesh-b', '--mesh-c', '--brand', '--on-brand']

export const paletteOf = (b: Brand | null | undefined) => (b && isPalette(b.palette) ? b.palette : null)
