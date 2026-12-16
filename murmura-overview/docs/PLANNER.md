# Planner mode

In planner mode Kataru is a planner shared by the team and its clients. No
social network is connected and nothing is posted automatically.

1. The client suggests an idea, or the team starts a post.
2. The team writes it, and the client approves it if the brand asks for that
   (see [COLLABORATION.md](COLLABORATION.md)).
3. When the time comes, someone posts it by hand on the network. They then
   mark it **as published**, adding the link to the live post if they want to.

## What changes

| | Connected | Planner |
|---|---|---|
| Inbox, Listening | shown | hidden, and their links open the overview |
| Analytics | shown | shown, from the posts' numbers; no websites section |
| Channels | connections, tokens, health | **Profiles**: each brand's handles and links, added by hand |
| Composer | Schedule, Publish now | Schedule only |
| Post drawer | Publish now, metrics | **Mark as published** (with an optional link), **Copy text**, a "post it by hand" note |
| Overview | audience, reach, inbox | to post today, awaiting approval, new ideas; a **To post** card (approved posts due within 24 hours, plus late ones) |
| Media uploads | original kept until published | only the light reference copy (≤ 960 px, ~40 KB, or a video's cover) |

Planner mode also hides warnings about connections: no "reconnect" prompts and
no posts "failed to publish". A post marked as published still needs the
client's sign-off when the brand asks for it; the server enforces this too.

## Turning it on

- **In the app**: open the account menu, choose **Working mode**, then
  **Planner only**. You need the *settings.manage* permission. The setting
  applies to the whole company. A company created on a new server starts in
  planner mode.
- **On the server**: set `KATARU_MODE=planner` in `server/.env`, or in the
  cPanel app's variables. This locks the mode, and the app shows that it was
  set on the server. It also:
  - stops the publishing scheduler;
  - answers `404 planner_mode` to the publishing API and the network sign-in
    callbacks;
  - saves uploads only as light copies;
  - makes `/health` report `"planner": true`.

In planner mode, no network is connected, so the numbers of a live post come
from its link only for YouTube (with `YOUTUBE_API_KEY`). For the other
networks, someone logs them by hand in the post's **Numbers** panel. See
[STATS.md](STATS.md).

Switching back to **Connected** brings back everything that was hidden; no data is lost.

## The weekly plan

**Calendar → Plan** shows the week the way teams lay it out in a spreadsheet:
a column a day, and a card for each post with these rows:

- network;
- **post type** (Image, Reels, Carousel, Video, Story, Quote, Podcast, Live,
  or the team's own);
- **promote**, a box to tick when the post is to be boosted with ads;
- the picture;
- **notes** (the brief for whoever makes it);
- the **copy**;
- the **CTA / link**.

Clicking a card opens the post. The promote box is ticked right on the card.
"Plan a post" on any day opens the composer on that day.

The post type, promote and notes are set in the composer under "More
options". The post type list suggests the usual types and the ones the brand
used before.

## Content pillars

**Calendar → Pillars** sets the few themes posts rotate through (Educate,
Inspire, Behind the scenes, Engage, Promote… or your own). A pillar is shared
by every brand or belongs to one. Each post takes a pillar in the composer
under "More options".

On the calendar you can:

- colour the posts by **Pillar** instead of by status;
- filter by pillar.

The weekly plan shows each post's pillar too.

## Board

Calendar → **Board** shows every post by stage: ideas, draft, awaiting
approval, changes asked, scheduled and published (the last 30 days). Drag a
card to another column, or use its "Move to" menu. A move goes through the same
sign-off steps as the post drawer: a post that needs approval can't jump
straight to scheduled, only someone who may approve can approve, and a brand
with client approval waits for its client. Dropping on "published" in planner
mode opens "Mark as published" for the link.

## Campaigns

`#/campaigns` lists each campaign with its goal, audience, dates, a progress
stripe (one segment per post, coloured by stage) and its networks. **Brief**
opens the campaign brief to copy for whoever makes the content; **Posts**
opens the calendar filtered to it; **+ Post** opens the composer with the
campaign and its brand already set.

## Idea bank

Approvals → **Ideas** has a search (title, text, format, tags), a pillar filter
and Open / Used / All. Ideas carry a pillar, a format and tags. **Idea sparks**
(the side panel) are starting points by pillar: **Use** opens a new idea with it
filled in, **Shuffle** shows others. The light-bulb button in the top bar
captures an idea from any page. "Write the post" carries the idea's text,
pillar and format into the composer.

## Weekly goal and timetable

**Weekly goal** (calendar side panel): for each brand, how many posts a week
each network should get (set by owners/admins with "Set goals"), against what is
planned that week. Missing posts show as **open slots** — free days ahead — and
each opens the composer for that brand, network and day.

Calendar → **Timetable** is the week by the hour: posts at their times and
**work sessions** (shoot, edit, write, plan, other) set aside to make them.
Click an empty hour to add one; drag a session to move it (it keeps its length);
click it to edit, link it to a post, mark it done or delete it. Clients don't
see the "add" slots and can't change sessions.

## Repurpose and batch

From a post's drawer, **Repurpose** shows the brand's networks by format; each
tick becomes a draft with the same copy and media in that network and format,
spread over the days you pick (`repurposedFrom` keeps the link to the original).

**Batch** (calendar header) is a sheet of rows — day, time, brand, network,
type, pillar, copy — that become drafts in one go. "Spread dates" spaces the
rows every 1, 2, 3 or 7 days from the first row's day.

## Analytics in planner mode

Analytics is shown in planner mode too, from the numbers read from each post's
link or typed in. Two cards rank **reach by pillar** and **reach by content
type** (posts, total and average reach, engagement). The websites (Google
Analytics) section stays hidden in planner mode.

## Welcome tutorial

Everyone sees a short tutorial on their first visit. The team and clients get different versions, and the "posting by hand" step appears only in planner mode. Each step has a shortcut to its page. The app remembers per person, on that browser, that the tutorial was seen. It opens again from the account menu → Tutorial.

## Brand colours

Each brand can have its own colour scheme: principal, background and accent. Choose one of the presets or pick exact colours, from the brand switcher ("Brand colours") or from Team → Brands. The scheme applies while that brand is picked in the top bar. "All brands" keeps the Kataru colours. If a principal colour would disappear against the page, you get a warning. The server only accepts `#rrggbb` values.

## Library, Team and Settings

Three pages in the dock, each with its sections on the left. Each section has its own link: `#/library/templates`, `#/team/audit`, `#/settings/approvals`, and so on.

- **Library** (`#/library`) holds:
  - **Media**: upload to a brand, star, rename, tag, remove. Posts already using a file keep it.
  - **Templates**: one brand or every brand.
  - **Hashtag sets**: per brand.
  - **Saved replies**: hidden in planner mode, since there is no inbox.

  The brand picked in the top bar narrows everything here. Files can be added by whoever writes posts. Changing the rest needs "Manage library". Saved replies can also be changed by whoever answers the inbox. The server checks all of these (`deleteMedia`, `saveTemplate`, `saveHashtagSet`, `saveReply` and their deletes) and undo works for each.
- **Team & roles** (`#/team`) is for people who manage the team or the settings:
  - **Members**: the same invite, role and brand controls as the account menu's "Team & access".
  - **Roles & permissions**: a read-only matrix.
  - **Audit log**: every entry, filtered by kind and person.
- **Settings** (`#/settings`) is split by who uses it:
  - For everyone: **Profile**, **Security** (password, two-step verification and devices), and **Appearance** (theme and language, plus brand colours for admins).
  - For admins: **Notifications**, **Workspace**, **Approvals** and **Data**.
    - Notifications: the switches turn kinds off in everyone's bell. Ideas and metric alerts always come through.
    - Workspace: name, week start, currency, working mode, brands.
    - Approvals: the rule in force and client sign-off per brand.
    - Data: backups, archive and storage.

  There is no billing section: Kataru isn't sold.

Pages a role can't use (a client's library or team, for example) are left out of the dock and the "More" sheet. Opening their link lands on the overview.

## Instagram and Facebook numbers, read-only

Planner mode can still sign in to Meta **to read** (`server/providers/meta.ts`, `readOnly`):
with `META_APP_ID`, `META_APP_SECRET` (and optionally `META_CONFIG_ID`, a Facebook Login for
Business configuration with only the reading permissions), `#/channels` shows a
"Instagram and Facebook numbers" card. The sign-in asks for `pages_show_list`,
`pages_read_engagement`, `business_management`, `instagram_basic`,
`instagram_manage_insights` and `read_insights` only; publishing through it is refused.

Planner mode opens just `GET /api/accounts`, `POST /api/connect/meta`,
`DELETE /api/connections/:id` and the Meta callback. After a sign-in or sign-out the
server records the read accounts in `settings.metaRead` (members can't set it), reads
followers and every linked Instagram/Facebook post without numbers, and from then on
the usual stats schedule applies. Profiles are matched to accounts by `@handle` or Page name.

### What Meta fills by itself

- **Whole months per profile** (`server/stats/account.ts`, kt_stats kind `month`): Instagram
  reach, views, total interactions, accounts engaged, likes, comments, shares, saves, reposts,
  follows and unfollows (`follows_and_unfollows` by `follow_type`) and the share of reach from
  non-followers (`reach` by `follow_type`); Facebook Page media views, unique viewers, post
  engagements, daily follows and unfollows. The current and previous month are read daily; a
  sign-in reads the last 13 months. These win over the sums of the posts' numbers.
- **Each Instagram post** also gets follows, profile visits and bio-link taps (feed posts), or
  average watch time and the 3-second skip rate (reels). Monthly profile visits and bio-link taps
  are summed from posts; watch time and skips are averaged.
- **Derived**: sends (shares) per reach and likes per reach, the two Instagram ranking signals
  next to watch time.
- After a sign-in, each brand with a matched profile gets the metrics in `META_MONTHLY` added to
  its list. Values typed in or pasted are never overwritten; what Meta refused shows on the card.

## Website visits, read by the server

The *Website visits (Google Analytics)* card under the Meta card reads each
brand's GA4 property with a Google service account: visits, users, visits from
social, conversions and engagement rate, month by month, into the brand's
metrics. Setup: docs/GOOGLE_ANALYTICS.md, "Read by the server".
