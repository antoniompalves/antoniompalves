/**
 * Single swap point for imagery. The reference ships its own licensed photos;
 * this recreation uses seeded placeholders instead. Point these helpers at your
 * own CDN or /public folder to drop real assets in without touching components.
 */

/** Seed prefix of the placeholders, from before the app was renamed; changing it would change every picture. */
const SEED = 'murmura'

/** Uploads are stored as their light copy's address (or, in the demo, the copy itself). */
const own = (seed: string) => seed.startsWith('data:') || seed.includes('/')

/**
 * VITE_LOCAL_IMAGES=1 (sandboxed previews that may not load other sites'
 * images): seeded pictures drawn here instead, as SVG data URIs.
 */
const LOCAL = import.meta.env?.VITE_LOCAL_IMAGES === '1'
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
const svg = (body: string, w: number, h: number) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`)}`
/** A soft landscape: sky gradient, sun, two hills, in hues taken from the seed. */
function scene(seed: string, w: number, h: number) {
  const n = hash(seed)
  const a = n % 360
  const b = (a + 40 + (n >> 8) % 80) % 360
  const sun = 20 + ((n >> 4) % 60)
  return svg(
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${a} 55% 78%)"/><stop offset="1" stop-color="hsl(${b} 60% 88%)"/></linearGradient></defs>` +
      `<rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="${(sun / 100) * w}" cy="${h * 0.32}" r="${h * 0.1}" fill="hsl(${(a + 180) % 360} 70% 92%)"/>` +
      `<path d="M0 ${h * 0.7} Q${w * 0.3} ${h * 0.48} ${w * 0.6} ${h * 0.66} T${w} ${h * 0.6} V${h} H0Z" fill="hsl(${b} 35% 52%)"/>` +
      `<path d="M0 ${h * 0.84} Q${w * 0.45} ${h * 0.7} ${w} ${h * 0.82} V${h} H0Z" fill="hsl(${a} 40% 34%)"/>`,
    w,
    h,
  )
}

export const photo = (seed: string, size = 720) => (own(seed) ? seed : LOCAL ? scene(seed, size, size) : `https://picsum.photos/seed/${SEED}-${seed}/${size}/${size}`)

/** A wide 3:2 photo (brand covers on the channels page). */
export const widePhoto = (seed: string, width = 900) => (LOCAL ? scene(seed, width, Math.round((width * 2) / 3)) : `https://picsum.photos/seed/${SEED}-${seed}/${width}/${Math.round((width * 2) / 3)}`)

/** A post's first photo at `size`, or undefined for text-only posts. */
export const coverPhoto = (post: { media: string[] }, size?: number) => (post.media[0] ? photo(post.media[0], size) : undefined)

export const avatar = (seed: string, size = 96) => {
  if (!LOCAL) return `https://i.pravatar.cc/${size}?u=${SEED}-${seed}`
  // A coloured disc with the seed's initials.
  const initials = seed.split(/[^a-z0-9]+/i).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'
  const hue = hash(seed) % 360
  return svg(`<rect width="96" height="96" fill="hsl(${hue} 45% 62%)"/><text x="48" y="60" font-family="system-ui,sans-serif" font-size="36" font-weight="600" text-anchor="middle" fill="#fff">${initials}</text>`, 96, 96)
}

/** Photo of someone met through listening: "elena_m_rquez" gets the inbox contact "elena.m.rquez"'s picture. */
export const personPhoto = (handle: string) => avatar(handle.replace(/_/g, '.'))
