<?php
/** GET /sitemap.xml and /robots.txt — generated so the domain always matches config.php. */
declare(strict_types=1);

if ($special === 'robots.txt') {
    header('Content-Type: text/plain; charset=utf-8');
    if (cfg('noindex')) { echo "User-agent: *\nDisallow: /\n"; return; }   // test/staging build
    echo "User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: " . absolute(rtrim(cfg('base_url'), '/') . '/sitemap.xml') . "\n";
    return;
}

header('Content-Type: application/xml; charset=utf-8');
if (cfg('noindex')) { echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>' . "\n"; return; }
$hl = ['pt' => 'pt-PT', 'en' => 'en'];
$entries = [];   // each: [ [lang => path], lastmod|null, priority ]
foreach (['home' => '1.0', 'courses' => '0.9', 'approach' => '0.8', 'ie' => '0.8', 'about' => '0.7', 'blog' => '0.6', 'contact' => '0.7', 'privacy' => '0.2'] as $p => $prio) {
    if (page_on($p)) $entries[] = [array_combine(cfg('langs'), array_map(fn($l) => url($p, $l), cfg('langs'))), null, $prio];
}
foreach (array_keys(blog_cats()) as $pt) {   // blog category pages
    $entries[] = [array_combine(cfg('langs'), array_map(fn($l) => cat_url($pt, $l), cfg('langs'))), null, '0.4'];
}
foreach (courses() as $c) {
    if (!empty($c['detail'])) $entries[] = [array_combine(cfg('langs'), array_map(fn($l) => url('courses', $l, $c['slug'][$l]), cfg('langs'))), null, '0.9'];
}
foreach (posts() as $p) {   // only the languages a post is published in; not the ones hidden from search engines or pointing elsewhere
    if (!empty($p['noindex'])) continue;
    $ls = array_values(array_filter(post_langs($p), fn($l) => empty($p['canonical'][$l])));
    if (!$ls) continue;
    $entries[] = [array_combine($ls, array_map(fn($l) => url('blog', $l, $p['slug'][$l]), $ls)), $p['modified'] ?? $p['date'], '0.5'];
}

echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' . "\n";
foreach ($entries as [$paths, $mod, $prio]) {
    foreach ($paths as $l => $path) {
        echo "  <url>\n    <loc>" . e(absolute($path)) . "</loc>\n";
        foreach ($paths as $l2 => $p2) echo '    <xhtml:link rel="alternate" hreflang="' . $hl[$l2] . '" href="' . e(absolute($p2)) . "\"/>\n";
        echo '    <xhtml:link rel="alternate" hreflang="x-default" href="' . e(absolute($paths[cfg('default_lang')] ?? reset($paths))) . "\"/>\n";
        if ($mod) echo "    <lastmod>$mod</lastmod>\n";
        echo "    <priority>$prio</priority>\n  </url>\n";
    }
}
echo "</urlset>\n";
