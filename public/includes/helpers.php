<?php
declare(strict_types=1);

const ROOT = __DIR__ . '/..';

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
        'home'    => ['pt' => '',          'en' => ''],
        'services'=> ['pt' => 'servicos',  'en' => 'services'],
        'courses' => ['pt' => 'cursos',    'en' => 'courses'],
        'about'   => ['pt' => 'sobre',     'en' => 'about'],
        'press'   => ['pt' => 'imprensa',  'en' => 'press'],
        'blog'    => ['pt' => 'blog',      'en' => 'blog'],
        'contact' => ['pt' => 'contactos', 'en' => 'contact'],
        'privacy' => ['pt' => 'politica-de-privacidade', 'en' => 'privacy-policy'],
    ];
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

/** Programmes shown in grids, menus and forms. The app page ('listed' => false) is part of every programme, not one of them. */
function programmes(): array
{
    return array_values(array_filter(courses(), fn($c) => ($c['listed'] ?? true) !== false));
}

/** The follow-up app page (catalogue entry with 'variant' => 'app'), or null when the build leaves it out. */
function app_page(): ?array
{
    foreach (courses() as $c) if (($c['variant'] ?? '') === 'app' && !empty($c['detail'])) return $c;
    return null;
}

/** Page copy of a programme in the common 8-part structure (content/programmes/{id}.php). */
function programme_data(string $id): array
{
    $f = ROOT . '/content/programmes/' . basename($id) . '.php';
    return is_file($f) ? require $f : [];
}

/** Shared parts of the programme pages (anchors, customisation steps, follow-up). */
function programme_common(): array
{
    static $c = null;
    return $c ??= require ROOT . '/content/programme-common.php';
}

/** Anchors of the 8 parts of a programme page, in the current language. */
function chapter_ids(): array
{
    return programme_common()['ids'][lang()] ?? programme_common()['ids']['pt'];
}

/** Section head of part $n (1–8) of a programme page: "01 · Apresentação do programa", title and optional lead. */
function chapter_head(int $n, string $h, string $lead = '', bool $dark = false): string
{
    return '<header class="section-head reveal">'
        . '<p class="eyebrow chapter-k' . ($dark ? ' on-dark' : '') . '"><span class="chapter-n">' . sprintf('%02d', $n) . '</span>' . e(t('prog.c' . $n)) . '</p>'
        . '<h2 class="display">' . e($h) . '</h2>'
        . ($lead !== '' ? '<p class="section-lead">' . e($lead) . '</p>' : '')
        . '</header>';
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

function posts(): array
{
    static $p = null;
    if ($p === null) {
        $p = require ROOT . '/content/posts.php';
        usort($p, fn($a, $b) => strcmp($b['date'], $a['date']));
    }
    return $p;
}

function find_course(string $slug, string $l): ?array
{
    foreach (courses() as $c) if (($c['slug'][$l] ?? null) === $slug && !empty($c['detail'])) return $c;
    return null;
}

function find_post(string $slug, string $l): ?array
{
    foreach (posts() as $p) if (($p['slug'][$l] ?? null) === $slug) return $p;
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
    return 'assets/img/' . (str_contains($img, '/') ? $img : 'photos/' . $img) . '.webp';
}

/** Blog category label in the UI language (categories are stored in PT). */
function cat_label(array $post): string
{
    $pt = $post['cat']['pt'] ?? tr($post['cat']);
    return has_t('cat.' . $pt) ? t('cat.' . $pt) : $pt;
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
