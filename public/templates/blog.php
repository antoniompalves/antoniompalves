<?php
/**
 * Blog (proposal by Damiana, Dec 2026): featured articles, theme links and the article list.
 * The same template serves a category page (/blog/categoria/{slug}/), with $cat = the category's PT name.
 * Categories and featured articles: content/blog-cats.php. Copy: content/copy/{lang}/blog.php.
 */
$B    = page_copy('blog');
$cat  = $cat ?? null;
$cats = blog_cats();
$all  = posts();
$count = array_count_values(array_map('post_cat', $all));
$list = $cat ? array_values(array_filter($all, fn($p) => post_cat($p) === $cat)) : $all;
$catLabel = $cat ? ($cats[$cat]['label'][lang()] ?? $cat) : null;
if ($cat) {
    $GLOBALS['page_title_full'] = sprintf($B['seo']['cat_title'], $catLabel);
    $GLOBALS['page_desc'] = sprintf($B['seo']['cat_desc'], $catLabel);
}
$foreign = array_filter($list, fn($p) => post_lang($p) !== lang());   // articles not available in this language
[$head, $feat, $ex] = [$B['head'], $B['featured'], $B['explore']];
?>
<section class="page-head">
  <div class="wrap">
    <?php if ($cat): ?>
      <nav class="crumbs crumbs-light" aria-label="Breadcrumb"><a href="<?= e(url('blog')) ?>"><?= e(t('nav.blog')) ?></a><span>/</span><span aria-current="page"><?= e($catLabel) ?></span></nav>
      <p class="eyebrow"><?= e($ex['cat_k']) ?></p>
      <h1 class="display"><?= e($catLabel) ?></h1>
      <p class="section-lead"><?= e(t('blog.count', count($list))) ?></p>
    <?php else: ?>
      <p class="eyebrow"><?= e($head['k']) ?></p>
      <h1 class="display"><?= e($head['h1']) ?></h1>
      <div class="section-text"><?= paras($head['p']) ?></div>
    <?php endif; ?>
    <?php if ($foreign): ?><p class="blog-lang-note"><?= icon('globe', 16) ?><?= e(t('blog.pt_note')) ?></p><?php endif; ?>
  </div>
</section>

<?php if (!$cat): ?>
<section class="section section-flush">
  <div class="wrap">
    <?= sec_head($feat) ?>
    <div class="post-grid">
      <?php foreach (featured_posts() as $p) partial('post-card', ['post' => $p]); ?>
    </div>
  </div>
</section>
<?php endif; ?>

<section class="section<?= $cat ? ' section-flush' : ' section-paper' ?>">
  <div class="wrap" data-blog>
    <?php if (!$cat): ?><?= sec_head($ex) ?><?php endif; ?>
    <nav class="cat-nav reveal" aria-label="<?= e($ex['k']) ?>">
      <a href="<?= e(url('blog')) ?>"<?= $cat ? '' : ' aria-current="page"' ?>><?= e($ex['all']) ?> <span><?= count($all) ?></span></a>
      <?php foreach ($cats as $pt => $c): if (empty($count[$pt])) continue; ?>
        <a href="<?= e(cat_url($pt)) ?>"<?= $cat === $pt ? ' aria-current="page"' : '' ?>><?= e($c['label'][lang()]) ?> <span><?= $count[$pt] ?></span></a>
      <?php endforeach; ?>
    </nav>
    <h2 class="sr-only"><?= e($cat ? $catLabel : $ex['all']) ?></h2>
    <div class="post-grid" data-blog-grid data-per="12">
      <?php foreach ($list as $post) partial('post-card', ['post' => $post]); ?>
    </div>
    <p class="sr-only" aria-live="polite" data-blog-status data-tpl="<?= e(t('blog.count')) ?>"></p>
    <div class="blog-more"><button type="button" class="btn btn-ghost" data-blog-more hidden><?= e(t('blog.more_btn')) ?> <?= icon('chevron', 16) ?></button></div>
  </div>
</section>

<?php partial('cta', ['c' => $B['cta'], 'btns' => [[$B['cta']['cta2'], null], [$B['cta']['cta1'], url('courses')]]]); ?>
