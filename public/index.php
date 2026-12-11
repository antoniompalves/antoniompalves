<?php
/**
 * EQTraining.pt — front controller.
 * All requests are routed here by .htaccess.
 *   /                                     → PT home          /en/                           → EN home
 *   /sobre                                → about            /en/about
 *   /inteligencia-emocional-nas-empresas  → IE at work       /en/emotional-intelligence-at-work
 *   /programas, /programas/{slug}         → programmes       /en/programmes, /en/programmes/{slug}
 *   /a-nossa-abordagem                    → approach         /en/our-approach
 *   /blog, /blog/{slug}, /blog/categoria/{slug}              /en/blog, /en/blog/{slug}, /en/blog/category/{slug}
 *   /contactos                            → contact          /en/contact
 * Addresses of the previous structure (/cursos, /servicos, /imprensa…) answer with a 301 to their new place.
 */
declare(strict_types=1);

$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
session_start();
require __DIR__ . '/includes/helpers.php';

$cfg = cfg();

// ---- Parse path -----------------------------------------------------------
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$base = rtrim($cfg['base_url'], '/');
if ($base !== '' && str_starts_with($path, $base)) {
    $path = substr($path, strlen($base));
}
$segments = array_values(array_filter(explode('/', trim($path, '/')), 'strlen'));
if (($segments[0] ?? '') === 'index.php') array_shift($segments);   // /index.php or /folder/index.php = home
$segments = array_map('rawurldecode', $segments);

// ---- Back-office (blog articles) --------------------------------------------
if (($segments[0] ?? '') === 'admin') {
    require __DIR__ . '/includes/admin.php';
    exit;
}

$lang = $cfg['default_lang'];
if (isset($segments[0]) && in_array($segments[0], $cfg['langs'], true) && $segments[0] !== $cfg['default_lang']) {
    $lang = array_shift($segments);
}
// Allow /pt/... as an alias of the default language
if (isset($segments[0]) && $segments[0] === $cfg['default_lang']) {
    redirect(url('home', $cfg['default_lang']) . implode('/', array_slice($segments, 1)), 301);
}
set_lang($lang);

// ---- sitemap.xml / robots.txt ------------------------------------------
if (count($segments) === 1 && in_array($segments[0], ['sitemap.xml', 'robots.txt'], true)) {
    $special = $segments[0];
    require __DIR__ . '/includes/sitemap.php';
    exit;
}

// ---- Contact / lead POST endpoint ----------------------------------------
if (($segments[0] ?? '') === 'api' && ($segments[1] ?? '') === 'lead') {
    require __DIR__ . '/includes/lead.php';
    exit;
}

// ---- Old addresses (previous structure) → 301 to the new ones ------------
$legacy = legacy_routes()[$lang] ?? [];
if (isset($segments[0], $legacy[$segments[0]]) && routes()[$legacy[$segments[0]]][$lang] !== $segments[0]) {
    $to = $legacy[$segments[0]];
    $target = url($to, $lang);
    if ($to === 'courses' && isset($segments[1])) $target = legacy_course_url($segments[1], $lang);
    redirect($target, 301);
}

// ---- Resolve page key from localized slug -------------------------------
$routes = routes();                        // page key => [pt slug, en slug]
$first  = $segments[0] ?? '';
$page   = null;
foreach ($routes as $key => $slugs) {
    if ($slugs[$lang] === $first) { $page = $key; break; }
}

$params = ['slug' => $segments[1] ?? null];
$tpl    = null;
$data   = [];

if ($page !== null && !page_on($page)) $page = null;   // switched off in config 'pages'
if (cfg('noindex')) header('X-Robots-Tag: noindex, nofollow');

switch ($page) {
    case 'home':
        if (count($segments) === 0) $tpl = 'home';
        break;
    case 'courses':
        if ($params['slug'] === null) {
            if (cfg('courses_list') !== false) $tpl = 'courses';
        } elseif ($course = find_course($params['slug'], $lang)) {
            $tpl = $course['template'] ?? 'course';
            $data['course'] = $course;
        } elseif (array_key_exists($params['slug'], legacy_slugs()[$lang] ?? [])) {
            redirect(legacy_course_url($params['slug'], $lang), 301);   // old slug under the new prefix
        }
        break;
    case 'blog':
        if ($params['slug'] === null) {
            $tpl = 'blog';
        } elseif ($params['slug'] === t('blog.cat.seg') && isset($segments[2]) && count($segments) === 3 && ($cat = find_cat($segments[2], $lang))) {
            $tpl = 'blog';
            $data['cat'] = $cat;
        } elseif (count($segments) === 2 && ($post = find_post($params['slug'], $lang, is_admin()))) {
            $tpl = 'post';
            $data['post'] = $post;
            if (!post_is_live($post)) header('X-Robots-Tag: noindex, nofollow');   // draft seen by the back-office user
        } elseif (count($segments) === 2 && ($moved = find_moved_post($params['slug'], $lang))) {
            redirect(url('blog', $lang, $moved['slug'][$lang]), 301);   // address changed in the back-office
        }
        break;
    case 'about':
    case 'ie':
    case 'approach':
    case 'contact':
    case 'privacy':
        if ($params['slug'] === null) $tpl = $page;
        break;
}

if ($tpl === null) {
    http_response_code(404);
    $tpl  = '404';
    $page = '404';
}

$GLOBALS['current_page'] = $page;
$GLOBALS['current_data'] = $data;

render($tpl, $data);
