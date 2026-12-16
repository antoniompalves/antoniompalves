# Monthly metrics

**Metrics** (`#/metrics`) is each brand's monthly report, laid out like the
spreadsheet teams keep today:

- a row per metric and a column per month;
- the value at the end of the month (followers) or the month's total (views,
  visits, orders), with its change against the month before;
- the year's change (last month against the first);
- a chart per metric, with last year drawn faint behind it;
- alerts, and a CSV export.

Clients with *analytics.view* see it. Only people who look after the numbers
(*analytics.export*, *channels.manage* or *settings.manage*) change it.

Email metrics (newsletters, E-goi and the like) are left out on purpose.

## What is worth following (2026)

The list is built from what teams track most, and from what each network
currently rewards:

- reach, views, interactions and the engagement rate: the four metrics teams
  track most;
- shares and sends, then saves: Instagram's and TikTok's strongest ranking
  signals;
- retention: average watch time, completion rate (TikTok), watch hours and
  thumbnail CTR (YouTube);
- net new followers;
- intent: profile visits and link clicks.

On the website and the shop: visits, visits from social, conversions, orders,
revenue, average order and conversion rate.

| Network | Recommended | Also available |
|---|---|---|
| Instagram | followers, new followers, reach, views, interactions, engagement rate, shares & sends, saves, posts published | profile visits, link clicks, average watch time |
| Facebook | followers, new followers, reach, views, interactions, engagement rate, posts published | shares, link clicks |
| TikTok | followers, new followers, views, interactions, engagement rate, shares, average watch time, posts published | saves, profile visits, completion rate |
| YouTube | subscribers, new subscribers, views, watch hours, average view duration, thumbnail CTR, posts published | interactions, engagement rate |
| LinkedIn | followers, new followers, views, interactions, engagement rate, link clicks, posts published | reach, shares |
| Threads, X | followers, new followers, views, interactions, engagement rate, posts published | shares (Threads), link clicks (X) |
| Pinterest | followers, views, saves, outbound clicks, posts published | new followers |
| Website | visits, visits from social | users, conversions |
| Shop | — | orders, revenue, average order, conversion rate |
| Others | Spotify followers, podcast plays, and any metric of your own (at the end of the month, total in the month or average; optionally money) | |

**Worked out by Kataru** (not typed, unless you type over them):

- engagement rate = interactions ÷ reach (or ÷ views where there is no reach);
- new followers = this month's followers minus last month's;
- average order = revenue ÷ orders;
- conversion rate = orders ÷ website visits;
- posts published = the brand's published posts on that network that month.

## Where the values come from

- **Typed in**: click a month's cell.
- **Pasted from a spreadsheet**: use "Paste from a spreadsheet". Rows copied
  from Excel or Google Sheets need the metric name first, then the months;
  `%` columns and the "Total" are ignored. Names such as "Instagram - Plays
  (x)" or "Youtube (Subscritores)" are recognised, and unknown names become
  metrics of their own.
- **Filled by the server**, from what it records each day
  ([STATS.md](STATS.md)):
  - followers;
  - views, interactions, reach, shares & sends, and saves. These are the
    growth in that month of the numbers read from each post's link.

  Reach is the sum of the posts' reach, as the networks' own post reports add
  it up. The networks give reach for Instagram and Facebook; shares for
  Instagram, Facebook, Threads and TikTok; saves for Instagram. The server
  never writes over a value that was typed in or pasted.

## Alerts

The alerts look at each metric's latest month. A metric raises one for:

- growth of 20% or more;
- a fall of 15% or more;
- 3 months falling in a row.

The thresholds are set under "Thresholds" and need *settings.manage*. Counts
below 10, and posts published, raise no alerts.

Alerts show on the page and on the overview. A value typed in that crosses a
threshold also goes to the bell.
