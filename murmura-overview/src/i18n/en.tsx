import type { ReactNode } from 'react'
import type { AuditAction, ConversationKind, KeywordKind, NetworkId, NoticeEvent, Permission, PostFormat, PostStatus, Sentiment, SystemRole } from '../data/types'
import type { PermissionGroup } from '../data/permissions'
import { dayDiff, num, splitMinutes, utc } from './format'

/**
 * English catalogue — the source of truth for every key (`Messages` is its
 * type). The wording and formats are the reference template's own, so the
 * English UI stays identical to it.
 */

const L = 'en-US'
const dt = (o: Intl.DateTimeFormatOptions) => utc(L, o)
const plural = (n: number, one: string, other: string) => `${n} ${n === 1 ? one : other}`

/** "Chrome on macOS" from a user agent, for the signed-in devices list. */
export function browserName(agent: string | null, unknown = 'Unknown browser', on = 'on') {
  if (!agent) return unknown
  const b = /Edg\//.test(agent) ? 'Edge' : /OPR\//.test(agent) ? 'Opera' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : unknown
  const os = /iPhone|iPad/.test(agent) ? 'iOS' : /Android/.test(agent) ? 'Android' : /Mac OS X/.test(agent) ? 'macOS' : /Windows/.test(agent) ? 'Windows' : /Linux/.test(agent) ? 'Linux' : ''
  return os ? `${b} ${on} ${os}` : b
}


const time = (d: Date) => dt({ hour: 'numeric', minute: '2-digit' }).format(d)
/** "Oct 10" */
const monthDay = (d: Date) => `${dt({ month: 'short' }).format(d)} ${d.getUTCDate()}`
/** "Sun, Nov 1" */
const dayLong = (d: Date) => dt({ weekday: 'short', month: 'short', day: 'numeric' }).format(d)
const weekday = (d: Date) => dt({ weekday: 'short' }).format(d)
const pct1 = (f: number) => `${(f * 100).toFixed(1)}%`

const STATUS: Record<PostStatus, string> = {
  draft: 'Draft',
  awaiting_approval: 'Awaiting approval',
  changes_requested: 'Changes requested',
  scheduled: 'Scheduled',
  published: 'Published',
  failed: 'Failed',
}

const ROLES: Record<SystemRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Manager',
  editor: 'Editor',
  community: 'Community',
  analyst: 'Analyst',
  client: 'Client',
}

const ROLE_DESCRIPTIONS: Record<SystemRole, string> = {
  owner: 'Full control, including billing. Cannot be edited.',
  admin: 'Runs the workspace: team, roles, channels and settings.',
  manager: 'Publishes and approves for the brands they look after.',
  editor: 'Writes posts; every post goes to a manager for approval.',
  community: 'Answers the inbox and hands conversations on.',
  analyst: 'Reads every report and runs listening. Cannot post.',
  client: 'Your client: reviews and approves their own brand’s posts.',
}

const PERMISSIONS: Record<Permission, { label: string; hint: string }> = {
  'post.create': { label: 'Write posts', hint: 'Draft posts and send them for approval' },
  'post.publish': { label: 'Publish without approval', hint: 'Schedule or publish straight away' },
  'post.approve': { label: 'Approve posts', hint: 'Approve or send back other people’s posts' },
  'post.delete': { label: 'Delete posts', hint: 'Remove scheduled and published posts' },
  'calendar.edit': { label: 'Reschedule', hint: 'Drag posts to a new time on the calendar' },
  'inbox.reply': { label: 'Reply in inbox', hint: 'Answer comments, messages and mentions' },
  'inbox.assign': { label: 'Assign conversations', hint: 'Hand conversations to teammates' },
  'analytics.view': { label: 'View analytics', hint: 'See reports and post performance' },
  'analytics.export': { label: 'Export reports', hint: 'Download CSV and PDF reports' },
  'listening.manage': { label: 'Manage listening', hint: 'Add and remove tracked keywords' },
  'library.manage': { label: 'Manage library', hint: 'Upload, tag and delete media and templates' },
  'creators.manage': { label: 'Manage creators', hint: 'Add creators, plan deliverables and log their results' },
  'channels.manage': { label: 'Connect channels', hint: 'Connect, reconnect and remove social accounts' },
  'team.manage': { label: 'Manage team & roles', hint: 'Invite people, change roles and permissions' },
  'billing.manage': { label: 'Billing', hint: 'Change plan, seats and payment details' },
  'settings.manage': { label: 'Workspace settings', hint: 'Approval rules, time zone, branding' },
}

const PERMISSION_GROUPS: Record<PermissionGroup, string> = {
  publishing: 'Publishing',
  engagement: 'Engagement',
  insights: 'Insights',
  content: 'Content',
  admin: 'Admin',
}

const FORMAT_LABEL: Record<PostFormat, string> = {
  post: 'Post',
  reel: 'Reel',
  story: 'Story',
  document: 'Document',
  video: 'Video',
  short: 'Short',
  photos: 'Photos',
}

const role = (id: string) => ROLES[id as SystemRole] ?? id

const KINDS: Record<ConversationKind, { one: string; many: string }> = {
  comment: { one: 'Comment', many: 'Comments' },
  message: { one: 'Message', many: 'Messages' },
  mention: { one: 'Mention', many: 'Mentions' },
  review: { one: 'Review', many: 'Reviews' },
}

const SENTIMENT: Record<Sentiment, string> = { positive: 'Positive', neutral: 'Neutral', negative: 'Negative' }

type RouteText = { label: string; title: string; sections: string[] }

const WEB_METRIC = { sessions: 'Sessions', views: 'Views', keyEvents: 'Key events' }
const METRIC = { impressions: 'Impressions', engagements: 'Engagements', clicks: 'Link clicks' }
const WEEKDAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
/** "8 AM"; 24 wraps to "12 AM". */
const HOUR = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`

export const en = {
  /** Dates and times; every instant is shown in UTC, like the mock workspace. */
  dates: {
    /** "9:30 AM" */
    time,
    /** "9 AM" or "9:30 AM" — week-ahead chips. */
    shortTime: (d: Date) => (d.getUTCMinutes() === 0 ? dt({ hour: 'numeric' }).format(d) : time(d)),
    /** Month chips and the now pill: "9:45a", "8p" (always with minutes: "2:15p"). */
    compactTime: (d: Date, alwaysMinutes = false) => {
      const h = d.getUTCHours()
      const m = d.getUTCMinutes()
      const mm = m || alwaysMinutes ? `:${String(m).padStart(2, '0')}` : ''
      return `${h % 12 || 12}${mm}${h < 12 ? 'a' : 'p'}`
    },
    /** Week grid gutter: "6 AM" */
    hour: (h: number) => dt({ hour: 'numeric' }).format(new Date(Date.UTC(2026, 0, 1, h))),
    /** "Mon" */
    weekday,
    /** Day headings in the list view: "Mon". */
    weekdayTitle: weekday,
    /** Week grid column heads (shown in capitals). */
    weekdayHead: weekday,
    /** Month view header, Monday first. */
    weekdayHeads: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    /** Mini calendar header, Monday first. */
    weekdayInitials: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    monthDay,
    /** "October 10" */
    monthDayLong: (d: Date) => `${dt({ month: 'long' }).format(d)} ${d.getUTCDate()}`,
    /** "October 2026" */
    monthYear: (d: Date) => dt({ month: 'long', year: 'numeric' }).format(d),
    dayLong,
    /** "Sunday, November 1" */
    dayFull: (d: Date) => dt({ weekday: 'long', month: 'long', day: 'numeric' }).format(d),
    dayNum: (d: Date) => String(d.getUTCDate()),
    /** "Today" · "Tomorrow" · "Sun, Nov 1" */
    relativeDay: (d: Date, now: Date) => {
      const diff = dayDiff(now, d)
      return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : dayLong(d)
    },
    /** Calendar heading: "Oct 26 – Nov 1, 2026", "Oct 12 – 25, 2026" or "October 2026". */
    period: (start: Date, end: Date | null) => {
      if (!end) return dt({ month: 'long', year: 'numeric' }).format(start)
      const sameMonth = start.getUTCMonth() === end.getUTCMonth()
      const sameYear = start.getUTCFullYear() === end.getUTCFullYear()
      const left = `${monthDay(start)}${sameYear ? '' : `, ${start.getUTCFullYear()}`}`
      const right = `${sameMonth ? '' : `${dt({ month: 'short' }).format(end)} `}${end.getUTCDate()}, ${end.getUTCFullYear()}`
      return `${left} – ${right}`
    },
    /** "Mon, Nov 2, 9:00 AM" */
    dayTime: (d: Date) => `${dayLong(d)}, ${time(d)}`,
    /** Suggested times within the week: "Tomorrow 6:00 PM", "Sun 12:00 PM". */
    slot: (d: Date, now: Date) => {
      const diff = dayDiff(now, d)
      return `${diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : weekday(d)} ${time(d)}`
    },
    /** "Today · 9:30 AM", "Yesterday · 8:15 AM", "Nov 3 · 12:00 PM" */
    dayStamp: (d: Date, now: Date) => {
      const diff = dayDiff(now, d)
      return `${diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : monthDay(d)} · ${time(d)}`
    },
    /** "in 45 min", "in 22 h", "in 3 d" (rounded like `ago`), then the date. */
    fromNow: (d: Date, now: Date) => {
      const ms = Math.max(0, d.getTime() - now.getTime())
      if (ms < 60_000) return 'now'
      const mins = Math.round(ms / 60_000)
      const hours = Math.round(ms / 3_600_000)
      const days = Math.round(ms / 86_400_000)
      return mins < 60 ? `in ${mins} min` : hours < 24 ? `in ${hours} h` : days < 7 ? `in ${days} d` : `on ${monthDay(d)}`
    },
    /** "Oct 30 · 4:49 PM" */
    stamp: (iso: string) => `${monthDay(new Date(iso))} · ${time(new Date(iso))}`,
    /** Conversation list: today → "4:49 PM", then "Yesterday", the weekday within a week, else "Oct 3". */
    listTime: (iso: string, now: Date) => {
      const diff = dayDiff(iso, now)
      if (diff <= 0) return time(new Date(iso))
      if (diff === 1) return 'Yesterday'
      return diff < 7 ? weekday(new Date(iso)) : monthDay(new Date(iso))
    },
    /** Sticky day separators in a thread. */
    threadDay: (iso: string, now: Date) => {
      const diff = dayDiff(iso, now)
      return diff <= 0 ? 'Today' : diff === 1 ? 'Yesterday' : dt({ weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(iso))
    },
    /** "just now", "45 min ago", "2 h ago" (rounded), "3 d ago", then the date. */
    ago: (iso: string, now: Date) => {
      const ms = Math.max(0, now.getTime() - Date.parse(iso))
      if (ms < 60_000) return 'just now'
      const mins = Math.round(ms / 60_000)
      const hours = Math.round(ms / 3_600_000)
      const days = Math.round(ms / 86_400_000)
      return mins < 60 ? `${mins} min ago` : hours < 24 ? `${hours} h ago` : days < 7 ? `${days} d ago` : monthDay(new Date(iso))
    },
    /** Up next: "18 h 45 min", "12 min", "3 d 4 h" from 48 h on. */
    countdown: (ms: number) => {
      const { h, m } = splitMinutes(ms / 60_000)
      if (h >= 48) return `${Math.floor(h / 24)} d ${h % 24} h`
      return h > 0 ? `${h} h ${m} min` : `${m} min`
    },
    /** Median reply time: "22m", "1h 5m". */
    duration: (min: number | null) => (min === null ? '—' : min < 60 ? `${min}m` : `${Math.floor(min / 60)}h ${min % 60}m`),
  },

  numbers: {
    /** "976.3K", "10.83M" */
    compact: (n: number) => num('en', { notation: 'compact', maximumFractionDigits: Math.abs(n) >= 1e6 ? 2 : 1 }).format(n),
    /** "2,305" */
    int: (n: number) => num('en').format(n),
    /** "$1,250", "$0.12" */
    money: (n: number, currency: string, digits = 0) => num('en', { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n),
    pct1,
    /** "30%" */
    pct0: (f: number) => `${Math.round(f * 100)}%`,
    signedPct1: (f: number) => `${f >= 0 ? '+' : '−'}${pct1(Math.abs(f))}`,
    /** "2.5", "10" */
    decimal: (n: number) => num('en', { maximumFractionDigits: 1 }).format(n),
    /** "8.9×" */
    times: (n: number) => `${num('en', { maximumFractionDigits: 1 }).format(n)}×`,
  },

  common: {
    undo: 'Undo',
    close: 'Close',
    clear: 'Clear',
    clearFilters: 'Clear filters',
    today: 'Today',
    newPost: 'New post',
    calendar: 'Calendar',
    post: (n: number) => plural(n, 'post', 'posts'),
    /** Tooltip on a control the current role can't use. */
    roleCant: (role: string) => `Your role (${role}) can’t do this`,
  },

  status: STATUS,
  roles: ROLES,
  roleDescriptions: ROLE_DESCRIPTIONS,
  permissions: PERMISSIONS,
  permissionGroups: PERMISSION_GROUPS,
  kinds: KINDS,
  sentiment: SENTIMENT,

  routes: {
    overview: { label: 'Overview', title: 'Overview', sections: ['Up next', 'Needs you', 'Audience growth', 'Top post this month', 'The week ahead', 'Network pulse', 'Inbox pulse', 'Team activity'] },
    compose: { label: 'Compose', title: 'New post', sections: ['New post', 'Preview', 'When', 'Your drafts'] },
    calendar: { label: 'Calendar', title: 'Publishing calendar', sections: ['Week · Month · List', 'Jump to a date', 'Unscheduled drafts', 'This week by network'] },
    inbox: { label: 'Inbox', title: 'Inbox', sections: ['Conversation list', 'Thread'] },
    approvals: { label: 'Approvals', title: 'Approvals', sections: ['Waiting for me', 'All pending', 'Changes requested', 'My submissions', 'Recently approved', 'The rule in force', 'Who approves'] },
    analytics: { label: 'Analytics', title: 'Analytics', sections: ['Audience growth', 'Impressions & engagement', 'Best time to post', 'Content mix', 'By network', 'Top posts', 'Brand comparison'] },
    listening: { label: 'Listening', title: 'Listening', sections: ['Tracked keywords', 'Mentions', 'Share of voice', 'Trending terms', 'Sentiment over time', 'Competitors'] },
    library: { label: 'Library', title: 'Library', sections: ['Media', 'Templates', 'Hashtag sets', 'Saved replies'] },
    creators: { label: 'Creators', title: 'Creators', sections: ['Campaigns', 'Creators', 'Deliverables', 'Results'] },
    channels: { label: 'Channels', title: 'Channels', sections: ['Needs attention', 'Per-brand channels', 'Audience by network', 'Supported networks'] },
    team: { label: 'Team & roles', title: 'Team & roles', sections: ['Members', 'Roles & permissions', 'Audit log'] },
    settings: { label: 'Settings', title: 'Settings', sections: ['Profile', 'Notifications', 'Workspace', 'Approvals', 'Security', 'Billing', 'Appearance', 'Data'] },
  } satisfies Record<string, RouteText>,

  shell: {
    documentTitle: (page: string, contact?: string) => (contact ? `${contact} · ${page} · Kataru` : `${page} · Kataru`),
    home: 'Kataru — overview',
    mainNav: 'Main',
    brandSwitcher: (brand: string | null) => `Brand: ${brand ?? 'all brands'}`,
    allBrands: 'All brands',
    /** The switcher's first row for someone who sees only some brands. */
    allMyBrands: 'All my brands',
    showingAll: 'Showing every brand',
    showing: (brand: string) => `Showing ${brand}`,
    notifications: 'Notifications',
    notificationsUnread: (n: number) => `Notifications, ${n} unread`,
    account: (name: string, role: string) => `Account: ${name}, ${role}`,
    accountMenu: 'Account',
    language: 'Language',
    /** First row of the account menu: "Camila Ortiz · Owner". */
    profile: (name: string, role: string) => `${name} · ${role}`,
    switchAccount: 'Switch account…',
    shortcuts: 'Keyboard shortcuts',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeSystem: 'Match system',
    signOut: 'Sign out',
    switcher: { label: 'Switch account', title: 'Sign in as…', sub: 'see the app through each role' },
    signedInAs: (first: string, role: string) => `Signed in as ${first} · ${role}`,
    keys: {
      title: 'Keyboard shortcuts',
      /** Each shortcut and its keys; a key "or" is printed as a key too, as in the reference. */
      rows: [
        ['Search', ['⌘ K', 'or', '/']],
        ['New post', ['N']],
        ['Go to a page', ['G then O / C / L / I / A / N / S']],
        ['Close', ['Esc']],
        ['This list', ['?']],
      ] as [string, string[]][],
    },
    reset: {
      item: 'Reset demo data',
      title: 'Reset demo data?',
      text: 'Every change you made here goes back to the starting data. Your theme stays.',
      confirm: 'Reset',
      cancel: 'Cancel',
      done: 'Demo data reset',
    },
    dock: 'Quick actions',
    search: 'Search',
    create: 'Create',
    todaysQueue: 'Today’s queue',
    toLight: 'Switch to light theme',
    toDark: 'Switch to dark theme',
    theme: 'Theme',
    mobileNav: 'Mobile',
    mobileHome: 'Home',
    mobileInbox: 'Inbox',
    more: 'More',
    morePages: 'More pages',
    dark: 'Dark',
    light: 'Light',
    notRecreated: (routes: ReactNode[]) => (
      <>
        Only {routes[0]}, {routes[1]}, {routes[2]}, {routes[3]}, {routes[4]}, {routes[5]} and {routes[6]} are recreated. This route exists in the reference with the sections below.
      </>
    ),
  },

  /** The bell's list. Brand, network and person names are resolved by the caller. */
  notices: {
    title: 'Notifications',
    markAll: 'Mark all read',
    empty: 'You’re all caught up.',
    text: (e: NoticeEvent, brand: (id: string) => string, network: (id: NetworkId) => string, person: (id: string) => string) => {
      switch (e.type) {
        case 'waiting':
          return `${plural(e.count, 'post is', 'posts are')} waiting for your approval`
        case 'disconnected':
          return `${brand(e.brandId)} · ${network(e.network)} disconnected — ${plural(e.failed, 'post', 'posts')} failed`
        case 'expiring':
          return `${brand(e.brandId)} · ${network(e.network)} access expires in ${plural(e.days, 'day', 'days')}`
        case 'trending':
          return `A ${brand(e.brandId).split(' ')[0]} post is trending: ${e.ratio.toFixed(1)}× usual reach`
        case 'submitted':
          return `${person(e.by)} sent “${e.excerpt}” for approval`
        case 'approved':
          return `${person(e.by)} approved “${e.excerpt}”`
        case 'changes':
          return `${person(e.by)} asked for changes on “${e.excerpt}”`
        case 'mentioned':
          return `${person(e.by)} mentioned you on “${e.excerpt}”`
        case 'idea':
          return `${person(e.by)} suggested an idea: “${e.title}”`
        case 'ideaAnswer':
          return e.accepted ? `${person(e.by)} took up your idea “${e.title}”` : `${person(e.by)} declined your idea “${e.title}”`
        case 'clientReview':
          return `${person(e.by)} sent “${e.excerpt}” for your approval`
      }
    },
  },

  /** ⌘K: pages, posts, conversations, people, brands and networks. */
  finder: {
    label: 'Search Kataru',
    placeholder: 'Search posts, conversations, people, pages…',
    results: 'Results',
    esc: 'esc',
    groups: { pages: 'Pages', actions: 'Actions', posts: 'Posts', conversations: 'Conversations', people: 'People', brands: 'Brands', channels: 'Channels' },
    goTo: 'Go to page',
    write: 'Write a new post',
    writeMeta: 'Opens the composer',
    postMeta: (brand: string, status: string, date: string) => `${brand} · ${status.toLowerCase()} · ${date}`,
    personMeta: (role: string, title: string) => (title ? `${role} · ${title}` : role),
    connected: (n: number) => plural(n, 'connected account', 'connected accounts'),
    none: (q: string) => `Nothing matches “${q}”`,
    noneText: 'Try a word from a post, a person or a network.',
  },

  /** The sign-in screen after "Sign out". */
  signIn: {
    lede: (em: (word: string) => ReactNode) => (
      <>
        Every account.
        <br />
        One calm {em('workspace')}.
      </>
    ),
    foot: (workspace: string, channels: number, people: number) => `${workspace} · ${plural(channels, 'channel', 'channels')} · ${plural(people, 'person', 'people')}`,
    title: 'Sign in',
    text: 'Use your work email, or open the demo as one of the team — each person has a different role.',
    email: 'Work email',
    password: 'Password',
    submit: 'Sign in',
    or: 'or continue as',
    errors: {
      empty: 'Enter your email and password.',
      unknown: 'No one on this workspace uses that email.',
      invited: 'This invite hasn’t been accepted yet — check your email for the link.',
      suspended: 'This account is suspended. Ask an admin to restore it.',
    },
  },

  /** Today's queue (dock clock, the More sheet's Today). */
  today: {
    title: 'Today',
    /** "Friday, Oct 30" */
    date: (d: Date) => dt({ weekday: 'long', month: 'short', day: 'numeric' }).format(d),
    empty: 'Nothing goes out today.',
    openCalendar: 'Open calendar',
    newPost: 'New post',
  },

  /** The dock's + (and the phone bar's Create). */
  createMenu: {
    newPost: 'New post',
    tomorrow: 'Schedule for tomorrow 9:00',
    connect: 'Connect a channel',
    invite: 'Invite a teammate',
  },

  overview: {
    greeting: (hour: number, name: string) => `${hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening'}, ${name}`,
    audienceGrowthBadge: (pct: string) => `${pct} in 30 days`,
    audience: 'Audience across your channels',
    engagement: 'Engagement rate, last 30 days',
    postsThisWeek: 'Posts going out this week',
    upNext: 'Up next',
    liveQueue: 'Live queue',
    openCalendar: 'Open calendar',
    openPost: 'Open post',
    goesOutIn: 'goes out in',
    comingUp: 'Coming up',
    needsYou: 'Needs you',
    approve: 'Approve',
    review: 'Review',
    retry: 'Retry',
    reconnect: 'Reconnect',
    showLess: 'Show less',
    showMore: (n: number) => `Show ${n} more`,
    todo: {
      expiring: (brand: string, network: string, days: number) => `${brand} · ${network} expires in ${days} d`,
      expiringDetail: 'Reconnect now so nothing stops going out.',
      disconnected: (brand: string, network: string) => `${brand} · ${network} is disconnected`,
      disconnectedDetail: 'Posts to it will fail until someone reconnects it.',
      failed: (brand: string) => `A ${brand} post failed`,
      failedDetail: 'Publishing failed.',
      approval: (author: string, brand: string, when: string) => `${author} wants approval · ${brand} · ${when}`,
      changes: (name: string) => `${name} asked for changes`,
      unhappy: (name: string) => `${name} is unhappy`,
      myPending: (n: number) => `${n} of your ${n === 1 ? 'post is' : 'posts are'} waiting for approval`,
      myPendingDetail: 'You’ll get a notification the moment someone reviews it.',
      edit: 'Edit',
      reply: 'Reply',
      view: 'View',
    },
    audienceGrowth: 'Audience growth',
    growthRange: 'Growth range',
    rangeOption: (days: number) => `${days}D`,
    expand: 'Expand',
    newFollowersIn: (days: number, rate: string) => `new followers in ${days} days · ${rate} growth`,
    newFollowersPerDay: 'New followers per day',
    newFollowers: 'New followers',
    topPost: 'Top post this month',
    openTopPost: 'Open the top post',
    usualReach: (times: string) => `${times} usual reach`,
    reach: 'reach',
    engRate: 'eng. rate',
    saves: 'saves',
    weekAhead: 'The week ahead',
    networkPulse: 'Network pulse',
    channels: 'Channels',
    engShort: (pct: string) => `${pct} eng.`,
    inboxPulse: 'Inbox pulse',
    openInbox: 'Open inbox',
    open: 'open',
    unread: 'unread',
    priority: 'priority',
    sentimentSplit: (p: number, n: number, neg: number) => `${p} positive, ${n} neutral, ${neg} negative`,
    sentimentLegend: (s: Sentiment, n: number) => `${SENTIMENT[s]} ${n}`,
    teamActivity: 'Team activity',
    auditLog: 'Audit log',
  },

  /** One line of the team activity feed, after the actor's first name. */
  activity: (a: AuditAction, brand: (id: string) => string, network: (n: NetworkId) => string) => {
    switch (a.type) {
      case 'approved':
        return `approved “${a.excerpt}” for ${brand(a.brandId)}`
      case 'reconnected':
        return `reconnected ${brand(a.brandId)} on ${network(a.network)}`
      case 'requestedChanges':
        return `requested changes on a ${brand(a.brandId)} post`
      case 'invited':
        return `invited ${a.name} as ${role(a.role)}`
      case 'grantedPermission':
        return `gave ${role(a.role)} the “${PERMISSIONS[a.permission].label}” permission`
      case 'scheduled':
        return `scheduled ${plural(a.count, 'post', 'posts')} for ${brand(a.brandId)}`
      case 'closedConversations':
        return `closed ${plural(a.count, 'conversation', 'conversations')}`
      case 'trackedKeyword':
        return `started tracking “${a.term}” for ${brand(a.brandId)}`
      case 'untrackedKeyword':
        return `stopped tracking “${a.term}” for ${brand(a.brandId)}`
      case 'openedMention':
        return `opened a conversation from ${/^[aeiox]/i.test(network(a.network)) ? 'an' : 'a'} ${network(a.network)} mention of “${a.term}”`
      case 'savedDraft':
        return `saved a draft for ${brand(a.brandId)}`
      case 'sentForApproval':
        return `sent “${a.excerpt}” for approval (${brand(a.brandId)})`
      case 'publishedPost':
        return `published “${a.excerpt}” to ${plural(a.networks, 'network', 'networks')}`
      case 'scheduledPost':
        return `scheduled “${a.excerpt}” for ${monthDay(new Date(a.at))} · ${time(new Date(a.at))}`
      case 'sentBack':
        return `requested changes on “${a.excerpt}”`
      case 'withdrew':
        return `withdrew “${a.excerpt}” from approval`
      case 'approvedMany':
        return `approved ${a.count} posts at once`
      case 'connectedChannel':
        return `${a.again ? 'reconnected' : 'connected'} ${brand(a.brandId)} on ${network(a.network)}`
      case 'pausedChannel':
        return `${a.paused ? 'paused' : 'resumed'} posting to ${brand(a.brandId)} on ${network(a.network)}`
      case 'disconnectedChannel':
        return `disconnected ${brand(a.brandId)} on ${network(a.network)}`
      case 'addedCreator':
        return `added ${a.name} to creators`
      case 'createdCreatorCampaign':
        return `started the creator campaign “${a.name}” for ${brand(a.brandId)}`
      case 'loggedResults':
        return `logged ${a.creator}’s ${network(a.network)} results`
      case 'connectedInbox':
        return `connected ${a.source === 'whatsapp' ? 'WhatsApp Business' : 'Google Business Profile'} for ${brand(a.brandId)}`
      case 'disconnectedInbox':
        return `disconnected ${a.source === 'whatsapp' ? 'WhatsApp Business' : 'Google Business Profile'} from ${brand(a.brandId)}`
      case 'joinedTeam':
        return 'joined the team'
      case 'suggestedIdea':
        return `suggested “${a.title}” for ${brand(a.brandId)}`
      case 'scheduledSeries':
        return `scheduled “${a.excerpt}” to repeat ${a.count} times`
      case 'recycledPost':
        return `scheduled “${a.excerpt}” again`
      case 'clientApproved':
        return `signed off “${a.excerpt}” for ${brand(a.brandId)}`
      case 'changedRole':
        return `made ${a.name} ${role(a.role)}`
      case 'suspendedMember':
        return `${a.suspended ? 'suspended' : 'reactivated'} ${a.name}`
      case 'revokedInvite':
        return `withdrew ${a.name}’s invitation`
      case 'signedIn':
        return 'signed in'
      case 'signedOut':
        return 'signed out'
      case 'switchedAccount':
        return `switched to ${a.to}`
    }
  },

  /** Why a post failed to publish. */
  failure: (network: string, brand: string) => `${network} disconnected the page — reconnect ${brand} to retry.`,

  postActions: {
    published: (networks: string[]) => `Published to ${networks.join(', ')}`,
    duplicated: 'Duplicated as a draft',
    deleted: 'Post deleted',
  },

  calendar: {
    titleLines: ['Publishing', 'calendar'],
    title: 'Publishing calendar',
    scheduledThisWeek: 'Scheduled this week',
    awaitingApproval: 'Awaiting approval',
    publishedThisWeek: 'Published this week',
    emptyDays: 'Empty days in the next 7',
    view: 'Calendar view',
    views: { week: 'Week', month: 'Month', list: 'List' },
    previous: (unit: 'week' | 'month') => `Previous ${unit}`,
    next: (unit: 'week' | 'month') => `Next ${unit}`,
    moved: (day: string, time: string) => `Moved to ${day} · ${time}`,
    pastSlot: 'That time has already passed. Pick a later slot.',
    periodSummary: (posts: number, brands: number) => `${plural(posts, 'post', 'posts')} · ${plural(brands, 'brand', 'brands')}`,
    bestTimes: 'Best times',
    quietBusy: 'quiet → busy',
    bestTimesHint: 'Shade each hour by how well posts do then',
    bestTimesOn: 'Best times on — darker hours get more engagement',
    nothingMatches: 'Nothing matches these filters',
    nothingInPeriod: (unit: 'week' | 'month') => `Nothing in this ${unit} fits that combination. Try another network or status.`,
    planningTools: 'Planning tools',
    allNetworks: 'All networks',
    byNetwork: 'Filter by network',
    byStatus: 'Filter by status',
    campaign: 'Campaign',
    allCampaigns: 'All campaigns',
    statusFilters: {
      scheduled: { label: 'Scheduled', legend: 'Scheduled' },
      pending: { label: 'Awaiting approval', legend: 'Awaiting' },
      published: { label: 'Published', legend: 'Published' },
      draft: { label: 'Drafts', legend: 'Drafts' },
      failed: { label: 'Failed', legend: 'Needs attention' },
    },
    nothingScheduled: 'Nothing scheduled yet',
    free: 'Free',
    /** An upcoming day with nothing going out. */
    gap: 'Gap',
    peak: 'Peak',
    campaigns: 'Campaigns',
    until: (date: string) => `until ${date}`,
    tile: (brand: string, status: string, when: string, text: string, movable: boolean) =>
      `${brand}, ${status}, ${when}: ${text}${movable ? '. Alt plus arrow keys move it' : ''}`,
    chip: (brand: string, status: string, when: string, text: string) => `${brand}, ${status}, ${when}: ${text}`,
    openWeekOf: (day: string) => `Open the week of ${day}`,
    newPostOn: (day: string) => `New post on ${day}`,
    more: (n: number) => `+${n} more`,
    jumpToDate: 'Jump to a date',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    dayPosts: (day: string, n: number) => `${day}, ${n} posts`,
    unscheduledDrafts: 'Unscheduled drafts',
    draftsHint: 'Drag one onto the calendar to give it a time',
    noDrafts: 'No drafts waiting for a slot.',
    draftLabel: (text: string) => `Draft: ${text}. Drag onto the calendar`,
    pencilled: (author: string, day: string, time: ReactNode) => (
      <>
        {author} · pencilled {day}, {time}
      </>
    ),
    thisWeekByNetwork: 'This week by network',
    nothingThisWeek: 'Nothing goes out this week.',
  },

  drawer: {
    label: 'Post',
    verb: {
      published: 'Published',
      draft: 'Pencilled for',
      failed: 'Was due',
      scheduled: 'Goes out',
      awaiting_approval: 'Goes out',
      changes_requested: 'Goes out',
    } satisfies Record<PostStatus, string>,
    /** "Goes out Tomorrow · 9:00 AM" */
    when: (status: PostStatus, stamp: string) => `${en.drawer.verb[status]} ${stamp}`,
    by: (name: string) => ` · by ${name}`,
    previewNetwork: 'Preview network',
    impressions: 'Impressions',
    reach: 'Reach',
    engagements: 'Engagements',
    engRate: 'Eng. rate',
    publishNow: 'Publish now',
    edit: 'Edit',
    duplicate: 'Duplicate',
    delete: 'Delete post',
    preview: (network: string) => `${network} preview`,
    like: 'Like',
    comment: 'Comment',
    repost: 'Repost',
    noMedia: 'No media',
    likes: (n: string) => `${n} likes`,
    reels: 'Reels',
    shorts: 'Shorts',
    subscribe: 'Subscribe',
    message: 'Send message',
    pages: (n: number) => plural(n, 'page', 'pages'),
    slide: (i: number, n: number) => `${i} of ${n}`,
    previous: 'Previous',
    next: 'Next',
    views: (n: string) => `${n} views`,
  },

  inbox: {
    title: 'Inbox',
    conversations: 'Conversations',
    openCount: 'open conversations',
    summary: (unread: ReactNode, median: ReactNode) => (
      <>
        {unread} unread · {median} median first reply
      </>
    ),
    filters: 'Filters',
    markAllRead: 'Mark all read',
    searchPlaceholder: 'Search or filter chats',
    searchLabel: 'Search conversations',
    viewsLabel: 'Views',
    views: { all: 'All', unread: 'Unread', mine: 'Mine', unassigned: 'Unassigned', priority: 'Priority', done: 'Done' },
    kind: 'Kind',
    network: 'Network',
    sentimentLabel: 'Sentiment',
    row: (o: { name: string; kind: string; network: string; brand: string; unread: number; priority: boolean; assignee?: string }) =>
      `${o.name}, ${o.kind} on ${o.network}, ${o.brand}${o.unread ? `, ${o.unread} unread` : ''}${o.priority ? ', priority' : ''}${o.assignee ? `, assigned to ${o.assignee}` : ''}`,
    previewYou: 'You: ',
    previewNote: 'Note: ',
    photo: 'Photo',
    done: 'Done',
    empty: {
      search: (q: string) => ({ title: 'Nothing matches', text: `No conversation here mentions “${q}”.` }),
      filtered: { title: 'Nothing matches', text: 'No conversation fits these filters.' },
      unread: { title: 'All caught up', text: 'Nothing unread across your networks.' },
      all: { title: 'Inbox zero', text: 'Every conversation is handled.' },
      mine: { title: 'Nothing assigned to you', text: 'Conversations a teammate hands you show up here.' },
      priority: { title: 'No priorities', text: 'Flag a conversation to keep it at hand.' },
      done: { title: 'Nothing closed yet', text: 'Conversations you mark done land here.' },
      unassigned: { title: 'Everyone has an owner', text: 'Every open conversation is assigned.' },
    },
    context: (kind: ConversationKind, network: string, brand: string) =>
      `${network} · ${
        kind === 'comment' ? `Comment on ${brand}’s post` : kind === 'message' ? `Message to ${brand}` : kind === 'mention' ? `Mentioned ${brand}` : `Review of ${brand}`
      }`,
    conversation: 'Conversation',
    backToChats: 'Back to chats',
    contactInfoFor: (name: string) => `Contact info for ${name}`,
    assignedTo: (name: string) => `Assigned to ${name} — reassign`,
    assign: 'Assign',
    removePriority: 'Remove priority',
    markPriority: 'Mark as priority',
    reopenKey: 'Reopen (E)',
    markDoneKey: 'Mark done (E)',
    contactInfo: 'Contact info',
    moreActions: 'More actions',
    markUnread: 'Mark as unread',
    openThePost: 'Open the post',
    copyHandle: (handle: string) => `Copy @${handle}`,
    addTagEllipsis: 'Add a tag…',
    assignToMe: 'Assign to me',
    unassigned: 'Unassigned',
    you: ' (you)',
    openPostLabel: (text: string) => `Open the post: ${text}`,
    onPost: (brand: string, date: string) => `On ${brand}’s post · ${date}`,
    log: (name: string) => `Conversation with ${name}`,
    noteBadge: 'Note · only your team sees this',
    read: 'Read',
    delivered: 'Delivered',
    attach: 'Attach',
    internalNote: 'Internal note',
    removePhoto: 'Remove photo',
    replyTo: (name: string) => `Reply to ${name}`,
    notePlaceholder: 'Note for the team…',
    moreSendOptions: 'More send options',
    addNote: 'Add note',
    send: 'Send',
    keyHint: (label: string) => `${label} (Enter)`,
    savedReplies: 'Saved replies',
    photoFromLibrary: 'Photo from the library',
    insertHandle: (handle: string) => `Insert @${handle}`,
    choosePhoto: 'Choose a photo',
    library: (brand: string) => `${brand} library`,
    noPhotos: 'No photos for this brand yet.',
    sendOptions: 'Send options',
    sendAndClose: 'Send & close',
    writeNote: 'Write an internal note',
    pick: 'Pick a conversation',
    pickHint: 'Every comment, message, mention and review from all your networks lands in one list.',
    keys: { nav: 'Next / previous', done: 'Mark done', reply: 'Reply', search: 'Search', send: 'Send' },
    closeInfo: 'Close contact info',
    followers: (network: string, n: string) => `${network} · ${n} followers`,
    kindLabel: 'Kind',
    statusLabel: 'Status',
    open: 'Open',
    priority: 'Priority',
    assignee: 'Assignee',
    handOff: 'Hand this to a teammate',
    tags: 'Tags',
    removeTag: (tag: string) => `Remove tag ${tag}`,
    tag: 'Tag',
    onThisPost: 'On this post',
    activity: 'Activity',
    messages: 'Messages',
    inOut: (inbound: number, outbound: number) => `· ${inbound} in · ${outbound} out`,
    firstContact: 'First contact',
    lastMessage: 'Last message',
    reopen: 'Reopen',
    markDone: 'Mark done',
    addTag: 'Add a tag',
    newTag: 'New tag',
    /** WhatsApp Business, Messenger and Google reviews. */
    sources: {
      stars: (n: number) => `${n} out of 5 stars`,
      rating: 'Rating',
      phone: 'Phone',
      location: 'Location',
      viaPage: 'Via the Facebook Page',
      review: 'Google review',
      window: (source: string, left: string) => `${source}: ${left} left to reply freely`,
      agent: (until: string) => `Past 24 hours: replies go out with Meta’s human agent tag, until ${until}.`,
      template: (ago: string) => `The 24-hour window closed ${ago}. WhatsApp only takes approved templates now.`,
      chooseTemplate: 'Choose a template',
      closed: (source: string) => `${source} stopped taking replies 7 days after their last message. Notes still work.`,
      offline: (source: string, brand: string) => `${source} isn’t connected for ${brand}. Notes still work.`,
      connect: 'Connect it',
      reviewOpen: 'Your reply shows publicly on Google, under the review.',
      reviewed: 'You’ve replied publicly. Sending again replaces that reply.',
      reviewPlaceholder: (brand: string) => `Reply publicly as ${brand}…`,
      blockedPlaceholder: 'Notes only here',
      publicReply: 'Public reply',
      humanAgent: 'Human agent',
      templateLabel: (name: string) => `Template · ${name}`,
      dialog: {
        title: 'Send a WhatsApp template',
        sub: 'Templates approved by Meta are the only messages WhatsApp delivers outside the 24-hour window.',
        templates: 'Templates',
        utility: 'Utility',
        marketing: 'Marketing',
        marketingHint: 'Only for people who agreed to marketing messages.',
        part: (n: number) => `Part {{${n}}}`,
        preview: 'Preview',
        send: 'Send template',
        cancel: 'Cancel',
        missing: 'Fill in every part first',
      },
    },
    toast: {
      replyUpdated: 'Reply updated on Google',
      templateSent: (first: string) => `Template sent to ${first}`,
      reopened: (first: string, kind: ConversationKind) => `Reopened ${first}’s ${kind}`,
      done: (first: string, kind: ConversationKind) => `Done · ${first}’s ${kind} closed`,
      sentAndClosed: (first: string) => `Sent to ${first} · conversation closed`,
      markedRead: (n: number) => `Marked ${n} as read`,
      priorityOn: 'Marked as priority',
      priorityOff: 'Priority removed',
      sentiment: (s: Sentiment) => `Marked ${s}`,
      tagged: (tag: string) => `Tagged ${tag}`,
      untagged: (tag: string) => `Removed ${tag}`,
      unread: 'Marked as unread',
      copied: (handle: string) => `Copied @${handle}`,
    },
  },
  analytics: {
    title: 'Analytics',
    audience: (accounts: number) => `Audience across ${plural(accounts, 'account', 'accounts')}`,
    newFollowers: (days: number) => `New followers, last ${days} days`,
    impressions: (days: number) => `Impressions, last ${days} days`,
    engagement: (posts: number) => `Avg. engagement rate, ${plural(posts, 'post', 'posts')}`,
    dateRange: 'Date range',
    rangeOption: (days: number) => `${days}D`,
    exportCsv: 'Export CSV',
    scheduleReport: 'Schedule a report',
    filterByNetwork: 'Filter by network',
    allNetworks: 'All networks',
    /** "5 brands · last 30 days", or the one brand in view. */
    note: (brands: number | string, days: number) => `${typeof brands === 'string' ? brands : plural(brands, 'brand', 'brands')} · last ${days} days`,
    expand: 'Expand',
    collapse: 'Collapse',
    thisPeriod: 'This period',
    previousPeriod: 'Previous period',
    growth: {
      title: 'Audience growth',
      sub: (days: number, vsBefore: string | null) =>
        `followers gained, last ${days} days · ${vsBefore === null ? 'no earlier period' : `${vsBefore} vs the ${days} days before`}`,
      legend: 'Followers gained, this period',
      chart: 'Followers gained per day, this period and the previous one',
    },
    metrics: {
      title: 'Impressions & engagement',
      label: 'Metric',
      options: { impressions: 'Impressions', engagements: 'Engagements', clicks: 'Clicks' },
      sub: (metric: 'impressions' | 'engagements' | 'clicks', days: number) => `${METRIC[metric].toLowerCase()}, last ${days} days`,
      legend: (metric: 'impressions' | 'engagements' | 'clicks') => `${METRIC[metric]}, this period`,
      chart: (metric: 'impressions' | 'engagements' | 'clicks') => `Daily ${METRIC[metric].toLowerCase()}, this period and the previous one`,
    },
    best: {
      title: 'Best time to post',
      sub: (timeZone: string) => `Engagement by weekday and hour, your time zone (${timeZone.replace('_', ' ')})`,
      networks: 'Network',
      all: 'All',
      heatmap: (network: string | null, slots: string[]) =>
        `Engagement heatmap for ${network ?? 'all networks'}. Best slots: ${slots.join(', ')}. Use the arrow keys to read any hour.`,
      days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      /** Axis ticks every three hours: "12a", "3p". */
      hourTick: (h: number) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`,
      /** "Saturday 8 AM" */
      slot: (day: number, hour: number) => `${WEEKDAY_LONG[day]} ${HOUR(hour)}`,
      /** "Sat 8 AM" */
      slotShort: (day: number, hour: number) => `${WEEKDAY_SHORT[day]} ${HOUR(hour)}`,
      /** "Saturday · 8 AM–9 AM" */
      cell: (day: number, hour: number) => `${WEEKDAY_LONG[day]} · ${HOUR(hour)}–${HOUR(hour + 1)}`,
      index: (n: number) => `index ${n}`,
      engagementIndex: 'Engagement index',
      bestSlot: 'Best slot',
      plan: (slot: string) => `Plan a post for ${slot}`,
      bestSlots: 'Three best slots',
      quiet: 'Quiet',
      busy: 'Busy',
    },
    mix: {
      title: 'Content mix',
      sub: (posts: number, deliveries: number | null, days: number) =>
        deliveries === null
          ? `${posts === 1 ? 'post' : 'posts'} published, last ${days} days`
          : `${posts === 1 ? 'post' : 'posts'} published, ${plural(deliveries, 'network delivery', 'network deliveries')}`,
      row: (network: string, n: number, total: number) => `${network}: ${n} of ${plural(total, 'delivery', 'deliveries')}`,
      emptyTitle: 'Nothing published',
      emptyText: 'Posts that go out in this window are counted per network here.',
    },
    table: {
      byNetwork: 'By network',
      accountsOn: (network: string) => `${network} accounts`,
      caption: (days: number, byAccount: boolean) =>
        `Followers, growth, impressions, engagement rate and posts per ${byAccount ? 'account' : 'network'} for the last ${days} days. Column headers sort the table.`,
      network: 'Network',
      account: 'Account',
      accounts: 'Accounts',
      status: 'Status',
      followers: 'Followers',
      growth: 'Growth',
      impressions: 'Impressions',
      engRate: 'Eng. rate',
      posts: 'Posts',
      trend: 'Followers trend',
      trendShort: 'Trend',
      accountCount: (n: number) => plural(n, 'account', 'accounts'),
      channelStatus: { connected: 'Connected', expiring: 'Expiring', disconnected: 'Disconnected' },
      emptyTitle: 'No accounts here',
      emptyText: (network: string | null) => (network ? `Nothing in this view is connected on ${network}.` : 'Connect a channel to start collecting numbers.'),
    },
    top: {
      title: 'Top posts',
      rankBy: 'Rank by',
      options: { reach: 'Reach', eng: 'Eng. rate', clicks: 'Clicks' },
      unit: { reach: 'reach', eng: 'engagement rate', clicks: 'link clicks' },
      label: (rank: number, by: 'reach' | 'eng' | 'clicks', text: string) =>
        `#${rank} by ${by === 'reach' ? 'reach' : by === 'eng' ? 'engagement rate' : 'link clicks'}: ${text}`,
      impressions: 'Impressions',
      engagements: 'Engagements',
      emptyTitle: 'No published posts in this window',
      emptyText: (network: string | null, days: number) => `Nothing went out ${network ? `on ${network} ` : ''}in the last ${days} days. Try a longer range.`,
    },
    brands: {
      title: 'Brand comparison',
      compareBy: 'Compare by',
      options: { followers: 'Followers', eng: 'Eng. rate', impressions: 'Impressions' },
      meta: (accounts: number, posts: number) => `${plural(accounts, 'account', 'accounts')} · ${plural(posts, 'post', 'posts')}`,
    },
    /** What a report covers: "All brands", "All brands · Instagram". */
    scope: (network: string | null, brand: string | null = null) => `${brand ?? 'All brands'}${network ? ` · ${network}` : ''}`,
    exported: (days: number) => `Report for the last ${days} days exported`,
    report: {
      title: 'Schedule a report',
      sub: (scope: string) => `The ${scope} report is emailed as a PDF and a CSV, every period, to the people you pick.`,
      name: 'Report name',
      defaultName: (scope: string) => `${scope} — performance`,
      frequency: 'How often',
      frequencies: { weekly: 'Weekly, Mondays at 9:00', monthly: 'Monthly, on the 1st at 9:00' },
      recipients: 'Recipients',
      pickOne: 'Pick at least one recipient.',
      cancel: 'Cancel',
      submit: 'Schedule',
      scheduled: (frequency: 'weekly' | 'monthly', first: string) => `${frequency === 'weekly' ? 'Weekly' : 'Monthly'} report scheduled · first one ${first}`,
      menu: 'Scheduled reports',
      item: (name: string, frequency: 'weekly' | 'monthly', people: number) => `${name} · ${frequency}, ${plural(people, 'person', 'people')}`,
      hint: (names: string[], next: string) => `Recipients: ${names.join(', ')}. Next: ${next}`,
      newReport: 'New scheduled report',
      stopTitle: 'Stop this report?',
      stopText: (name: string, people: number) => `“${name}” stops going to ${plural(people, 'person', 'people')}.`,
      stop: 'Stop report',
      stopped: 'Report stopped',
    },
    web: {
      title: 'Websites',
      source: {
        demo: 'Google Analytics 4 · demo data',
        connecting: 'Connecting to Google Analytics…',
        live: (time: string) => `Google Analytics 4 · live · updated ${time}`,
      },
      connect: 'Connect Google Analytics',
      settings: 'GA4 settings',
      refresh: 'Refresh',
      disconnect: 'Disconnect',
      filter: 'Filter by website',
      allSites: 'All sites',
      noSite: (brands: string[]) => `No website: ${brands.join(', ')}`,
      waiting: (domains: string[]) => `Shown once Google Analytics is connected: ${domains.join(', ')}`,
      noProperty: (domains: string[]) => `No GA4 property: ${domains.join(', ')}`,
      emptyTitle: 'No website data yet',
      emptyText: 'Connect Google Analytics to see sessions, traffic sources and landing pages for your sites.',
      /** "1m 12s" */
      duration: (seconds: number) => {
        const s = Math.round(seconds)
        return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`
      },
      traffic: {
        title: 'Website traffic',
        label: 'Metric',
        options: { sessions: 'Sessions', views: 'Views', keyEvents: 'Key events' },
        sub: (metric: 'sessions' | 'views' | 'keyEvents', days: number) => `${WEB_METRIC[metric].toLowerCase()}, last ${days} days`,
        legend: (metric: 'sessions' | 'views' | 'keyEvents') => `${WEB_METRIC[metric]}, this period`,
        chart: (metric: 'sessions' | 'views' | 'keyEvents') => `Daily ${WEB_METRIC[metric].toLowerCase()}, this period and the previous one`,
        engagementRate: 'Engagement rate',
        avgTime: 'Avg. engagement time',
        keyEventRate: 'Key event rate',
        points: (delta: string) => `${delta} pts`,
      },
      sources: {
        title: 'Traffic sources',
        sub: (share: string) => `sessions from social networks · ${share} of all`,
        label: 'Breakdown',
        options: { social: 'Social networks', channels: 'Channels' },
        channels: {
          organicSearch: 'Organic search',
          direct: 'Direct',
          organicSocial: 'Organic social',
          paidSocial: 'Paid social',
          referral: 'Referral',
          email: 'Email',
          paidSearch: 'Paid search',
          organicVideo: 'Organic video',
          display: 'Display',
          other: 'Other',
        },
        row: (name: string, sessions: string, share: string) => `${name}: ${sessions} sessions, ${share}`,
        emptySocial: 'No visits from social networks in this window.',
      },
      pages: {
        title: 'Landing pages',
        caption: (days: number) => `Sessions, change, engagement and key events per landing page for the last ${days} days. Column headers sort the table.`,
        page: 'Landing page',
        sessions: 'Sessions',
        change: 'Change',
        engRate: 'Eng. rate',
        avgTime: 'Avg. time',
        keyEvents: 'Key events',
        keyRate: 'Key event rate',
        trend: 'Sessions trend',
        showAll: (n: number) => `Show all ${n}`,
        showFewer: 'Show fewer',
        empty: 'No landing pages had sessions in this window.',
      },
      dialog: {
        title: 'Connect Google Analytics',
        sub: 'Read-only access to your GA4 properties. The access token stays in this tab and is never saved.',
        clientId: 'OAuth client ID',
        clientIdHint: 'Google Cloud → APIs & Services → Credentials, type “Web application”, with this address as an authorised JavaScript origin. Enable the Google Analytics Data API in the same project.',
        sites: 'Websites',
        sitesHint: 'A brand can have several websites, or none. Leave the property ID empty to keep a site out of live data.',
        brand: 'Brand',
        domain: 'Domain',
        property: 'GA4 property ID',
        propertyPlaceholder: 'e.g. 123456789',
        addSite: 'Add a website',
        remove: (domain: string) => `Remove ${domain || 'this website'}`,
        invalidProperty: 'Property IDs are numbers, like 123456789 (Admin → Property details).',
        needDomain: 'Add the domain.',
        needClient: 'Add the OAuth client ID to connect.',
        needProperty: 'Add at least one property ID to connect.',
        cancel: 'Cancel',
        save: 'Save',
        connect: 'Save and connect',
        disconnect: 'Disconnect',
      },
      toast: {
        connected: (sites: number) => `Google Analytics connected · ${plural(sites, 'site', 'sites')}`,
        refreshed: 'Google Analytics data refreshed',
        disconnected: 'Disconnected · back to demo data',
        saved: 'Website settings saved',
      },
      errors: {
        unreachable: 'Google sign-in couldn’t be loaded. Check the connection or any blocker.',
        closed: 'The Google window was closed before access was granted.',
        signIn: 'Google sign-in failed.',
        denied: 'This Google account can’t read that property.',
        expired: 'The Google session expired. Refresh to sign in again.',
        notFound: 'Property not found. Check the ID.',
        api: 'Google Analytics returned an error.',
      },
      siteError: (domain: string, message: string) => `${domain}: ${message}`,
    },
    csv: {
      separator: ',',
      file: (days: number, network: string | null) => `kataru-analytics-${days}d${network ? `-${network}` : ''}.csv`,
      title: 'Kataru analytics report',
      scope: 'Scope',
      period: 'Period',
      generated: 'Generated',
      summary: 'Summary',
      audience: 'Audience',
      newFollowers: 'New followers',
      followerGrowth: 'Follower growth',
      impressions: 'Impressions',
      avgEngagement: 'Avg. engagement rate',
      postsPublished: 'Posts published',
      date: 'Date',
      followers: 'Followers',
      engagements: 'Engagements',
      linkClicks: 'Link clicks',
      network: 'Network',
      account: 'Account',
      accounts: 'Accounts',
      growth: 'Growth',
      engRate: 'Eng. rate',
      posts: 'Posts',
      post: 'Post',
      brand: 'Brand',
      published: 'Published',
      networks: 'Networks',
      reach: 'Reach',
      /** Percentages with two decimals: "10.10%". */
      pct: (f: number) => `${(f * 100).toFixed(2)}%`,
      stamp: (d: Date) => d.toLocaleString(L),
    },
  },

  listening: {
    title: 'Listening',
    stats: {
      mentions: 'Mentions this week',
      net: 'Net sentiment, positive − negative',
      reach: 'Potential reach this week',
      share: (brand: string) => `Share of voice, ${brand}`,
    },
    track: 'Track a keyword',
    kinds: { brand: 'Brand', hashtag: 'Hashtag', topic: 'Topic', competitor: 'Competitor' } satisfies Record<KeywordKind, string>,
    keywords: {
      title: 'Tracked keywords',
      hint: 'Pick a keyword to filter the stream. Lines show 14 days of volume.',
      /** After the count: "9 this week". */
      thisWeek: 'this week',
      split: (pos: string, neu: string, neg: string) => `${pos} positive, ${neu} neutral, ${neg} negative`,
      splitTitle: (pos: string, neu: string, neg: string) => `${pos} positive · ${neu} neutral · ${neg} negative`,
      stop: (term: string) => `Stop tracking ${term}`,
      showAll: 'Show all keywords',
      showFewer: 'Show fewer',
      noneTitle: 'No keywords yet',
      noneText: 'Track your brand name, a hashtag or a competitor to start hearing what people say.',
    },
    stream: {
      title: 'Mentions',
      live: 'Live',
      paused: 'Paused',
      pause: 'Pause the live stream',
      resume: 'Resume the live stream',
      sentiment: 'Sentiment',
      all: 'All',
      network: 'Network',
      allNetworks: 'All networks',
      saved: 'Saved',
      activeFilters: 'Active filters',
      clearKeyword: (term: string) => `Clear keyword filter: ${term}`,
      clearTerm: (term: string) => `Clear search: ${term}`,
      reach: (n: string) => `${n} reach`,
      reply: 'Reply in inbox',
      openInInbox: 'Open in inbox',
      save: 'Save',
      unsave: 'Unsave',
      hide: 'Hide',
      more: (n: number) => `Show ${n} more`,
      everything: 'That’s every mention in view.',
      noneTitle: 'No mentions yet',
      noneText: 'New mentions of your keywords land here as they happen.',
      noMatchTitle: 'Nothing matches these filters',
      noMatchText: 'Try another sentiment or network, or clear the filters.',
      noSaved: 'Star a mention to keep it here.',
    },
    voice: {
      title: 'Share of voice',
      brand: 'Brand',
      of: 'of the conversation, this week',
      you: 'You',
      count: (name: string, n: number) => `${name}: ${plural(n, 'mention', 'mentions')} this week`,
      noneTitle: 'No competitors tracked',
      noneText: (brand: string) => `Add competitors for ${brand} to see how loud you are next to them.`,
    },
    trending: {
      title: 'Trending terms',
      sub: 'This week, in the mentions you track. Pick one to search the stream.',
      count: (n: number) => `${plural(n, 'mention', 'mentions')} this week`,
      noneTitle: 'Quiet week',
      noneText: 'Terms people use around your keywords will gather here.',
    },
    sentiment: {
      title: 'Sentiment over time',
      /** Next to the net figure; `pts` is the change in percentage points (rounded). */
      sub: (pts: number) => `net sentiment this week · ${pts === 0 ? 'level with' : `${pts > 0 ? '+' : '−'}${Math.abs(pts)} pts vs`} the week before`,
      chart: 'Mentions per day by sentiment, last 14 days',
    },
    competitors: {
      title: 'Competitors',
      caption: 'Followers, monthly growth, engagement rate and posts per week for the brand and its competitors.',
      account: 'Account',
      followers: 'Followers',
      growth: 'Growth',
      engagement: 'Engagement',
      perWeek: 'Posts / wk',
      you: 'You · last 30 days',
      noneTitle: 'No competitors for this brand',
      noneText: 'Competitors are set up per brand by an admin.',
    },
    dialog: {
      title: 'Track a keyword',
      sub: 'Kataru listens on every connected network and backfills the last few days.',
      term: 'Keyword, hashtag or name',
      placeholder: '#flatwhite, “cold brew”, a competitor…',
      kind: 'Kind',
      brand: 'For brand',
      cancel: 'Cancel',
      submit: 'Start tracking',
      tooShort: 'That keyword is too short to listen for.',
      duplicate: (brand: string, term: string) => `${brand} already tracks “${term}”.`,
    },
    toast: {
      tracking: (term: string, n: number) => `Tracking “${term}” · ${plural(n, 'mention', 'mentions')} backfilled`,
      stopped: (term: string) => `Stopped tracking “${term}”`,
      paused: 'Live stream paused — new mentions wait until you resume',
      resumed: 'Live stream resumed',
      hidden: 'Mention hidden from the stream',
      saved: 'Saved · find it under Saved',
      unsaved: 'Removed from saved',
      moved: (brand: string) => `Moved to the inbox · ${brand}`,
      noChannel: (brand: string) => `${brand} has no connected channel to reply from`,
    },
  },

  compose: {
    title: 'Compose',
    stats: { drafts: 'Your drafts & changes', waiting: 'Waiting for approval', scheduled: 'Scheduled, next 7 days' },
    newPost: 'New post',
    untitled: 'Untitled post',
    editor: {
      newTitle: 'New post',
      editTitle: 'Edit post',
      viewTitle: 'View post',
      brand: 'Brand',
      pickBrand: 'Pick a brand',
      postTo: 'Post to',
      picked: (n: number, total: number) => `${n} of ${total}`,
      channel: (network: string, on: boolean) => `${on ? 'Remove' : 'Add'} ${network}`,
      expiring: (network: string) => `${network} access expires soon`,
      disconnected: (network: string) => `${network} is disconnected`,
      fix: 'Fix',
      askAdmin: 'Ask an admin',
      noChannels: 'This brand has no connected channel yet.',
      noChannelsLink: 'Connect one',
      text: 'Post text',
      placeholder: (brand: string) => `What’s new at ${brand}? Write once — Kataru fits it to every network.`,
      media: 'Media',
      hashtags: 'Hashtags',
      template: 'Template',
      assist: 'Assist',
      left: (network: string, n: string, limit: string) => `${network}: ${n} of ${limit} characters left`,
      over: (network: string, n: string) => `${network}: ${n} over the limit`,
      photos: 'Photos',
      removePhoto: (n: number) => `Remove photo ${n}`,
      moveEarlier: (n: number) => `Move photo ${n} earlier`,
      moveLater: (n: number) => `Move photo ${n} later`,
      addMedia: 'Add more media',
      video: (length: string) => `Video · ${length}`,
      pdf: (pages: number) => `PDF · ${plural(pages, 'page', 'pages')}`,
      versions: {
        label: 'Text and format for each network',
        all: 'All networks',
        own: (network: string) => `Written for ${network} only — the main text stays as it is.`,
        same: (network: string) => `${network} gets the main text. Type here to give it its own.`,
        reset: 'Use the main text',
        custom: 'Own text',
        story: 'Stories don’t show a caption, so this text isn’t posted.',
      },
      format: (network: string) => `${network} format`,
      title: { youtube: 'Video title', pinterest: 'Pin title', linkedin: 'Document title' } as Record<'youtube' | 'pinterest' | 'linkedin', string>,
      titleHint: { youtube: 'Leave it empty to use the first line.', pinterest: 'Shown above the description.', linkedin: 'Shown on the document.' } as Record<'youtube' | 'pinterest' | 'linkedin', string>,
      alt: {
        short: 'ALT',
        add: (n: number) => `Add alt text to photo ${n}`,
        edit: (n: number) => `Edit alt text of photo ${n}`,
        title: (n: number) => `Alt text · photo ${n}`,
        hint: 'Describe the photo for people who use screen readers. Sent to Instagram, Facebook, X, LinkedIn, Threads and Pinterest.',
        placeholder: 'A barista pours steamed milk into a latte, drawing a leaf.',
        remove: 'Remove',
        done: 'Done',
      },
      more: 'More options',
      moreSub: 'First comment, link, campaign',
      firstComment: 'First comment',
      firstCommentHint: 'Goes up as the first comment, right after the post.',
      firstCommentPlaceholder: 'Hashtags or a link, posted as the first comment',
      firstCommentNeedsIg: 'Pick an Instagram channel to add a first comment.',
      link: 'Link',
      utm: 'Tag for web analytics',
      utmHint: 'Tag every link so web analytics knows it came from social.',
      copyLink: 'Copy link',
      insertLink: 'Insert',
      campaign: 'Campaign',
      noCampaign: 'No campaign',
      noCampaigns: 'No campaigns for this brand',
    },
    issues: {
      noChannel: 'Pick at least one channel',
      empty: 'Write something or add a photo',
      past: 'Pick a time in the future',
      link: 'That link looks incomplete',
      over: (n: string, network: string) => `${n} characters over ${network}’s limit`,
      needsPhoto: (network: string) => `${network} needs a photo`,
      needsVideo: (network: string) => `${network} needs a video or photo carousel`,
      expires: (network: string, days: number) => `${network} access expires in ${plural(days, 'day', 'days')}`,
      ready: (n: number) => `Ready for ${plural(n, 'network', 'networks')}`,
      /** `what` is the network, or the network and format ("Instagram Reel"). */
      format: {
        video: (what: string) => `${what} needs one video`,
        single: (what: string) => `${what} takes one photo or video`,
        pdf: (what: string) => `${what} needs one PDF`,
        title: (what: string) => `${what} needs a title`,
        noPdf: (what: string) => `${what} can’t post a PDF — pick Document on LinkedIn`,
        mixed: (what: string) => `${what} takes one video on its own, or photos`,
        photosOnly: (what: string) => `${what} photo posts can’t include a video`,
        max: (what: string, n: number) => `${what} takes up to ${n} items`,
      },
    },
    formats: {
      label: FORMAT_LABEL,
      pin: 'Pin',
      carousel: (n: number) => `Carousel · ${n}`,
      /** "Instagram Reel", "LinkedIn document"; just the network for its usual format. */
      on: (network: string, format: PostFormat) =>
        format === 'reel' || format === 'story' || format === 'short' ? `${network} ${FORMAT_LABEL[format]}` : format === 'document' ? `${network} document` : network,
      hint: (network: NetworkId, format: PostFormat) =>
        ({
          post:
            network === 'pinterest'
              ? 'One photo or video, or a carousel of up to 5 photos.'
              : network === 'x'
                ? 'Up to 4 photos, or one video.'
                : 'Photos or a video in the feed; several swipe as a carousel.',
          reel: 'One vertical video, full screen, with the caption over it.',
          story: 'One photo or video, up for 24 hours.',
          document: 'A PDF people swipe through page by page, under a title.',
          video: network === 'youtube' ? 'A video on the channel, with a title and a description.' : 'One vertical video, with the caption over it.',
          short: 'One vertical video, up to 3 minutes.',
          photos: 'Up to 35 photos people swipe through; TikTok adds the music.',
        })[format],
    },
    preview: {
      title: 'Preview',
      network: 'Preview network',
      sub: (network: string, handle: string) => `${network} · @${handle}`,
      show: 'Show preview',
      hide: 'Hide preview',
      noneTitle: 'Nothing to preview',
      noneText: 'Pick a channel and the post shows up here, laid out the way that network shows it.',
      tips: {
        instagram: 'The first 125 characters show before “more”. Photos crop to a square.',
        facebook: 'Long posts fold after about 240 characters.',
        x: 'Links count as 23 characters, however long they are.',
        linkedin: 'About 210 characters show before “see more”.',
        tiktok: 'Vertical 9:16 — the caption sits over the video.',
        youtube: 'Shorts are vertical; the caption sits over the video.',
        pinterest: 'The first sentence becomes the pin’s title.',
        threads: '500 characters. Links unfurl into a card.',
      } satisfies Record<NetworkId, string>,
    },
    when: {
      title: 'When',
      date: 'Date',
      time: 'Time',
      goesOut: (rel: string) => `Goes out ${rel}`,
      setFor: (rel: string) => `Set for ${rel}`,
      wentOut: (rel: string) => `Went out ${rel}`,
      passed: 'That time has passed — pick another',
      best: 'Best times',
      bestFor: 'Best times for',
      nextFree: 'Next free slot',
      nextFreeToast: (when: string) => `Next free slot: ${when}`,
      day: 'That day',
      close: (n: number, brand: string) => `${plural(n, 'other post', 'other posts')} from ${brand} within an hour of this one`,
      sameDay: (n: number, brand: string) => `${plural(n, 'other post', 'other posts')} from ${brand} that day, none close to this one`,
      nothing: (brand: string) => `Nothing else from ${brand} that day`,
      ticks: ['12a', '6a', '12p', '6p', '12a'],
      tz: (zone: string) => `Times are in the workspace time zone, ${zone}.`,
    },
    bar: {
      direct: 'You can publish directly',
      approval: 'Goes through approval',
      approvers: (names: string[]) =>
        names.length === 1 ? `${names[0]} can approve` : names.length === 2 ? `${names[0]} or ${names[1]} can approve` : `${names.slice(0, 2).join(', ')} +${names.length - 2} can approve`,
      noApprovers: 'No one can approve this brand yet',
      channels: (n: number): string => (n === 1 ? 'channel' : 'channels'),
      schedule: 'Schedule',
      update: 'Update schedule',
      send: 'Send for approval',
      resend: 'Resend for approval',
      now: 'Publish now',
      draft: 'Save draft',
      ruleAll: 'Workspace rule: every post goes through approval',
      fix: (n: number) => `${plural(n, 'thing', 'things')} to fix before it can go`,
      notify: 'You’ll get a notification when it’s approved.',
      goesOut: (rel: string) => `Goes out ${rel}.`,
      published: 'Published',
      readOnly: 'Read only',
      open: 'Open post',
      duplicate: 'Duplicate',
    },
    drafts: {
      title: 'Your drafts',
      toFinish: 'To finish',
      waiting: 'Waiting for approval',
      started: (status: string, rel: string) => `${status} · started ${rel}`,
      sent: (status: string, rel: string) => `${status} · sent ${rel}`,
      remove: 'Delete draft',
      noneTitle: 'No drafts waiting',
      noneText: 'Save a post as a draft and it waits here. Posts sent back to you with changes land here too.',
    },
    notes: {
      changes: (name: string) => `${name} asked for changes`,
      noNote: 'No note left.',
      fixIt: (rel: string) => `${rel} · fix it here, then send it again`,
      waiting: (names: string) => `Waiting on ${names}`,
      anApprover: 'an approver',
      sentBy: (who: string, rel: string) => `${who} sent it ${rel}. Saving changes sends the new version for approval.`,
      you: 'You',
      scheduled: (when: string) => `Scheduled for ${when}`,
      keeps: 'Saving keeps it scheduled, at the time you set below.',
      backForApproval: 'Your changes go back for approval before it goes out.',
      published: (when: string) => `Published ${when}`,
      publishedText: 'Published posts can’t be edited. Open it to see how it’s doing, or start a new post from it.',
      failed: 'This post didn’t go out',
    },
    pickers: {
      library: (brand: string) => `${brand} library`,
      selected: (n: number) => `${n} selected`,
      openLibrary: 'Open library',
      done: 'Done',
      noMedia: (brand: string) => `${brand} has no media yet`,
      noMediaText: 'Photos uploaded to the Library show up here.',
      hashtags: 'Hashtag sets',
      suggested: 'Suggested',
      noSets: 'No hashtag sets for this brand',
      noSetsText: 'Save sets in the Library. Assist → Add hashtags still suggests a few.',
      templates: 'Templates',
      everyBrand: 'Every brand',
      noTemplates: 'No templates yet',
      noTemplatesText: 'Templates saved in the Library show up here.',
      templateHint: 'Replace the {braces} before posting.',
    },
    assist: {
      shorter: { label: 'Shorter', done: 'Trimmed it down', same: 'Already short and sweet' },
      friendlier: { label: 'Friendlier', done: 'Warmed it up', same: 'Already friendly' },
      tags: { label: 'Add hashtags', done: 'Added the brand’s hashtags', same: 'Those hashtags are already in' },
      cta: { label: 'Add a call to action', done: 'Added a call to action', same: 'It already has a call to action' },
      tidy: { label: 'Fix spacing', done: 'Spacing and capitals fixed', same: 'Spacing already looks right' },
      undo: (label: string) => `Undo “${label}”`,
      undone: (label: string) => `Undid “${label}”`,
      writeFirst: 'Write something first — Assist rewrites your text',
      greeting: /^(?:hey|hi|hello|morning|good morning|friends)\b/i,
      hello: 'Hey friends!',
      ctaLine: (brandId: string) =>
        ({
          eo: 'Grab a bag before Thursday — link in bio.',
          hh: 'Shop the collection — link in bio.',
          vg: 'Book your slot — link in bio.',
          wb: 'Find your ritual — link in bio.',
          ns: 'Want this for your brand? Send us a message.',
        })[brandId] ?? 'Tap the link to find out more.',
    },
    toast: {
      draftSaved: 'Draft saved',
      sent: (n: number) => `Sent for approval · ${n} can approve`,
      published: (networks: string[]) => `Published to ${networks.join(', ')}`,
      scheduled: (when: string) => `Scheduled for ${when}`,
      view: 'View',
      deleted: 'Draft deleted',
      photoRemoved: 'Photo removed',
      maxMedia: 'Up to 20 items in one post',
      versionReset: (network: string) => `${network} uses the main text again`,
      linkCopied: 'Link copied',
      linkAdded: 'Link added to the post',
      tagsAdded: (name: string) => `Added “${name}”`,
      templateInserted: (name: string) => `“${name}” inserted`,
      writeBeforeDraft: 'Write something before saving a draft',
      fixFirst: 'Fix the post first',
      gone: 'That post isn’t here any more',
      duplicated: 'Duplicated as a new post',
    },
  },

  approvals: {
    title: 'Approvals',
    stats: {
      waiting: 'Waiting for you',
      yours: 'Your posts in review',
      /** `rel` is an `ago` string: "5 h ago" → "oldest 5 h". */
      oldest: (rel: string) => `oldest ${rel.replace(/ ago$/, '')}`,
      changes: 'Changes requested',
      week: 'Approved this week',
      average: 'Average time to approve',
    },
    /** "45 min", "2.6 h" */
    duration: (min: number) => (min < 60 ? `${Math.round(min)} min` : `${(min / 60).toFixed(1)} h`),
    queue: 'Approval queue',
    tabs: { mine: 'Waiting for me', pending: 'All pending', changes: 'Changes requested', submitted: 'My submissions', approved: 'Recently approved' },
    brands: 'Filter by brand',
    all: 'All',
    selectAll: 'Select all',
    more: (n: number) => `Show ${n} more`,
    select: (title: string) => `Select “${title}”`,
    posts: 'Posts',
    textOnly: 'Text only',
    photo: (n: number) => `Photo ${n}`,
    when: { goesOut: 'Goes out', dueSoon: 'Due soon · goes out', wasDue: 'Was due', wentOut: 'Went out' },
    /** "Tomorrow 09:00", "Sun 19:00", "Nov 5 10:00" — 24-hour, as the reference's cards show it. */
    slot: (d: Date, now: Date) => {
      const diff = dayDiff(now, d)
      const hm = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
      return `${diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff > 1 && diff < 7 ? weekday(d) : monthDay(d)} ${hm}`
    },
    sent: (rel: string) => `sent ${rel}`,
    writtenBy: 'Written by',
    canApprove: 'Can approve',
    approvers: 'Approvers',
    you: 'You',
    reviewers: (names: string[], total: number) => (total === 1 ? names[0] : total === 2 ? `${names[0]} or ${names[1]}` : `${names[0]}, ${names[1]} +${total - 2}`),
    noOne: 'No one can approve this brand',
    history: 'Review history',
    earlier: (n: number) => `${plural(n, 'earlier step', 'earlier steps')}`,
    did: { submitted: 'sent it for approval', approved: 'approved it', changes: 'asked for changes', comment: 'left a note' },
    approve: 'Approve',
    requestChanges: 'Request changes',
    fix: 'Fix & resubmit',
    withdraw: 'Withdraw to drafts',
    edit: 'Edit',
    open: 'Open post',
    ownPost: 'You wrote this post — another approver signs it off',
    stamp: 'Approved',
    sentBackTo: (name: string) => `Sent back to ${name}`,
    justNow: 'just now',
    rule: {
      title: 'The rule in force',
      perm: { title: 'Approval when it’s needed', text: 'Anyone without “Publish without approval” sends their posts here first.' },
      all: { title: 'Every post is approved', text: 'Even a manager’s post needs a second pair of eyes before it goes out.' },
      off: { title: 'Approvals are off', text: 'Posts go straight to the calendar. Turn the rule on to review before anything goes out.' },
      path: 'A post’s path',
      steps: { draft: 'Draft', approval: 'Approval', scheduled: 'Scheduled', published: 'Published' },
      loop: 'Changes requested go back to the writer',
      needs: 'Needs approval',
      can: 'Can approve',
      noOne: 'No one',
      direct: 'Your posts go straight to the calendar.',
      reviewed: 'Your posts come here first.',
      reviewer: 'You don’t write posts — you review them.',
      change: 'Change the rule',
    },
    who: {
      title: 'Who approves',
      hint: 'tap a brand to filter',
      count: (n: number, waiting: number) => `${n} can approve${waiting ? ` · ${waiting} waiting` : ''}`,
      noOne: 'No one can approve',
    },
    bulk: { region: 'Selected posts', selected: 'selected', approve: 'Approve selected', clear: 'Clear' },
    dialog: {
      title: 'Request changes',
      sub: (name: string) => `${name} will see this note on the post.`,
      quick: 'Quick notes',
      chips: ['Swap the photo', 'Shorten the caption', 'Check the price', 'Add the link', 'Fix the hashtags', 'Move the time'],
      label: 'What should change?',
      placeholder: 'Lead with the price, and swap the photo for the close-up.',
      required: 'Say what should change.',
      submit: 'Send back',
      cancel: 'Cancel',
    },
    toast: {
      approved: (when: string) => `Approved · goes out ${when}`,
      approvedMany: (n: number) => `Approved ${plural(n, 'post', 'posts')} · they go out on schedule`,
      sentBack: (name: string) => `Sent back to ${name}`,
      withdrawn: 'Withdrawn to drafts',
      withdrawNote: 'Withdrew it to keep editing.',
      reconnectFirst: 'Reconnect the channel first',
      channels: 'Channels',
    },
    empty: {
      brandTitle: 'Nothing for this brand here',
      brandText: (brand: string, n: number) => `No ${brand} posts in this tab — ${n} from other brands.`,
      everyBrand: 'Show every brand',
      mine: { title: 'Inbox zero for approvals', text: 'Nothing is waiting on you. New posts land here the moment someone sends one.' },
      notReviewer: { title: 'Approving isn’t part of your role', text: 'Your posts go to a manager or the client. Follow them under My submissions.' },
      pending: { title: 'Nothing pending', text: 'Every post that needed sign-off has had it. Drafts sent for approval show up here.' },
      changes: { title: 'No posts sent back', text: 'When an approver asks for changes, the post and their note wait here for the writer.' },
      submitted: { title: 'You have nothing in review', text: 'Write a post — if it needs sign-off it comes here, and you’ll see every note on it.' },
      approved: { title: 'Nothing approved lately', text: 'Posts approved in the last 14 days are listed here with when they go out.' },
      write: 'Write a post',
    },
  },

  /** Channels (#/channels): every connected account per brand, its token and audience. */
  channels: {
    title: 'Channels',
    stats: {
      connected: 'Connected accounts',
      attention: 'Need attention',
      fixNow: 'Fix now',
      allGood: 'All good',
      audience: 'Total audience',
      networks: (total: number) => `of ${total} networks in use`,
    },
    connect: 'Connect a channel',
    banner: {
      title: (n: number) => `${n} ${n === 1 ? 'channel needs' : 'channels need'} attention`,
      text: (failed: number) => `${failed ? `${plural(failed, 'post', 'posts')} failed to publish. ` : ''}Reconnect so nothing else misses its slot.`,
      openFailed: 'Open the failed post',
      item: (brand: string, network: string) => `${brand} · ${network}`,
      disconnected: (ago: string) => `Disconnected ${ago}`,
      expires: (when: string) => `Access expires ${when}`,
    },
    reconnect: 'Reconnect',
    lockNote: 'Only admins can connect, reconnect or pause channels. You can see how each one is doing.',
    show: 'Show',
    tabs: { all: 'All channels', attention: 'Needs attention', paused: 'Paused' },
    searchPlaceholder: 'Search handles and networks',
    searchLabel: 'Search channels',
    /** "4 channels · 142.7K audience", figures in bold. */
    summary: (count: number, n: ReactNode, audience: ReactNode) => (
      <>
        {n} {count === 1 ? 'channel' : 'channels'}
        <span>·</span>
        {audience} audience
      </>
    ),
    /** The same on a phone's folded brand. */
    summaryText: (count: number, audience: string) => `${plural(count, 'channel', 'channels')} · ${audience} audience`,
    toFix: (n: number) => `${n} to fix`,
    who: {
      people: (n: number) => (n ? `${plural(n, 'person', 'people')} can post here` : 'Nobody can post here yet'),
      direct: (roles: string[]) => `${roles.join(', ')} publish directly`,
      reviewed: (roles: string[]) => `${roles.join(', ')} ${roles.length > 1 ? 'need' : 'needs'} approval`,
      manage: 'Manage access',
    },
    status: { connected: 'Connected', expires: (d: number) => `Expires in ${d} d`, paused: 'Paused', disconnected: 'Disconnected' },
    /** The short status on a phone's channel row. */
    mini: { live: 'Live', left: (d: number) => `${d} d left`, paused: 'Paused', offline: 'Offline' },
    /** "followers · +8.2% in 30 d" */
    growth: (pct: ReactNode) => <>followers · {pct} in&nbsp;30&nbsp;d</>,
    token: 'Access token',
    tokenLeft: (d: number, total: number) => `${d} of ${total} days left`,
    revoked: 'Access revoked',
    tokenLabel: (text: string) => `Access token: ${text}`,
    lastSync: 'Last sync',
    stopped: (ago: string) => `Stopped ${ago}`,
    connectedBy: 'Connected by',
    analytics: 'Analytics',
    posting: 'Posting',
    postingTo: (network: string, brand: string) => `Posting to ${network} for ${brand}`,
    reconnectFirst: 'Reconnect first',
    roleCant: (role: string) => `Your role (${role}) can’t pause channels`,
    options: (network: string) => `Options for ${network}`,
    menu: {
      refresh: 'Refresh access',
      reconnect: 'Reconnect',
      signInAgain: 'Sign in to the network again',
      adminsOnly: 'Only admins can do this',
      pause: 'Pause posting',
      resume: 'Resume posting',
      analytics: 'View analytics',
      disconnect: 'Disconnect',
    },
    sheet: {
      label: (network: string, brand: string) => `${network} · ${brand}`,
      on: 'Scheduled posts go out',
      paused: 'Paused — scheduled posts wait',
      off: 'Reconnect to post again',
      alreadyDisconnected: 'Already disconnected',
    },
    row: {
      label: (handle: string, network: string, state: string) => `${handle} on ${network}: ${state}. Details`,
      states: { connected: 'connected', paused: 'paused', expiring: 'expiring', disconnected: 'disconnected' },
      followers: (network: string, n: ReactNode) => (
        <>
          {network} · {n} followers
        </>
      ),
    },
    more: (n: number) => `Show ${n} more`,
    add: { title: 'Connect a channel', to: (brand: string) => `to ${brand}` },
    empty: {
      query: (q: string) => `No channel matches “${q}”`,
      queryText: 'Try a handle, a network or a brand.',
      attention: 'Every channel is healthy',
      attentionText: 'All tokens are valid and syncing. Nice.',
      paused: 'Nothing is paused',
      pausedText: 'Every connected channel is posting.',
      clear: 'Show every channel',
    },
    audience: {
      title: 'Audience by network',
      sub: (total: string, accounts: number) => `${total} followers across ${plural(accounts, 'account', 'accounts')}`,
      emptyTitle: 'No audience yet',
      emptyText: 'Connect a channel to start counting.',
    },
    networks: {
      title: 'Supported networks',
      sub: (used: number, total: number) => `${used} of ${total} in use`,
      connected: (n: number) => `${n} connected`,
      none: 'Not connected',
      connect: (network: string) => `Connect ${network}`,
      what: {
        instagram: 'Posts, Reels and Stories · first comment',
        facebook: 'Page posts, comments, messages and reviews',
        x: 'Posts and threads · mentions and DMs',
        linkedin: 'Company page posts and comments',
        tiktok: 'Videos · comments',
        youtube: 'Videos and Shorts · comments',
        pinterest: 'Pins and boards',
        threads: 'Posts and replies',
      } as Record<NetworkId, string>,
      caps: { publish: 'Publish', inbox: 'Inbox', analytics: 'Analytics' },
      capTitle: (cap: string, on: boolean) => `${cap}: ${on ? 'yes' : 'not on this network'}`,
      showAll: (n: number) => `Show all ${n} networks`,
    },
    reconnected: 'Reconnected',
    toast: {
      paused: (network: string, n: number) => `${network} paused · ${n} scheduled ${n === 1 ? 'post waits' : 'posts wait'}`,
      resumed: (network: string) => `Posting to ${network} resumed`,
      cantPause: 'Only admins can pause channels',
      reconnectFirst: 'Reconnect this channel first',
      cantConnect: 'Only admins can connect channels',
      cantReconnect: 'Ask an admin to reconnect this channel',
      disconnected: (network: string) => `${network} disconnected`,
    },
    disconnect: {
      title: (network: string) => `Disconnect ${network}?`,
      text: (brand: string, network: string, n: number) => `${brand} stops posting to ${network}.${n ? ` ${n} scheduled ${n > 1 ? 'posts' : 'post'} will skip it.` : ''}`,
      confirm: 'Disconnect',
      cancel: 'Cancel',
    },
    inboxCard: {
      title: 'Messaging & reviews',
      sub: 'What reaches the inbox beyond the social networks',
      whatsapp: 'WhatsApp Business',
      messenger: 'Messenger',
      google: 'Google Business Profile',
      whatsappWhat: 'Customer chats · 24-hour window, then templates',
      messengerWhat: 'Comes with each Facebook Page · human agent tag up to 7 days',
      googleWhat: 'Reviews and public replies, per location',
      viaPage: 'via the Facebook Page',
      notConnected: 'Not connected',
      connect: (source: string, brand: string) => `Connect ${source} for ${brand}`,
      disconnect: (source: string, brand: string) => `Disconnect ${source} from ${brand}`,
      connected: (n: number) => `${n} connected`,
    },
    inboxDialog: {
      title: (source: string) => `Connect ${source}`,
      whatsappSub: 'Kataru answers on this number through Meta’s WhatsApp Business Platform. The number can’t stay in the WhatsApp app at the same time.',
      googleSub: 'Reviews from this location come into the inbox, and replies are posted publicly as the business.',
      brand: 'For brand',
      phone: 'WhatsApp Business number',
      phonePlaceholder: '+1 503 555 0100',
      location: 'Business Profile location',
      locationPlaceholder: 'Ember & Oak Café · SE Division St, Portland',
      submit: 'Connect',
      cancel: 'Cancel',
      badPhone: 'Enter the number with its country code, like +1 503 555 0100',
      noLocation: 'Enter the location’s name and address',
      already: (brand: string, source: string) => `${brand} already has ${source} connected.`,
      done: (source: string, brand: string) => `${source} connected for ${brand}`,
      removed: (source: string, brand: string) => `${source} disconnected from ${brand}`,
    },
    connectDialog: {
      title: 'Connect a channel',
      sub: 'You’ll sign in to the network and choose which account Kataru may post to.',
      network: 'Network',
      brand: 'For brand',
      submit: 'Continue',
      cancel: 'Cancel',
      already: (brand: string, network: string) => `${brand} is already connected on ${network}.`,
    },
  },

  /** Creators (#/creators): creator campaigns, tracked by hand. */
  creators: {
    readAuto: (when: string) => `Read from the link ${when}`,
    title: 'Creators',
    stats: {
      active: 'Active creators',
      live: (total: number) => `deliverables live, of ${total}`,
      paid: 'Paid to creators',
      agreed: (v: string) => `of ${v} agreed`,
      cpe: 'Cost per engagement',
    },
    addCreator: 'Add creator',
    newCampaign: 'New campaign',
    show: 'Show',
    tabs: { campaigns: 'Campaigns', roster: 'Creators' },
    readOnly: 'You can see every campaign and its results. People who manage creators plan deliverables and log results.',
    goal: { awareness: 'Awareness', engagement: 'Engagement', sales: 'Sales' },
    state: { upcoming: 'Starts soon', running: 'Running', ended: 'Ended' },
    campaign: {
      budget: 'Budget',
      agreedOf: (budget: string) => `agreed, of ${budget}`,
      paid: (paid: string) => `${paid} paid`,
      over: (by: string) => `${by} over budget`,
      deliverables: 'Deliverables',
      live: (live: number, total: number) => `${live} of ${total} live`,
      reach: 'Reach',
      rate: 'Engagement rate',
      cpe: 'Cost per engagement',
      roas: 'Return on fees',
      conversions: (n: string) => `${n} conversions`,
      none: '—',
      linked: (name: string) => `Part of “${name}” on the calendar`,
      add: 'Add deliverable',
      options: (name: string) => `Options for ${name}`,
      edit: 'Edit campaign',
      export: 'Export results (CSV)',
      delete: 'Delete campaign',
      emptyTitle: 'No deliverables yet',
      emptyText: 'Add what each creator will post, where and by when.',
    },
    table: { creator: 'Creator', deliverable: 'Deliverable', due: 'Due', status: 'Status', fee: 'Fee', results: 'Results' },
    status: { briefed: 'Briefed', in_review: 'In review', approved: 'Approved', live: 'Live' },
    overdue: 'Overdue',
    paid: 'Paid',
    unpaid: 'Unpaid',
    markPaid: (creator: string) => `Mark ${creator}’s fee as paid`,
    markUnpaid: (creator: string) => `Mark ${creator}’s fee as unpaid`,
    logResults: 'Log results',
    editResults: 'Edit results',
    openPost: 'Open the post',
    editDeliverable: 'Edit deliverable',
    deleteDeliverable: 'Delete deliverable',
    deliverableOptions: (creator: string) => `Options for ${creator}’s deliverable`,
    statusOf: (creator: string) => `Status of ${creator}’s deliverable`,
    results: (reach: string, rate: string) => `${reach} reach · ${rate}`,
    noResults: 'No results yet',
    code: (code: string) => `Code ${code}`,
    roster: {
      search: 'Search creators',
      searchPlaceholder: 'Search names, handles and tags',
      filter: { all: 'All', active: 'Active', prospect: 'Prospects', past: 'Past' },
      state: { active: 'Active', prospect: 'Prospect', past: 'Past' },
      rate: (v: string) => `${v} per post`,
      deliverables: (n: number) => plural(n, 'deliverable', 'deliverables'),
      fees: (v: string) => `${v} in fees`,
      rateAvg: (v: string) => `${v} engagement`,
      edit: 'Edit',
      book: 'Add to a campaign',
      remove: 'Remove creator',
      options: (name: string) => `Options for ${name}`,
      emptyTitle: (q: string) => (q ? `No creator matches “${q}”` : 'Nobody here yet'),
      emptyText: 'Add the creators you work with: their profiles, rate and notes.',
    },
    dialogs: {
      cancel: 'Cancel',
      save: 'Save',
      creator: {
        addTitle: 'Add a creator',
        editTitle: 'Edit creator',
        sub: 'Kept by hand: nothing is read from their accounts.',
        name: 'Name',
        email: 'Email',
        location: 'Location',
        status: 'Status',
        rate: 'Usual fee per post',
        tags: 'Tags',
        tagsHint: 'Separate with commas',
        profiles: 'Profiles',
        network: 'Network',
        handle: 'Handle or channel',
        followers: 'Followers',
        addProfile: 'Add a profile',
        removeProfile: 'Remove this profile',
        notes: 'Notes',
        add: 'Add creator',
        needName: 'Add their name',
        needProfile: 'Add at least one profile with a handle',
      },
      campaign: {
        addTitle: 'New creator campaign',
        editTitle: 'Edit campaign',
        sub: 'A brand, its dates and budget; deliverables come next.',
        brand: 'Brand',
        name: 'Name',
        start: 'Starts',
        end: 'Ends',
        budget: 'Budget',
        goal: 'Goal',
        linked: 'Calendar campaign',
        none: 'None',
        notes: 'Notes',
        create: 'Create campaign',
        needName: 'Give the campaign a name',
        badDates: 'The end can’t be before the start',
      },
      deliverable: {
        addTitle: 'Add a deliverable',
        editTitle: 'Edit deliverable',
        sub: 'What the creator will post, where, by when and for how much.',
        campaign: 'Campaign',
        creator: 'Creator',
        network: 'Network',
        format: 'Format',
        due: 'Due',
        fee: 'Fee',
        code: 'Discount or tracking code',
        status: 'Status',
        add: 'Add deliverable',
        needCreator: 'Pick a creator',
        needCampaign: 'Create a campaign first',
      },
      results: {
        title: (name: string, where: string) => `Results · ${name}, ${where}`,
        sub: 'Copy the numbers from the creator’s insights. Leave out what you don’t have.',
        url: 'Link to the post',
        posted: 'Posted on',
        reach: 'Reach',
        views: 'Views',
        likes: 'Likes',
        comments: 'Comments',
        shares: 'Shares',
        saves: 'Saves',
        clicks: 'Clicks',
        conversions: 'Conversions',
        revenue: 'Revenue',
        summary: (engagements: string, rate: string, cpe: string) => `${engagements} engagements · ${rate} rate · ${cpe} per engagement`,
        badUrl: 'That link looks incomplete',
      },
      deleteCampaign: { title: (name: string) => `Delete “${name}”?`, text: (n: number) => (n ? `Its ${plural(n, 'deliverable', 'deliverables')} go too.` : 'It has no deliverables yet.'), confirm: 'Delete' },
      removeCreator: { title: (name: string) => `Remove ${name}?`, text: (n: number) => (n ? `Their ${plural(n, 'deliverable', 'deliverables')} are removed too.` : 'They leave the list.'), confirm: 'Remove' },
    },
    toast: {
      creatorAdded: (name: string) => `${name} added`,
      creatorSaved: 'Creator saved',
      creatorRemoved: (name: string) => `${name} removed`,
      campaignCreated: (name: string) => `“${name}” created`,
      campaignSaved: 'Campaign saved',
      campaignDeleted: (name: string) => `“${name}” deleted`,
      deliverableAdded: 'Deliverable added',
      deliverableSaved: 'Deliverable saved',
      deliverableDeleted: 'Deliverable deleted',
      resultsLogged: (name: string) => `Results logged for ${name}`,
      status: (status: string) => `Marked ${status.toLowerCase()}`,
      paid: (name: string, amount: string) => `${amount} to ${name} marked as paid`,
      unpaid: (name: string) => `${name}’s fee marked as unpaid`,
      exported: 'Results exported',
      cant: 'Your role can’t change creator campaigns',
    },
    csv: {
      separator: ',',
      file: (name: string) => `kataru-creators-${name}.csv`,
      header: ['Creator', 'Network', 'Format', 'Due', 'Status', 'Fee', 'Paid', 'Posted', 'Link', 'Code', 'Reach', 'Views', 'Likes', 'Comments', 'Shares', 'Saves', 'Clicks', 'Conversions', 'Revenue', 'Engagements', 'Engagement rate %'],
      yes: 'Yes',
      no: 'No',
    },
  },

  /** Data & backups: copies, the archive of old items, storage; adding media as light copies. */
  data: {
    menu: 'Data & backups',
    title: 'Data & backups',
    sub: 'Copies of everything, the archive of old items, and what’s stored.',
    tabs: { backups: 'Backups', archive: 'Archive', storage: 'Storage' },
    bytes: (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`),
    backups: {
      auto: 'Kataru saves a copy of the whole workspace every night. The last 7 days, 4 Sundays and 10 made by hand are kept.',
      demo: 'The demo lives in this browser. Download a copy to keep it, or to take it to another browser or a Kataru server.',
      now: 'Back up now',
      made: 'Backup saved',
      list: 'Backups',
      kind: { daily: 'Nightly', manual: 'By hand', 'before-restore': 'Before a restore' } as Record<string, string>,
      download: 'Download',
      restore: 'Restore',
      restoreTitle: 'Restore this backup?',
      restoreText: 'Posts, conversations and everything else go back to how they were then; people and roles stay as they are now. A copy of the current state is saved first.',
      restored: 'Backup restored',
      onlyOwner: 'Only the owner can restore a backup.',
      fromFile: 'Restore from a file',
      badFile: 'That file isn’t a Kataru backup',
      cancel: 'Cancel',
      none: 'No backups yet: the first one is made tonight.',
      everything: 'Download everything',
      everythingHint: 'The live workspace and the archive, in one JSON file.',
      demoFile: 'Download a copy',
      csv: 'Spreadsheets (CSV)',
      csvItems: { posts: 'Posts', conversations: 'Conversations', ideas: 'Ideas', team: 'Team', deliverables: 'Creator deliverables' } as Record<string, string>,
      exported: 'Exported',
    },
    archive: {
      intro: (when: string) => `Published posts, closed conversations, mentions, activity and the like older than ${when} move here every night, so everyone’s app stays fast. Nothing is deleted: search it, or bring things back.`,
      off: 'Archiving is off: everything stays in the live workspace.',
      after: 'Archive items older than',
      options: { 0: 'Never', 180: '6 months', 365: '1 year', 730: '2 years' } as Record<number, string>,
      run: 'Archive now',
      ran: (n: number) => (n ? `${plural(n, 'item', 'items')} archived` : 'Nothing old enough to archive'),
      search: 'Search the archive',
      all: 'Everything',
      lists: { posts: 'Posts', conversations: 'Conversations', mentions: 'Mentions', audit: 'Activity', notices: 'Notifications', ideas: 'Ideas', creatorCampaigns: 'Creator campaigns', deliverables: 'Deliverables' } as Record<string, string>,
      empty: 'Nothing archived yet.',
      restore: 'Bring back',
      restored: 'Back in the workspace',
      more: 'Show more',
      count: (n: number) => plural(n, 'item', 'items'),
      demo: 'In the demo nothing is a year old yet. On a Kataru server old items move here every night.',
      saved: 'Archive setting saved',
    },
    storage: {
      workspace: 'Live workspace',
      workspaceHint: 'What every open app loads and keeps in step.',
      previews: 'Light copies of media',
      previewsHint: 'Photos at about 100 KB and video covers: all Kataru keeps of your media.',
      originals: 'Originals waiting to be published',
      originalsHint: 'Full files, kept only until their posts are out (two days after), or 30 days if never scheduled.',
      archive: 'Archive',
      archiveHint: 'Old items, out of the live workspace.',
      backups: 'Backups',
      backupsHint: 'Compressed copies of the workspace.',
      uploads: (n: number, saved: string) => `${plural(n, 'upload', 'uploads')} · ${saved} not stored thanks to light copies`,
      demoHint: 'In the demo, light copies are kept inside this browser’s data.',
    },
    upload: {
      button: 'Upload',
      label: 'Upload photos or videos',
      working: 'Making a light copy…',
      done: (kept: string, of: string) => `Kept a ${kept} copy of a ${of} file`,
      video: (kept: string, of: string) => `Kept the video’s cover (${kept}) instead of the ${of} video`,
      failed: 'Couldn’t add that file',
    },
  },

  /** Working together on posts: notes, versions, ideas, the client's sign-off, presence, key dates, series and evergreen posts. */
  collab: {
    list: (names: string[]) => (names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`),
    presence: {
      editing: (names: string, many: boolean) => `${names} ${many ? 'are' : 'is'} editing this too`,
      viewing: (names: string, many: boolean) => `${names} ${many ? 'are' : 'is'} here too`,
    },
    notes: {
      title: 'Notes',
      sub: 'Only the team sees these. @ to mention someone.',
      placeholder: 'Write a note… @ to mention someone',
      send: 'Add note',
      added: 'Note added',
      mentioned: (names: string) => `Note added · ${names} will be told`,
      resolve: 'Resolve',
      reopen: 'Reopen',
      remove: 'Delete',
      removed: 'Note deleted',
      empty: 'No notes yet. Ask a question, or leave a tip for whoever picks it up.',
      resolvedCount: (n: number) => `${plural(n, 'resolved note', 'resolved notes')}`,
      show: 'Show',
      hide: 'Hide',
      people: 'People to mention',
      count: (n: number) => plural(n, 'note', 'notes'),
    },
    versions: {
      title: 'Versions',
      empty: 'Earlier versions show here once the text, photos or networks change.',
      restore: 'Restore',
      restored: 'Earlier version restored. Save to keep it.',
      photos: (n: number) => plural(n, 'photo', 'photos'),
    },
    ideas: {
      tab: 'Ideas',
      suggest: 'Suggest an idea',
      title: 'Suggest an idea',
      sub: 'A post you’d like to see: the team writes it and, where the brand asks for it, sends it back to you to approve.',
      brand: 'Brand',
      name: 'Idea',
      namePlaceholder: 'e.g. Salt-season survival tips',
      text: 'What it’s about',
      textPlaceholder: 'What should the post say or show? Photos, people, offers?',
      wantedBy: 'Wanted by (optional)',
      link: 'Link (optional)',
      send: 'Send idea',
      cancel: 'Cancel',
      missing: 'Give it a name and say what it’s about.',
      sent: 'Idea sent to the team',
      wanted: (date: string) => `For ${date}`,
      status: { new: 'New', accepted: 'Accepted', declined: 'Declined', draft: 'Being written', team: 'With the team', client: 'Waiting for the client', changes: 'Changes asked', scheduled: 'Scheduled', published: 'Published', failed: 'Failed' } as Record<string, string>,
      create: 'Write the post',
      open: 'Open the post',
      decline: 'Decline',
      declineTitle: 'Decline this idea?',
      declineSub: (name: string) => `Tell ${name} why, so the next one lands.`,
      reason: 'Reason',
      declined: 'Idea declined',
      withdraw: 'Withdraw',
      withdrawn: 'Idea withdrawn',
      reply: (name: string) => `${name}:`,
      empty: { title: 'No ideas yet', text: 'Clients and the team can suggest posts here; managers turn them into content.' },
      fromIdea: (name: string, title: string) => `From ${name}’s idea: “${title}”`,
    },
    client: {
      stage: 'Client review',
      teamStage: 'Team review',
      waiting: (names: string) => `Waiting for ${names} (client)`,
      sent: (names: string) => `Sent to ${names} for approval`,
      approvedOn: 'Approved: now with the client',
      approved: 'Approved by the client',
      ruleTitle: 'Client sign-off',
      ruleText: 'Posts for these brands go to the brand’s client after the team, and only go out once the client approves.',
      noClient: 'No client on this brand yet',
      toggle: (brand: string) => `${brand}: the client signs off`,
      on: (brand: string) => `${brand}’s client now signs off its posts`,
      off: (brand: string) => `${brand} no longer waits for its client`,
      mustWait: 'This brand’s client has to approve it first',
    },
    dates: {
      show: 'Key dates',
      comingUp: 'Coming up',
      comingUpSub: 'Holidays, observances and your own dates, next 60 days',
      plan: 'Plan a post',
      add: 'Add a date',
      addTheme: 'New campaign or theme',
      none: 'Nothing in the next 60 days.',
      inDays: (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`),
      kinds: { holiday: 'Public holiday', regional: 'Local holiday', observance: 'Observance', retail: 'Shopping moment', sector: 'For your sector', own: 'Your date' } as Record<string, string>,
      dialog: { title: 'Add a date', name: 'Name', date: 'Date', yearly: 'Every year', brand: 'Brand', allBrands: 'Every brand', note: 'Note (optional)', save: 'Add date', cancel: 'Cancel', added: (name: string) => `${name} is on the calendar`, removed: 'Date removed', remove: (name: string) => `Remove ${name}` },
      theme: { title: 'New campaign or theme', name: 'Name', brand: 'Brand', start: 'Starts', end: 'Ends', save: 'Create', created: (name: string) => `${name} is on the calendar`, bad: 'Give it a name, and an end after its start.' },
      names: {
        newYear: 'New Year’s Day',
        valentines: 'Valentine’s Day',
        carnival: 'Carnival',
        womensDay: 'International Women’s Day',
        fathersDay: 'Father’s Day (Portugal)',
        happiness: 'International Day of Happiness',
        goodFriday: 'Good Friday',
        easter: 'Easter Sunday',
        earthDay: 'Earth Day',
        designDay: 'World Design Day',
        freedomDay: 'Freedom Day (25 de Abril)',
        labourDay: 'Labour Day',
        mothersDay: 'Mother’s Day (Portugal)',
        europeDay: 'Europe Day',
        teaDay: 'International Tea Day',
        corpusChristi: 'Corpus Christi',
        childrensDay: 'Children’s Day',
        environmentDay: 'World Environment Day',
        portugalDay: 'Portugal Day',
        santoAntonio: 'Santo António (Lisbon)',
        saoJoao: 'São João (Porto)',
        socialMediaDay: 'Social Media Day',
        chocolateDay: 'World Chocolate Day',
        selfCareDay: 'International Self-Care Day',
        assumption: 'Assumption Day',
        coffeeDay: 'International Coffee Day',
        republicDay: 'Republic Day',
        foodDay: 'World Food Day',
        halloween: 'Halloween',
        allSaints: 'All Saints’ Day',
        singlesDay: 'Singles’ Day (11.11)',
        blackFriday: 'Black Friday',
        cyberMonday: 'Cyber Monday',
        restorationDay: 'Restoration of Independence',
        immaculate: 'Immaculate Conception',
        christmasEve: 'Christmas Eve',
        christmas: 'Christmas Day',
        newYearsEve: 'New Year’s Eve',
      } as Record<string, string>,
    },
    repeat: {
      title: 'Repeat',
      none: 'Doesn’t repeat',
      every: { week: 'Every week', '2weeks': 'Every 2 weeks', month: 'Every month' } as Record<string, string>,
      how: 'How often',
      times: 'Times',
      variations: 'Variations',
      variationsHint: 'Each time goes out with the next text, then they start over.',
      addVariation: 'Add a variation',
      variation: (n: number) => `Variation ${n}`,
      remove: (n: number) => `Remove variation ${n}`,
      dates: 'Goes out',
      more: (n: number) => `+${n} more`,
      series: (k: number, n: number) => `Part ${k} of ${n} of a series`,
      stop: 'Stop the series after this one',
      stopped: (n: number) => `${plural(n, 'later post', 'later posts')} removed`,
      scheduled: (n: number) => `${n} posts scheduled`,
      sent: (n: number) => `${n} posts sent for approval`,
      saved: (n: number) => `${n} drafts saved`,
    },
    evergreen: {
      mark: 'Evergreen',
      marked: 'Marked evergreen: find it under Evergreen on the calendar',
      unmarked: 'No longer evergreen',
      recycle: 'Post again',
      title: 'Post again',
      sub: 'A new post from this one, with fresh text if you like.',
      text: 'Text',
      original: 'Original',
      variation: (n: number) => `Variation ${n}`,
      keep: 'Keep this text as a variation',
      when: 'When',
      schedule: 'Schedule',
      send: 'Send for approval',
      cancel: 'Cancel',
      done: (when: string) => `Scheduled again for ${when}`,
      sentDone: 'Sent for approval',
      card: 'Evergreen',
      cardSub: 'Published posts worth posting again',
      empty: 'Mark a published post as evergreen (open it from the calendar) to recycle it from here.',
      last: (ago: string) => `Last out ${ago}`,
    },
  },

  /** Signing in to a Kataru server: setup, sign-in, two-step codes, links, account and team (server mode). */
  auth: {
    loading: 'Opening Kataru…',
    unreachable: { title: 'Can’t reach the Kataru server', text: 'Check your connection, or ask whoever runs Kataru whether the server is up.', retry: 'Try again' },
    foot: (company: string | null) => (company ? `${company} · Kataru` : 'Kataru'),
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    password: {
      short: 'Use at least 10 characters.',
      long: 'That’s too long — 200 characters at most.',
      weak: 'Too easy to guess. Try a few unrelated words.',
      hint: 'At least 10 characters. A few unrelated words work well.',
    },
    slow: 'Too many attempts. Wait a few minutes and try again.',
    network: 'Can’t reach the server. Check your connection.',
    setup: {
      title: 'Set up Kataru',
      text: 'One workspace for your company and its brands. You’ll be its owner and can invite the team next.',
      code: 'Setup code',
      codeHint: 'Shown in the server log when Kataru first started (or the KATARU_SETUP_CODE you set).',
      company: 'Company',
      companyPlaceholder: 'e.g. Lumen Group',
      start: 'Start with',
      empty: 'Your brands',
      emptyHint: 'An empty workspace with the brands below.',
      sample: 'Sample data',
      sampleHint: 'The demo’s brands, posts and inbox, moved to today, to explore first.',
      brands: 'Brands',
      brandsHint: 'One brand is fine; you can add more later.',
      brandPlaceholder: (n: number): string => (n === 0 ? 'e.g. Lumen Café' : 'Another brand'),
      addBrand: 'Add a brand',
      removeBrand: (name: string) => `Remove ${name || 'this brand'}`,
      currency: 'Currency',
      you: 'You (the owner)',
      name: 'Your name',
      email: 'Work email',
      submit: 'Create the workspace',
      errors: {
        code: 'That setup code isn’t right.',
        exists: 'Kataru is already set up. Sign in instead.',
        missing: 'Fill in the company, at least one brand, your name and a valid email.',
      },
    },
    signIn: {
      title: 'Sign in',
      text: (company: string | null) => (company ? `Sign in to ${company}’s workspace.` : 'Sign in to your workspace.'),
      email: 'Work email',
      password: 'Password',
      submit: 'Sign in',
      forgot: 'Forgot your password?',
      or: 'or',
      sso: (name: string) => `Continue with ${name}`,
      errors: {
        empty: 'Enter your email and password.',
        invalid: 'Wrong email or password.',
        suspended: 'This account is suspended. Ask an admin to restore it.',
        ended: 'Your session ended. Sign in again.',
      },
      ssoErrors: {
        expired: 'That sign-in took too long. Try again.',
        denied: 'Sign-in was cancelled.',
        unknown: 'No one on this workspace signs in with that account. Ask an admin to invite you.',
        email: 'Your sign-in provider didn’t share a verified email address.',
        suspended: 'This account is suspended. Ask an admin to restore it.',
        setup: 'Kataru isn’t set up yet.',
        failed: 'Single sign-on didn’t work. Try again, or use your password.',
      } as Record<string, string>,
    },
    mfa: {
      title: 'Two-step verification',
      text: 'Enter the 6-digit code from your authenticator app.',
      code: 'Code',
      submit: 'Verify',
      useRecovery: 'Use a recovery code instead',
      useApp: 'Use the authenticator app instead',
      recovery: 'Recovery code',
      recoveryText: 'Enter one of the recovery codes you saved when you turned this on. Each works once.',
      back: 'Back to sign in',
      wrong: 'That code isn’t right. Try the newest one.',
      recoveryLeft: (n: number) => `Signed in with a recovery code: ${plural(n, 'code', 'codes')} left. Make new ones in Account & security.`,
    },
    forgot: {
      title: 'Reset your password',
      text: 'We’ll email you a link to choose a new one.',
      submit: 'Email me a link',
      sent: (email: string) => `If ${email} has an account here, a link is on its way. It works for 30 minutes.`,
      noMail: 'This server can’t send email yet. Ask an admin for a reset link (Team & access).',
      invalid: 'Enter the email you sign in with.',
      back: 'Back to sign in',
    },
    reset: {
      title: 'Choose a new password',
      text: (email: string) => `For ${email}. Every other device will be signed out.`,
      password: 'New password',
      submit: 'Save and sign in',
      expired: 'This link has expired or was already used.',
      again: 'Ask for a new link',
    },
    invite: {
      title: (company: string) => `Join ${company}`,
      text: (role: string) => `You’re invited as ${role}. Choose a password to get in.`,
      name: 'Your name',
      email: 'Email',
      password: 'Password',
      submit: 'Join the workspace',
      expired: 'This invitation has expired or was already used. Ask whoever invited you to send it again.',
      or: 'or join with',
    },
    enroll: {
      title: 'Turn on two-step verification',
      text: (company: string) => `${company} asks everyone to confirm sign-ins with a code from an authenticator app.`,
      signOut: 'Sign out',
    },
    totp: {
      scan: 'Scan this with your authenticator app (Google Authenticator, 1Password, Authy…), or type the key.',
      key: 'Setup key',
      qr: 'QR code for your authenticator app',
      code: 'Code from the app',
      confirm: 'Turn on',
      codesTitle: 'Save your recovery codes',
      codesText: 'If you lose your phone, each of these gets you in once. They won’t be shown again.',
      copy: 'Copy',
      copied: 'Recovery codes copied',
      download: 'Download',
      file: 'kataru-recovery-codes.txt',
      done: 'I’ve saved them',
    },
    account: {
      menu: 'Account & security',
      title: 'Account & security',
      profile: 'Profile',
      name: 'Name',
      jobTitle: 'Job title',
      save: 'Save',
      saved: 'Profile saved',
      password: 'Password',
      current: 'Current password',
      next: 'New password',
      change: 'Change password',
      changed: 'Password changed. Your other devices were signed out.',
      noPassword: 'You sign in with single sign-on. Set a password to sign in without it too.',
      setPassword: 'Set a password',
      mfa: 'Two-step verification',
      on: 'On',
      off: 'Off',
      onText: (n: number) => `Sign-ins ask for a code from your authenticator app. ${plural(n, 'recovery code', 'recovery codes')} left.`,
      offText: 'Add a code from an authenticator app to every sign-in with your password.',
      required: 'Required for everyone',
      turnOn: 'Turn on',
      turnOff: 'Turn off',
      turnedOn: 'Two-step verification is on',
      turnedOff: 'Two-step verification is off',
      newCodes: 'New recovery codes',
      confirmCode: 'Enter a code from your app, or a recovery code, to confirm.',
      sessions: 'Signed-in devices',
      thisDevice: 'This device',
      seen: (ago: string) => `Active ${ago}`,
      via: (method: string): string => (method.startsWith('sso:') ? 'single sign-on' : method === 'invite' ? 'invitation' : method === 'reset' ? 'password reset' : 'password'),
      device: (agent: string | null) => browserName(agent),
      signOut: 'Sign out',
      signOutOthers: 'Sign out everywhere else',
      signedOutOthers: 'Signed out of every other device',
      signedOutOne: 'That device is signed out',
      sso: 'Single sign-on',
      linked: 'Linked',
      link: 'Link',
      unlink: 'Unlink',
      linkedDone: 'Sign-in linked',
      taken: 'That account is already linked to someone else.',
      unlinked: (name: string) => `${name} unlinked`,
      errors: { current: 'Your current password isn’t right.', code: 'That code isn’t right.' },
    },
    team: {
      menu: 'Team & access',
      title: 'Team & access',
      sub: (company: string) => `Who signs in to ${company}, with which role and brands.`,
      tabs: { people: 'People', brands: 'Brands', security: 'Sign-in' },
      invite: 'Invite',
      inviteTitle: 'Invite a teammate',
      inviteSub: 'They get an email with a link to choose a password.',
      name: 'Name',
      email: 'Work email',
      role: 'Role',
      brands: 'Brands',
      allBrands: 'Every brand',
      send: 'Send invitation',
      sentTitle: (name: string) => `${name} is invited`,
      emailed: (email: string) => `We emailed ${email} a link. You can also share it yourself:`,
      notEmailed: 'Email isn’t set up on this server, so send them this link yourself:',
      link: 'Invitation link',
      validFor: 'It works for 7 days, once.',
      copy: 'Copy link',
      copied: 'Link copied',
      done: 'Done',
      status: { active: 'Active', invited: 'Invited', suspended: 'Suspended' },
      you: 'You',
      mfaOn: 'Two-step on',
      seen: (ago: string) => `Active ${ago}`,
      never: 'Hasn’t signed in yet',
      options: (name: string) => `Options for ${name}`,
      changeRole: 'Role',
      editBrands: 'Brands…',
      brandsTitle: (name: string) => `${name}’s brands`,
      brandsSave: 'Save',
      suspend: 'Suspend',
      reactivate: 'Reactivate',
      resetLink: 'Copy a password reset link',
      mfaOff: 'Turn off two-step verification',
      resend: 'Resend invitation',
      copyInvite: 'Copy invitation link',
      withdraw: 'Withdraw invitation',
      confirmSuspend: (name: string) => `Suspend ${name}?`,
      confirmSuspendText: 'They’re signed out everywhere and can’t sign in until reactivated. Their posts and history stay.',
      confirmWithdraw: (name: string) => `Withdraw ${name}’s invitation?`,
      confirmWithdrawText: 'The link stops working and they’re taken off the team.',
      confirmMfa: (name: string) => `Turn off two-step verification for ${name}?`,
      confirmMfaText: 'Do this only when they’ve lost their phone and recovery codes. They’re signed out and can turn it on again.',
      cancel: 'Cancel',
      toast: {
        role: (name: string, role: string) => `${name} is now ${role}`,
        brands: (name: string) => `${name}’s brands updated`,
        suspended: (name: string) => `${name} is suspended and signed out`,
        reactivated: (name: string) => `${name} can sign in again`,
        resetLink: 'Reset link copied. It works once, for 30 minutes.',
        mfaOff: (name: string) => `Two-step verification is off for ${name}`,
        resent: (name: string) => `Invitation sent to ${name} again`,
        withdrawn: (name: string) => `${name}’s invitation withdrawn`,
      },
      brandsTab: {
        add: 'Add a brand',
        name: 'Brand name',
        industry: 'What it is (optional)',
        placeholder: 'e.g. Coffee roasters · Porto',
        save: 'Save',
        added: (name: string) => `${name} added`,
        saved: 'Brand saved',
        edit: (name: string) => `Edit ${name}`,
        cant: 'Your role can’t change brands',
      },
      security: {
        requireMfa: 'Require two-step verification',
        requireMfaHint: 'Everyone who signs in with a password must use an authenticator app. Those without one are asked to turn it on next time. Single sign-on leaves this to your provider.',
        requireOn: 'Two-step verification is now required',
        requireOff: 'Two-step verification is optional again',
        sso: 'Single sign-on',
        ssoNone: 'Not set up. Add Google, Microsoft or any OpenID Connect provider in the server settings (docs/ACCOUNTS.md).',
        ssoOn: (names: string) => `${names}: teammates with an account sign in with one click.`,
        mail: 'Email',
        mailOn: 'Invitations and reset links are emailed.',
        mailOff: 'Not set up: invitation and reset links show here, to copy and send yourself.',
      },
      errors: { taken: 'Someone on the team already uses that email.', invalid: 'Enter a name and a valid email.', brands: 'Pick at least one brand.' },
    },
    sync: {
      restored: (n: number) => (n === 1 ? 'Sending 1 change saved while you were offline' : `Sending ${n} changes saved while you were offline`),
      offline: 'Offline. Your changes will be saved when the connection is back.',
      back: 'Back online, changes saved',
      refused: (why: string) => `Not saved: ${why}`,
      refusedRole: 'Not saved: your role can’t do that',
      refusedBrand: 'Not saved: that belongs to a brand you don’t work on',
      leave: 'Some changes are still being saved.',
    },
    signedOut: 'Signed out',
  },

  /** Live posts' numbers, read from the post's link (server/stats, docs/STATS.md). */
  stats: {
    title: 'Numbers',
    link: 'Link to the live post',
    addLink: 'Add link',
    editLink: 'Change link',
    saveLink: 'Save',
    linkSaved: 'Link saved: numbers will be read from it',
    badLink: "That isn't a link to a post on Instagram, Facebook, Threads, TikTok, YouTube, LinkedIn, X or Pinterest",
    refresh: 'Refresh now',
    refreshed: 'Numbers updated',
    logByHand: 'Log by hand',
    manualTitle: 'Log the numbers',
    manualSub: "From the network's insights. Leave blank what you don't have.",
    logged: 'Numbers logged',
    save: 'Save',
    cancel: 'Cancel',
    metric: { views: 'Views', reach: 'Reach', likes: 'Likes', comments: 'Comments', shares: 'Shares', saves: 'Saves' },
    source: { own: "from the brand's account", public: 'public numbers', manual: 'logged by hand' },
    updated: (when: string, source: string) => `Updated ${when} · ${source}`,
    schedule: 'Read every hour for the first two days, then daily until it is 30 days old.',
    none: 'No numbers yet.',
    needsServer: 'Numbers are read from the link on the Kataru server; here you can log them by hand.',
    trend: 'Total views, day by day',
    error: {
      link: "That link isn't a post Kataru recognises.",
      unsupported: (network: string) => `Kataru can't read ${network} numbers from a link: log them by hand.`,
      notOwn: "It isn't on one of the brand's connected accounts, and the network shows no public numbers for it.",
      notFound: "The post wasn't found: deleted, private, or not among the account's recent posts.",
      auth: 'The connection has expired or may not read numbers: reconnect it on Channels.',
      failed: "The network didn't answer. Kataru tries again later.",
      noKey: 'YouTube numbers need a YOUTUBE_API_KEY on the server.',
    },
    fromLink: 'Refresh numbers from the link',
    readAgo: (when: string) => `Read from the link ${when}`,
  },

  /** Planner mode: no network connected, posts go out by hand (data/planner.ts). */
  planner: {
    menu: 'Working mode',
    title: 'Working mode',
    sub: 'How Kataru works with the social networks, for the whole company.',
    plannerName: 'Planner only',
    plannerSub: 'No social network is connected and nothing is posted automatically. The team plans and writes, the client approves, and someone posts by hand and marks the post as published.',
    connectedName: 'Connected to the networks',
    connectedSub: "Kataru connects to the brands' accounts to publish on schedule, answer messages and read the numbers (each network needs an approved developer app).",
    locked: "Set on the server (KATARU_MODE=planner): it can't be changed here.",
    switched: (planner: boolean): string => (planner ? 'Kataru now only plans' : 'Kataru now connects to the networks'),
    save: 'Save',
    cancel: 'Cancel',
    badge: 'Planner',
    direct: 'Scheduled straight away · posted by hand',
    markPublished: 'Mark as published',
    markTitle: 'Mark as published',
    markSub: 'Once you have posted it on the network yourself. The link is optional, but helps everyone, the client included, find it.',
    link: 'Link to the live post (optional)',
    badLink: "That doesn't look like a link",
    marked: 'Marked as published',
    viewLive: 'Open the live post',
    byHand: "Kataru won't post this: post it by hand at the time, then mark it as published.",
    copyText: 'Copy text',
    copied: 'Text copied',
    toPost: 'To post',
    toPostSub: 'Approved posts due in the next 24 hours, and any that are late.',
    nothingToPost: 'Nothing to post in the next 24 hours.',
    late: 'Late',
    toPostStat: 'To post today',
    waitingStat: 'Awaiting approval',
    ideasStat: 'New ideas',
    profiles: {
      followers: 'Followers today',
      followersTitle: (profile: string) => `Followers · ${profile}`,
      followersSub: "Today's count from the network. One a day draws the growth charts; Kataru reads it by itself where the account is connected.",
      followersLine: (count: string, when: string) => `${count} followers, ${when}`,
      logFollowers: (profile: string) => `Log followers of ${profile}`,
      followersLogged: 'Followers logged',
      needFollowers: 'Write the number of followers',
      title: 'Profiles',
      sub: "The brands' accounts on each network, for reference: in planner mode nothing is connected.",
      add: 'Add profile',
      addTitle: 'Add a profile',
      brand: 'Brand',
      network: 'Network',
      handle: 'Handle or page name',
      url: 'Link to the profile (optional)',
      none: 'No profiles yet',
      noneSub: 'Add the networks each brand posts on: they become the choices when writing a post.',
      remove: (name: string) => `Remove ${name}`,
      removed: 'Profile removed',
      added: 'Profile added',
      open: 'Open the profile',
      needHandle: 'Write the handle or page name',
      exists: 'This brand already has that network',
    },
  },

  /** Signing a channel back in (overview "Reconnect", channels page). */
  authorise: {
    title: (network: string) => `Authorise on ${network}`,
    sub: (handle: string) => `Signed in as ${handle}. Kataru is asking to:`,
    scopes: (brand: string) => ['Publish posts and stories', 'Read comments and messages', `Reply as ${brand}`, 'Read page insights'],
    allow: 'Allow access',
    cancel: 'Cancel',
    connected: (brand: string, network: string) => `${brand} · ${network} connected`,
  },
}

export type Messages = typeof en
