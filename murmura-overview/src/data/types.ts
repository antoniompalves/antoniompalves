/**
 * Data model for the Kataru workspace. Shapes were derived from what the
 * reference UI renders (DOM text, data-* attributes, chart paths), normalised
 * into entities so every widget on #/overview can be computed from them.
 */

import type { AccountRange, NetworkSeries, Range } from './analyticsData.ts'

export type ISODate = string

export type NetworkId =
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'threads'
  | 'pinterest'
  | 'youtube'
  | 'x'
  | 'linkedin'

/**
 * Where an inbox conversation comes from: a social network, WhatsApp Business,
 * Messenger (a Facebook Page's chats) or Google reviews (Business Profile).
 */
export type InboxSource = NetworkId | 'whatsapp' | 'messenger' | 'google'

/** Semantic colour roles used for badges, chips, brand marks and meters. */
export type Tone = 'butter' | 'pine' | 'coral' | 'sea' | 'lilac' | 'ink' | 'plain'

/** The seven roles every workspace starts with; teams can add their own (named) roles too. */
export type SystemRole = 'owner' | 'admin' | 'manager' | 'editor' | 'community' | 'analyst' | 'client'

/** What a role lets people do (the Team page's permission matrix). */
export type Permission =
  | 'post.create'
  | 'post.publish'
  | 'post.approve'
  | 'post.delete'
  | 'calendar.edit'
  | 'inbox.reply'
  | 'inbox.assign'
  | 'analytics.view'
  | 'analytics.export'
  | 'listening.manage'
  | 'library.manage'
  | 'creators.manage'
  | 'channels.manage'
  | 'team.manage'
  | 'billing.manage'
  | 'settings.manage'

export interface RoleDef {
  /** A SystemRole, or a generated id for a role the team added. */
  id: string
  /** Only for added roles; system roles are named by the catalogues. */
  name?: string
  description?: string
  perms: Permission[]
  tone: Tone
  system: boolean
}

export interface CarouselSlide {
  /** What goes on the slide. */
  text: string
  /** Its own description, when the carousel has one per slide. */
  caption?: string
}

export interface Carousel {
  slides: CarouselSlide[]
  perSlide?: boolean
}

export interface Brand {
  id: string
  name: string
  initials: string
  tone: Tone
  /** Account handle used in post previews, e.g. "emberandoak". */
  handle: string
  /** "Coffee roasters · Portland" (workspace content, not translated). */
  industry: string
  /** Photo seed for the brand's cover on the channels page. */
  cover: string
  /** Posts need the brand's client to sign them off (after the team) before they go out. */
  clientApproval?: boolean
  /** The brand's own colours (hex): the app takes them on while this brand is picked in the top bar. */
  palette?: BrandPalette
  /** Posts a week per network the team aims for (planner goal). */
  postingGoal?: Partial<Record<NetworkId, number>>
  /** When the team usually publishes, in whole hours of the workspace clock (from and to, both included): suggested times stay inside it. */
  postingHours?: { from: number; to: number }
}

export interface BrandPalette {
  /** Buttons, the brand mark, the strongest touches. */
  primary: string
  /** Background glow. */
  secondary: string
  /** Background glow, second tint. */
  accent: string
}

export type SessionKind = 'shoot' | 'edit' | 'write' | 'plan' | 'other'

/** A block of time set aside to make content (shoot, edit, write…), on the timetable. */
export interface WorkSession {
  id: string
  /** null: not tied to one brand. */
  brandId: string | null
  kind: SessionKind
  title: string
  /** ISO start and end. */
  start: string
  end: string
  done?: boolean
  /** The post this session works on, if any. */
  postId?: string
  by: string
}

/** A dated marketing push for one brand, drawn as a ribbon across the calendar. */
/** A content pillar: one of the themes a brand's posts rotate through (Educate, Behind the scenes…). */
export interface Pillar {
  id: string
  /** null: shared by every brand. */
  brandId: string | null
  name: string
  tone: Tone
}

export interface Campaign {
  id: string
  brandId: string
  name: string
  /** Inclusive day range, YYYY-MM-DD. */
  start: string
  end: string
  /** What it should achieve ("Sell 300 cookie boxes"), who for, and the brief for the team. */
  goal?: string
  audience?: string
  brief?: string
}

export interface TeamMember {
  id: string
  name: string
  /** RoleDef id. */
  role: string
  /** Missing for people without a photo (and invites): tinted initials instead. */
  avatar?: string
  /** Job title shown when they're assigned a conversation. */
  title?: string
  /** Brands they work on; only these teammates are offered when assigning a conversation. */
  brands: string[] | 'all'
  /** Where scheduled reports are sent. */
  email: string
  status: 'active' | 'invited' | 'suspended'
  /** Two-factor sign-in turned on. */
  mfa: boolean
  joinedAt: ISODate
  /** Missing until they first sign in. */
  lastActiveAt?: ISODate
}

export type ChannelStatus = 'connected' | 'expiring' | 'disconnected'

/** One connected social account: a brand on a network. */
export interface Channel {
  id: string
  brandId: string
  network: NetworkId
  /** Handle or page name as the network shows it, e.g. "@emberandoak" or "Ember & Oak". */
  handle: string
  followers: number
  status: ChannelStatus
  /** When the access token lapses; for a disconnected channel, when it stopped. */
  tokenExpiresAt: ISODate
  connectedById: string
  connectedAt: ISODate
  lastSyncAt: ISODate
  /** Posting paused: the channel stays connected, scheduled posts wait. */
  paused?: boolean
  /** Planner mode: a profile added by hand (no connection), with its address. */
  manual?: boolean
  url?: string
  /** When `followers` was last read or logged, and how (server/stats/channels.ts). */
  followersAt?: ISODate
  followersSource?: 'own' | 'public' | 'manual'
}

/**
 * A website a brand owns, measured with Google Analytics 4. Like social
 * accounts, a brand can have none, one or several.
 */
export interface Website {
  id: string
  brandId: string
  /** Hostname shown in the UI, e.g. "emberandoak.com". */
  domain: string
  /** GA4 property ID (digits only). With one, "Connect Google Analytics" reads the site's real data. */
  propertyId?: string
  /** Sites from the mock come with generated demo traffic; sites people add only ever show live data. */
  demo?: boolean
}

export type PostStatus =
  | 'draft'
  | 'awaiting_approval'
  | 'changes_requested'
  | 'scheduled'
  | 'published'
  | 'failed'

/** Lifetime totals of a published post across its networks. Engagements = likes + comments + shares + saves. */
/** 'total': the count at the end of the month (followers); 'sum': the month's total (plays, visits, orders); 'average': a monthly average (ticket). */
export type MetricKind = 'total' | 'sum' | 'average'

/** A metric a brand follows month by month (data/metrics.ts). */
export interface MetricDef {
  id: string
  brandId: string
  /** A catalog key ("instagram.followers"), or "custom". */
  key: string
  /** The name of a custom metric (catalog metrics are named by the app). */
  name?: string
  kind: MetricKind
  money?: boolean
  order: number
}

/** A metric's value for one month ("YYYY-MM"). */
export interface MetricValue {
  /** `${defId}|${month}` */
  id: string
  brandId: string
  defId: string
  month: string
  value: number
  /** Typed in, pasted from a spreadsheet, or filled by the server from what it recorded. */
  source: 'manual' | 'import' | 'auto'
  /** Worked out from other metrics, not stored (data/metrics.ts valueMap). */
  derived?: boolean
}

/** Why a link's numbers couldn't be read. */
export type StatsError =
  /** The link isn't a post Kataru recognises. */
  | 'link'
  /** Kataru can't read this network's numbers (LinkedIn, X, Pinterest): log them by hand. */
  | 'unsupported'
  /** Not one of the brand's connected accounts, and the network shows no public numbers for it. */
  | 'notOwn'
  /** The post wasn't found (deleted, private, or too old for the account's recent posts). */
  | 'notFound'
  /** The connection has expired or lacks the insights permission. */
  | 'auth'
  /** The network refused or failed for now; tried again later. */
  | 'failed'
  /** YouTube needs YOUTUBE_API_KEY on the server. */
  | 'noKey'

/**
 * A live post's numbers, read from its link (or logged by hand). Missing
 * values are unknown, not zero: each network reports a different set.
 */
export interface LiveStats {
  at: ISODate
  /** 'own': the brand's connected account (full insights); 'public': numbers anyone can see; 'manual': typed in. */
  source: 'own' | 'public' | 'manual'
  views?: number
  reach?: number
  likes?: number
  comments?: number
  shares?: number
  saves?: number
  /** Instagram, read through Meta: follows from the post, profile visits and bio link taps it brought (feed posts and stories). */
  follows?: number
  profileVisits?: number
  linkClicks?: number
  /** Reels: average seconds watched, and the share of plays skipped in the first 3 seconds (percent). */
  avgWatch?: number
  skipRate?: number
  /** The last read failed (the numbers above are from the read before). */
  error?: StatsError
  /** The network's id for the post, once found, so later reads go straight to it. */
  remoteId?: string
}

export interface PostMetrics {
  impressions: number
  reach: number
  likes: number
  comments: number
  shares: number
  saves: number
  /** Link clicks. */
  clicks: number
  views: number
}

/** One step of a post's sign-off: sent for approval, approved, or sent back with a note. */
export interface Review {
  /** Team member id. */
  by: string
  at: ISODate
  /** 'comment' is a note without a decision, e.g. withdrawing a post to keep editing it. */
  decision: 'submitted' | 'approved' | 'changes' | 'comment'
  note?: string
}

/** What a library item is: a photo, a video or a PDF document. */
export type MediaKind = 'image' | 'video' | 'document'

/**
 * How a post goes out on one network (formats.ts lists which network takes
 * which): a feed post (a carousel with several items), a Reel, a Story, a
 * LinkedIn document, a YouTube video or Short, a TikTok video or photo post.
 */
export type PostFormat = 'post' | 'reel' | 'story' | 'document' | 'video' | 'short' | 'photos'

export interface Post {
  id: string
  brandId: string
  authorId: string
  text: string
  /** Library seeds in order (see assets.ts), up to 20; posts without media render their brand mark. */
  media: string[]
  networks: NetworkId[]
  status: PostStatus
  /** Publish time; for drafts, the time they are pencilled in for. */
  scheduledAt: ISODate
  /** When it was started. */
  createdAt: ISODate
  reviews: Review[]
  campaignId?: string
  /** Instagram only: posted as the first comment, right after the post. */
  firstComment?: string
  link?: string
  /** Its content pillar. */
  pillarId?: string
  /** The kind of content, as the team plans it ("Reels", "Podcast", "Frase"…): the weekly plan's "post type". */
  contentType?: string
  /** To be boosted with ads once it's out. */
  promote?: boolean
  /** The brief for whoever makes it ("image with the title…"), separate from the copy. */
  brief?: string
  /** The words that go on the image itself: its title, or one paragraph per carousel slide. Not part of the caption, so not counted against it. */
  imageText?: string
  /** A carousel planned slide by slide: what goes on each slide and, when `perSlide`, a description for each (else the post's text is the one description). */
  carousel?: Carousel
  /** Where the post went live: given when marking it published by hand, or added afterwards. Its numbers are read from it. */
  publishedUrl?: string
  /** The numbers read from `publishedUrl`. */
  liveStats?: LiveStats
  metrics?: PostMetrics
  /** Why publishing failed; the UI words it per language. */
  failure?: { network: NetworkId; code: 'disconnected' }
  /** The format on each network, where it isn't the network's usual one. */
  formats?: Partial<Record<NetworkId, PostFormat>>
  /** Text written for one network instead of the main text. */
  versions?: Partial<Record<NetworkId, string>>
  /** YouTube video titles, LinkedIn document titles, Pinterest pin titles. */
  titles?: Partial<Record<NetworkId, string>>
  /** Alt text for screen readers, per photo seed. */
  alt?: Record<string, string>
  /** The team's notes on the post, with @mentions (never published). */
  comments?: PostComment[]
  /** Earlier versions, newest last: saved whenever the text, media or networks change. */
  history?: PostVersion[]
  /** Whose sign-off it waits for: the team, then the brand's client (brands with client approval). */
  stage?: 'team' | 'client'
  /** The idea it was made from. */
  ideaId?: string
  /** Recurring posts: the series (the first post's id), and which occurrence this is (0 = first). */
  seriesId?: string
  occurrence?: number
  /** How the series repeats, on its first post. */
  repeat?: RepeatRule
  /** Copied from this published post (evergreen recycling). */
  recycledFrom?: string
  /** Made from this post in another network or format (repurposing). */
  repurposedFrom?: string
  /** Evergreen: worth posting again; alternative texts to rotate through. */
  evergreen?: { variations: string[]; lastAt?: ISODate }
}

export interface PostComment {
  id: string
  by: string
  at: ISODate
  text: string
  /** Team member ids mentioned with @. */
  mentions: string[]
  resolved?: boolean
}

export interface PostVersion {
  by: string
  at: ISODate
  text: string
  media: string[]
  networks: NetworkId[]
}

export interface RepeatRule {
  every: 'week' | '2weeks' | 'month'
  /** How many times in all, the first included. */
  count: number
  /** Alternative texts, rotated with the main text. */
  variations: string[]
}

/** A suggestion for a post (from a client or anyone on the team) that a manager turns into content. */
export interface Idea {
  id: string
  brandId: string
  by: string
  at: ISODate
  title: string
  text: string
  /** YYYY-MM-DD it should go out by. */
  wantedBy?: string
  link?: string
  status: 'new' | 'accepted' | 'declined'
  /** Why it was declined, or a note back. */
  reply?: string
  /** The post made from it. */
  postId?: string
  /** Its content pillar, the format it suits ("Reels", "Carousel"…) and free tags ("quick win"). */
  pillarId?: string
  format?: string
  tags?: string[]
}

/** A date for the editorial calendar that the team added (the built-in ones are in observances.ts). */
export interface KeyDate {
  id: string
  /** YYYY-MM-DD; with `yearly`, only the month and day count. */
  date: string
  yearly: boolean
  name: string
  /** null: every brand. */
  brandId: string | null
  note?: string
}

export interface DailyPoint {
  date: ISODate
  value: number
}

export type Sentiment = 'positive' | 'neutral' | 'negative'

/** What kind of inbound item opened the conversation. */
export type ConversationKind = 'comment' | 'message' | 'mention' | 'review'

export interface Message {
  id: string
  from: 'them' | 'us'
  /** Internal note: shown to the team only, never sent to the contact. */
  note?: boolean
  /** Teammate who wrote it (replies and notes). */
  authorId?: string
  text: string
  at: ISODate
  /** Photo seed attached to the message (see assets.ts). */
  image?: string
  /** Replies only: whether the contact has seen it. */
  read?: boolean
  /** WhatsApp: sent from this approved template (its name). */
  template?: string
  /** Messenger and Instagram: sent after 24 hours with the "human agent" tag. */
  humanAgent?: boolean
}

export interface Contact {
  name: string
  handle: string
  /** Missing for contacts without a photo: the UI falls back to tinted initials. */
  avatar?: string
  followers: number
  /** WhatsApp contacts: their number. */
  phone?: string
}

export interface Conversation {
  id: string
  brandId: string
  network: InboxSource
  kind: ConversationKind
  /** Google reviews: stars, 1–5. */
  rating?: number
  contact: Contact
  /** Post a comment was left on (comments only). */
  postId?: string
  messages: Message[]
  sentiment: Sentiment
  unread: boolean
  /** Who has read it since the last message came in (unread for everyone else). */
  seenBy?: string[]
  priority: boolean
  status: 'open' | 'done'
  assigneeId?: string
  tags: string[]
}

/** A picture in a brand's media library, offered by the composer's "Photo from the library". */
export interface MediaAsset {
  seed: string
  brandId: string
  title: string
  /** Photos when missing. */
  kind?: MediaKind
  /** Videos: length in seconds. */
  duration?: number
  /** Documents: number of pages. */
  pages?: number
  tags: string[]
  starred?: boolean
  /** Uploaded onto a post and not marked to keep: off the library, let go a while after the post is out (postMedia.ts). */
  postOnly?: boolean
  width: number
  height: number
  addedAt: ISODate
  /** Team member id. */
  addedBy: string
  /** Uploads: the light copy Kataru keeps (bytes), the file it came from, and that file while it's kept for publishing. */
  bytes?: number
  originalBytes?: number
  original?: string
}

/** A WhatsApp Business number or a Google Business Profile location feeding a brand's inbox (Messenger comes with the Facebook Page). */
export interface InboxAccount {
  id: string
  brandId: string
  source: 'whatsapp' | 'google'
  /** "+1 503 555 0100", or the location: "Ember & Oak Café · SE Division St, Portland". */
  label: string
  connectedById: string
  connectedAt: ISODate
}

/** A WhatsApp message template approved by Meta: the only thing that can be sent once the 24-hour window has closed. */
export interface WhatsAppTemplate {
  id: string
  /** As registered with Meta, e.g. "order_update". */
  name: string
  category: 'utility' | 'marketing'
  /** With {{1}}, {{2}}… for the parts filled in when sending. */
  body: string
}

/** A caption to start from; `{product}`-style slots are filled in by hand. */
export interface Template {
  id: string
  /** Null: every brand can use it. */
  brandId: string | null
  name: string
  text: string
}

/** Hashtags a brand always uses, added in one tap. */
export interface HashtagSet {
  id: string
  brandId: string
  name: string
  tags: string[]
}

/**
 * Who needs a second pair of eyes: nobody ('off'), people whose role lacks
 * "Publish without approval" ('perm'), or everyone but owners and admins ('all').
 */
export type ApprovalRule = 'off' | 'perm' | 'all'

/** Planner mode: the Instagram and Facebook accounts the server reads numbers from (a read-only Meta sign-in). Set by the server. */
export interface MetaRead {
  label: string
  at: string
  accounts: { network: 'instagram' | 'facebook'; name: string; handle?: string; id?: string; connectionId: string }[]
  /** What Meta refused in the latest reads (a missing permission, a retired metric…). */
  issues?: string[]
  checkedAt?: string
  /** A read in progress, and what the last one brought: months read, metrics added to the brands' lists. */
  reading?: boolean
  months?: number
  metrics?: number
}

/** Planner mode: Google Analytics 4 read by the server with a service account (server/stats/ga4.ts). */
export interface WebRead {
  /** The service account to add as a Viewer on each GA4 property ('' without one). */
  email: string
  /** Whether "Sign in with Google" is set up on the server (GA4_CLIENT_ID / GA4_CLIENT_SECRET). */
  signIn?: boolean
  /** What reads now: a Google account signed in from the card, the service account, or nothing yet. */
  via?: 'google' | 'service' | null
  /** The Google account signed in. */
  account?: string | null
  issues?: string[]
  checkedAt?: string
  reading?: boolean
  /** Website-months read in the last full read. */
  months?: number
}

export interface WorkspaceSettings {
  name: string
  /** 1 = weeks start on Monday. */
  weekStart: 0 | 1
  approval: ApprovalRule
  shortenLinks: boolean
  /** Tag links in posts with utm_source / utm_medium / utm_campaign. */
  utm: boolean
  utmSource: string
  notify: { approvals: boolean; mentions: boolean; failures: boolean; digest: boolean }
  /** Money on the Creators page (fees, budgets, revenue). */
  currency: 'USD' | 'EUR' | 'GBP'
  plan: 'starter' | 'growth' | 'agency'
  seats: number
  requireMfa: boolean
  /** Days after which old posts, conversations and the like move to the archive (0: never). Default 365. */
  archiveDays?: number
  /** Days a published post keeps pictures that were only for it (default 30; 0 keeps them). */
  postMediaDays?: number
  /**
   * 'planner': Kataru only plans — no network is connected, nothing is posted
   * automatically; the team posts by hand and marks the post as published.
   * Missing means 'connected'.
   */
  mode?: 'planner' | 'connected'
  /** Set by the server (KATARU_MODE=planner): the mode can't be changed from the app. */
  modeLocked?: boolean
  /** Thresholds for the monthly metrics' alerts, in percent (data/metrics.ts). */
  metricAlerts?: { growth: number; decline: number; streak: number }
  metaRead?: MetaRead | null
  webRead?: WebRead | null
}

export interface SavedReply {
  id: string
  title: string
  text: string
}

export type AuditKind = 'approval' | 'channel' | 'review' | 'member' | 'permission' | 'schedule' | 'inbox' | 'listening' | 'auth' | 'creator'


/** An analytics report emailed on a schedule. */
export interface ScheduledReport {
  id: string
  name: string
  frequency: 'weekly' | 'monthly'
  recipientIds: string[]
  /** What it covers, e.g. "All brands · Instagram". */
  scope: string
}

/** What happened, as data: the activity feed turns it into a sentence in the current language. */
export type AuditAction =
  | { type: 'approved'; excerpt: string; brandId: string }
  | { type: 'reconnected'; brandId: string; network: NetworkId }
  | { type: 'requestedChanges'; brandId: string }
  | { type: 'invited'; name: string; role: string }
  | { type: 'grantedPermission'; role: string; permission: Permission }
  | { type: 'scheduled'; count: number; brandId: string }
  | { type: 'closedConversations'; count: number }
  | { type: 'trackedKeyword'; term: string; brandId: string }
  | { type: 'untrackedKeyword'; term: string; brandId: string }
  | { type: 'openedMention'; network: NetworkId; term: string }
  | { type: 'savedDraft'; brandId: string }
  | { type: 'sentForApproval'; excerpt: string; brandId: string }
  | { type: 'publishedPost'; excerpt: string; networks: number }
  | { type: 'scheduledPost'; excerpt: string; at: ISODate }
  | { type: 'sentBack'; excerpt: string }
  | { type: 'withdrew'; excerpt: string }
  | { type: 'approvedMany'; count: number }
  | { type: 'connectedChannel'; brandId: string; network: NetworkId; again: boolean }
  | { type: 'signedIn' }
  | { type: 'pausedChannel'; brandId: string; network: NetworkId; paused: boolean }
  | { type: 'disconnectedChannel'; brandId: string; network: NetworkId }
  | { type: 'signedOut' }
  | { type: 'connectedInbox'; brandId: string; source: 'whatsapp' | 'google' }
  | { type: 'joinedTeam' }
  | { type: 'suggestedIdea'; title: string; brandId: string }
  | { type: 'scheduledSeries'; excerpt: string; count: number }
  | { type: 'recycledPost'; excerpt: string }
  | { type: 'clientApproved'; excerpt: string; brandId: string }
  | { type: 'changedRole'; name: string; role: string }
  | { type: 'suspendedMember'; name: string; suspended: boolean }
  | { type: 'revokedInvite'; name: string }
  | { type: 'addedCreator'; name: string }
  | { type: 'createdCreatorCampaign'; name: string; brandId: string }
  | { type: 'loggedResults'; creator: string; network: NetworkId }
  | { type: 'disconnectedInbox'; brandId: string; source: 'whatsapp' | 'google' }
  | { type: 'switchedAccount'; to: string }

export interface AuditEvent {
  id: string
  actorId: string
  kind: AuditKind
  action: AuditAction
  at: ISODate
}

/* ───────────── creators ───────────── */

export type CreatorStatus = 'prospect' | 'active' | 'past'

/** A creator the team works with, tracked by hand: their profiles, rate and notes. */
export interface Creator {
  id: string
  name: string
  /** Photo seed (see assets.ts); missing: initials. */
  photo?: string
  /** Their main profiles and audiences, as noted when they were added. */
  profiles: { network: NetworkId; handle: string; followers: number }[]
  email?: string
  location?: string
  /** "coffee", "interiors"… */
  tags: string[]
  /** Usual fee per deliverable, in the workspace currency. */
  rate?: number
  status: CreatorStatus
  notes?: string
  addedAt: ISODate
}

export type CampaignGoal = 'awareness' | 'engagement' | 'sales'

/** A creator campaign for one brand: dates, budget and goal; its deliverables hang off it. */
export interface CreatorCampaign {
  id: string
  brandId: string
  name: string
  /** Inclusive day range, YYYY-MM-DD. */
  start: string
  end: string
  budget: number
  goal: CampaignGoal
  /** The brand's calendar campaign it's part of, if any. */
  campaignId?: string
  notes?: string
}

export type DeliverableStatus = 'briefed' | 'in_review' | 'approved' | 'live'

/** What a live deliverable did, copied from the creator's insights by hand. */
export interface DeliverableResults {
  reach?: number
  views?: number
  likes?: number
  comments?: number
  shares?: number
  saves?: number
  /** Link or code clicks. */
  clicks?: number
  conversions?: number
  revenue?: number
}

/** One piece of content a creator owes a campaign: where, in what format, by when, for how much. */
export interface Deliverable {
  id: string
  campaignId: string
  creatorId: string
  network: NetworkId
  format: PostFormat
  dueAt: ISODate
  status: DeliverableStatus
  fee: number
  paid: boolean
  /** The live post. */
  url?: string
  postedAt?: ISODate
  /** Discount or tracking code the creator shares. */
  code?: string
  results?: DeliverableResults
  /** When the results were last logged. */
  resultsAt?: ISODate
  /** The numbers read from `url` (they also fill `results`). */
  liveStats?: LiveStats
}

/* ───────────── listening ───────────── */

/** What a tracked keyword stands for; sets its badge and dot colour. */
export type KeywordKind = 'brand' | 'hashtag' | 'topic' | 'competitor'

/** A term the workspace listens for on every network, on behalf of one brand. */
export interface Keyword {
  id: string
  brandId: string
  /** "Ember & Oak", "#slowcoffee", "pour over"… */
  term: string
  kind: KeywordKind
  /** Mentions per day in the week before this one, oldest first (the first half of its 14-day line). */
  history: number[]
}

/** A public post that matched a tracked keyword. */
export interface Mention {
  id: string
  keywordId: string
  network: NetworkId
  author: string
  /** Without the "@". */
  handle: string
  /** Missing for people without a photo: the UI falls back to tinted initials. */
  avatar?: string
  text: string
  at: ISODate
  sentiment: Sentiment
  /** Potential reach: the author's audience on that network. */
  reach: number
  saved?: boolean
  hidden?: boolean
  /** Conversation opened from it with "Reply in inbox". */
  conversationId?: string
}

/** A rival account a brand benchmarks against (share of voice, competitors table). */
export interface Competitor {
  id: string
  brandId: string
  name: string
  handle: string
  followers: number
  /** Follower growth over the last 30 days, as a fraction. */
  growth: number
  engagementRate: number
  postsPerWeek: number
  /** Mentions of them this week from sources beyond our own keywords. */
  mentions: number
}

export interface AnalyticsHistory {
  series: Record<NetworkId, NetworkSeries>
  /** Keyed by channel id. */
  accounts: Record<string, Record<Range, AccountRange>>
  networkTrends: Record<NetworkId, Record<Range, number[]>>
  heat: Record<NetworkId | 'all', number[]>
}

export interface Workspace {
  /** Frozen "now" so relative labels (Tomorrow, 18 h 45 min…) are reproducible. */
  now: ISODate
  /**
   * The workspace's time zone, as shown in labels. Every date is formatted in
   * UTC, which Lisbon follows from the end of summer time (Oct 25) to March.
   */
  timeZone: string
  currentUserId: string
  brands: Brand[]
  campaigns: Campaign[]
  team: TeamMember[]
  roles: RoleDef[]
  settings: WorkspaceSettings
  channels: Channel[]
  websites: Website[]
  posts: Post[]
  /** Follower, impression, engagement and click history per network and account (analyticsData.ts). */
  analytics: AnalyticsHistory
  reports: ScheduledReport[]
  /**
   * Relative engagement per weekday (Mon…Sun) and hour (6 AM…11 PM), 0–1.
   * Shades the calendar's "Best times" overlay.
   */
  bestTimes: number[][]
  conversations: Conversation[]
  keywords: Keyword[]
  mentions: Mention[]
  competitors: Competitor[]
  savedReplies: SavedReply[]
  /** WhatsApp numbers and Google Business Profile locations connected to brands. */
  inboxAccounts: InboxAccount[]
  waTemplates: WhatsAppTemplate[]
  creators: Creator[]
  creatorCampaigns: CreatorCampaign[]
  deliverables: Deliverable[]
  media: MediaAsset[]
  templates: Template[]
  hashtagSets: HashtagSet[]
  /** Post ideas from clients and the team. */
  ideas: Idea[]
  /** The team's own dates on the editorial calendar. */
  keyDates: KeyDate[]
  /** Content pillars (themes). */
  pillars: Pillar[]
  /** Work sessions on the timetable. */
  sessions?: WorkSession[]
  /** The monthly report's metrics and values (#/metrics). */
  metricDefs: MetricDef[]
  metricValues: MetricValue[]
  audit: AuditEvent[]
  notices: Notice[]
  /** The top bar's brand switcher: one brand, or null for every brand the person sees. */
  brandScope: string | null
  /** False after "Sign out": the sign-in screen shows until someone signs in. */
  signedIn: boolean
}

/** What a notification says, as data (worded in the current language). */
export type NoticeEvent =
  | { type: 'waiting'; count: number }
  | { type: 'disconnected'; brandId: string; network: NetworkId; failed: number }
  | { type: 'expiring'; brandId: string; network: NetworkId; days: number }
  | { type: 'trending'; brandId: string; ratio: number }
  | { type: 'submitted'; by: string; excerpt: string }
  | { type: 'approved'; by: string; excerpt: string }
  | { type: 'changes'; by: string; excerpt: string }
  | { type: 'mentioned'; by: string; excerpt: string }
  | { type: 'idea'; by: string; title: string }
  | { type: 'ideaAnswer'; by: string; title: string; accepted: boolean }
  | { type: 'clientReview'; by: string; excerpt: string }
  /** A monthly metric grew or fell past the brand's thresholds (data/metrics.ts). `value` is the change, or the months falling. */
  | { type: 'metric'; brandId: string; name: string; kind: 'growth' | 'decline' | 'streak'; value: number; month: string }

/** A notification in the bell's list; `for` keeps it to one person. */
export interface Notice {
  id: string
  at: ISODate
  href: string
  /** Read by everyone (older notices); otherwise see readBy. */
  read: boolean
  readBy?: string[]
  for?: string
  event: NoticeEvent
}

export interface NavItem {
  id: string
  label: string
  href: `#/${string}`
  badge?: number
}
