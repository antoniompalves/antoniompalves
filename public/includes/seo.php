<?php
/**
 * SEO prepared in the back-office (/admin/).
 *  - Articles keep their SEO with the article (storage/blog/posts.json): focus_kw, meta_title, meta_desc, og_img,
 *    noindex, canonical — templates/post.php reads them.
 *  - The site's fixed pages: storage/blog/seo-pages.json, read by templates/layout.php
 *      key => ['pt' => ['title' =>, 'desc' =>, 'kw' =>], 'en' => [...], 'img' => social image]
 *    key = page name (home, about, …), 'course:<id>' for a programme, 'cat:<PT name>' for a blog theme.
 *    An empty value means "automatic" (the title/description written in content/copy/).
 * Social images are served as 1200×630 JPEG copies made on first use in uploads/blog/og/ (WebP is not read everywhere).
 */

/** Page copy file holding each page's SEO title/description (content/copy/{lang}/{file}.php → 'seo'). */
function seo_copy_file(string $page): ?string
{
    return ['home' => 'home', 'about' => 'about', 'ie' => 'ie', 'courses' => 'programmes', 'approach' => 'approach', 'blog' => 'blog', 'contact' => 'contact'][$page] ?? null;
}

function seo_pages_store(bool $fresh = false): array
{
    static $s = null;
    if ($s !== null && !$fresh) return $s;
    $f = BLOG_STORE_DIR . '/seo-pages.json';
    $j = is_file($f) ? json_decode((string) file_get_contents($f), true) : null;
    return $s = is_array($j) ? $j : [];
}

function seo_pages_update(callable $fn): array
{
    $new = blog_json_update('seo-pages', fn() => seo_pages_store(true), $fn);
    seo_pages_store(true);
    return $new;
}

/** The SEO set in the back-office for a page and language: ['title', 'desc', 'kw', 'img'] (missing = automatic). */
function seo_override(string $key, string $l): array
{
    $e = seo_pages_store()[$key] ?? [];
    $o = is_array($e[$l] ?? null) ? array_filter($e[$l], fn($v) => is_string($v) && $v !== '') : [];
    if (!empty($e['img']) && is_string($e['img'])) $o['img'] = $e['img'];
    return $o;
}

/** Pages whose SEO can be set in the back-office: key => [label, group]. */
function seo_page_list(): array
{
    $list = [];
    $main = ['home' => t('nav.home'), 'about' => t('nav.about_us'), 'ie' => t('nav.ie'), 'courses' => t('nav.courses'),
             'approach' => t('nav.approach'), 'blog' => t('nav.blog'), 'contact' => t('nav.contact'), 'privacy' => t('footer.privacy')];
    foreach ($main as $k => $label) if (page_on($k)) $list[$k] = [$label, 'Páginas'];
    if (page_on('courses')) foreach (programmes() as $c) if (!empty($c['detail'])) $list['course:' . $c['id']] = [$c['title']['pt'], 'Programas'];
    if (page_on('blog')) foreach (blog_cats() as $pt => $c) $list['cat:' . $pt] = [$c['label']['pt'] ?? $pt, 'Temas do blog'];
    return $list;
}

function seo_course(string $id): ?array
{
    foreach (courses() as $c) if ($c['id'] === $id) return $c;
    return null;
}

/** Public address of a page in language $l. */
function seo_page_url(string $key, string $l): string
{
    if (str_starts_with($key, 'course:') && ($c = seo_course(substr($key, 7)))) return url('courses', $l, $c['slug'][$l]);
    if (str_starts_with($key, 'cat:')) return cat_url(substr($key, 4), $l);
    return url($key, $l);
}

/** Title and description a page has without back-office changes, in the current language (same rules as templates/layout.php). */
function seo_auto(string $key): array
{
    $brand = cfg('site_name');
    if (str_starts_with($key, 'course:') && ($c = seo_course(substr($key, 7)))) {
        return ['title' => tr($c['title']) . ' | ' . $brand, 'desc' => tr($c['meta_desc'] ?? $c['excerpt'])];
    }
    if (str_starts_with($key, 'cat:')) {
        $B = page_copy('blog');
        $label = blog_cats()[substr($key, 4)]['label'][lang()] ?? substr($key, 4);
        return ['title' => sprintf($B['seo']['cat_title'], $label), 'desc' => sprintf($B['seo']['cat_desc'], $label)];
    }
    $file = seo_copy_file($key);
    $seo = $file ? (page_copy($file)['seo'] ?? []) : [];
    $title = $seo['title'] ?? (has_t("seo.$key.title") ? t("seo.$key.title") : t('meta.title'));
    $desc = $seo['desc'] ?? (has_t("seo.$key.desc") ? t("seo.$key.desc") : t('meta.desc'));
    return ['title' => $title, 'desc' => $desc];
}

/**
 * Social-network image for an article cover or an uploaded image ("blog/x", "photos/x", "uploads/blog/x"):
 * [absolute URL, width, height]. A 1200×630 JPEG is made once in uploads/blog/og/; if that is not possible, the WebP is used.
 */
function seo_og_image(string $img): ?array
{
    if ($img === '' || !preg_match('#^(uploads/blog|blog|photos)/[a-z0-9][a-z0-9._-]*$|^[a-z0-9][a-z0-9._-]*$#', $img)) return null;
    $srcRel = post_img(['img' => $img]);
    $src = ROOT . '/' . $srcRel;
    if (!is_file($src)) return null;
    $rel = BLOG_UPLOAD_DIR . '/og/' . trim((string) preg_replace('#[^a-z0-9]+#', '-', strtolower($img)), '-') . '.jpg';
    $dst = ROOT . '/' . $rel;
    if ((!is_file($dst) || filemtime($dst) < filemtime($src)) && !seo_make_og($src, $dst)) {
        $size = @getimagesize($src);
        return [absolute(asset($srcRel)), $size[0] ?? null, $size[1] ?? null];
    }
    $size = @getimagesize($dst);
    return [absolute(asset($rel)), $size[0] ?? 1200, $size[1] ?? 630];
}

/** Crop the middle of $src to 1.91:1 and save it as a JPEG of up to 1200×630. */
function seo_make_og(string $src, string $dst): bool
{
    if (!function_exists('imagecreatefromwebp') || !function_exists('imagejpeg')) return false;
    $im = @imagecreatefromwebp($src);
    if (!$im) return false;
    [$w, $h] = [imagesx($im), imagesy($im)];
    $ratio = 1200 / 630;
    if ($w / $h > $ratio) { $cw = (int) round($h * $ratio); $ch = $h; } else { $cw = $w; $ch = (int) round($w / $ratio); }
    $ow = min(1200, $cw);
    $oh = (int) round($ow / $ratio);
    $out = imagecreatetruecolor($ow, $oh);
    imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
    imagecopyresampled($out, $im, 0, 0, (int) (($w - $cw) / 2), (int) (($h - $ch) / 2), $ow, $oh, $cw, $ch);
    $dir = dirname($dst);
    $ok = (is_dir($dir) || @mkdir($dir, 0755, true));
    $tmp = $dst . '.' . bin2hex(random_bytes(3)) . '.tmp';
    $ok = $ok && @imagejpeg($out, $tmp, 84) && @rename($tmp, $dst);
    if (!$ok) @unlink($tmp);
    imagedestroy($out);
    imagedestroy($im);
    return $ok;
}
