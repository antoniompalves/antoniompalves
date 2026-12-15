# EQTraining.pt

B2B website for **EQ-Training** (EQ-TRAINING LDA): Emotional Intelligence training for companies and organisations.
Plain **PHP 8 + Apache**, with no database and no build step. Built for **cPanel** shared hosting. **PT-PT** (default) and **EN**.
Page structure and copy follow Damiana's proposal (Dec 2026): 4 programmes, 3 formats, and the digital follow-up only as part of the EQ 365 format.

## Deploy to cPanel
1. Upload the **contents of `public/`** to `public_html/`, or to a subfolder.
2. Edit `public/config.php`: emails, phone, `booking_url` (Calendly/Bookings) and `base_url` (only if you use a subfolder).
3. Make `storage/` and `uploads/` writable (755/775). Leads are also backed up to `storage/leads.csv`, which `.htaccess` blocks from the web. The blog back-office keeps its articles in `storage/blog/` and its images in `uploads/blog/`: **never delete or overwrite these two folders when uploading a new version of the site** (the zips do not contain them).
4. `email_from` must be a real mailbox on the domain, or PHP `mail()` gets flagged as spam.
5. Once SSL is active, uncomment the HTTPS redirect in `.htaccess`.

Local preview: `php -S 127.0.0.1:8080 -t public dev-router.php`

## URLs
| Page | PT | EN |
|---|---|---|
| Home | `/` | `/en/` |
| About (menu: Sobre) | `/sobre/` | `/en/about/` |
| Emotional Intelligence at work (menu: Sobre) | `/inteligencia-emocional-nas-empresas/` | `/en/emotional-intelligence-at-work/` |
| Programmes + formats | `/programas/` (formats at `#formats`) | `/en/programmes/` |
| The 4 programmes | `/programas/inteligencia-emocional/`, `gestao-de-stress/`, `gestao-de-conflitos/`, `lideranca-com-inteligencia-emocional/` | `/en/programmes/emotional-intelligence/`, `stress-management/`, `conflict-management/`, `emotionally-intelligent-leadership/` |
| Our approach (formats `#formats`, EQ 365 `#eq-365`) | `/a-nossa-abordagem/` | `/en/our-approach/` |
| Blog, categories, posts | `/blog/`, `/blog/categoria/<cat>/`, `/blog/<slug>/` | `/en/blog/`, `/en/blog/category/<cat>/` |
| Contact (`?p=<programme id>` preselects the interest) | `/contactos/` | `/en/contact/` |
| Privacy (cookies at `#cookies`) | `/politica-de-privacidade/` | `/en/privacy-policy/` |

Old URLs answer with a **301** to the new page (`legacy_routes()` / `legacy_slugs()` in `includes/helpers.php`): `/servicos/` → approach, `/imprensa/` → about, `/cursos/…` → `/programas/…`, the old programme slugs (stress-e-burnout, conflitos-e-negociacao) → the new ones, the removed programmes → `/programas/`, and the old app page → `/a-nossa-abordagem/#eq-365`.

## Editing content
| What | File |
|---|---|
| Page copy (headings, paragraphs, cards, SEO title/description), one file per page and language | `public/content/copy/pt/*.php`, `public/content/copy/en/*.php` (EN falls back to PT for any missing file) |
| The 4 programmes: card, slug, cover, order | `public/content/courses.php`; page copy in `content/copy/<lang>/programme-<id>.php` |
| The 3 formats (Workshop, Formação, EQ 365) | `content/copy/<lang>/formats.php`; each programme can override the format texts in its own file |
| UI labels (menu, footer, buttons, form, blog, 404) | `public/lang/pt.php`, `public/lang/en.php` |
| Blog articles: write, edit, publish, schedule, delete; the 3 featured ones | **Back-office at `/admin/`** (see below) |
| The 38 articles imported from the WordPress export (covers in `assets/img/blog/`) | `public/content/posts.php`, their SEO (keyword, Google title and description, score) in `content/post-meta.php`. Edit them in the back-office instead: an edited copy replaces the imported one |
| Blog categories (5); default featured posts until they are chosen in the back-office | `public/content/blog-cats.php` |
| Client logos ("Organizações que já confiaram no nosso trabalho") | `public/content/logos.php` + PNG files in `assets/img/clients/` |
| Privacy and cookies policy | `public/content/privacy.php` |

Templates are in `public/templates/` (one per page; `course.php` is shared by the 4 programmes) and reusable blocks in `public/templates/partials/` (`cta.php`, `formats.php`, `course-card.php`, `page-hero.php`, `prog-nav.php`).

## Blog back-office (`/admin/`)
`https://eqtraining.pt/admin/` (or `/<folder>/admin/` in a subfolder). One editor account, PT only, works on phones.
- **Password:** the initial one is the hash in `config.php` → `admin_password_hash`. Change it in the back-office (Conta → Alterar palavra-passe); the new hash is kept in `storage/blog/admin.json`, and deleting that file goes back to the one in `config.php`. To set a new one by hand: `php -r "echo password_hash('nova-palavra-passe', PASSWORD_DEFAULT);"` and paste the result into `config.php`.
- **Articles:** title, address (made from the title), category, summary (≤160 characters, also the Google description unless another one is written), cover image, date, Draft / Published, and an optional English version. A future date schedules the article. Drafts and scheduled articles are only visible to the logged-in editor (with a bar to edit them). Changing the address of a published article keeps the old one working (301).
- **Text editor:** paragraphs, titles (H2/H3), bold, italic, lists, quotes, links, images (with description and caption), YouTube/Vimeo videos, and an HTML view. Pasting from Word, Google Docs or a web page keeps only that formatting. The same allow-list is applied again on the server when saving (`blog_clean_html()` in `includes/blog-store.php`).
- **Images:** resized in the browser, then saved as WebP (max 1600px wide, plus a 640px copy for phones) in `uploads/blog/`. Nothing in `uploads/` can run as code (`uploads/.htaccess`).
- **Safety:** articles are written to `storage/blog/posts.json` under a lock; every save first copies the previous file to `storage/blog/backups/` (last 60 kept). Unsaved text is also kept in the browser and offered back after a crash or an expired session; if the session ended while writing, saving asks for the password in a dialog and keeps the text. Login is limited to 5 wrong passwords per 15 minutes; forms carry a CSRF token; back-office pages are `noindex`.
- **SEO e partilha (each article, PT and EN tabs):** focus keyword, Google title and description (optional; they fall back to the title and summary), Google and social-share previews, a live checklist with a score (Bom / Pode melhorar / Fraco) and an optional social image (default: the cover). *Avançado:* hide from search engines (`noindex`, also left out of the sitemap) and an original address (`canonical`) for articles first published elsewhere. The score is saved with the article and shown in the list ("SEO por preparar" when there is no keyword).
- **SEO das páginas (`/admin/?a=seo`):** Google title, description, keyword and social image for the fixed pages (home, about, IE, programmes list and each programme, approach, blog and each blog theme, contact, privacy), per language. Empty fields keep the automatic text from `content/copy/`; "Repor o automático" removes the changes. Stored in `storage/blog/seo-pages.json` and applied in `templates/layout.php`. The analysis reads the public page (H1, subtitles, text) in the background.
- **The checklist** (`SEO.analyse()` in `assets/admin/admin.js`) checks the keyword in the Google title (ideally at the start), description, address, headline/H1, first paragraph and subtitles; how often it is used (0.5–3 % of the text); whether another article or page already uses it; title width (as Google cuts it, ~600 px) and description length (120–160); and, for articles, text length (300+, ideally 600+), long paragraphs, image descriptions, cover, internal and external links. Accents and capitals are ignored. It is guidance, not a guarantee of ranking.
- **Social images:** the page sends a 1200×630 JPEG made on first use from the cover or the chosen image (`uploads/blog/og/`, `seo_og_image()` in `includes/seo.php`), because WebP is not read by every network.
- **How it fits together:** `posts()` = the imported articles (`content/posts.php`) + the back-office ones (`storage/blog/posts.json`), without drafts and future dates. An imported article edited in the back-office is stored under its original slug and replaces the imported one; "Repor a versão original" removes the copy. Code: `includes/blog-store.php` (data, sanitiser, images, login helpers), `includes/admin.php` (screens), `templates/admin/`, `assets/admin/`.

## Client logos
A logo only appears once its PNG exists in `public/assets/img/clients/` with the file name listed in `content/logos.php` (transparent, monochrome, about 46px high). Missing logos are skipped, so the grid never shows a broken image.
Still missing: `delta`, `siemens`, `e-leclerc`, `dhl`, `exercito`, `fpf`, `marriott`, `irn`, `vanesp`, `zome`, `lastlap`, `merck`, `towa`, `argon`, `sky`, `nacionalgest`, `rainbow` (all `.png`).

## EQ 365 and the platform screens
- The digital follow-up appears only inside the **EQ 365** format: the dark EQ 365 section on Home, the `#eq-365` section on *A Nossa Abordagem* (platform for participants, panel for the organisation, final report, confidentiality) and the EQ 365 card in each programme's formats.
- The screens in `public/assets/img/app/` are recreations of the real platform with **demo data**, and the page labels them as such. Don't advertise the platform's address on the site.
- To change the demo data or re-render: edit the arrays at the bottom of `tools/app-screens/index.html`, then run `node tools/app-screens/shoot.js` (Playwright + Pillow).
- Only publish real results with the client's permission, aggregated (n ≥ 5) and without names, as the platform itself does.

## Damiana (contact widget)
Every "Agendar uma Conversa" button opens Damiana's widget (`templates/partials/agent.php`); with `booking_url` set it links to the booking page, otherwise to the contact form. Its question box and the contact form send leads through `/api/lead` (`includes/lead.php`).
Optional video: `public/assets/video/damiana.mp4` (H.264, about 10–20 s, under 8 MB, face in the upper third) and `public/assets/img/damiana-poster.jpg`.

## Social links
Profiles are in `config.php` → `social`; `footer_social` picks the icons shown in the footer (LinkedIn, Instagram, Facebook). They also appear on About (founder), on Contact and in the structured data (`sameAs`).
The B2C brand **Treino Inteligência Emocional®** (`b2c_url`) is linked from the About story.

## SEO (built in)
- **Domain:** `config.php` → `site_url` (default `https://eqtraining.pt`), used for canonical URLs, hreflang, `sitemap.xml`, `robots.txt` and the social/structured-data tags.
- **Titles & descriptions:** in each page's copy file (`'seo' => ['title', 'desc']`); blog categories use `cat_title` / `cat_desc` in `copy/<lang>/blog.php`. Both can be overridden per page in the back-office (*SEO das páginas*). Posts use their "SEO e partilha" fields (imported posts start with the values of `content/post-meta.php`). A post's `<title>` gets " | EQ-Training" only when its title has 47 characters or fewer, so it is not cut in Google.
- **Generated routes:** `/sitemap.xml` (pages, programmes, blog categories and posts, PT+EN with hreflang) and `/robots.txt`.
- **Structured data (JSON-LD):** Organization, Person (Paulo Moreira, founder), WebSite, BreadcrumbList, Course, FAQPage (IE page) and BlogPosting.
- **Brand first:** page heroes, the default social previews and the programme covers show teams, not a named trainer (other trainers may deliver the programmes). The founder appears on the About page (and as the author of his articles).
- **Photo sources:** `photos/team-office`, `photos/workshop-session`, `photos/workshop-room` and the covers of three older articles (`blog/como-desenvolver-a-inteligencia-emocional-na-lideranca`, `blog/sentes-que-nao-es-valorizado-…`, `blog/5-razoes-para-que-…`) come from Unsplash under the Unsplash License (free commercial use, no attribution required): Vitaly Gariev (_4tpElFQemQ, SvYifX5HkeQ, yd_RKGH_RH4), Dwayne Joe (HETN8rHahA8), Beatriz Cattel (3tCLyPBSQ5k), Saik Al Marzan (5S6mlftrChI). Replace them with photos of real EQ-Training sessions when available.
- **Social previews:** `assets/img/og-pt.jpg` / `og-en.jpg` (1200×630, team photo + hero headline) for pages; each article uses its cover (or its own social image), as a 1200×630 JPEG. Fonts are self-hosted in `assets/fonts/`.

### Before launch
1. Fill in the tax number in `content/privacy.php` (`NIF [número]`) and have the policy reviewed.
2. Set `booking_url` in `config.php` if there is an online booking page.
3. Turn on SSL and the HTTPS redirect in `.htaccess`.
4. Add the site to Google Search Console and submit `https://eqtraining.pt/sitemap.xml`.

## Test package (subfolder)
`python3 tools/build-test-package.py` builds `dist/eqtraining-teste.zip` with the **whole site** (PT and EN) and search engines blocked (`noindex` on every page, robots.txt disallows everything). Unzip it into any folder, e.g. `public_html/eqtraining/`; the site detects its folder at runtime (`base_url => 'auto'`). The back-office works there too (`/eqtraining/admin/`); the package never includes `storage/blog/` or `uploads/blog/`.
The config keys `pages`, `courses_list` and `course_ids` can still switch pages off on any build: links to them are hidden and their URLs return 404.

## Responsive checks
The layout is checked at 320, 360, 390, 768, 961–1366 and 1440px: no horizontal scroll, tap targets of at least 44px in the menus and footer, and a mobile menu whose sub-menus (Sobre, Programas, Blog) open with the chevron and close with Escape. Between 961 and 1099px the header button shows only the calendar icon, so the 6 menu items fit.

## Iceberg (home page scroll story)
- Sits right after the hero. Its text is in `content/copy/{pt,en}/home.php` → `'ice'` and follows Damiana's wording (home section 2 and the "Inteligência Emocional nas Empresas" page). In `end`, `{text}` is highlighted.
- The artwork is generated, not hand-drawn: `python3 tools/iceberg_gen.py out.svgfrag` builds a 3D low-poly iceberg and writes the SVG that is inlined in `templates/home.php` (between the `<svg class="ice-svg">` tags). Change the seed or shape parameters to get a different berg.
- Timing (which text shows when) is in `assets/js/main.js` → `STARTS` / `DIVE`; visibility per element is the `data-steps` attribute in `home.php`.
- Without JavaScript, or with "reduce motion" on, the section renders as a normal static two-column block.
