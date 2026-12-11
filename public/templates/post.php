<?php
/** @var array $post */
$GLOBALS['page_title'] = tr($post['title']);
// SEO prepared in the back-office (includes/seo.php), for this language only
$seoL = static fn(string $k) => is_array($post[$k] ?? null) ? trim((string) ($post[$k][lang()] ?? '')) : '';
// <title>: short SEO title (back-office, or content/post-meta.php for imported articles) > headline; add the brand only if it still fits
$metaTitle = $seoL('meta_title') ?: tr($post['title']);
$GLOBALS['page_title_full'] = mb_strlen($metaTitle) <= 52 ? $metaTitle . ' | ' . cfg('site_name') : $metaTitle;
$GLOBALS['page_desc']  = $seoL('meta_desc') ?: tr($post['excerpt']);
$GLOBALS['og_image']   = seo_og_image((string) (($post['og_img'] ?? '') ?: ($post['img'] ?? '')));
$GLOBALS['og_alt']     = tr($post['title']);
if (!empty($post['noindex'])) $GLOBALS['robots'] = 'noindex, follow';
if ($seoL('canonical') !== '') $GLOBALS['canonical'] = $seoL('canonical');
$site = rtrim(absolute(url('home', cfg('default_lang'))), '/');
$GLOBALS['jsonld'][] = [
    '@type' => 'BlogPosting',
    'headline' => tr($post['title']),
    'description' => $GLOBALS['page_desc'],
    'datePublished' => $post['date'],
    'dateModified' => $post['modified'] ?? $post['date'],
    'inLanguage' => lang() === 'pt' ? 'pt-PT' : 'en',
    'image' => absolute(rtrim(cfg('base_url'), '/') . '/' . post_img($post)),
    'author' => ['@id' => $site . '/#paulo'],
    'publisher' => ['@id' => $site . '/#org'],
    'mainEntityOfPage' => absolute(url('blog', null, $post['slug'][lang()])),
    'articleSection' => cat_label($post),
];
// Related: same category first, then newest
$cat = $post['cat']['pt'] ?? tr($post['cat']);
$others = array_values(array_filter(posts(), fn($p) => $p['id'] !== $post['id']));
usort($others, fn($a, $b) => ((($b['cat']['pt'] ?? '') === $cat) <=> (($a['cat']['pt'] ?? '') === $cat)) ?: strcmp($b['date'], $a['date']));
// Skip the lead paragraph when the excerpt is just the opening of the body
$plain = static fn($s) => preg_replace('/\s+/u', ' ', trim(html_entity_decode(strip_tags($s), ENT_QUOTES | ENT_HTML5, 'UTF-8')));
$showLead = !str_starts_with($plain(mb_substr(tr($post['body']), 0, 1200)), rtrim($plain(tr($post['excerpt'])), '…'));
?>
<?php if (!empty($post['preview'])): ?>
<div class="admin-bar" role="status"><span>Pré-visualização — as alterações ainda não foram guardadas. Feche este separador para voltar ao editor.</span></div>
<?php elseif (is_admin()): $st = post_status($post); ?>
<div class="admin-bar" role="region" aria-label="Backoffice">
  <span><?= $st === 'published' ? 'Publicado' : ($st === 'scheduled' ? 'Agendado para ' . e(fmt_date($post['date'])) . ' — ainda não está visível no site' : 'Rascunho — só é visível para si') ?></span>
  <a href="<?= e(admin_url(['a' => 'edit', 'id' => $post['id']])) ?>">Editar artigo</a>
</div>
<?php endif; ?>
<article class="article">
  <header class="article-head wrap-narrow">
    <a class="link-back" href="<?= e(url('blog')) ?>">← <?= e(t('blog.back')) ?></a>
    <p class="eyebrow"><a href="<?= e(cat_url(post_cat($post))) ?>"><?= e(cat_label($post)) ?></a></p>
    <h1 class="display"><?= e(tr($post['title'])) ?></h1>
    <?php if ($showLead): ?><p class="article-lead"><?= e(tr($post['excerpt'])) ?></p><?php endif; ?>
    <div class="post-meta"><span>Paulo Moreira</span><time datetime="<?= e($post['date']) ?>"><?= e(fmt_date($post['date'])) ?></time><span><?= e(t('min_read', $post['mins'])) ?></span></div>
  </header>
  <div class="wrap"><?php partial('post-cover', ['post' => $post, 'cls' => 'post-cover-xl', 'noCat' => true, 'alt' => tr($post['title']), 'eager' => true, 'sizes' => '(max-width: 1280px) 100vw, 1200px']); ?></div>
  <div class="prose wrap-narrow">
    <?= strip_off_links(tr($post['body'])) /* trusted, author-controlled HTML */ ?>
  </div>
</article>

<?php if ($others): ?>
<section class="section section-tint">
  <div class="wrap">
    <header class="section-head reveal"><h2 class="display"><?= e(t('blog.more')) ?></h2></header>
    <div class="post-grid">
      <?php foreach (array_slice($others, 0, 3) as $p) partial('post-card', ['post' => $p]); ?>
    </div>
  </div>
</section>
<?php endif; ?>

<?php $BC = page_copy('blog')['cta']; partial('cta', ['c' => $BC, 'btns' => [[$BC['cta2'], null], [$BC['cta1'], url('courses')]]]); ?>
