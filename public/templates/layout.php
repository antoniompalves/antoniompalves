<?php
$page   = $GLOBALS['current_page'] ?? 'home';
$data   = $GLOBALS['current_data'] ?? [];
$brandName = cfg('site_name');
$detail = isset($data['course']) || isset($data['post']) || isset($data['cat']);
// Page copy file holding each page's SEO title/description (includes/seo.php)
$seoFile = seo_copy_file($page);
$seo = $seoFile ? (page_copy($seoFile)['seo'] ?? []) : [];
// Title & description: explicit override (set by the template) > page copy SEO > lang SEO strings > site default
if (!empty($GLOBALS['page_title_full']))            $title = $GLOBALS['page_title_full'];
elseif (!$detail && !empty($seo['title']))           $title = $seo['title'];
elseif (!$detail && has_t("seo.$page.title"))        $title = t("seo.$page.title");
elseif (!empty($GLOBALS['page_title']))              $title = $GLOBALS['page_title'] . ' | ' . $brandName;
else                                                 $title = t('meta.title');
if (!empty($GLOBALS['page_desc']))                   $desc = $GLOBALS['page_desc'];
elseif (!$detail && !empty($seo['desc']))            $desc = $seo['desc'];
elseif (has_t("seo.$page.desc"))                     $desc = t("seo.$page.desc");
else                                                 $desc = t('meta.desc');
// SEO set in the back-office for this page (SEO das páginas); articles carry their own (templates/post.php)
$seoKey = isset($data['post']) || $page === '404' ? null : (isset($data['course']) ? 'course:' . $data['course']['id'] : (isset($data['cat']) ? 'cat:' . $data['cat'] : $page));
$seoSet = $seoKey ? seo_override($seoKey, lang()) : [];
if (!empty($seoSet['title'])) $title = $seoSet['title'];
if (!empty($seoSet['desc']))  $desc = $seoSet['desc'];

// Main menu (proposal by Damiana): Início | Sobre ▾ | Programas ▾ | A Nossa Abordagem | Blog ▾ | Contactos
$cats  = blog_cats();
$curId = $data['course']['id'] ?? null;
$menu  = [
    'home'     => ['label' => t('nav.home'), 'on' => ['home']],
    'about'    => ['label' => t('nav.about'), 'on' => ['about', 'ie'], 'sub' => [
        ['about', url('about'), t('nav.about_us'), $page === 'about'],
        ['ie', url('ie'), t('nav.ie'), $page === 'ie'],
    ]],
    'courses'  => ['label' => t('nav.courses'), 'on' => ['courses'], 'sub' => array_merge(
        [['courses', url('courses'), t('nav.all_programmes'), $page === 'courses' && !$curId]],
        array_map(fn($c) => ['courses', url('courses', null, $c['slug'][lang()]), tr($c['title']), $curId === $c['id']], programmes())
    )],
    'approach' => ['label' => t('nav.approach'), 'on' => ['approach']],
    'blog'     => ['label' => t('nav.blog'), 'on' => ['blog'], 'sub' => array_merge(
        [['blog', url('blog'), t('nav.all_posts'), $page === 'blog' && !isset($data['cat']) && !isset($data['post'])]],
        array_map(fn($pt, $c) => ['blog', cat_url($pt), $c['label'][lang()], ($data['cat'] ?? null) === $pt], array_keys($cats), $cats)
    )],
    'contact'  => ['label' => t('nav.contact'), 'on' => ['contact']],
];
$heroDark = in_array($page, ['home', 'courses', 'about', 'ie', 'approach'], true) || isset($data['course']);
$ownCanon = !empty($GLOBALS['canonical']);   // an article first published elsewhere points to the original
$canon    = $ownCanon ? $GLOBALS['canonical'] : absolute(alt_url(lang()));
$og       = $GLOBALS['og_image'] ?? (!empty($seoSet['img']) ? seo_og_image($seoSet['img']) : null)
            ?? [absolute(rtrim(cfg('base_url'), '/') . '/assets/img/og-' . lang() . '.jpg'), 1200, 630];
$robots   = cfg('noindex') ? 'noindex, nofollow' : ($page === '404' ? 'noindex, follow' : ($GLOBALS['robots'] ?? null));
$locale   = ['pt' => 'pt_PT', 'en' => 'en_GB'];
$altLangs = isset($data['post']) ? post_langs($data['post']) : cfg('langs'); // a post only has alternates in languages it exists in

// Structured data (@graph): organisation, founder, website, breadcrumbs + page-specific nodes
$site   = rtrim(absolute(url('home', cfg('default_lang'))), '/');
$social = array_column(cfg('social') ?: [], 2);
$graph  = [
    ['@type' => 'Organization', '@id' => $site . '/#org', 'name' => $brandName, 'legalName' => cfg('legal_name'), 'url' => $site . '/',
     'logo' => ['@type' => 'ImageObject', 'url' => absolute(asset('assets/img/logo.png'))],
     'email' => cfg('email_to'), 'telephone' => cfg('phone'),
     'areaServed' => ['@type' => 'Country', 'name' => 'Portugal'],
     'founder' => ['@id' => $site . '/#paulo'],
     'brand' => [['@type' => 'Brand', 'name' => cfg('b2c_name'), 'url' => cfg('b2c_url')]]],
    ['@type' => 'Person', '@id' => $site . '/#paulo', 'name' => 'Paulo Moreira', 'jobTitle' => page_copy('about')['founder']['role'] ?? '',
     'image' => absolute(asset('assets/img/photos/paulo-portrait.webp')), 'worksFor' => ['@id' => $site . '/#org'], 'sameAs' => $social],
    ['@type' => 'WebSite', '@id' => $site . '/#website', 'url' => $site . '/', 'name' => $brandName,
     'inLanguage' => ['pt-PT', 'en'], 'publisher' => ['@id' => $site . '/#org']],
];
if ($page !== 'home' && $page !== '404') {
    $crumbLabel = ['about' => t('nav.about_us'), 'ie' => t('nav.ie'), 'privacy' => t('footer.privacy')][$page] ?? t('nav.' . $page);
    $crumbs = [[t('nav.home'), url('home')], [$crumbLabel, url($page)]];
    if (isset($data['course'])) $crumbs[] = [tr($data['course']['title']), url('courses', null, $data['course']['slug'][lang()])];
    if (isset($data['cat']))    $crumbs[] = [$cats[$data['cat']]['label'][lang()] ?? $data['cat'], cat_url($data['cat'])];
    if (isset($data['post']))   $crumbs[] = [tr($data['post']['title']), url('blog', null, $data['post']['slug'][lang()])];
    $graph[] = ['@type' => 'BreadcrumbList', 'itemListElement' => array_map(
        fn($c, $i) => ['@type' => 'ListItem', 'position' => $i + 1, 'name' => $c[0], 'item' => absolute($c[1])], $crumbs, array_keys($crumbs))];
}
foreach ($GLOBALS['jsonld'] ?? [] as $node) $graph[] = $node;
?><!doctype html>
<html lang="<?= lang() === 'pt' ? 'pt-PT' : 'en' ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($title) ?></title>
<meta name="description" content="<?= e($desc) ?>">
<?php if ($robots): ?><meta name="robots" content="<?= e($robots) ?>">
<?php endif; ?>
<?php if ($page !== '404'): ?>
<link rel="canonical" href="<?= e($canon) ?>">
<?php if (!$ownCanon): foreach ($altLangs as $l): ?>
<link rel="alternate" hreflang="<?= $l === 'pt' ? 'pt-PT' : 'en' ?>" href="<?= e(absolute(alt_url($l))) ?>">
<?php endforeach; ?>
<link rel="alternate" hreflang="x-default" href="<?= e(absolute(alt_url(cfg('default_lang')))) ?>">
<?php endif; endif; ?>
<meta property="og:site_name" content="<?= e($brandName) ?>">
<meta property="og:title" content="<?= e($title) ?>">
<meta property="og:description" content="<?= e($desc) ?>">
<meta property="og:url" content="<?= e($canon) ?>">
<meta property="og:type" content="<?= isset($data['post']) ? 'article' : 'website' ?>">
<meta property="og:locale" content="<?= $locale[lang()] ?>">
<?php foreach ($altLangs as $l): if ($l !== lang()): ?><meta property="og:locale:alternate" content="<?= $locale[$l] ?>">
<?php endif; endforeach; ?>
<meta property="og:image" content="<?= e($og[0]) ?>">
<?php if (!empty($og[1]) && !empty($og[2])): ?><meta property="og:image:width" content="<?= (int) $og[1] ?>">
<meta property="og:image:height" content="<?= (int) $og[2] ?>">
<?php endif; ?>
<meta property="og:image:alt" content="<?= e($GLOBALS['og_alt'] ?? t('meta.ogalt')) ?>">
<?php if (isset($data['post'])): ?><meta property="article:published_time" content="<?= e($data['post']['date']) ?>">
<meta property="article:author" content="Paulo Moreira">
<?php endif; ?>
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#061a3a">
<link rel="icon" href="<?= asset('assets/img/favicon.svg') ?>" type="image/svg+xml">
<link rel="icon" href="<?= rtrim(cfg('base_url'), '/') ?>/favicon.ico" sizes="32x32">
<link rel="apple-touch-icon" href="<?= asset('assets/img/apple-touch-icon.png') ?>">
<link rel="manifest" href="<?= asset('site.webmanifest') ?>">
<link rel="preload" href="<?= asset('assets/fonts/urbanist-latin-5.woff2') ?>" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="<?= asset('assets/fonts/inter-latin-1.woff2') ?>" as="font" type="font/woff2" crossorigin>
<?php if ($page === 'home'): ?><link rel="preload" href="<?= asset('assets/img/photos/stage-dark.webp') ?>" as="image" fetchpriority="high">
<?php endif; ?>
<link rel="stylesheet" href="<?= asset('assets/fonts/fonts.css') ?>">
<link rel="stylesheet" href="<?= asset('assets/css/style.css') ?>">
<script type="application/ld+json"><?= json_encode(['@context' => 'https://schema.org', '@graph' => $graph], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) ?></script>
</head>
<body class="page-<?= e($page) ?><?= $heroDark ? ' has-dark-hero' : '' ?>">
<a class="skip" href="#main"><?= e(t('skip')) ?></a>

<header class="site-header" data-header>
  <div class="wrap header-inner">
    <a class="brand" href="<?= e(url('home')) ?>" aria-label="<?= e($brandName) ?>">
      <img class="logo logo-color" src="<?= asset('assets/img/logo.png') ?>" alt="<?= e($brandName) ?>" width="160" height="19">
      <img class="logo logo-white" src="<?= asset('assets/img/logo-white.png') ?>" alt="" width="160" height="19" aria-hidden="true">
    </a>
    <nav class="main-nav" id="main-nav" aria-label="<?= e(t('nav.main')) ?>">
      <ul class="nav-list">
        <?php foreach ($menu as $key => $m): $cur = in_array($page, $m['on'], true); ?>
          <li class="nav-item<?= !empty($m['sub']) ? ' has-sub' : '' ?>"<?= !empty($m['sub']) ? ' data-sub' : '' ?>>
            <?php if (page_on($key)): ?><a class="nav-top" href="<?= e(nav_url($key)) ?>"<?= $cur ? ' aria-current="page"' : '' ?>><?= e($m['label']) ?></a><?php else: ?><a class="nav-top is-off" aria-disabled="true"><?= e($m['label']) ?></a><?php endif; ?>
            <?php if (!empty($m['sub'])): ?>
              <button class="sub-toggle" type="button" aria-expanded="false" aria-controls="sub-<?= $key ?>"><span class="sr-only"><?= e(t('nav.sub', $m['label'])) ?></span><?= icon('chevron', 12) ?></button>
              <ul class="sub-menu" id="sub-<?= $key ?>">
                <?php foreach ($m['sub'] as [$pg, $href, $label, $active]): if (!page_on($pg)) continue; ?>
                  <li><a href="<?= e($href) ?>"<?= $active ? ' aria-current="page"' : '' ?>><?= e($label) ?></a></li>
                <?php endforeach; ?>
              </ul>
            <?php endif; ?>
          </li>
        <?php endforeach; ?>
      </ul>
      <div class="nav-mobile-extra">
        <div class="nav-lang" role="group" aria-label="<?= e(t('nav.lang')) ?>">
          <span class="nav-lang-k"><?= icon('globe', 16) ?><?= e(t('nav.lang')) ?></span>
          <span class="nav-lang-opts">
            <?php foreach (cfg('langs') as $l): ?>
              <a href="<?= e(alt_url($l)) ?>" hreflang="<?= $l ?>" lang="<?= $l ?>"<?= $l === lang() ? ' aria-current="true"' : '' ?>><?= ['pt' => 'Português', 'en' => 'English'][$l] ?? strtoupper($l) ?></a>
            <?php endforeach; ?>
          </span>
        </div>
        <a class="btn btn-primary" href="<?= e(booking_href()) ?>" data-open-agent><?= e(t('nav.cta')) ?></a>
      </div>
    </nav>
    <div class="header-actions">
<?php $langNames = ['pt' => 'Português', 'en' => 'English']; $others = array_values(array_diff(cfg('langs'), [lang()])); ?>
      <div class="lang-menu" data-lang-menu>
        <button class="lang-current" type="button" aria-expanded="false" aria-haspopup="true" aria-controls="lang-pop" aria-label="<?= e(t('nav.lang')) ?>: <?= e($langNames[lang()]) ?>">
          <?= icon('globe', 15) ?><span><?= strtoupper(lang()) ?></span><?= icon('chevron', 12) ?>
        </button>
        <ul class="lang-pop" id="lang-pop">
          <?php foreach ($others as $l): ?>
            <li><a href="<?= e(alt_url($l)) ?>" hreflang="<?= $l ?>" lang="<?= $l ?>"><strong><?= strtoupper($l) ?></strong><span><?= e($langNames[$l]) ?></span></a></li>
          <?php endforeach; ?>
        </ul>
      </div>
      <a class="btn btn-primary btn-sm header-cta" href="<?= e(booking_href()) ?>" data-open-agent title="<?= e(t('nav.cta')) ?>"><?= icon('calendar', 16) ?><span class="header-cta-t"><?= e(t('nav.cta')) ?></span></a>
      <button class="nav-toggle" aria-expanded="false" aria-controls="main-nav" data-nav-toggle>
        <span class="sr-only"><?= e(t('nav.menu')) ?></span><?= icon('menu', 22) ?>
      </button>
    </div>
  </div>
</header>

<main id="main">
<?= $content ?>
</main>

<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="footer-brand">
      <img src="<?= asset('assets/img/logo-white.png') ?>" alt="<?= e($brandName) ?>" width="180" height="22">
      <p><?= e(t('footer.p1')) ?></p>
      <p><?= e(t('footer.p2')) ?></p>
      <div class="footer-cert"><img src="<?= asset('assets/img/dgert.png') ?>" alt="<?= e(t('footer.dgert')) ?>" width="107" height="48" loading="lazy"></div>
    </div>
    <div>
      <h3><?= e(t('footer.explore')) ?></h3>
      <ul>
        <?php foreach ($menu as $key => $m): ?><li><?php if (page_on($key)): ?><a href="<?= e(nav_url($key)) ?>"><?= e($m['label']) ?></a><?php else: ?><a class="is-off" aria-disabled="true"><?= e($m['label']) ?></a><?php endif; ?></li><?php endforeach; ?>
      </ul>
    </div>
    <div>
      <h3><?= e(t('footer.programmes')) ?></h3>
      <ul>
        <?php foreach (programmes() as $c): ?>
          <li><a href="<?= e(url('courses', null, $c['slug'][lang()])) ?>"><?= e(tr($c['title'])) ?></a></li>
        <?php endforeach; ?>
      </ul>
    </div>
    <div class="footer-talk">
      <h3><?= e(t('footer.talk.h')) ?></h3>
      <p><?= e(t('footer.talk.p')) ?></p>
      <a class="btn btn-light btn-sm" href="<?= e(booking_href()) ?>" data-open-agent><?= e(t('nav.cta')) ?></a>
      <ul class="contact-list">
        <li><?= icon('mail', 16) ?><a href="mailto:<?= e(cfg('email_to')) ?>"><?= e(cfg('email_to')) ?></a></li>
        <li><?= icon('phone', 16) ?><a href="tel:<?= e(cfg('phone_raw')) ?>"><?= e(cfg('phone')) ?></a></li>
      </ul>
      <?php partial('social', ['only' => cfg('footer_social')]); ?>
    </div>
  </div>
  <div class="wrap footer-bottom">
    <span>© <?= date('Y') ?> <?= e(cfg('legal_name')) ?>. <?= e(t('footer.rights')) ?></span>
    <span class="footer-links">
      <a href="<?= e(url('privacy')) ?>"><?= e(t('footer.privacy')) ?></a>
      <a href="<?= e(url('privacy')) ?>#cookies"><?= e(t('footer.cookies')) ?></a>
      <a href="https://www.livroreclamacoes.pt" rel="noopener" target="_blank"><?= e(t('footer.complaints')) ?></a>
    </span>
  </div>
</footer>

<?php partial('agent'); ?>

<script>window.EQ = <?= json_encode([
    'lang'     => lang(),
    'leadUrl'  => rtrim(cfg('base_url'), '/') . '/api/lead',
    'csrf'     => csrf_token(),
    'msg'      => ['sending' => t('form.sending'), 'ok' => t('form.ok'), 'err' => t('form.err'), 'invalid' => t('form.invalid'), 'thanks' => t('agent.ask.thanks'), 'mute' => t('agent.mute'), 'unmute' => t('agent.unmute')],
], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) ?>;</script>
<script src="<?= asset('assets/js/main.js') ?>" defer></script>
</body>
</html>
