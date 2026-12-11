<?php
/**
 * Back-office for the blog: /admin/  (screens: /admin/?a=…)
 * One editor account; the password hash is in config.php ('admin_password_hash') until it is changed here
 * (then storage/blog/admin.json). Articles are stored by includes/blog-store.php.
 */
declare(strict_types=1);

set_lang('pt');
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store, private');
header('Referrer-Policy: same-origin');

$a = (string) ($_GET['a'] ?? ($_POST['a'] ?? 'list'));
$isPost = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
$wantsJson = in_array($a, ['ping', 'upload', 'clean'], true) || !empty($_POST['ajax']);

if ($a !== 'preview') {   // the preview renders the public page, which has its own inline scripts
    header("Content-Security-Policy: default-src 'self'; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-src https://www.youtube-nocookie.com https://player.vimeo.com; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
}

// ---- helpers -------------------------------------------------------------------------
function adm_render(string $tpl, array $vars = []): void
{
    extract($vars);
    ob_start();
    require ROOT . "/templates/admin/{$tpl}.php";
    $content = ob_get_clean();
    require ROOT . '/templates/admin/layout.php';
}

function adm_json(array $data, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function adm_flash(string $text, string $type = 'ok'): void { $_SESSION['adm_flash'] = [$type, $text]; }

function adm_take_flash(): ?array
{
    $f = $_SESSION['adm_flash'] ?? null;
    unset($_SESSION['adm_flash']);
    return $f;
}

/** The request comes from this site (CSRF token + Origin/Referer when the browser sends them). */
function adm_check_csrf(): bool
{
    $tok = (string) ($_POST['csrf'] ?? ($_SERVER['HTTP_X_CSRF'] ?? ''));
    if ($tok === '' || !hash_equals(csrf_token(), $tok)) return false;
    $src = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
    if ($src !== '' && $src !== 'null') {
        $host = parse_url($src, PHP_URL_HOST);
        $port = parse_url($src, PHP_URL_PORT);
        $self = $_SERVER['HTTP_HOST'] ?? '';
        if ($host && strcasecmp($host . ($port ? ':' . $port : ''), $self) !== 0 && strcasecmp((string) $host, (string) parse_url('//' . $self, PHP_URL_HOST)) !== 0) return false;
    }
    return true;
}

/** Login attempts per visitor: 5 wrong passwords lock the form for 15 minutes. */
function adm_attempts(?callable $change = null): array
{
    $f = BLOG_STORE_DIR . '/login-attempts.json';
    $key = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|eq');
    $all = is_file($f) ? (json_decode((string) file_get_contents($f), true) ?: []) : [];
    $now = time();
    foreach ($all as $k => $v) if (($v['t'] ?? 0) < $now - 86400) unset($all[$k]);
    $me = $all[$key] ?? ['n' => 0, 't' => $now, 'until' => 0];
    if ($change) {
        $me = $change($me, $now);
        $all[$key] = $me;
        if (!is_dir(BLOG_STORE_DIR)) @mkdir(BLOG_STORE_DIR, 0755, true);
        @file_put_contents($f, json_encode($all), LOCK_EX);
    }
    return $me;
}

function adm_locked_for(): int
{
    $me = adm_attempts();
    return max(0, (int) ($me['until'] ?? 0) - time());
}

function adm_post_rev(?array $p): string
{
    if (!$p) return '';
    unset($p['source']);
    return substr(md5(json_encode($p)), 0, 12);
}

/** Form values for an article (stored article, or what was just posted). */
function adm_form_from_post(?array $p): array
{
    $v = static fn($x, $l) => is_array($x ?? null) ? (string) ($x[$l] ?? '') : '';
    return [
        'id' => $p['id'] ?? '',
        'source' => $p['source'] ?? 'new',
        'title' => $v($p['title'] ?? null, 'pt'), 'slug' => $v($p['slug'] ?? null, 'pt'),
        'excerpt' => $v($p['excerpt'] ?? null, 'pt'), 'meta_title' => $v($p['meta_title'] ?? null, 'pt'), 'body' => $v($p['body'] ?? null, 'pt'),
        'en_title' => $v($p['title'] ?? null, 'en'), 'en_slug' => $v($p['slug'] ?? null, 'en'),
        'en_excerpt' => $v($p['excerpt'] ?? null, 'en'), 'en_meta_title' => $v($p['meta_title'] ?? null, 'en'), 'en_body' => $v($p['body'] ?? null, 'en'),
        'focus_kw' => $v($p['focus_kw'] ?? null, 'pt'), 'meta_desc' => $v($p['meta_desc'] ?? null, 'pt'), 'canonical' => $v($p['canonical'] ?? null, 'pt'),
        'en_focus_kw' => $v($p['focus_kw'] ?? null, 'en'), 'en_meta_desc' => $v($p['meta_desc'] ?? null, 'en'), 'en_canonical' => $v($p['canonical'] ?? null, 'en'),
        'og_img' => $p['og_img'] ?? '', 'noindex' => !empty($p['noindex']) ? '1' : '',
        'seo_score' => (string) ($p['seo_score']['pt'] ?? ''), 'en_seo_score' => (string) ($p['seo_score']['en'] ?? ''),
        'cat' => $p['cat']['pt'] ?? '',
        'img' => $p['img'] ?? '',
        'date' => $p['date'] ?? date('Y-m-d'),
        'status' => $p ? ($p['status'] ?? 'published') : 'draft',
        'rev' => adm_post_rev($p),
    ];
}

function adm_form_from_request(): array
{
    $f = [];
    foreach (['id', 'title', 'slug', 'excerpt', 'meta_title', 'body', 'en_title', 'en_slug', 'en_excerpt', 'en_meta_title', 'en_body', 'cat', 'img', 'date', 'status', 'rev',
              'focus_kw', 'meta_desc', 'canonical', 'en_focus_kw', 'en_meta_desc', 'en_canonical', 'og_img', 'noindex', 'seo_score', 'en_seo_score'] as $k) {
        $f[$k] = trim(str_replace("\r\n", "\n", (string) ($_POST[$k] ?? '')));
    }
    $f['status'] = $f['status'] === 'published' ? 'published' : 'draft';
    $f['noindex'] = $f['noindex'] === '1' ? '1' : '';
    return $f;
}

/** Is $img a cover the site can show (uploaded in the back-office or one of the site's own blog/photo images)? */
function adm_valid_img(string $img): bool
{
    if (!preg_match('#^(uploads/blog|blog|photos)/[a-z0-9][a-z0-9._-]*$#', $img)) return false;
    return is_file(ROOT . '/' . post_img(['img' => $img]));
}

/** One-line text field: spaces collapsed. */
function adm_line(string $s): string { return trim((string) preg_replace('/\s+/u', ' ', $s)); }

/** Canonical address typed in the back-office: '' or an absolute http(s) URL. Returns [value, error|null]. */
function adm_canonical(string $u): array
{
    $u = trim($u);
    if ($u === '') return ['', null];
    if (!preg_match('#^https?://[^\s/]+\.[^\s/]+#i', $u) || !filter_var($u, FILTER_VALIDATE_URL) || mb_strlen($u) > 300) {
        return ['', 'Escreva o endereço completo, a começar por https://'];
    }
    return [$u, null];
}

/** SEO score computed in the browser (0–100), or null. */
function adm_score(string $v): ?int { return $v !== '' && ctype_digit($v) ? min(100, (int) $v) : null; }

/**
 * Check the form and build the article to store. Returns [post|null, errors(field => message)].
 * $existing: the article being edited (null for a new one).
 */
function adm_build_post(array $f, ?array $existing, bool $strict = true): array
{
    $err = [];
    $publish = $f['status'] === 'published';
    $title = preg_replace('/\s+/u', ' ', $f['title']);
    if ($title === '') $err['title'] = 'Escreva o título do artigo.';
    elseif (mb_strlen($title) > 200) $err['title'] = 'O título é demasiado longo (máx. 200 caracteres).';

    $slug = blog_slugify($f['slug'] !== '' ? $f['slug'] : $title);
    if ($slug === '' && $title !== '') $err['slug'] = 'Endereço inválido: use letras e números.';
    elseif (in_array($slug, ['categoria', 'category'], true)) $err['slug'] = 'Este endereço está reservado. Escolha outro.';

    $cats = blog_cats();
    if (!isset($cats[$f['cat']])) $err['cat'] = 'Escolha um tema.';

    $excerpt = preg_replace('/\s+/u', ' ', $f['excerpt']);
    if ($publish && $excerpt === '') $err['excerpt'] = 'Escreva o resumo (aparece na lista do blog e no Google).';
    elseif (mb_strlen($excerpt) > 160) $err['excerpt'] = 'O resumo tem ' . mb_strlen($excerpt) . ' caracteres; o máximo é 160.';

    $metaTitle = preg_replace('/\s+/u', ' ', $f['meta_title']);
    if (mb_strlen($metaTitle) > 70) $err['meta_title'] = 'O título para o Google tem ' . mb_strlen($metaTitle) . ' caracteres; o máximo é 70.';

    // SEO (optional): keyword, Google description, social image, hidden from search engines, original address
    $kw = adm_line($f['focus_kw']);
    if (mb_strlen($kw) > 80) $err['focus_kw'] = 'A palavra-chave é demasiado longa (máx. 80 caracteres).';
    $metaDesc = adm_line($f['meta_desc']);
    if (mb_strlen($metaDesc) > 160) $err['meta_desc'] = 'A descrição tem ' . mb_strlen($metaDesc) . ' caracteres; o máximo é 160.';
    [$canonical, $e] = adm_canonical($f['canonical']);
    if ($e) $err['canonical'] = $e;
    $ogImg = $f['og_img'];
    if ($ogImg !== '' && !adm_valid_img($ogImg)) { $err['og_img'] = 'A imagem para redes sociais não foi encontrada. Escolha-a de novo.'; $ogImg = ''; }

    $body = blog_clean_html($f['body']);
    $bodyText = trim(strip_tags($body));
    if ($publish && $bodyText === '') $err['body'] = 'O artigo ainda não tem texto.';

    $img = $f['img'];
    if ($img !== '' && !adm_valid_img($img)) { $err['img'] = 'A imagem de capa não foi encontrada. Escolha-a de novo.'; $img = ''; }
    if ($publish && $img === '') $err['img'] = 'Escolha uma imagem de capa.';

    $date = $f['date'];
    $d = DateTime::createFromFormat('Y-m-d', $date);
    if (!$d || $d->format('Y-m-d') !== $date) { $err['date'] = 'Data inválida.'; $date = date('Y-m-d'); }

    // English version (optional)
    $en = ['title' => preg_replace('/\s+/u', ' ', $f['en_title']), 'excerpt' => preg_replace('/\s+/u', ' ', $f['en_excerpt']),
           'meta_title' => preg_replace('/\s+/u', ' ', $f['en_meta_title']), 'body' => blog_clean_html($f['en_body'])];
    $hasEn = $en['title'] !== '' || trim(strip_tags($en['body'])) !== '' || $en['excerpt'] !== '';
    $enSlug = '';
    if ($hasEn) {
        if ($en['title'] === '') $err['en_title'] = 'Falta o título em inglês (ou apague o resto da versão inglesa).';
        if (trim(strip_tags($en['body'])) === '') $err['en_body'] = 'Falta o texto em inglês (ou apague o resto da versão inglesa).';
        if ($publish && $en['excerpt'] === '') $err['en_excerpt'] = 'Escreva o resumo em inglês.';
        if (mb_strlen($en['excerpt']) > 160) $err['en_excerpt'] = 'O resumo em inglês tem ' . mb_strlen($en['excerpt']) . ' caracteres; o máximo é 160.';
        if (mb_strlen($en['meta_title']) > 70) $err['en_meta_title'] = 'Máximo 70 caracteres.';
        $en['focus_kw'] = adm_line($f['en_focus_kw']);
        if (mb_strlen($en['focus_kw']) > 80) $err['en_focus_kw'] = 'A palavra-chave é demasiado longa (máx. 80 caracteres).';
        $en['meta_desc'] = adm_line($f['en_meta_desc']);
        if (mb_strlen($en['meta_desc']) > 160) $err['en_meta_desc'] = 'A descrição tem ' . mb_strlen($en['meta_desc']) . ' caracteres; o máximo é 160.';
        [$en['canonical'], $e] = adm_canonical($f['en_canonical']);
        if ($e) $err['en_canonical'] = $e;
        $enSlug = blog_slugify($f['en_slug'] !== '' ? $f['en_slug'] : $en['title']);
        if (in_array($enSlug, ['categoria', 'category'], true)) $err['en_slug'] = 'Este endereço está reservado. Escolha outro.';
    }

    // Addresses must be unique (drafts included)
    $selfId = $existing['id'] ?? null;
    foreach (blog_all() as $o) {
        if ($o['id'] === $selfId) continue;
        if ($slug !== '' && ($o['slug']['pt'] ?? null) === $slug) $err['slug'] = 'Já existe um artigo com este endereço: «' . ($o['title']['pt'] ?? '') . '». Altere o endereço.';
        if ($enSlug !== '' && ($o['slug']['en'] ?? null) === $enSlug) $err['en_slug'] = 'Já existe um artigo em inglês com este endereço.';
    }

    $now = date('Y-m-d');
    $p = [
        'status' => $publish ? 'published' : 'draft',
        'date' => $date,
        'modified' => $existing && $publish && $date < $now ? $now : $date,
        'mins' => blog_minutes($body),
        'tone' => $existing['tone'] ?? 'blue',
        'img' => $img,
        'slug' => ['pt' => $slug],
        'cat' => ['pt' => $f['cat']],
        'title' => ['pt' => $title],
        'excerpt' => ['pt' => $excerpt],
        'body' => ['pt' => blog_body_without_base($body)],
    ];
    if ($metaTitle !== '') $p['meta_title'] = ['pt' => $metaTitle];
    if ($kw !== '') $p['focus_kw'] = ['pt' => $kw];
    if ($metaDesc !== '') $p['meta_desc'] = ['pt' => $metaDesc];
    if ($canonical !== '') $p['canonical'] = ['pt' => $canonical];
    if (($sc = adm_score($f['seo_score'])) !== null) $p['seo_score'] = ['pt' => $sc];
    if ($hasEn) {
        $p['slug']['en'] = $enSlug;
        $p['title']['en'] = $en['title'];
        $p['excerpt']['en'] = $en['excerpt'];
        $p['body']['en'] = blog_body_without_base($en['body']);
        if ($en['meta_title'] !== '') $p['meta_title']['en'] = $en['meta_title'];
        if ($en['focus_kw'] !== '') $p['focus_kw']['en'] = $en['focus_kw'];
        if ($en['meta_desc'] !== '') $p['meta_desc']['en'] = $en['meta_desc'];
        if ($en['canonical'] !== '') $p['canonical']['en'] = $en['canonical'];
        if (($sc = adm_score($f['en_seo_score'])) !== null) $p['seo_score']['en'] = $sc;
    }
    if ($ogImg !== '') $p['og_img'] = $ogImg;
    if ($f['noindex'] === '1') $p['noindex'] = true;
    // Old addresses keep working (301) once an article has been public
    $old = $existing['old_slugs'] ?? [];
    if ($existing && post_is_live($existing)) {
        foreach (['pt', 'en'] as $l) {
            $was = $existing['slug'][$l] ?? '';
            if ($was !== '' && $was !== ($p['slug'][$l] ?? '')) $old[$l][] = $was;
        }
    }
    foreach ($old as $l => $list) {
        $list = array_values(array_unique(array_filter($list, fn($s) => $s !== ($p['slug'][$l] ?? ''))));
        if ($list) $old[$l] = $list; else unset($old[$l]);
    }
    if ($old) $p['old_slugs'] = $old;
    $p['created'] = $existing['created'] ?? date('c');
    $p['updated'] = date('c');
    return [$err ? null : $p, $err];
}

/** Automatic title/description of a page in each language (what it shows without back-office changes). */
function adm_seo_auto(string $key): array
{
    $auto = [];
    foreach (cfg('langs') as $l) { set_lang($l); $auto[$l] = seo_auto($key); }
    set_lang('pt');
    return $auto;
}

/** Form values for the SEO of a page: [lang => [title, desc, kw, score]] + img. */
function adm_seo_form(string $key): array
{
    $e = seo_pages_store()[$key] ?? [];
    $f = ['img' => (string) ($e['img'] ?? '')];
    foreach (cfg('langs') as $l) {
        foreach (['title', 'desc', 'kw'] as $k) $f[$l][$k] = (string) ($e[$l][$k] ?? '');
        $f[$l]['score'] = isset($e[$l]['score']) ? (string) $e[$l]['score'] : '';
    }
    return $f;
}

/** Check the posted SEO of a page. Returns [entry to store (empty = automatic), form values, errors]. */
function adm_seo_build(string $key, array $auto): array
{
    $f = ['img' => trim((string) ($_POST['img'] ?? ''))];
    $err = [];
    $entry = [];
    foreach (cfg('langs') as $l) {
        $p = $l === 'pt' ? '' : $l . '_';
        $x = ['title' => adm_line((string) ($_POST[$p . 'title'] ?? '')), 'desc' => adm_line((string) ($_POST[$p . 'desc'] ?? '')), 'kw' => adm_line((string) ($_POST[$p . 'kw'] ?? ''))];
        $f[$l] = $x + ['score' => (string) ($_POST[$p . 'score'] ?? '')];
        if (mb_strlen($x['title']) > 70) $err[$p . 'title'] = 'O título tem ' . mb_strlen($x['title']) . ' caracteres; o máximo é 70.';
        if (mb_strlen($x['desc']) > 160) $err[$p . 'desc'] = 'A descrição tem ' . mb_strlen($x['desc']) . ' caracteres; o máximo é 160.';
        if (mb_strlen($x['kw']) > 80) $err[$p . 'kw'] = 'A palavra-chave é demasiado longa (máx. 80 caracteres).';
        if ($x['title'] === ($auto[$l]['title'] ?? null)) $x['title'] = '';   // same as automatic: keep following content/copy/
        if ($x['desc'] === ($auto[$l]['desc'] ?? null)) $x['desc'] = '';
        $x = array_filter($x, fn($v) => $v !== '');
        if (isset($x['kw']) && ($sc = adm_score($f[$l]['score'])) !== null) $x['score'] = $sc;
        if ($x) $entry[$l] = $x;
    }
    if ($f['img'] !== '' && !adm_valid_img($f['img'])) { $err['img'] = 'A imagem não foi encontrada. Escolha-a de novo.'; $f['img'] = ''; }
    if ($f['img'] !== '') $entry['img'] = $f['img'];
    return [$entry, $f, $err];
}

/** Preview: the article as the public page shows it, built from the form (nothing is saved). */
function adm_preview(array $f, ?array $existing): void
{
    $f['status'] = 'published';
    [$p] = adm_build_post($f, $existing);
    if (!$p) {   // incomplete form: still show what there is
        $p = [
            'date' => $f['date'] ?: date('Y-m-d'), 'mins' => blog_minutes(blog_clean_html($f['body'])), 'img' => adm_valid_img($f['img']) ? $f['img'] : '',
            'slug' => ['pt' => blog_slugify($f['slug'] ?: $f['title']) ?: 'pre-visualizacao'], 'cat' => ['pt' => isset(blog_cats()[$f['cat']]) ? $f['cat'] : array_key_first(blog_cats())],
            'title' => ['pt' => $f['title'] ?: 'Sem título'], 'excerpt' => ['pt' => $f['excerpt']], 'body' => ['pt' => blog_clean_html($f['body'])],
        ];
        if ($f['en_title'] !== '') { $p['slug']['en'] = blog_slugify($f['en_slug'] ?: $f['en_title']); $p['title']['en'] = $f['en_title']; $p['excerpt']['en'] = $f['en_excerpt']; $p['body']['en'] = blog_clean_html($f['en_body']); }
    }
    foreach ($p['body'] as $l => $b) $p['body'][$l] = blog_body_with_base($b);
    $p['id'] = $existing['id'] ?? '__preview';
    $p['preview'] = true;
    $l = ($_POST['plang'] ?? 'pt') === 'en' && !empty($p['slug']['en']) ? 'en' : 'pt';
    set_lang($l);
    $GLOBALS['current_page'] = 'blog';
    $GLOBALS['current_data'] = ['post' => $p];
    render('post', ['post' => $p]);
}

// ---- no password configured yet -----------------------------------------------------
if (admin_password_hash() === '') {
    if ($wantsJson) adm_json(['ok' => false, 'error' => 'Backoffice sem palavra-passe.'], 503);
    adm_render('setup', ['title' => 'Configurar o backoffice']);
    exit;
}

// ---- public actions: login / ping ------------------------------------------------------
if ($a === 'ping') {
    if (is_admin()) $_SESSION['admin_t'] = time();
    adm_json(['ok' => is_admin(), 'csrf' => csrf_token()]);
}

if ($a === 'login') {
    if (is_admin() && !$isPost) redirect(admin_url());
    $error = null;
    $locked = adm_locked_for();
    if ($isPost) {
        if (!adm_check_csrf()) {
            $error = 'A página expirou. Tente de novo.';
        } elseif ($locked > 0) {
            $error = 'Demasiadas tentativas. Aguarde ' . (int) ceil($locked / 60) . ' min.';
        } elseif (password_verify((string) ($_POST['password'] ?? ''), admin_password_hash())) {
            adm_attempts(fn($me, $now) => ['n' => 0, 't' => $now, 'until' => 0]);
            session_regenerate_id(true);
            $_SESSION['admin'] = 1;
            $_SESSION['admin_v'] = admin_pass_version();
            $_SESSION['admin_t'] = time();
            unset($_SESSION['csrf']);
            if ($wantsJson) adm_json(['ok' => true, 'csrf' => csrf_token()]);
            $next = (string) ($_POST['next'] ?? '');
            redirect(str_starts_with($next, admin_url()) && !str_contains($next, "\n") ? $next : admin_url());
        } else {
            usleep(600000);
            $me = adm_attempts(function ($me, $now) {
                if ($me['t'] < $now - 900) $me = ['n' => 0, 't' => $now, 'until' => 0];
                $me['n']++;
                $me['t'] = $now;
                if ($me['n'] >= 5) { $me['until'] = $now + 900; $me['n'] = 0; }
                return $me;
            });
            $error = ($me['until'] ?? 0) > time() ? 'Demasiadas tentativas. Aguarde 15 min.' : 'Palavra-passe errada.';
        }
        if ($wantsJson) adm_json(['ok' => false, 'error' => $error, 'csrf' => csrf_token()], 401);
    }
    adm_render('login', ['title' => 'Entrar', 'error' => $error, 'next' => (string) ($_GET['next'] ?? ($_POST['next'] ?? ''))]);
    exit;
}

// ---- everything else needs the editor to be logged in ----------------------------------
if (is_admin() && time() - (int) ($_SESSION['admin_t'] ?? 0) > 12 * 3600) {   // 12 h without activity
    unset($_SESSION['admin'], $_SESSION['admin_v'], $_SESSION['admin_t']);
}
if (!is_admin()) {
    if ($wantsJson) adm_json(['ok' => false, 'error' => 'login', 'csrf' => csrf_token()], 401);
    if ($isPost && $a === 'logout') redirect(admin_url(['a' => 'login']));
    redirect(admin_url(['a' => 'login'] + ($isPost ? [] : ['next' => $_SERVER['REQUEST_URI'] ?? ''])));
}
$_SESSION['admin_t'] = time();

if ($isPost && !adm_check_csrf()) {
    if ($wantsJson) adm_json(['ok' => false, 'error' => 'csrf', 'csrf' => csrf_token()], 403);
    adm_flash('A página tinha expirado e nada foi alterado. Tente de novo.', 'error');
    redirect(admin_url());
}

try {
    switch ($a) {
        case 'logout':
            if (!$isPost) redirect(admin_url());
            unset($_SESSION['admin'], $_SESSION['admin_v'], $_SESSION['admin_t']);
            session_regenerate_id(true);
            redirect(admin_url(['a' => 'login', 'out' => 1]));

        case 'upload':   // image for the cover or the text (AJAX)
            if (!$isPost) adm_json(['ok' => false], 405);
            if (empty($_FILES) && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {   // bigger than post_max_size: PHP dropped it
                adm_json(['ok' => false, 'error' => 'A imagem é demasiado grande para o servidor (máximo ' . ini_get('upload_max_filesize') . ').'], 413);
            }
            $r = blog_save_image($_FILES['image'] ?? [], (string) ($_POST['name'] ?? 'imagem'));
            adm_json(['ok' => true] + $r);

        case 'clean':    // pasted text → the HTML the article accepts (same rules as when saving)
            if (!$isPost) adm_json(['ok' => false], 405);
            adm_json(['ok' => true, 'html' => blog_clean_html((string) ($_POST['html'] ?? ''))]);

        case 'preview':
            if (!$isPost) redirect(admin_url());
            $f = adm_form_from_request();
            adm_preview($f, $f['id'] !== '' ? blog_find_id($f['id']) : null);
            exit;

        case 'edit':
            $id = (string) ($_GET['id'] ?? '');
            $p = $id !== '' ? blog_find_id($id) : null;
            if ($id !== '' && !$p) { adm_flash('Esse artigo já não existe.', 'error'); redirect(admin_url()); }
            adm_render('edit', ['title' => $p ? 'Editar artigo' : 'Novo artigo', 'f' => adm_form_from_post($p), 'post' => $p, 'errors' => []]);
            exit;

        case 'save':
            if (!$isPost) redirect(admin_url());
            $f = adm_form_from_request();
            $existing = $f['id'] !== '' ? blog_find_id($f['id']) : null;
            if ($f['id'] !== '' && !$existing) { adm_flash('Esse artigo foi apagado entretanto. O texto não foi guardado.', 'error'); redirect(admin_url()); }
            [$p, $errors] = adm_build_post($f, $existing);
            if ($existing && $f['rev'] !== '' && $f['rev'] !== adm_post_rev($existing) && empty($_POST['force'])) {
                $errors['_rev'] = 'Este artigo foi alterado noutra janela depois de o abrir. Se gravar agora, essas alterações perdem-se.';
                $p = null;
            }
            if (!$p) {
                $f['source'] = $existing['source'] ?? 'new';
                adm_render('edit', ['title' => $existing ? 'Editar artigo' : 'Novo artigo', 'f' => $f, 'post' => $existing, 'errors' => $errors]);
                exit;
            }
            $id = $existing['id'] ?? ('a-' . date('ymd') . '-' . bin2hex(random_bytes(3)));
            try {
                blog_store_update(function ($s) use ($id, $p) {
                    $s['posts'][$id] = $p;
                    unset($s['deleted'][$id]);
                    return $s;
                });
            } catch (RuntimeException $ex) {   // keep the text on screen
                $f['source'] = $existing['source'] ?? 'new';
                adm_render('edit', ['title' => $existing ? 'Editar artigo' : 'Novo artigo', 'f' => $f, 'post' => $existing, 'errors' => ['_store' => 'Não foi possível guardar: ' . $ex->getMessage()]]);
                exit;
            }
            $saved = blog_find_id($id);
            $st = post_status($saved);
            adm_flash(match ($st) {
                'published' => 'Artigo publicado e visível no blog.',
                'scheduled' => 'Artigo agendado: aparece no blog a ' . fmt_date($saved['date']) . '.',
                default => 'Rascunho guardado. Não está visível no site.',
            });
            redirect(admin_url(['a' => 'edit', 'id' => $id, 'saved' => 1]));

        case 'delete':
            if (!$isPost) redirect(admin_url());
            $id = (string) ($_POST['id'] ?? '');
            $p = blog_find_id($id);
            if (!$p) redirect(admin_url());
            blog_store_update(function ($s) use ($id) {
                unset($s['posts'][$id]);
                if (isset(blog_seed()[$id])) $s['deleted'][$id] = date('c');
                if (is_array($s['featured'] ?? null)) $s['featured'] = array_values(array_diff($s['featured'], [$id]));
                return $s;
            });
            adm_flash('Artigo apagado: «' . ($p['title']['pt'] ?? '') . '».');
            redirect(admin_url());

        case 'restore':   // back to the imported version of an edited article
            if (!$isPost) redirect(admin_url());
            $id = (string) ($_POST['id'] ?? '');
            if (isset(blog_seed()[$id])) {
                blog_store_update(function ($s) use ($id) { unset($s['posts'][$id], $s['deleted'][$id]); return $s; });
                adm_flash('Repusemos a versão original do artigo.');
            }
            redirect(admin_url(['a' => 'edit', 'id' => $id]));

        case 'featured':
            if (!$isPost) redirect(admin_url());
            $ids = [];
            $live = array_column(posts(), 'id');
            foreach ((array) ($_POST['featured'] ?? []) as $id) if (in_array($id, $live, true) && !in_array($id, $ids, true)) $ids[] = (string) $id;
            blog_store_update(function ($s) use ($ids) { $s['featured'] = array_slice($ids, 0, 3); return $s; });
            adm_flash('Destaques atualizados (blog e página inicial).');
            redirect(admin_url() . '#destaques');

        case 'seo':   // SEO of the site's fixed pages
            adm_render('seo-list', ['title' => 'SEO das páginas', 'pages' => seo_page_list()]);
            exit;

        case 'seo-edit':
            $key = (string) ($_GET['key'] ?? '');
            $pages = seo_page_list();
            if (!isset($pages[$key])) { adm_flash('Essa página não existe.', 'error'); redirect(admin_url(['a' => 'seo'])); }
            $auto = adm_seo_auto($key);
            $f = adm_seo_form($key);
            $errors = [];
            if ($isPost) {
                if (!empty($_POST['reset'])) {
                    seo_pages_update(function ($s) use ($key) { unset($s[$key]); return $s; });
                    adm_flash('A página voltou ao título e à descrição automáticos.');
                    redirect(admin_url(['a' => 'seo-edit', 'key' => $key]));
                }
                [$entry, $f, $errors] = adm_seo_build($key, $auto);
                if (!$errors) {
                    seo_pages_update(function ($s) use ($key, $entry) {
                        if ($entry) $s[$key] = $entry; else unset($s[$key]);
                        return $s;
                    });
                    adm_flash('SEO da página guardado.');
                    redirect(admin_url(['a' => 'seo-edit', 'key' => $key, 'saved' => 1]));
                }
            }
            adm_render('seo-edit', ['title' => 'SEO: ' . $pages[$key][0], 'key' => $key, 'label' => $pages[$key][0], 'auto' => $auto, 'f' => $f, 'errors' => $errors]);
            exit;

        case 'password':
            $error = null;
            if ($isPost) {
                $cur = (string) ($_POST['current'] ?? '');
                $new = (string) ($_POST['new'] ?? '');
                $rep = (string) ($_POST['repeat'] ?? '');
                if (!password_verify($cur, admin_password_hash())) $error = 'A palavra-passe atual está errada.';
                elseif (mb_strlen($new) < 10) $error = 'A nova palavra-passe deve ter pelo menos 10 caracteres.';
                elseif ($new !== $rep) $error = 'As duas palavras-passe novas não são iguais.';
                else {
                    if (!is_dir(BLOG_STORE_DIR)) @mkdir(BLOG_STORE_DIR, 0755, true);
                    if (@file_put_contents(BLOG_STORE_DIR . '/admin.json', json_encode(['hash' => password_hash($new, PASSWORD_DEFAULT), 'changed' => date('c')]), LOCK_EX) === false) {
                        $error = 'Não foi possível gravar (permissões da pasta storage).';
                    } else {
                        $_SESSION['admin_v'] = admin_pass_version();
                        session_regenerate_id(true);
                        adm_flash('Palavra-passe alterada.');
                        redirect(admin_url());
                    }
                }
            }
            adm_render('password', ['title' => 'Alterar palavra-passe', 'error' => $error]);
            exit;

        default:
            adm_render('list', ['title' => 'Artigos do blog', 'all' => blog_all()]);
            exit;
    }
} catch (RuntimeException $ex) {
    if ($wantsJson) adm_json(['ok' => false, 'error' => $ex->getMessage()], 400);
    adm_flash($ex->getMessage(), 'error');
    redirect(admin_url());
}
