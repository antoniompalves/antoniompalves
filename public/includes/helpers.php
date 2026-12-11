<?php
declare(strict_types=1);

const ROOT = __DIR__ . '/..';
date_default_timezone_set('Europe/Lisbon');
require __DIR__ . '/blog-store.php';
require __DIR__ . '/seo.php';

function cfg(?string $key = null)
{
    static $cfg = null;
    if ($cfg === null) {
        $cfg = require ROOT . '/config.php';
        // 'auto' = work out the folder from where index.php runs (e.g. /eqtraining), so a package works in any subfolder
        if (($cfg['base_url'] ?? '') === 'auto') {
            $cfg['base_url'] = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
        }
    }
    return $key === null ? $cfg : ($cfg[$key] ?? null);
}

function set_lang(string $l): void { $GLOBALS['lang'] = $l; }
function lang(): string { return $GLOBALS['lang'] ?? cfg('default_lang'); }

function strings(): array
{
    static $cache = [];
    $l = lang();
    return $cache[$l] ??= require ROOT . "/lang/{$l}.php";
}

/** Translate a UI string. Supports dot-less flat keys and sprintf args. */
function t(string $key, ...$args): string
{
    $s = strings()[$key] ?? $key;
    return $args ? vsprintf($s, $args) : $s;
}

function has_t(string $key): bool { return isset(strings()[$key]); }

/** Pick the current-language value from ['pt'=>..,'en'=>..] or return as-is. */
function tr($v)
{
    if (is_array($v) && (isset($v['pt']) || isset($v['en']))) {
        return $v[lang()] ?? $v['pt'] ?? reset($v);
    }
    return $v;
}

function e($s): string { return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

/** Escape, then turn *text* into <em> and {text} into highlight spans (1st = hl-up, 2nd = hl-down). */
function rich(string $s): string
{
    $h = preg_replace('/\*(.+?)\*/u', '<em>$1</em>', e($s));
    $i = 0;
    return preg_replace_callback('/\{(.+?)\}/u', function ($m) use (&$i) {
        return '<span class="' . ($i++ === 0 ? 'hl-up' : 'hl-down') . '">' . $m[1] . '</span>';
    }, $h);
}

/** page key => localized first path segment */
function routes(): array
{
    return [
        'home'     => ['pt' => '',          'en' => ''],
        'about'    => ['pt' => 'sobre',     'en' => 'about'],
        'ie'       => ['pt' => 'inteligencia-emocional-nas-empresas', 'en' => 'emotional-intelligence-at-work'],
        'courses'  => ['pt' => 'programas', 'en' => 'programmes'],
        'approach' => ['pt' => 'a-nossa-abordagem', 'en' => 'our-approach'],
        'blog'     => ['pt' => 'blog',      'en' => 'blog'],
        'contact'  => ['pt' => 'contactos', 'en' => 'contact'],
        'privacy'  => ['pt' => 'politica-de-privacidade', 'en' => 'privacy-policy'],
    ];
}

/**
 * Old addresses (previous site structure) => where they live now. Matched on the path after the language prefix;
 * 'prefix/*' keeps the rest of the path and passes it through the slug map. Used by index.php for 301 redirects.
 */
function legacy_routes(): array
{
    return [
        'pt' => ['cursos' => 'courses', 'servicos' => 'approach', 'imprensa' => 'about'],
        'en' => ['courses' => 'courses', 'services' => 'approach', 'press' => 'about'],
    ];
}

/** Old programme slugs => new slug (or '' for the programmes list, '#eq-365' for the EQ 365 part of A Nossa Abordagem). */
function legacy_slugs(): array
{
    return [
        'pt' => [
            'gestao-de-stress-e-burnout' => 'gestao-de-stress', 'gestao-de-conflitos-e-negociacao' => 'gestao-de-conflitos',
            'inteligencia-comportamental' => '', 'motivacao-e-tomada-de-decisao' => '', 'formacao-com-app' => '#eq-365',
        ],
        'en' => [
            'stress-and-burnout' => 'stress-management', 'conflict-and-negotiation' => 'conflict-management',
            'behavioural-intelligence' => '', 'motivation-and-decision-making' => '', 'training-with-app' => '#eq-365',
        ],
    ];
}

/** New address of an old programme slug (renamed, removed → programmes list, or the app page → EQ 365 in A Nossa Abordagem). */
function legacy_course_url(string $slug, string $l): string
{
    $map = legacy_slugs()[$l] ?? [];
    if (!array_key_exists($slug, $map)) return url('courses', $l, $slug);
    $to = $map[$slug];
    if ($to === '') return url('courses', $l);
    if ($to[0] === '#') return url('approach', $l) . $to;
    return url('courses', $l, $to);
}

function url(string $page = 'home', ?string $l = null, ?string $slug = null): string
{
    $l ??= lang();
    $base = rtrim(cfg('base_url'), '/');
    $prefix = $l === cfg('default_lang') ? '' : '/' . $l;
    $seg = routes()[$page][$l] ?? '';
    $u = $base . $prefix . '/' . ($seg !== '' ? $seg . '/' : '');
    if ($slug) $u .= rawurlencode($slug) . '/';
    return $u;
}

function asset(string $p): string
{
    $file = ROOT . '/' . ltrim($p, '/');
    $v = is_file($file) ? '?v=' . filemtime($file) : '';
    return rtrim(cfg('base_url'), '/') . '/' . ltrim($p, '/') . $v;
}

function asset_exists(string $p): bool { return is_file(ROOT . '/' . ltrim($p, '/')); }

/** URL of the current page in another language (for the switcher + hreflang). */
function alt_url(string $l): string
{
    $page = $GLOBALS['current_page'] ?? 'home';
    $data = $GLOBALS['current_data'] ?? [];
    if ($page === '404') return url('home', $l);
    if (isset($data['course'])) return url('courses', $l, $data['course']['slug'][$l]);
    if (isset($data['post']))   return isset($data['post']['slug'][$l]) ? url('blog', $l, $data['post']['slug'][$l]) : url('blog', $l);
    if (isset($data['cat']))    return cat_url($data['cat'], $l);
    return url($page, $l);
}

function absolute(string $path): string
{
    if ($site = cfg('site_url')) return rtrim($site, '/') . $path;
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    return $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? 'eqtraining.pt') . $path;
}

function redirect(string $to, int $code = 302): void
{
    header('Location: ' . $to, true, $code);
    exit;
}

function render(string $tpl, array $data = []): void
{
    extract($data);
    ob_start();
    require ROOT . "/templates/{$tpl}.php";
    $content = ob_get_clean();
    require ROOT . '/templates/layout.php';
}

function partial(string $name, array $data = []): void
{
    extract($data);
    require ROOT . "/templates/partials/{$name}.php";
}

// ---- Content -------------------------------------------------------------
function courses(): array
{
    static $c = null;
    if ($c === null) {
        $c = require ROOT . '/content/courses.php';
        // Test/staging builds can limit the programmes shown (config 'course_ids')
        if (is_array($ids = cfg('course_ids'))) $c = array_values(array_filter($c, fn($x) => in_array($x['id'], $ids, true)));
    }
    return $c;
}

/** Programmes shown in grids, menus and forms (every catalogue entry not marked 'listed' => false). */
function programmes(): array
{
    return array_values(array_filter(courses(), fn($c) => ($c['listed'] ?? true) !== false));
}

/**
 * Page copy in the current language: content/copy/{lang}/{name}.php (falls back to PT when a file is not translated).
 * Every page of the site keeps its text there; templates only lay it out.
 */
function page_copy(string $name): array
{
    static $cache = [];
    $l = lang();
    $f = ROOT . "/content/copy/{$l}/" . basename($name) . '.php';
    if (!is_file($f)) $f = ROOT . '/content/copy/pt/' . basename($name) . '.php';
    return $cache[$l][$name] ??= (is_file($f) ? require $f : []);
}

/** The three formats (Workshop, Formação, EQ 365): shared names/durations, per-page descriptions come from page_copy(). */
function formats(): array
{
    return page_copy('formats');
}

/** Page copy of a programme (content/copy/{lang}/programme-{id}.php). */
function programme_data(string $id): array
{
    return page_copy('programme-' . $id);
}

/** Damiana's round avatar: her photo if uploaded (config 'agent_photo'), otherwise her initials. */
function agent_avatar(): string
{
    $photo = cfg('agent_photo');
    if ($photo && asset_exists($photo)) return '<img src="' . e(asset($photo)) . '" alt="" width="96" height="96">';
    return e(implode('', array_map(fn($w) => mb_substr($w, 0, 1), array_slice(explode(' ', (string) cfg('agent_fullname')), 0, 2))));
}

/** Test/staging builds can switch pages off (config 'pages'); unset/null = every page on. */
function page_on(string $page): bool
{
    $p = cfg('pages');
    return !is_array($p) || in_array($page, $p, true);
}

/** In builds with pages switched off, turn links to those pages into plain text (used for article bodies). */
function strip_off_links(string $html): string
{
    if (!is_array(cfg('pages'))) return $html;
    $off = [];
    foreach (routes() as $key => $slugs) {
        if ($key !== 'home' && !page_on($key)) foreach (cfg('langs') as $l) $off[] = url($key, $l);
    }
    if (!$off) return $html;
    return preg_replace_callback('#<a\s[^>]*href="([^"]*)"[^>]*>(.*?)</a>#s', function ($m) use ($off) {
        foreach ($off as $u) if (str_starts_with($m[1], $u)) return $m[2];
        return $m[0];
    }, $html);
}

/** Nav link for a page. With the programmes list switched off ('courses_list' => false), "Programas" opens the first programme. */
function nav_url(string $page): string
{
    if ($page === 'courses' && cfg('courses_list') === false && ($c = programmes()[0] ?? null)) {
        return url('courses', null, $c['slug'][lang()]);
    }
    return url($page);
}

/** Published articles, newest first: content/posts.php + the back-office (includes/blog-store.php). Drafts and future dates are left out. */
function posts(): array
{
    return $GLOBALS['__blog_posts'] ??= array_values(array_filter(blog_all(), 'post_is_live'));
}

function find_course(string $slug, string $l): ?array
{
    foreach (courses() as $c) if (($c['slug'][$l] ?? null) === $slug && !empty($c['detail'])) return $c;
    return null;
}

/** Published article at /blog/$slug/; with $drafts, also unpublished ones (preview for the back-office). */
function find_post(string $slug, string $l, bool $drafts = false): ?array
{
    foreach ($drafts ? blog_all() : posts() as $p) if (($p['slug'][$l] ?? null) === $slug) return $p;
    return null;
}

/** Languages a post is published in (those it has a slug for), in config order. */
function post_langs(array $post): array
{
    return array_values(array_filter(cfg('langs'), fn($l) => !empty($post['slug'][$l])));
}

/** Language a post is shown in from the current page: the current one if it exists, else the default (PT). */
function post_lang(array $post): string
{
    return !empty($post['slug'][lang()]) ? lang() : cfg('default_lang');
}

function post_url(array $post): string
{
    $l = post_lang($post);
    return url('blog', $l, $post['slug'][$l]);
}

/** Cover image path. 'img' is 'blog/<slug>' or 'photos/<name>' (a bare name means photos/). */
function post_img(array $post): string
{
    $img = $post['img'] ?? '';
    if (str_starts_with($img, 'uploads/')) return $img . '.webp';   // uploaded in the back-office
    return 'assets/img/' . (str_contains($img, '/') ? $img : 'photos/' . $img) . '.webp';
}

/** Blog categories, in menu order: PT name => [slug per language, label per language]. Posts store the PT name in 'cat'. */
function blog_cats(): array
{
    static $c = null;
    return ($c ??= require ROOT . '/content/blog-cats.php')['cats'];
}

/** The three highlighted posts (blog and home page), as listed in content/blog-cats.php; newest posts fill any gap. */
function featured_posts(): array
{
    $want = blog_store()['featured'] ?? null;   // chosen in the back-office (article ids)
    $want ??= (require ROOT . '/content/blog-cats.php')['featured'] ?? [];
    $out = [];
    foreach ($want as $id) foreach (posts() as $p) if ($p['id'] === $id && !in_array($p, $out, true)) { $out[] = $p; break; }
    foreach (posts() as $p) { if (count($out) >= 3) break; if (!in_array($p, $out, true)) $out[] = $p; }
    return array_slice($out, 0, 3);
}

/** Category (PT name) of a post. */
function post_cat(array $post): string
{
    return $post['cat']['pt'] ?? (string) tr($post['cat']);
}

/** Blog category label in the UI language (categories are stored in PT). */
function cat_label(array $post): string
{
    $pt = post_cat($post);
    return blog_cats()[$pt]['label'][lang()] ?? $pt;
}

/** URL of a blog category page: /blog/categoria/{slug}/ (EN /en/blog/category/{slug}/). */
function cat_url(string $pt, ?string $l = null): string
{
    $l ??= lang();
    $slug = blog_cats()[$pt]['slug'][$l] ?? null;
    return $slug ? url('blog', $l) . t_in($l, 'blog.cat.seg') . '/' . rawurlencode($slug) . '/' : url('blog', $l);
}

/** Category (PT name) whose slug in language $l is $slug. */
function find_cat(string $slug, string $l): ?string
{
    foreach (blog_cats() as $pt => $c) if (($c['slug'][$l] ?? null) === $slug) return $pt;
    return null;
}

/** A UI string in a given language (for links into the other language). */
function t_in(string $l, string $key): string
{
    static $cache = [];
    $cache[$l] ??= require ROOT . "/lang/{$l}.php";
    return $cache[$l][$key] ?? $key;
}

/** BCP 47 tag for hreflang / lang attributes. */
function lang_tag(string $l): string { return $l === 'pt' ? 'pt-PT' : $l; }

function fmt_date(string $ymd): string
{
    $ts = strtotime($ymd);
    $m = (int) date('n', $ts);
    $months = lang() === 'pt'
        ? ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
        : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return lang() === 'pt'
        ? date('j', $ts) . ' ' . $months[$m - 1] . ' ' . date('Y', $ts)
        : $months[$m - 1] . ' ' . date('j, Y', $ts);
}

// ---- Security ------------------------------------------------------------
function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
    return $_SESSION['csrf'];
}

function booking_href(): string
{
    return cfg('booking_url') ?: url('contact') . '#form';
}

/** Inline SVG icon set (stroke icons, 24px grid). */
function icon(string $name, int $size = 20): string
{
    $paths = [
        'arrow'   => '<path d="M5 12h14M13 6l6 6-6 6"/>',
        'check'   => '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
        'mic'     => '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
        'phone'   => '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
        'mail'    => '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
        'pin'     => '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
        'calendar'=> '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
        'close'   => '<path d="M6 6l12 12M18 6L6 18"/>',
        'send'    => '<path d="M12 19V5M6 11l6-6 6 6"/>',
        'chat'    => '<path d="M4 5h16v11H9l-5 4z"/>',
        'whatsapp'=> '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z"/>',
        'clock'   => '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        'users'   => '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
        'target'  => '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
        'spark'   => '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
        'loop'    => '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
        'flask'   => '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7 15h10"/>',
        'menu'    => '<path d="M4 7h16M4 12h16M4 17h16"/>',
        'linkedin'=> '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>',
        'instagram'=> '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5v.01"/>',
        'facebook'=> '<path d="M14.5 21v-7.5h2.6l.4-3.2h-3V8.4c0-.9.3-1.6 1.6-1.6h1.6V4a21 21 0 0 0-2.4-.1c-2.4 0-4 1.4-4 4.1v2.3H8.5v3.2h2.8V21"/>',
        'youtube' => '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z"/>',
        'spotify' => '<circle cx="12" cy="12" r="9"/><path d="M7.5 9.6c3-.9 6.4-.6 9 .9M8 12.6c2.5-.7 5.2-.4 7.3.8M8.6 15.4c2-.5 3.9-.3 5.6.6"/>',
        'podcast' => '<circle cx="12" cy="10" r="2.2"/><path d="M12 14v7M7.8 15.2a6 6 0 1 1 8.4 0M5 18a9.5 9.5 0 1 1 14 0"/>',
        'globe'   => '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9s1.3-6.4 3.8-9z"/>',
        'chevron' => '<path d="M6 9l6 6 6-6"/>',
        'external'=> '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
        'building'=> '<path d="M4 21V5l8-3v19M12 8h8v13M4 21h16M8 7v.01M8 11v.01M8 15v.01M16 12v.01M16 16v.01"/>',
        'heart'   => '<path d="M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7.5 4.5 4.5 0 0 1 19.5 10C19.5 15.4 12 20 12 20z"/>',
        'shield'  => '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>',
        'bolt'    => '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
        'compass' => '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
        'chart'   => '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
        'monitor' => '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
        'layers'  => '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
        'lock'    => '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
        'device'  => '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
        'file'    => '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
        'eye'     => '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
        'eyeoff'  => '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.5 6.6C3.8 8.3 2 12 2 12s3.5 7 10 7c1.7 0 3.2-.4 4.5-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    ];
    $p = $paths[$name] ?? '';
    return '<svg class="ic" width="' . $size . '" height="' . $size . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $p . '</svg>';
}

// ---- Page building blocks -------------------------------------------------------------
/** Paragraph(s): a string or a list of strings, each as <p>. Optional class on each <p>. */
function paras($p, string $cls = ''): string
{
    $c = $cls !== '' ? ' class="' . e($cls) . '"' : '';
    return implode('', array_map(fn($s) => "<p{$c}>" . e($s) . '</p>', array_filter((array) $p, 'strlen')));
}

/**
 * Section header from page copy: 'k' eyebrow, 'h' title, 'sub' subtitle, 'p' paragraph(s).
 * $o: 'tag' (h2), 'dark' (bool), 'cls' (extra header class), 'id' (id on the title), 'p' => false to leave paragraphs out,
 *     'n' (chapter number: numbered eyebrow, label from 'k').
 */
function sec_head(array $c, array $o = []): string
{
    $tag  = $o['tag'] ?? 'h2';
    $dark = !empty($o['dark']);
    $out  = '<header class="section-head reveal' . (!empty($o['cls']) ? ' ' . e($o['cls']) : '') . '">';
    if (isset($o['n']))    $out .= '<p class="eyebrow chapter-k' . ($dark ? ' on-dark' : '') . '"><span class="chapter-n">' . sprintf('%02d', $o['n']) . '</span>' . e($c['k'] ?? '') . '</p>';
    elseif (!empty($c['k'])) $out .= '<p class="eyebrow' . ($dark ? ' on-dark' : '') . '">' . e($c['k']) . '</p>';
    if (!empty($c['h']))   $out .= "<{$tag} class=\"display\"" . (!empty($o['id']) ? ' id="' . e($o['id']) . '"' : '') . '>' . e($c['h']) . "</{$tag}>";
    if (!empty($c['sub'])) $out .= '<p class="section-sub">' . e($c['sub']) . '</p>';
    if (($o['p'] ?? true) && !empty($c['p'])) $out .= '<div class="section-text">' . paras($c['p']) . '</div>';
    return $out . '</header>';
}

/** Client logos (content/logos.php) whose image exists in assets/img/clients/, in the listed order. */
function client_logos(): array
{
    $all = (require ROOT . '/content/logos.php')['clients'] ?? [];
    return array_values(array_filter($all, fn($l) => is_file(ROOT . '/assets/img/clients/' . $l[0] . '.png')));
}

/** Escape a copy string and turn the {braced} part into a link (e.g. the Treino Inteligência Emocional® brand). */
function brace_link(string $s, string $href): string
{
    return preg_replace('/\{([^}]+)\}/u', '<a class="u-link" href="' . e($href) . '" target="_blank" rel="noopener">$1</a>', e($s));
}

/** Anchors of the parts of a programme page, in order (labels: lang keys prog.{id}). */
function prog_chapters(): array
{
    return ['why', 'objectives', 'contents', 'formats', 'approach', 'contact'];
}
