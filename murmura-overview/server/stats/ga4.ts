import { createSign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { MetricType } from '../../src/data/metrics.ts'

/**
 * Google Analytics 4, read by the server with a service account
 * (docs/GOOGLE_ANALYTICS.md): no sign-in that runs out, no browser left
 * open. The account's email is added as a Viewer on each GA4 property; its
 * JSON key stays on the server (GA4_KEY_FILE, or the JSON itself in GA4_KEY).
 *
 * Per website and month, from the Analytics Data API (three runReports):
 * - totals: sessions → web.visits, totalUsers → web.users, newUsers,
 *   screenPageViews → web.pageViews, engagementRate, userEngagementDuration
 *   ÷ activeUsers → web.engagementTime (s), keyEvents → web.conversions,
 *   sessionKeyEventRate → web.keyEventRate;
 * - by default channel group: Organic + Paid Social sessions → web.fromSocial
 *   and their key events → web.socialConversions; Organic + Paid Search →
 *   web.fromSearch;
 * - by session source: Instagram and Facebook sessions apart.
 */

export interface Ga4Key {
  client_email: string
  private_key: string
  token_uri?: string
}

export type WebNumbers = Partial<Record<MetricType, number>>

const SCOPE = 'https://www.googleapis.com/auth/analytics.readonly'
const DATA = 'https://analyticsdata.googleapis.com/v1beta'
const DAY = 86_400_000
const SOCIAL = ['Organic Social', 'Paid Social']
const TOTALS = ['sessions', 'totalUsers', 'newUsers', 'screenPageViews', 'engagementRate', 'userEngagementDuration', 'activeUsers', 'keyEvents', 'sessionKeyEventRate']

export class Ga4Error extends Error {
  code: 'auth' | 'notFound' | 'failed'
  constructor(code: Ga4Error['code'], message: string) {
    super(message)
    this.code = code
  }
}

/** The service account's key, from GA4_KEY (the JSON) or GA4_KEY_FILE (its path); null when neither is set or it can't be read. */
export function loadGa4Key(env: Record<string, string | undefined>, log: (s: string) => void = () => undefined): Ga4Key | null {
  const inline = env.GA4_KEY?.trim()
  const file = env.GA4_KEY_FILE?.trim()
  if (!inline && !file) return null
  try {
    const k = JSON.parse(inline || readFileSync(file!, 'utf8')) as Ga4Key
    if (!k.client_email || !k.private_key) throw new Error('no client_email or private_key in it')
    return k
  } catch (e) {
    log(`[ga4] can't read the service account key (${inline ? 'GA4_KEY' : file}): ${(e as Error).message}`)
    return null
  }
}

/** Digits only: "properties/123456789", "123456789" or a GA4 URL with "p123456789" all give 123456789. */
export const propertyDigits = (s: string) => s.match(/(?:properties\/|^|p)(\d{6,12})(?:\D|$)/)?.[1] ?? null

const b64 = (s: string | Buffer) => Buffer.from(s).toString('base64url')

export function ga4Client(key: Ga4Key, fetcher: typeof fetch, now: () => number) {
  let token: { value: string; until: number } | null = null
  let asking: Promise<string> | null = null

  /** One token at a time, shared by the sites read side by side. */
  function accessToken(): Promise<string> {
    if (token && token.until > now() + 60_000) return Promise.resolve(token.value)
    asking ??= newToken().finally(() => (asking = null))
    return asking
  }

  async function newToken() {
    const iat = Math.floor(now() / 1000)
    const aud = key.token_uri || 'https://oauth2.googleapis.com/token'
    const unsigned = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(JSON.stringify({ iss: key.client_email, scope: SCOPE, aud, iat, exp: iat + 3600 }))}`
    const signature = createSign('RSA-SHA256').update(unsigned).sign(key.private_key)
    const res = await fetcher(aud, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${b64(signature)}` }),
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null)
    const body = (await res?.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string; error?: string }
    if (!res?.ok || !body.access_token) throw new Ga4Error('auth', `Google refused the service account: ${body.error_description ?? body.error ?? (res ? `HTTP ${res.status}` : 'network unreachable')}`)
    token = { value: body.access_token, until: now() + Number(body.expires_in ?? 3600) * 1000 }
    return token.value
  }

  async function report(property: string, body: object) {
    const res = await fetcher(`${DATA}/properties/${property}:runReport`, {
      method: 'POST',
      headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    }).catch(() => null)
    if (!res) throw new Ga4Error('failed', 'network unreachable')
    const out = (await res.json().catch(() => ({}))) as any
    if (res.ok) return out
    const msg = String(out?.error?.message ?? `HTTP ${res.status}`)
    if (res.status === 403 || res.status === 401) throw new Ga4Error('auth', `property ${property}: ${msg} (add ${key.client_email} as a Viewer in GA4)`)
    if (res.status === 404 || res.status === 400) throw new Ga4Error('notFound', `property ${property}: ${msg}`)
    throw new Ga4Error('failed', `property ${property}: ${msg}`)
  }

  /** A month (YYYY-MM) up to yesterday; null for a month that hasn't started. */
  async function month(property: string, ym: string): Promise<WebNumbers | null> {
    const startDate = `${ym}-01`
    const [y, m] = ym.split('-').map(Number) as [number, number]
    const last = Math.min(Date.UTC(y, m, 0), Math.floor(now() / DAY) * DAY - DAY)
    if (last < Date.parse(`${startDate}T00:00:00Z`)) return null
    const dateRanges = [{ startDate, endDate: new Date(last).toISOString().slice(0, 10) }]
    const out: WebNumbers = {}
    const put = (k: MetricType, n: number | undefined, f = (x: number) => Math.round(x)) => {
      if (n !== undefined && Number.isFinite(n)) out[k] = f(n)
    }
    const pct = (x: number) => Math.round(x * 1000) / 10

    // The month's totals.
    const totals = await report(property, { dateRanges, metrics: TOTALS.map((name) => ({ name })) })
    const v = Object.fromEntries(TOTALS.map((name, i) => [name, Number(totals.rows?.[0]?.metricValues?.[i]?.value ?? (totals.rows?.length ? NaN : 0))]))
    put('visits', v.sessions)
    put('users', v.totalUsers)
    put('newUsers', v.newUsers)
    put('pageViews', v.screenPageViews)
    put('conversions', v.keyEvents)
    if (v.sessions) {
      put('engagementRate', v.engagementRate, pct)
      put('keyEventRate', v.sessionKeyEventRate, pct)
    }
    if (v.activeUsers) put('engagementTime', v.userEngagementDuration / v.activeUsers)

    // By channel group: social (organic and paid), and search.
    const channels = await report(property, { dateRanges, dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics: [{ name: 'sessions' }, { name: 'keyEvents' }] })
    let social = 0
    let socialKey = 0
    let search = 0
    for (const r of channels.rows ?? []) {
      const group = String(r.dimensionValues?.[0]?.value ?? '')
      const sessions = Number(r.metricValues?.[0]?.value) || 0
      if (SOCIAL.includes(group)) {
        social += sessions
        socialKey += Number(r.metricValues?.[1]?.value) || 0
      }
      if (group === 'Organic Search' || group === 'Paid Search') search += sessions
    }
    out.fromSocial = social
    out.socialConversions = Math.round(socialKey)
    out.fromSearch = search

    // By source: Instagram and Facebook apart (instagram.com, l.instagram.com, ig, m.facebook.com, lm.facebook.com, fb…).
    const sources = await report(property, { dateRanges, dimensions: [{ name: 'sessionSource' }], metrics: [{ name: 'sessions' }], limit: 500 })
    out.fromInstagram = 0
    out.fromFacebook = 0
    for (const r of sources.rows ?? []) {
      const src = String(r.dimensionValues?.[0]?.value ?? '').toLowerCase()
      const sessions = Number(r.metricValues?.[0]?.value) || 0
      if (/instagram|^ig$/.test(src)) out.fromInstagram += sessions
      else if (/facebook|^fb$/.test(src)) out.fromFacebook += sessions
    }
    return out
  }

  return { email: key.client_email, month }
}

export type Ga4Client = ReturnType<typeof ga4Client>
