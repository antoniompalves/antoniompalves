# EQTraining.pt

B2B website for **EQ-Training** (EQ-TRAINING LDA): Emotional Intelligence training for companies and organisations.
Plain **PHP 8 + Apache**, with no database and no build step. Built for **cPanel** shared hosting. **PT-PT** (default) and **EN**.
Page structure and copy follow Damiana's proposal (Dec 2026): 4 programmes, 3 formats, and the digital follow-up only as part of the EQ 365 format.

## Deploy to cPanel
1. Upload the **contents of `public/`** to `public_html/`, or to a subfolder.
2. Edit `public/config.php`: emails, phone, `booking_url` (Calendly/Bookings) and `base_url` (only if you use a subfolder).
3. Make `storage/` writable (755/775). Leads are also backed up to `storage/leads.csv`, which `.htaccess` blocks from the web.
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
| Blog posts (imported from the WordPress export; covers in `assets/img/blog/`) | `public/content/posts.php`, short SEO titles in `content/post-meta.php` |
| Blog categories (5) and the 3 featured posts on Home and Blog | `public/content/blog-cats.php` (`'featured'` = list of post slugs) |
| Client logos ("Organizações que já confiaram no nosso trabalho") | `public/content/logos.php` + PNG files in `assets/img/clients/` |
| Privacy and cookies policy | `public/content/privacy.php` |

Templates are in `public/templates/` (one per page; `course.php` is shared by the 4 programmes) and reusable blocks in `public/templates/partials/` (`cta.php`, `formats.php`, `course-card.php`, `page-hero.php`, `prog-nav.php`).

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
- **Titles & descriptions:** in each page's copy file (`'seo' => ['title', 'desc']`); blog categories use `cat_title` / `cat_desc` in `copy/<lang>/blog.php`; posts use `content/post-meta.php`.
- **Generated routes:** `/sitemap.xml` (pages, programmes, blog categories and posts, PT+EN with hreflang) and `/robots.txt`.
- **Structured data (JSON-LD):** Organization, Person (Paulo Moreira, founder), WebSite, BreadcrumbList, Course, FAQPage (IE page) and BlogPosting.
- **Social previews:** `assets/img/og-pt.jpg` / `og-en.jpg` (1200×630). Fonts are self-hosted in `assets/fonts/`.

### Before launch
1. Fill in the tax number in `content/privacy.php` (`NIF [número]`) and have the policy reviewed.
2. Set `booking_url` in `config.php` if there is an online booking page.
3. Turn on SSL and the HTTPS redirect in `.htaccess`.
4. Add the site to Google Search Console and submit `https://eqtraining.pt/sitemap.xml`.

## Test package (subfolder)
`python3 tools/build-test-package.py` builds `dist/eqtraining-teste.zip` with the **whole site** (PT and EN) and search engines blocked (`noindex` on every page, robots.txt disallows everything). Unzip it into any folder, e.g. `public_html/eqtraining/`; the site detects its folder at runtime (`base_url => 'auto'`).
The config keys `pages`, `courses_list` and `course_ids` can still switch pages off on any build: links to them are hidden and their URLs return 404.

## Responsive checks
The layout is checked at 320, 360, 390, 768, 961–1366 and 1440px: no horizontal scroll, tap targets of at least 44px in the menus and footer, and a mobile menu whose sub-menus (Sobre, Programas, Blog) open with the chevron and close with Escape. Between 961 and 1099px the header button shows only the calendar icon, so the 6 menu items fit.

## Not in use
`tools/iceberg_gen.py` built the old home-page iceberg animation, which the new home page no longer has. It is kept only for reference.
