<?php
/** SEO of the site's fixed pages. @var array $pages (key => [label, group]) */
$store = seo_pages_store();
$groups = [];
foreach ($pages as $key => [$label, $group]) $groups[$group][$key] = $label;
$tag = static function (array $e, string $l): string {
    if (empty($e[$l]['kw'])) return '';
    $sc = $e[$l]['score'] ?? null;
    if ($sc === null) return '<span class="adm-seo-tag">' . strtoupper($l) . '</span>';
    [$c, $t] = $sc >= 80 ? ['good', 'bom'] : ($sc >= 50 ? ['ok', 'pode melhorar'] : ['bad', 'fraco']);
    return '<span class="adm-seo-tag is-' . $c . '" title="Palavra-chave: ' . e($e[$l]['kw']) . '">' . strtoupper($l) . ' ' . $t . '</span>';
};
?>
<div class="adm-head">
  <div>
    <h1 class="adm-h1">SEO das páginas</h1>
    <p class="adm-sub">O título e a descrição que o Google mostra para cada página do site. O SEO dos artigos prepara-se no próprio artigo.</p>
  </div>
</div>

<?php foreach ($groups as $group => $items): ?>
<section class="adm-group" aria-labelledby="g-<?= e(blog_slugify($group)) ?>">
  <h2 class="adm-group-h" id="g-<?= e(blog_slugify($group)) ?>"><?= e($group) ?></h2>
  <ul class="adm-list">
    <?php foreach ($items as $key => $label):
      $e = $store[$key] ?? [];
      set_lang('pt');
      $title = $e['pt']['title'] ?? seo_auto($key)['title'];
      $custom = !empty($e['pt']['title']) || !empty($e['pt']['desc']) || !empty($e['en']['title']) || !empty($e['en']['desc']) || !empty($e['img']); ?>
    <li class="adm-row">
      <a class="adm-row-main" href="<?= e(admin_url(['a' => 'seo-edit', 'key' => $key])) ?>">
        <span class="adm-row-text">
          <span class="adm-row-title"><?= e($label) ?></span>
          <span class="adm-row-meta adm-seo-row-t"><?= e($title) ?></span>
          <span class="adm-row-meta">
            <?= $custom ? '<span class="adm-tag">Personalizado</span>' : '<span>Automático</span>' ?>
            <?= $tag($e, 'pt') . $tag($e, 'en') ?>
            <?php if (empty($e['pt']['kw'])): ?><span class="adm-seo-tag" title="Sem palavra-chave">Palavra-chave por definir</span><?php endif; ?>
          </span>
        </span>
      </a>
      <a class="adm-row-view" href="<?= e(seo_page_url($key, 'pt')) ?>" target="_blank" rel="noopener" aria-label="Ver «<?= e($label) ?>» no site">Ver <span aria-hidden="true">↗</span></a>
    </li>
    <?php endforeach; ?>
  </ul>
</section>
<?php endforeach; ?>
