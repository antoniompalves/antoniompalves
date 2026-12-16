# Kataru — overview, compose, calendar, inbox, approvals, analytics, listening, channels & creators (React + Tailwind)

**Kataru** (語る, *to narrate, to tell a story*) is a social-media workspace for
brands and their teams. It is a pixel-matched recreation of the `#/overview` dashboard, the
`#/compose` composer, the `#/calendar`
publishing calendar, the `#/inbox` messaging view, the `#/approvals` queue, the `#/analytics` reports, the
`#/listening` social listening page and the `#/channels` connected accounts of the Murmura social-media workspace demo, rebuilt from scratch with **React 19, TypeScript, Tailwind CSS v4
and Lucide icons**. Design tokens, layout metrics, routes and the data model were
reverse-engineered with Playwright; see [`docs/REVERSE_ENGINEERING.md`](docs/REVERSE_ENGINEERING.md).

### Name and logo

<img src="public/favicon.svg" width="56" alt="Kataru logo" align="left">

The mark is 言, the "speech" half of the kanji 語 in 語る, reduced to its strokes:
a dot, two lines of a story and an open mouth. It is drawn on the same 24px grid,
with the same round 2.1 strokes, as the Lucide icons around it
(`src/components/Logo.tsx`, `public/favicon.svg`), and sits in the ink tile the
top bar already had, next to a lowercase `kataru` wordmark in Urbanist.
<br clear="left">

The rename touches what people see (logo, wordmark, document titles, CSV names,
dialog text) and the per-browser settings (`kataru-theme`, `kataru-locale`,
`kataru-ga4`; values saved under the old `murmura-*` keys are still read). The
reverse-engineering notes keep the reference's name, Murmura, where they describe
it. On wide screens the brand keeps the reference's 165px so the centred tab bar
stays exactly where it was measured.

Changes are saved in the browser (`kataru-workspace`) and survive a reload;
other open tabs follow along. **Reset demo data** in the account menu puts the
starting data back, keeping the theme, language and Google Analytics settings.

### Accounts and a shared workspace

Served by its own server (`server/`), the same app becomes a company's shared
workspace: one company, its brands, and a team who each **sign in** (password,
**two-step codes** from an authenticator app, or **single sign-on** with Google,
Microsoft or any OpenID provider), are **invited** with a role and the brands they
work on, and see each other's changes **live**. The server checks every change
against the person's role and brands, keeps everything in **MySQL/MariaDB** (or
SQLite), and serves the app at the same address. Where the app finds no server
(a static host, `npm run dev`), it is the demo above.

```bash
npm run build && KATARU_STATIC_DIR=dist npm run server   # http://localhost:8787 → Set up Kataru
npm run build:cpanel                                     # a package for cPanel's "Setup Node.js App"
npm run test:server                                      # accounts and publishing tests
```

Notes with @mentions and versions, ideas from clients with the client's
sign-off, read per person and who's on the same post, key dates and themes on
the calendar, repeating and evergreen posts:
[`docs/COLLABORATION.md`](docs/COLLABORATION.md).

Nightly compressed backups, a full export and spreadsheets, an archive that
takes year-old items out of the live workspace, and media kept only as light
copies (photos ≤ 100 KB, videos as their cover; originals only until published):
[`docs/DATA.md`](docs/DATA.md).

Planner mode: Kataru as a planner between the team and its clients — no
network connected, nothing posted automatically; posts are approved, posted by
hand and marked published with their link: [`docs/PLANNER.md`](docs/PLANNER.md).

Numbers from the post's link (views, reach, likes, comments, shares, saves),
read from the brand's own accounts, from YouTube for any video, and from
creators' Instagram posts; hourly at first, then daily up to 30 days; logged by
hand where a network gives nothing: [`docs/STATS.md`](docs/STATS.md).

A monthly report per brand like the team's spreadsheet (value and change per
month, the year's change), with charts, growth and fall alerts, the metrics
worth following in 2026, and pasting the old spreadsheet in:
[`docs/METRICS.md`](docs/METRICS.md).

How it works, settings and the API: [`docs/ACCOUNTS.md`](docs/ACCOUNTS.md).
Putting it on cPanel hosting (Node.js App + MySQL), step by step:
[`docs/CPANEL.md`](docs/CPANEL.md).

### Publishing to the networks

Real posting goes through the same server (`server/`): sign-in with **Meta** (Facebook Pages + Instagram), **Threads**,
**LinkedIn**, **TikTok** and **YouTube**, tokens kept encrypted and refreshed,
per-network checks, a scheduler with retries, and public hosting for the media
networks fetch. `src/data/publisher.ts` is the app's client. Setting up each
network's developer app, the reviews they require and their limits are in
[`docs/PUBLISHING.md`](docs/PUBLISHING.md).

```bash
cp server/.env.example server/.env && npm run server   # the server
npm run test:server                                     # its tests (networks mocked)
```

The app speaks **English** and **European Portuguese**: it follows the browser's
language, can be switched from the account menu (avatar, top right) or forced with
`?lang=pt-PT` / `?lang=en`. See [`docs/I18N.md`](docs/I18N.md).

```bash
npm install
npm run dev        # http://localhost:5173/#/overview  ·  #/compose  ·  #/calendar  ·  #/inbox  ·  #/approvals  ·  #/analytics  ·  #/listening  ·  #/channels  ·  #/creators  (add ?lang=pt-PT before the #)
npm run build      # type-check + production build
```

| Light | Dark |
| --- | --- |
| ![Overview, light theme](docs/screenshots/overview-light.png) | ![Overview, dark theme](docs/screenshots/overview-dark.png) |

| Compose | Changes requested | Phone |
| --- | --- | --- |
| ![Compose with photos and hashtags](docs/screenshots/compose-light.png) | ![Editing a post sent back with a note](docs/screenshots/compose-changes.png) | ![Compose on a phone](docs/screenshots/compose-mobile.png) |

Compose writes a post once for a brand's channels: photos from the brand library
(numbered, reorderable), hashtag sets, templates and rule-based Assist rewrites
(shorter, friendlier, hashtags, call to action, spacing; undoable), character
dials per network, what still blocks it, first comment, a tagged link and a
campaign. The preview shows it the way each network lays it out; "When" suggests
the week's best times from the engagement heatmaps and the next slot that doesn't
crowd the brand's other posts. It schedules, publishes now, sends for approval
(depending on the role and the workspace rule) or saves a draft; posts sent back
with a note, waiting for approval, scheduled or published open with that context.

| Reel with its own text | LinkedIn document | Phone · pt-PT |
| --- | --- | --- |
| ![Composer with an Instagram Reel](docs/screenshots/compose-reel.png) | ![LinkedIn document with a title](docs/screenshots/compose-document.png) | ![Formats on a phone in Portuguese](docs/screenshots/compose-formats-mobile-pt.png) |

Each network can go out in its own format — Instagram and Facebook posts,
Reels and Stories, LinkedIn posts and documents (PDF), YouTube Shorts and
videos, TikTok videos and photo posts, carousels everywhere they're allowed —
with its own text and title, and alt text on every photo. The composer checks
what each format needs (one video for a Reel, one item for a Story, a PDF and a
title for a document) and previews it the way the network shows it.

| Approvals | Request changes | Phone |
| --- | --- | --- |
| ![Approvals, waiting for me](docs/screenshots/approvals-light.png) | ![Sending a post back with a note](docs/screenshots/approvals-request-changes.png) | ![Approvals on a phone](docs/screenshots/approvals-mobile.png) |

Approvals lists what waits on you, everything pending, what was sent back, your
own submissions and what was approved in the last two weeks, per brand. Approve
one post (with Undo) or select several, send one back with a note (quick notes
help), or withdraw your own to drafts. Next to the queue: the rule in force, a
post's path, which roles need and give approval, and who approves each brand. The
overview's *Needs you* is built from the same data and acts in place: approve,
review in the drawer, retry a failed post, reconnect a channel.

| Calendar · Week | Month | List |
| --- | --- | --- |
| ![Calendar week view](docs/screenshots/calendar-week.png) | ![Calendar month view](docs/screenshots/calendar-month.png) | ![Calendar list view](docs/screenshots/calendar-list.png) |

The week view supports drag & drop (posts and unscheduled drafts, 30-minute
snapping, Undo), `Alt` + arrow keys, a "Best times" heat overlay, filters by
network / status / campaign, and a post preview drawer.

| Inbox · Thread | Contact info | Saved replies | Dark |
| --- | --- | --- | --- |
| ![Inbox thread with a reply and an internal note](docs/screenshots/inbox-thread.png) | ![Inbox with the contact panel](docs/screenshots/inbox-info.png) | ![Saved replies popover](docs/screenshots/inbox-saved-replies.png) | ![Inbox, dark theme](docs/screenshots/inbox-dark.png) |

The inbox has views, search with highlighting, filters, replies, internal notes,
saved replies, photos from the brand library, assignment, priority, sentiment,
tags, J / K / E / R / `/` shortcuts and Undo on every change the original lets you undo.

| WhatsApp template | Google review | Messaging & reviews |
| --- | --- | --- |
| ![Send a WhatsApp template](docs/screenshots/inbox-whatsapp-template.png) | ![Google review answered publicly](docs/screenshots/inbox-google-review.png) | ![Messaging & reviews on the Channels page](docs/screenshots/channels-messaging.png) |

WhatsApp Business, Messenger and Google reviews come into the same inbox, with
each platform's rules shown above the reply box: WhatsApp's 24-hour window and
approved templates after it, Messenger's human agent tag up to seven days, one
public reply per Google review (sending again replaces it). Numbers and
locations are connected per brand on the Channels page.

| Analytics | Expanded card | Phone + More sheet |
| --- | --- | --- |
| ![Analytics, light theme](docs/screenshots/analytics-light.png) | ![Best time to post expanded, with the heatmap tooltip](docs/screenshots/analytics-expanded.png) | ![Analytics on a phone and the More sheet](docs/screenshots/analytics-mobile.png) |

Analytics covers 7, 30 or 90 days for every network or one of them
(`#/analytics/instagram`): audience and impressions against the previous period,
a best-time heatmap, content mix, a sortable per-network / per-account table, top
posts (opening the post drawer) and a brand comparison. Every card expands over the
page; reports export as CSV or are scheduled by email (with Undo). On phones the
bottom bar's **More** sheet leads to it and to every other page.

Below the social cards, **Websites** adds Google Analytics 4: sessions, traffic
sources (social networks first) and landing pages for each brand's sites — a brand
can have several sites or none. It runs on demo data and reads real GA4 properties
once you connect an OAuth client; see [`docs/GOOGLE_ANALYTICS.md`](docs/GOOGLE_ANALYTICS.md).

| Websites (demo data) | Connect Google Analytics |
| --- | --- |
| ![Websites section](docs/screenshots/analytics-websites.png) | ![GA4 connection dialog](docs/screenshots/analytics-ga4-dialog.png) |

| Creator campaigns | Logging results | Creators |
| --- | --- | --- |
| ![Creator campaigns](docs/screenshots/creators-campaigns.png) | ![Logging a deliverable's results](docs/screenshots/creators-results.png) | ![The creator list](docs/screenshots/creators-roster.png) |

**Creators** (`#/creators`) tracks creator campaigns by hand: each campaign has
a brand, dates, a budget and a goal; each deliverable a creator, a network and
format, a due date, a fee and whether it's paid; results are copied from the
creator's insights. The page works out reach, engagement rate, cost per
engagement and return on fees, flags overdue deliverables and exports a
campaign's results as CSV. Managing it takes the new *Manage creators*
permission; everyone else who sees analytics can read it.

| Listening | Keyword + term filters | Phone |
| --- | --- | --- |
| ![Listening, light theme](docs/screenshots/listening-light.png) | ![Mentions filtered by a keyword and a trending term](docs/screenshots/listening-filtered.png) | ![Listening on a phone](docs/screenshots/listening-mobile.png) |

Listening follows tracked keywords (brands, hashtags, topics, competitors) across
the networks: a live stream of mentions (new ones arrive every 12 s) filtered by
keyword, sentiment, network, saved or a trending term; "Reply in inbox" turns a
mention into a conversation. Share of voice and the competitors table follow the
picked brand; sentiment over 14 days and a trending-terms cloud complete it. New
keywords backfill a few days of mentions; stopping or tracking one can be undone.

| Channels | Connect a channel | Phone |
| --- | --- | --- |
| ![Channels, light theme](docs/screenshots/channels-light.png) | ![Connect a channel dialog](docs/screenshots/channels-connect.png) | ![Channels on a phone](docs/screenshots/channels-mobile.png) |

Channels shows every connected account brand by brand: audience and its 30-day
curve, how long the access token lasts (coral when gone, butter in the last two
weeks), when it last synced and who connected it, plus who can post to each
brand. What needs fixing sits in a banner on top with *Reconnect* and the post
that failed. Admins connect new accounts (network + brand, then the network's
sign-in), refresh or reconnect, pause posting (scheduled posts wait) and
disconnect, each with Undo where the original has it; everyone else sees the page
read-only. On phones each brand folds to a line and a channel opens in a sheet.

| Português (Portugal) · Visão geral | Calendário | Mensagens |
| --- | --- | --- |
| ![Overview in European Portuguese](docs/screenshots/overview-pt.png) | ![Calendar in European Portuguese](docs/screenshots/calendar-pt.png) | ![Inbox in European Portuguese with the language menu](docs/screenshots/inbox-pt.png) |

## Layout

```
src/
  index.css               design tokens (light + dark) mapped to Tailwind via @theme
  App.tsx                 providers, hash router, theme toggle, ticking mock clock
  i18n/
    en.tsx                English catalogue (source of truth, defines the Messages type)
    pt-PT.tsx             European Portuguese catalogue, type-checked against English
    format.ts             cached Intl formatters pinned to UTC
    index.tsx             I18nProvider, useI18n(), locale detection and persistence
  pages/
    Overview.tsx          #/overview: header + 8 cards on a 12-col grid
    Compose.tsx           #/compose/:id: draft state, route, notes, schedule / publish / approval / draft
    Approvals.tsx         #/approvals: stats, tabs, brand chips, cards, bulk approve, send back, withdraw
    Calendar.tsx          #/calendar: stats, filters, views, side panel, drawer wiring
    Inbox.tsx             #/inbox/:id: selection, actions + toasts, shortcuts, responsive panes
    Analytics.tsx         #/analytics/:network: stats, chips, expandable cards, table, top posts, brands, websites
    Listening.tsx         #/listening: stats, keywords, live stream, share of voice, cloud, sentiment, competitors
    Channels.tsx          #/channels: stats, attention banner, tabs + search, brands, side cards, connect / pause / disconnect
    Creators.tsx          #/creators: figures, campaigns with deliverables, creator list, dialogs, CSV export
  components/
    AppShell.tsx          mesh background, top bar (sliding tab pill), dock, mobile nav + More sheet
    PageHead.tsx          letter-by-letter page title, header stat
    GrowthChart.tsx       SVG area chart: monotone curve, grid, crosshair, tooltip, ←/→ keys
    Toast.tsx             bottom toast with Undo or an action
    AuthoriseDialog.tsx   "Authorise on …": connects or reconnects a channel (overview, channels)
    shell/Menus.tsx       brand switcher, notifications, Today's queue, Create menu
    shell/Finder.tsx      ⌘K search: pages, posts, conversations, people, brands, networks
    shell/Account.tsx     account menu: switch account, shortcuts, theme, language, reset, sign out
    shell/SignIn.tsx      sign-in screen after signing out
    Drawer.tsx            side drawer (a bottom sheet on phones) and the keyboard shortcuts list
    Popover.tsx           fixed popover anchored to its trigger (flips, clamps), menu rows
    Modal.tsx             <dialog> form shell (centred; a bottom sheet on phones) and a confirm dialog
    useScrollEdges.ts     edge fades for sideways scrollers on phones
    useMediaQuery.ts      live media-query match (phone layouts)
    usePostActions.ts     publish / duplicate / delete with Undo, shared by calendar and inbox
    ui.tsx                Card, Button, IconButton, Segmented, Badge, StatusPill, BrandMark, NetIcon…
    calendar/
      WeekView.tsx        time grid: sticky head + ribbons, lanes, now line, ghost, heat, drop target
      MonthView.tsx       6-week grid, campaign hairlines, chips, "+N more" popover
      ListView.tsx        two-week agenda
      SidePanel.tsx       mini calendar, unscheduled drafts, this week by network
      PostDrawer.tsx      <dialog> post preview with per-network mockups and actions
      useCalendarDrag.ts  pointer-based drag & drop with 30-min snapping
    analytics/
      parts.tsx           expandable card shell, figure, legend, empty state, filter chip, sortable header
      Websites.tsx        Websites (GA4): site chips, traffic, sources, landing pages
      Ga4Dialog.tsx       GA4 client ID + websites editor, connect / disconnect
      PeriodChart.tsx     this period vs the previous one: area + dashed line, nice axis, tooltip
      Heatmap.tsx         weekday × hour engagement grid, best slots, keyboard reading
      Sparkline.tsx       96×28 follower trend for table rows
      ReportControls.tsx  Schedule a report: form, report menu, stop with confirmation
      exportCsv.ts        CSV report in the reader's language
    compose/
      Editor.tsx          brand, channels, text box, photos, tools, Assist, dials, issues, more options
      Panels.tsx          preview, when (best times, day bar), publish bar, your drafts
      Pickers.tsx         library photos, hashtag sets, templates
    PostPreview.tsx       a post as each network lays it out (composer and post drawer)
    approvals/
      ApprovalCard.tsx    photo, badge, people, review history, actions, approved stamp
      Side.tsx            the rule in force, who approves, request-changes dialog
    creators/
      Cards.tsx           campaign card (figures, deliverable rows, status and paid controls), creator card
      Dialogs.tsx         creator, campaign, deliverable and results forms
    channels/
      ChannelCard.tsx     a channel: status, audience + curve, token meter, sync, switch, … menu, handshake
      Sections.tsx        attention banner, brand section, phone fold + rows, empty state
      Side.tsx            audience by network, supported networks
      ConnectDialog.tsx   Connect a channel: network grid + brand
      InboxSources.tsx    Messaging & reviews: WhatsApp, Messenger, Google per brand; connect dialog
    listening/
      Keywords.tsx        tracked keywords: kind, brand, weekly count, 14-day line, sentiment split
      Stream.tsx          mentions: live toggle, filters, active chips, mention rows, paging
      Voice.tsx           brand picker, share of voice bars, competitors table
      Trending.tsx        trending-terms cloud
      SentimentChart.tsx  14-day positive / neutral / negative chart with tooltip
      TrackDialog.tsx     Track a keyword form
    inbox/
      ConversationList.tsx  head, search, views, filters popover, 72px rows, empty states
      Thread.tsx            header tools + menus, pinned post, message log, composer + popovers
      ContactInfo.tsx       contact panel: conversation, assignee, tags, post, activity
      TagPopover.tsx        "Add a tag" field with suggestions
      TemplateDialog.tsx    Send a WhatsApp template: pick, fill the parts, preview
  data/
    types.ts              Workspace schema (brands, campaigns, team, posts, channels, inbox, audit…)
    mock.ts               mock workspace frozen at Fri 30 Oct 2026, 14:15 UTC (80 posts, 19 channels, 6 websites, 22 conversations, 90 mentions)
    selectors.ts          overview view-model (worded through the active catalogue; Needs you derived from the data)
    calendar.ts           calendar date math, lanes, ribbons, filters, stats
    inbox.ts              inbox views, filters, search, unread counts, time labels, tag rules
    sources.ts            WhatsApp, Messenger and Google: reply windows, templates, what a brand has connected
    analytics.ts          analytics view-model: ranges, network filter, every figure on #/analytics
    analyticsData.ts      180 days per network, per-account totals and curves, heatmaps (from the reference)
    webAnalytics.ts       website traffic shape (GA4-like), demo generator, websites view model
    compose.ts            composer rules: network limits, issues, best times, free slot, links, Assist
    formats.ts            post formats per network, media kinds, per-network text and titles, format rules, previews' view
    approvals.ts          approval queues, header figures, approve / send back / withdraw
    creators.ts           creator campaigns: totals, engagement rate, cost per engagement, return on fees, overdue, CSV rows
    channels.ts           channel rules: token days and tone, attention, filters, growth, who can post, new channels
    permissions.ts        roles, permissions, who approves and whose posts need approval
    postsData.ts          extra photos, campaigns, review trails per post (from the reference)
    listening.ts          listening view-model: stream filters, share of voice, cloud, sentiment, new mentions
    listeningData.ts      14 keywords, 90 mentions and 9 competitors (from the reference)
    ga4.ts                GA4 Data API from the browser: Google sign-in token, batchRunReports, mapping
    ga4Store.tsx          demo ↔ live switch, GA4 settings saved per browser
    store.tsx             the demo's store (useWorkspace): the shared reducer, undo, saved per browser, reset
    reducer.ts            every change as an action, and the reducer — shared with the server
    sync.ts               patches: what changed, cut to the brands each person sees — shared with the server
    defaults.ts           a new company's workspace: roles, settings, brands, owner; moving the sample to today
    access.ts             who may do what (shared with the server)
    server.ts             finding and calling the Kataru server; demo or server mode
    serverStore.tsx       the shared workspace offered to pages exactly as the demo's (useWorkspace)
    syncEngine.ts         live sync: optimistic changes, ordered batches, SSE or polling, offline, refusals
    persist.ts            saving and loading the workspace: version, seed fingerprint, mock clock
    scope.ts              what pages show: the person's brands narrowed by the brand switcher
    notices.ts            notifications: who gets told what when posts move
    routes.ts             the SPA's hash routes (their names live in the catalogues)
    publishing.ts         the app ↔ publishing service contract (shared with server/)
    publisher.ts          client for the publishing service: connect, accounts, media, publish, jobs
    assets.ts             image URL helpers (swap for real assets here)
src/components/auth/      sign-in screens (setup, sign in, second step, links), Account & security, Team & access
server/                   accounts, shared workspace and publishing (docs/ACCOUNTS.md, docs/PUBLISHING.md)
  index.ts                start: config, database, accounts, encrypted store, scheduler, HTTP
  app.ts                  HTTP: publishing API (connect + callback, accounts, media, posts, jobs); hands the rest to kataru.ts
  kataru.ts               accounts API: setup, sign-in, two-step, SSO, links, account, team, workspace + live stream, the built app
  db.ts                   SQLite (node:sqlite) or MySQL/MariaDB (mysql2), one interface, migrations
  accounts/               passwords (scrypt), TOTP + recovery codes, sessions/links/limits, OpenID Connect, SMTP mail
  workspace/              the shared workspace: policy (role + brand checks), hub (events, snapshots, live patches)
  config.ts               environment (server/.env.example)
  store.ts                connections, jobs and media in one AES-256-GCM sealed file
  publish.ts              job runner: token refresh, rules, publish, retries; the scheduler
  rules.ts                what each network would refuse, checked before sending
  media.ts                uploaded media, served publicly; downloads for connectors that upload bytes
  providers/
    meta.ts               Facebook Pages + Instagram (Facebook Login for Business, Graph API)
    threads.ts            Threads (its own sign-in; 60-day tokens, refreshed)
    linkedin.ts           LinkedIn Posts/Images/Videos API (member and Company Pages)
    tiktok.ts             TikTok Content Posting API (direct post, chunked upload, status)
    youtube.ts            YouTube Data API v3 (PKCE, resumable upload)
    http.ts               fetch wrapper: one error vocabulary for every network
  test/                   node:test suites: accounts end to end (SQLite, and MySQL with TEST_MYSQL_URL); every network mocked
scripts/build-cpanel.mjs  the cPanel package: app + bundled server + startup file (docs/CPANEL.md)
```

The top bar's brand switcher narrows every page to one brand; the bell lists
notifications (new ones arrive as posts are sent for approval, approved or sent
back); the dock's clock shows today's queue and its + creates posts. ⌘K (or `/`)
searches pages, posts, conversations, people and brands; `?` lists the keyboard
shortcuts. The account menu switches between team members (each role sees the
app differently), picks Light / Dark / Match system, and signs out to a sign-in
screen.

Theme follows `html[data-theme]` and is toggled from the dock; the language follows
`html[lang]` and is picked from the account menu (both persisted per browser).
Every visible figure is computed from `mock.ts`, so editing the mock updates the
header stats, badges, week columns, meters and chart consistently.
