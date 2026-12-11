<?php
/**
 * Dark page hero. $k eyebrow, $h1 title, $p paragraph(s); optional $img (path under assets/img, no extension) + $alt,
 * $w/$h (image size), $cta1 (label: books a conversation), $cta2 + $href2 (second button), $crumbs ([[label, url], …, [label]]), $cls.
 * $btns replaces the two buttons: [[label, href|null (null = books a conversation)], …]; the first is the primary one.
 */
$p ??= [];
$btns ??= array_values(array_filter([
    !empty($cta1) ? [$cta1, null] : null,
    !empty($cta2) ? [$cta2, $href2 ?? url('courses')] : null,
]));
?>
<section class="hero hero-page<?= !empty($img) ? ' hero-split' : '' ?><?= !empty($cls) ? ' ' . e($cls) : '' ?>">
  <div class="hero-glow" aria-hidden="true"></div>
  <div class="wrap<?= !empty($img) ? ' hero-split-grid' : '' ?>">
    <div class="hero-copy">
      <?php if (!empty($crumbs)): ?>
        <nav class="crumbs on-dark" aria-label="Breadcrumb">
          <?php foreach ($crumbs as $i => $cr): ?><?php if ($i): ?><span>/</span><?php endif; ?><?php if (isset($cr[1])): ?><a href="<?= e($cr[1]) ?>"><?= e($cr[0]) ?></a><?php else: ?><span aria-current="page"><?= e($cr[0]) ?></span><?php endif; ?><?php endforeach; ?>
        </nav>
      <?php endif; ?>
      <?php if (!empty($k)): ?><p class="eyebrow on-dark"><?= e($k) ?></p><?php endif; ?>
      <h1 class="display hero-title-sm"><?= e($h1) ?></h1>
      <div class="hero-text"><?= paras($p, 'hero-lead') ?></div>
      <?php if ($btns): ?>
        <div class="hero-ctas">
          <?php foreach ($btns as $i => [$label, $href]): ?>
            <a class="btn <?= $i ? 'btn-ghost-light' : 'btn-primary' ?> btn-lg" href="<?= e($href ?? booking_href()) ?>"<?= $href === null ? ' data-open-agent' : '' ?>><?= e($label) ?><?= $i ? '' : ' ' . icon('arrow', 18) ?></a>
          <?php endforeach; ?>
        </div>
      <?php endif; ?>
    </div>
    <?php if (!empty($img)): ?>
      <figure class="hero-split-media"><img src="<?= e(asset('assets/img/' . $img . '.webp')) ?>" alt="<?= e($alt ?? '') ?>" width="<?= (int) ($w ?? 1600) ?>" height="<?= (int) ($h ?? 900) ?>" fetchpriority="high"></figure>
    <?php endif; ?>
  </div>
</section>
