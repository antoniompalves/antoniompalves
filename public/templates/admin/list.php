<?php
/** Article list. @var array $all  (every article, newest first) */
$labels = ['published' => 'Publicado', 'scheduled' => 'Agendado', 'draft' => 'Rascunho'];
$count = ['published' => 0, 'scheduled' => 0, 'draft' => 0];
foreach ($all as $p) $count[post_status($p)]++;
$live = posts();
$feat = array_column(featured_posts(), 'id');
$chosen = blog_store()['featured'] ?? null;
$thumb = static function (array $p): string {
    if (empty($p['img'])) return '';
    $src = post_img($p);
    $small = preg_replace('/\.webp$/', '-640.webp', $src);
    return asset(asset_exists($small) ? $small : $src);
};
/** SEO state shown in the list: score saved with the article (computed in the editor), or "to prepare". */
$seoTag = static function (array $p): string {
    if (empty($p['focus_kw']['pt'])) return '<span class="adm-seo-tag" title="Sem palavra-chave">SEO por preparar</span>';
    $sc = $p['seo_score']['pt'] ?? null;
    if ($sc === null) return '<span class="adm-seo-tag">SEO</span>';
    [$c, $l] = $sc >= 80 ? ['good', 'bom'] : ($sc >= 50 ? ['ok', 'pode melhorar'] : ['bad', 'fraco']);
    return '<span class="adm-seo-tag is-' . $c . '" title="Palavra-chave: ' . e($p['focus_kw']['pt']) . '">SEO ' . $l . '</span>';
};
?>
<div class="adm-head">
  <div>
    <h1 class="adm-h1">Artigos do blog</h1>
    <p class="adm-sub"><?= count($all) ?> artigos · <?= $count['published'] ?> publicados<?= $count['scheduled'] ? ' · ' . $count['scheduled'] . ' agendados' : '' ?><?= $count['draft'] ? ' · ' . $count['draft'] . ' rascunhos' : '' ?></p>
  </div>
  <a class="adm-btn adm-btn-primary" href="<?= e(admin_url(['a' => 'edit'])) ?>"><span aria-hidden="true">+</span> Novo artigo</a>
</div>

<div class="adm-filters" data-filters>
  <label class="adm-search">
    <span class="sr-only">Procurar</span>
    <input type="search" placeholder="Procurar pelo título…" data-filter-q autocomplete="off">
  </label>
  <div class="adm-chips" role="group" aria-label="Estado">
    <button type="button" class="adm-chip" aria-pressed="true" data-filter-st="">Todos <span><?= count($all) ?></span></button>
    <?php foreach ($labels as $k => $l): if (!$count[$k]) continue; ?>
      <button type="button" class="adm-chip" aria-pressed="false" data-filter-st="<?= $k ?>"><?= $k === 'published' ? 'Publicados' : ($k === 'scheduled' ? 'Agendados' : 'Rascunhos') ?> <span><?= $count[$k] ?></span></button>
    <?php endforeach; ?>
  </div>
  <label class="adm-select-wrap">
    <span class="sr-only">Tema</span>
    <select data-filter-cat>
      <option value="">Todos os temas</option>
      <?php foreach (blog_cats() as $pt => $c): ?><option value="<?= e($pt) ?>"><?= e($pt) ?></option><?php endforeach; ?>
    </select>
  </label>
</div>

<ul class="adm-list" data-list>
  <?php foreach ($all as $p): $st = post_status($p); $t = $thumb($p); ?>
  <li class="adm-row" data-st="<?= $st ?>" data-cat="<?= e(post_cat($p)) ?>" data-q="<?= e(mb_strtolower(($p['title']['pt'] ?? '') . ' ' . ($p['title']['en'] ?? ''))) ?>">
    <a class="adm-row-main" href="<?= e(admin_url(['a' => 'edit', 'id' => $p['id']])) ?>">
      <span class="adm-thumb"><?php if ($t): ?><img src="<?= e($t) ?>" alt="" width="96" height="64" loading="lazy"><?php endif; ?></span>
      <span class="adm-row-text">
        <span class="adm-row-title"><?= e($p['title']['pt'] ?? '(sem título)') ?></span>
        <span class="adm-row-meta">
          <span class="adm-badge adm-badge-<?= $st ?>"><?= $labels[$st] ?><?= $st === 'scheduled' ? ' · ' . e(fmt_date($p['date'])) : '' ?></span>
          <span><?= e(post_cat($p)) ?></span>
          <?php if ($st !== 'scheduled'): ?><time datetime="<?= e($p['date']) ?>"><?= e(fmt_date($p['date'])) ?></time><?php endif; ?>
          <?php if (!empty($p['slug']['en'])): ?><span class="adm-tag">PT + EN</span><?php endif; ?>
          <?php if (in_array($p['id'], $feat, true)): ?><span class="adm-tag adm-tag-star">Destaque</span><?php endif; ?>
          <?= $seoTag($p) ?>
          <?php if (!empty($p['noindex'])): ?><span class="adm-tag">Fora do Google</span><?php endif; ?>
        </span>
      </span>
    </a>
    <?php if ($st === 'published'): ?><a class="adm-row-view" href="<?= e(post_url($p)) ?>" target="_blank" rel="noopener" aria-label="Ver «<?= e($p['title']['pt'] ?? '') ?>» no site">Ver <span aria-hidden="true">↗</span></a><?php endif; ?>
  </li>
  <?php endforeach; ?>
</ul>
<p class="adm-empty" data-empty hidden>Nenhum artigo corresponde à pesquisa.</p>

<section class="adm-card adm-featured" id="destaques" aria-labelledby="destaques-h">
  <h2 id="destaques-h">Artigos em destaque</h2>
  <p class="adm-help">Os três artigos no topo do blog e na página inicial. «Automático» usa o artigo publicado mais recente que ainda não esteja em destaque.</p>
  <form method="post" action="<?= e(admin_url(['a' => 'featured'])) ?>">
    <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
    <div class="adm-featured-grid">
      <?php for ($i = 0; $i < 3; $i++): $cur = $chosen === null ? ($feat[$i] ?? '') : ($chosen[$i] ?? ''); ?>
      <label class="adm-field">
        <span class="adm-label">Destaque <?= $i + 1 ?></span>
        <select name="featured[]">
          <option value="">Automático</option>
          <?php foreach ($live as $p): ?><option value="<?= e($p['id']) ?>"<?= $p['id'] === $cur ? ' selected' : '' ?>><?= e($p['title']['pt']) ?></option><?php endforeach; ?>
        </select>
      </label>
      <?php endfor; ?>
    </div>
    <button class="adm-btn" type="submit">Guardar destaques</button>
  </form>
</section>
