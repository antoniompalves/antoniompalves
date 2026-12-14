<?php
/**
 * Blog storage for the back-office (/admin/).
 *
 * content/posts.php holds the articles imported from the old site (the "seed"); it is code and is never written to.
 * Everything done in the back-office lives in storage/blog/posts.json, which is not part of the site's zip,
 * so uploading a new version of the site never erases articles written in the back-office:
 *   posts    id => full post (new articles, and edited copies of seed articles: their id is the seed's PT slug)
 *   deleted  id => date      seed articles removed in the back-office
 *   featured [id, id, id]    the three highlighted articles (when unset: content/blog-cats.php)
 * Images uploaded in the back-office go to uploads/blog/ (also outside the zip).
 * Internal links/images in stored bodies are kept without the site folder ("/blog/x/"); the folder is added on load.
 */

const BLOG_STORE_DIR = ROOT . '/storage/blog';
const BLOG_UPLOAD_DIR = 'uploads/blog';          // under ROOT, served as-is
const BLOG_WPM = 185;                            // reading speed used for the "x min" of every article

function blog_store_file(): string { return BLOG_STORE_DIR . '/posts.json'; }

/** The back-office data (empty structure when nothing has been saved yet). */
function blog_store(bool $fresh = false): array
{
    static $s = null;
    if ($s !== null && !$fresh) return $s;
    $s = ['posts' => [], 'deleted' => [], 'featured' => null];
    $f = blog_store_file();
    if (is_file($f)) {
        $j = json_decode((string) file_get_contents($f), true);
        if (is_array($j)) $s = array_merge($s, $j);
    }
    return $s;
}

/**
 * Change the store under an exclusive lock: $fn receives the current data and returns the new data.
 * The previous file is copied to storage/blog/backups/ first (last 60 kept).
 */
function blog_store_update(callable $fn): array
{
    $new = blog_json_update('posts', fn() => blog_store(true), $fn);
    blog_reset();
    return $new;
}

/**
 * Locked read-change-write of storage/blog/{$name}.json (atomic rename), keeping the last 60 copies in storage/blog/backups/.
 * $load returns the current data; $fn receives it and returns the new data.
 */
function blog_json_update(string $name, callable $load, callable $fn): array
{
    if (!is_dir(BLOG_STORE_DIR) && !@mkdir(BLOG_STORE_DIR, 0755, true)) throw new RuntimeException('Não foi possível criar a pasta storage/blog.');
    $lock = fopen(BLOG_STORE_DIR . '/.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Não foi possível bloquear os dados do blog.');
    try {
        $new = $fn($load());
        $file = BLOG_STORE_DIR . '/' . $name . '.json';
        if (is_file($file)) {
            $bdir = BLOG_STORE_DIR . '/backups';
            if (!is_dir($bdir)) @mkdir($bdir, 0755, true);
            @copy($file, $bdir . '/' . $name . '-' . date('Ymd-His') . '-' . substr(bin2hex(random_bytes(2)), 0, 4) . '.json');
            $old = glob($bdir . '/' . $name . '-*.json') ?: [];
            sort($old);
            foreach (array_slice($old, 0, max(0, count($old) - 60)) as $o) @unlink($o);
        }
        $json = json_encode($new, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false) throw new RuntimeException('Os dados não puderam ser convertidos (JSON).');
        $tmp = $file . '.tmp';
        if (file_put_contents($tmp, $json) === false || !rename($tmp, $file)) throw new RuntimeException('Não foi possível gravar storage/blog/' . $name . '.json (permissões da pasta?).');
        return $new;
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

/** Articles of content/posts.php, keyed by id (= PT slug), with their Portuguese SEO from content/post-meta.php. */
function blog_seed(): array
{
    static $seed = null;
    if ($seed !== null) return $seed;
    $meta = require ROOT . '/content/post-meta.php';
    $seed = [];
    foreach (require ROOT . '/content/posts.php' as $p) {
        $id = $p['slug']['pt'];
        $m = $meta[$id] ?? [];
        if (is_string($m)) $m = ['title' => $m];   // (older format: short title only)
        foreach (['kw' => 'focus_kw', 'title' => 'meta_title', 'desc' => 'meta_desc', 'score' => 'seo_score'] as $k => $field) {
            if (($m[$k] ?? '') !== '' && empty($p[$field])) $p[$field] = ['pt' => $k === 'score' ? (int) $m[$k] : (string) $m[$k]];
        }
        $p['id'] = $id;
        $p['source'] = 'seed';
        $seed[$id] = $p;
    }
    return $seed;
}

/** Every article (seed + back-office, drafts and scheduled included), newest first. */
function blog_all(): array
{
    if (isset($GLOBALS['__blog_all'])) return $GLOBALS['__blog_all'];
    $store = blog_store();
    $all = [];
    foreach (blog_seed() as $id => $p) {
        if (isset($store['deleted'][$id]) || isset($store['posts'][$id])) continue;
        $all[$id] = $p;
    }
    foreach ($store['posts'] as $id => $p) {
        $p['id'] = (string) $id;
        $p['source'] = isset(blog_seed()[$id]) ? 'edited' : 'admin';
        foreach ($p['body'] ?? [] as $l => $b) $p['body'][$l] = blog_body_with_base((string) $b);
        $all[$id] = $p;
    }
    $all = array_values($all);
    usort($all, fn($a, $b) => strcmp($b['date'], $a['date']) ?: strcmp((string) ($b['modified'] ?? ''), (string) ($a['modified'] ?? '')));
    return $GLOBALS['__blog_all'] = $all;
}

/** Reset the in-memory caches after a save (same request). */
function blog_reset(): void
{
    blog_store(true);
    unset($GLOBALS['__blog_all'], $GLOBALS['__blog_posts']);
}

/** 'published' | 'scheduled' | 'draft' */
function post_status(array $p): string
{
    if (($p['status'] ?? 'published') !== 'published') return 'draft';
    return $p['date'] > date('Y-m-d') ? 'scheduled' : 'published';
}

function post_is_live(array $p): bool { return post_status($p) === 'published'; }

function blog_find_id(string $id): ?array
{
    foreach (blog_all() as $p) if ($p['id'] === $id) return $p;
    return null;
}

/** A post that used to live at $slug (its address was changed in the back-office). */
function find_moved_post(string $slug, string $l): ?array
{
    foreach (posts() as $p) if (in_array($slug, $p['old_slugs'][$l] ?? [], true)) return $p;
    return null;
}

/** Add the site folder to root-relative links and images ("/blog/x/" → "/pasta/blog/x/"). */
function blog_body_with_base(string $html): string
{
    $base = rtrim((string) cfg('base_url'), '/');
    if ($base === '') return $html;
    return preg_replace('#\b(href|src)="/(?!/)#', '$1="' . $base . '/', $html);
}

/** Remove the site folder from links and images, so stored bodies work in any folder. */
function blog_body_without_base(string $html): string
{
    $base = rtrim((string) cfg('base_url'), '/');
    if ($base === '') return $html;
    return preg_replace('#\b(href|src)="' . preg_quote($base, '#') . '/#', '$1="/', $html);
}

/** "Liderança em tempos" → "lideranca-em-tempos" */
function blog_slugify(string $s): string
{
    $s = trim($s);
    if (class_exists('Transliterator')) {
        $t = Transliterator::create('Any-Latin; Latin-ASCII; Lower()');
        if ($t) $s = $t->transliterate($s);
    } else {
        $s = strtolower(strtr($s, [
            'á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','Á'=>'a','À'=>'a','Â'=>'a','Ã'=>'a','é'=>'e','è'=>'e','ê'=>'e','É'=>'e','Ê'=>'e',
            'í'=>'i','ì'=>'i','Í'=>'i','ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o','ö'=>'o','Ó'=>'o','Ô'=>'o','Õ'=>'o','ú'=>'u','ù'=>'u','ü'=>'u','Ú'=>'u',
            'ç'=>'c','Ç'=>'c','ñ'=>'n','Ñ'=>'n',
        ]));
    }
    $s = preg_replace('/[^a-z0-9]+/', '-', strtolower($s));
    $s = trim($s, '-');
    if (strlen($s) > 90) $s = rtrim(substr($s, 0, 90), '-');
    return $s;
}

/** Reading time in minutes for an HTML body. */
function blog_minutes(string $html): int
{
    $text = html_entity_decode(strip_tags(str_replace('<', ' <', $html)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $words = preg_match_all('/[\p{L}\p{N}][\p{L}\p{N}\'’-]*/u', $text);
    return max(1, (int) round($words / BLOG_WPM));
}

// ---- Article body: allow-list sanitiser ---------------------------------------
/**
 * Keep only the HTML the article layout is styled for: paragraphs, h2/h3, bold/italic, lists, links, quotes,
 * images (figure + caption), tables and YouTube/Vimeo videos. Everything else is unwrapped (text kept) or dropped.
 */
function blog_clean_html(string $html): string
{
    $html = trim($html);
    if ($html === '') return '';
    $doc = new DOMDocument('1.0', 'UTF-8');
    $prev = libxml_use_internal_errors(true);
    $doc->loadHTML('<?xml encoding="UTF-8"?><!DOCTYPE html><html><body><div id="__root">' . $html . '</div></body></html>', LIBXML_NONET);
    libxml_clear_errors();
    libxml_use_internal_errors($prev);
    $root = $doc->getElementById('__root');
    if (!$root) return '';

    $out = new DOMDocument('1.0', 'UTF-8');
    $wrap = $out->createElement('div');
    $out->appendChild($wrap);
    blog_clean_children($root, $wrap, $out, 'block');
    blog_group_inline($wrap, $out);

    $parts = [];
    foreach (iterator_to_array($wrap->childNodes) as $n) {
        $h = trim($out->saveHTML($n));
        if ($h === '' || preg_match('#^<p>(\s|&nbsp;|<br>)*</p>$#u', $h)) continue;
        if (preg_match('#^<(ul|ol)\b#', $h)) $h = preg_replace(['#<li>#', '#</(ul|ol)>#'], ["\n<li>", "\n</$1>"], $h);   // one item per line, as in content/posts.php
        $parts[] = $h;
    }
    return implode("\n", $parts);
}

/** Is $node (or one of its ancestors in the output) a <$tag>? */
function blog_inside(DOMNode $node, string $tag): bool
{
    for ($n = $node; $n && $n instanceof DOMElement; $n = $n->parentNode) if (strtolower($n->tagName) === $tag) return true;
    return false;
}

/** Copy the allowed content of $from into $to. $ctx: 'block' (body, blockquote), 'li', or 'inline' (inside p/h/a/td…). */
function blog_clean_children(DOMNode $from, DOMNode $to, DOMDocument $out, string $ctx): void
{
    foreach (iterator_to_array($from->childNodes) as $n) blog_clean_node($n, $to, $out, $ctx);
}

function blog_clean_node(DOMNode $n, DOMNode $to, DOMDocument $out, string $ctx): void
{
    static $drop = ['script','style','object','embed','head','meta','link','title','svg','math','form','input','button','select','textarea','noscript','template','canvas','audio','video','source','picture','frame','frameset','applet','base','dialog','hr'];
    if ($n instanceof DOMText) { $to->appendChild($out->createTextNode($n->nodeValue)); return; }
    if (!$n instanceof DOMElement) return;
    $tag = strtolower($n->tagName);
    $style = strtolower((string) $n->getAttribute('style'));
    $block = $ctx === 'block';

    // Embedded video (YouTube / Vimeo), kept in the site's 16:9 frame
    if ($tag === 'iframe' || ($tag === 'div' && str_contains(' ' . $n->getAttribute('class') . ' ', ' prose-video '))) {
        $ifr = $tag === 'iframe' ? $n : $n->getElementsByTagName('iframe')->item(0);
        $src = $ifr ? blog_video_src((string) $ifr->getAttribute('src')) : null;
        if ($src && $block) {
            $box = $out->createElement('div');
            $box->setAttribute('class', 'prose-video');
            $f = $out->createElement('iframe');
            $f->setAttribute('src', $src);
            $f->setAttribute('title', trim((string) $ifr->getAttribute('title')) ?: 'Vídeo');
            $f->setAttribute('loading', 'lazy');
            $f->setAttribute('allow', 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen');
            $f->setAttribute('allowfullscreen', '');
            $f->setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            $box->appendChild($f);
            $to->appendChild($box);
        }
        return;
    }
    if (in_array($tag, $drop, true)) return;

    switch ($tag) {
        case 'p': case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6':
            if (!$block) {   // inside a list item, cell or quote line: keep the text, one line per paragraph
                blog_clean_children($n, $to, $out, 'inline');
                $to->appendChild($out->createElement('br'));
                return;
            }
            $el = $out->createElement(match ($tag) { 'p' => 'p', 'h1', 'h2' => 'h2', default => 'h3' });
            blog_clean_children($n, $el, $out, 'inline');
            blog_trim_el($el);
            if ($el->childNodes->length) $to->appendChild($el);
            return;
        case 'br':
            $to->appendChild($out->createElement('br'));
            return;
        case 'strong': case 'b': case 'em': case 'i':
            $isBold = $tag === 'strong' || $tag === 'b';
            // Google Docs wraps the whole paste in <b style="font-weight:normal">
            if ($isBold && preg_match('/(^|;)\s*font-weight\s*:\s*(normal|[1-5]00)\b/', $style)) { blog_clean_children($n, $to, $out, $ctx); return; }
            if (blog_inside($to, $isBold ? 'strong' : 'em')) { blog_clean_children($n, $to, $out, $ctx); return; }   // no <strong> inside <strong>
            $el = $out->createElement($isBold ? 'strong' : 'em');
            blog_clean_children($n, $el, $out, 'inline');
            if (trim($el->textContent) !== '' || $el->getElementsByTagName('img')->length) $to->appendChild($el);
            elseif ($el->textContent !== '') $to->appendChild($out->createTextNode(' '));
            return;
        case 'a':
            $href = blog_clean_href((string) $n->getAttribute('href'));
            if ($href === null) { blog_clean_children($n, $to, $out, $ctx); return; }
            $el = $out->createElement('a');
            $el->setAttribute('href', $href);
            if (strtolower($n->getAttribute('target')) === '_blank') { $el->setAttribute('target', '_blank'); $el->setAttribute('rel', 'noopener'); }
            blog_clean_children($n, $el, $out, 'inline');
            if ($el->childNodes->length) $to->appendChild($el);
            return;
        case 'ul': case 'ol':
            if (!$block && $ctx !== 'li') { blog_clean_children($n, $to, $out, $ctx); return; }
            $el = $out->createElement($tag);
            if ($tag === 'ol' && ($st = (int) $n->getAttribute('start')) > 1) $el->setAttribute('start', (string) $st);
            foreach (iterator_to_array($n->childNodes) as $c) {
                if (!$c instanceof DOMElement) continue;
                $ct = strtolower($c->tagName);
                if ($ct === 'li') {
                    $li = $out->createElement('li');
                    blog_clean_children($c, $li, $out, 'li');
                    blog_trim_el($li);
                    if ($li->childNodes->length) $el->appendChild($li);
                } elseif (($ct === 'ul' || $ct === 'ol') && $el->lastChild) {   // nested list written as a sibling (Google Docs)
                    blog_clean_node($c, $el->lastChild, $out, 'li');
                }
            }
            if ($el->childNodes->length) $to->appendChild($el);
            return;
        case 'blockquote':
            if (!$block) { blog_clean_children($n, $to, $out, $ctx); return; }
            $el = $out->createElement('blockquote');
            blog_clean_children($n, $el, $out, 'block');
            blog_group_inline($el, $out);
            if ($el->childNodes->length) $to->appendChild($el);
            return;
        case 'img':
            $src = blog_clean_src((string) $n->getAttribute('src'));
            if ($src === null) return;
            $img = $out->createElement('img');
            $img->setAttribute('src', $src);
            $img->setAttribute('alt', trim((string) $n->getAttribute('alt')));
            foreach (['width', 'height'] as $a) if (($v = (int) $n->getAttribute($a)) > 0) $img->setAttribute($a, (string) $v);
            $img->setAttribute('loading', 'lazy');
            if ($block) { $fig = $out->createElement('figure'); $fig->appendChild($img); $to->appendChild($fig); }
            else $to->appendChild($img);
            return;
        case 'figure':
            $img = $n->getElementsByTagName('img')->item(0);
            if (!$block || !$img || $n->getElementsByTagName('table')->length) { blog_clean_children($n, $to, $out, $ctx); return; }
            $fig = $out->createElement('figure');
            blog_clean_node($img, $fig, $out, 'inline');
            if ($cap = $n->getElementsByTagName('figcaption')->item(0)) {
                $fc = $out->createElement('figcaption');
                blog_clean_children($cap, $fc, $out, 'inline');
                blog_trim_el($fc);
                if ($fc->childNodes->length) $fig->appendChild($fc);
            }
            if ($fig->getElementsByTagName('img')->length) $to->appendChild($fig);
            return;
        case 'figcaption':
            return;   // handled with its figure
        case 'table':
            if (!$block) return;
            if ($t = blog_clean_table($n, $out)) {
                $box = $out->createElement('div');
                $box->setAttribute('class', 'prose-table');
                $box->appendChild($t);
                $to->appendChild($box);
            }
            return;
        case 'span': case 'font':
            $bold = preg_match('/(^|;)\s*font-weight\s*:\s*(bold|[6-9]00)\b/', $style) && !blog_inside($to, 'strong');
            $ital = preg_match('/(^|;)\s*font-style\s*:\s*italic/', $style) && !blog_inside($to, 'em');
            if ($bold || $ital) {
                $outer = $out->createElement($bold ? 'strong' : 'em');
                $inner = $outer;
                if ($bold && $ital) { $inner = $out->createElement('em'); $outer->appendChild($inner); }
                blog_clean_children($n, $inner, $out, 'inline');
                if (trim($outer->textContent) !== '') { $to->appendChild($outer); return; }
            }
            blog_clean_children($n, $to, $out, $ctx);
            return;
        default:   // div, section, u, code… → keep the content; a block wrapper also ends the paragraph
            blog_clean_children($n, $to, $out, $ctx);
            if (in_array($tag, ['div', 'section', 'article', 'header', 'footer', 'main', 'aside', 'center', 'address', 'pre', 'dl', 'dd', 'dt', 'li'], true)) {
                $to->appendChild($block ? $out->createComment('break') : $out->createElement('br'));
            }
    }
}

/** Wrap runs of inline nodes (text, strong, a, br…) that sit directly in a block container into <p>. */
function blog_group_inline(DOMElement $box, DOMDocument $out): void
{
    $blocks = ['p', 'h2', 'h3', 'ul', 'ol', 'blockquote', 'figure', 'div', 'table'];
    $run = null;
    foreach (iterator_to_array($box->childNodes) as $n) {
        if ($n instanceof DOMComment) { $box->removeChild($n); $run = null; continue; }
        $isBlock = $n instanceof DOMElement && in_array(strtolower($n->tagName), $blocks, true);
        if ($isBlock) { $run = null; continue; }
        if ($n instanceof DOMElement && $n->tagName === 'br' && $run && $n->nextSibling instanceof DOMElement && $n->nextSibling->tagName === 'br') {
            // double line break = new paragraph
            $box->removeChild($n->nextSibling);
            $box->removeChild($n);
            $run = null;
            continue;
        }
        if ($run === null) {
            if ($n instanceof DOMText && trim($n->nodeValue) === '') { $box->removeChild($n); continue; }
            if ($n instanceof DOMElement && $n->tagName === 'br') { $box->removeChild($n); continue; }
            $run = $out->createElement('p');
            $box->insertBefore($run, $n);
        }
        $run->appendChild($n);
    }
    foreach (iterator_to_array($box->childNodes) as $n) if ($n instanceof DOMElement && $n->tagName === 'p') { blog_trim_el($n); if (!$n->childNodes->length) $box->removeChild($n); }
}

/** Remove leading/trailing <br> and whitespace inside an element. */
function blog_trim_el(DOMElement $el): void
{
    foreach (['firstChild', 'lastChild'] as $end) {
        while ($c = $el->$end) {
            if ($c instanceof DOMElement && $c->tagName === 'br') { $el->removeChild($c); continue; }
            if ($c instanceof DOMText && trim(str_replace("\u{a0}", ' ', $c->nodeValue)) === '') { $el->removeChild($c); continue; }
            break;
        }
    }
    if ($el->firstChild instanceof DOMText) $el->firstChild->nodeValue = ltrim($el->firstChild->nodeValue);
    if ($el->lastChild instanceof DOMText) $el->lastChild->nodeValue = rtrim($el->lastChild->nodeValue);
}

function blog_clean_table(DOMElement $t, DOMDocument $out): ?DOMElement
{
    $rows = [];
    foreach ($t->getElementsByTagName('tr') as $tr) {
        $cells = [];
        foreach ($tr->childNodes as $c) {
            if (!$c instanceof DOMElement || !in_array(strtolower($c->tagName), ['td', 'th'], true)) continue;
            $cells[] = $c;
        }
        if ($cells) $rows[] = [$tr, $cells];
    }
    if (!$rows) return null;
    $table = $out->createElement('table');
    $head = null;
    $body = $out->createElement('tbody');
    foreach ($rows as $i => [$tr, $cells]) {
        $inHead = strtolower($tr->parentNode->nodeName) === 'thead' || ($i === 0 && count(array_filter($cells, fn($c) => strtolower($c->tagName) === 'th')) === count($cells));
        $row = $out->createElement('tr');
        foreach ($cells as $c) {
            $cell = $out->createElement($inHead ? 'th' : strtolower($c->tagName));
            if ($inHead) $cell->setAttribute('scope', 'col');
            blog_clean_children($c, $cell, $out, 'inline');
            blog_trim_el($cell);
            $row->appendChild($cell);
        }
        if ($inHead && $i === 0) { $head = $out->createElement('thead'); $head->appendChild($row); }
        else $body->appendChild($row);
    }
    if ($head) $table->appendChild($head);
    if ($body->childNodes->length) $table->appendChild($body);
    return $table;
}

/** Allowed link targets: http(s), mailto, tel, site paths and #anchors. */
function blog_clean_href(string $h): ?string
{
    $h = trim(html_entity_decode($h, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    if ($h === '') return null;
    if (preg_match('#^(https?://|mailto:|tel:|/|\#)#i', $h)) return $h;
    if (preg_match('#^[a-z0-9.-]+\.[a-z]{2,}(/|$)#i', $h)) return 'https://' . $h;   // "www.site.pt"
    return null;
}

/** Allowed image sources: the site's own files and https images. */
function blog_clean_src(string $s): ?string
{
    $s = trim($s);
    if (preg_match('#^(https://|/(?!/))#i', $s)) return $s;
    return null;
}

/** YouTube / Vimeo address (watch, short or embed link) → privacy-friendly embed address. */
function blog_video_src(string $url): ?string
{
    $url = trim(html_entity_decode($url, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    if (preg_match('#(?:youtube(?:-nocookie)?\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})#', $url, $m)) {
        return 'https://www.youtube-nocookie.com/embed/' . $m[1];
    }
    if (preg_match('#vimeo\.com/(?:video/)?(\d{6,12})#', $url, $m)) return 'https://player.vimeo.com/video/' . $m[1];
    return null;
}

// ---- Images ---------------------------------------------------------------------
/**
 * Save an uploaded image as WebP in uploads/blog/ (max 1600px wide) plus a 640px copy for phones.
 * Returns ['img' => 'uploads/blog/<name>' (no extension, as stored in posts), 'url', 'width', 'height'].
 */
function blog_save_image(array $file, string $name): array
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        throw new RuntimeException(match ($file['error'] ?? 0) {
            UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'A imagem é demasiado grande para o servidor.',
            UPLOAD_ERR_NO_FILE => 'Nenhuma imagem recebida.',
            default => 'O envio da imagem falhou. Tente de novo.',
        });
    }
    if (!is_uploaded_file($file['tmp_name'])) throw new RuntimeException('Envio inválido.');
    if (!function_exists('imagecreatetruecolor')) throw new RuntimeException('O servidor não tem a extensão GD (imagens) ativa.');
    $info = @getimagesize($file['tmp_name']);
    $types = [IMAGETYPE_JPEG => 'jpeg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp', IMAGETYPE_GIF => 'gif'];
    if (!$info || !isset($types[$info[2]])) throw new RuntimeException('Formato não suportado. Use JPG, PNG ou WebP.');
    [$w, $h] = $info;
    if ($w * $h > 40_000_000) throw new RuntimeException('A imagem tem demasiados píxeis. Reduza-a antes de enviar.');
    @ini_set('memory_limit', '256M');
    $fn = 'imagecreatefrom' . $types[$info[2]];
    $src = @$fn($file['tmp_name']);
    if (!$src) throw new RuntimeException('Não foi possível ler a imagem.');

    // Photos from phones: apply the EXIF rotation
    if ($info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
        $o = (int) (@exif_read_data($file['tmp_name'])['Orientation'] ?? 1);
        $rot = [3 => 180, 6 => -90, 8 => 90][$o] ?? 0;
        if ($rot && ($r = imagerotate($src, $rot, 0))) { imagedestroy($src); $src = $r; [$w, $h] = [imagesx($src), imagesy($src)]; }
    }

    $dir = ROOT . '/' . BLOG_UPLOAD_DIR;
    if (!is_dir($dir) && !@mkdir($dir, 0755, true)) throw new RuntimeException('Não foi possível criar a pasta uploads/blog.');
    $base = (blog_slugify($name) ?: 'imagem');
    $base = substr($base, 0, 60) . '-' . bin2hex(random_bytes(3));
    $rel = BLOG_UPLOAD_DIR . '/' . $base;

    $big = blog_resize($src, $w, $h, 1600);
    if (!imagewebp($big, ROOT . '/' . $rel . '.webp', 82)) throw new RuntimeException('Não foi possível gravar a imagem.');
    [$bw, $bh] = [imagesx($big), imagesy($big)];
    if ($bw > 640) {
        $small = blog_resize($src, $w, $h, 640);
        imagewebp($small, ROOT . '/' . $rel . '-640.webp', 80);
        imagedestroy($small);
    }
    if ($big !== $src) imagedestroy($big);
    imagedestroy($src);
    return ['img' => $rel, 'url' => asset($rel . '.webp'), 'width' => $bw, 'height' => $bh];
}

function blog_resize($src, int $w, int $h, int $maxW)
{
    $nw = min($w, $maxW);
    $nh = (int) round($h * $nw / $w);
    $dst = imagecreatetruecolor($nw, $nh);
    imagealphablending($dst, false);
    imagesavealpha($dst, true);
    imagecopyresampled($dst, $src, 0, 0, 0, 0, $nw, $nh, $w, $h);
    return $dst;
}

// ---- Back-office login ------------------------------------------------------------
/** Password hash: the one changed in the back-office (storage/blog/admin.json) or else config.php 'admin_password_hash'. */
function admin_password_hash(): string
{
    $f = BLOG_STORE_DIR . '/admin.json';
    if (is_file($f) && ($j = json_decode((string) file_get_contents($f), true)) && !empty($j['hash'])) return (string) $j['hash'];
    return (string) (cfg('admin_password_hash') ?? '');
}

/** Changes when the password changes, which logs out every other session. */
function admin_pass_version(): string
{
    return substr(hash('sha256', admin_password_hash()), 0, 16);
}

/** Logged in to the back-office (/admin/). */
function is_admin(): bool
{
    return !empty($_SESSION['admin']) && ($_SESSION['admin_v'] ?? '') === admin_pass_version() && admin_password_hash() !== '';
}

/** Address of a back-office screen: /admin/?a=edit&id=… (query strings keep every form action on "/admin/"). */
function admin_url(array $q = []): string
{
    return rtrim((string) cfg('base_url'), '/') . '/admin/' . ($q ? '?' . http_build_query($q) : '');
}
