<?php
/**
 * Dark band about the follow-up app that every programme uses (home, programmes list, services, each programme page).
 * @var string $tag     heading tag (h2|h3)
 * @var string $k,$h,$p optional texts (default: promo.*)
 * @var array  $skills  optional: the programme's skills, shown as chips ("In this programme, the app modules cover:")
 * @var string $cls     optional extra class
 * Links to the app page when the build has it (the whole band, or just the CTA when it holds chips); otherwise plain text.
 */
$tag = $tag ?? 'h2';
$app = app_page();
$href = $app ? url('courses', null, $app['slug'][lang()]) : null;
$el = $href && empty($skills) ? 'a' : 'div';
$cta = '<span class="link-arrow link-arrow-light">' . e(t('promo.cta')) . ' ' . icon('arrow', 16) . '</span>';
?>
<<?= $el ?> class="app-promo reveal<?= isset($cls) ? ' ' . e($cls) : '' ?>"<?= $el === 'a' ? ' href="' . e($href) . '"' : '' ?>>
  <div class="app-promo-copy">
    <p class="eyebrow on-dark"><?= e($k ?? t('promo.k')) ?></p>
    <<?= $tag ?> class="display"><?= e($h ?? t('promo.h')) ?></<?= $tag ?>>
    <p><?= e($p ?? t('promo.p')) ?></p>
    <?php if (!empty($skills)): ?>
      <p class="app-promo-k"><?= e(t('prog.app.mods')) ?></p>
      <ul class="chips app-promo-chips"><?php foreach ($skills as $s): ?><li class="chip"><?= e($s) ?></li><?php endforeach; ?></ul>
    <?php endif; ?>
    <?php if ($el === 'a'): ?><?= $cta ?><?php elseif ($href): ?><a class="app-promo-cta" href="<?= e($href) ?>"><?= $cta ?></a><?php endif; ?>
  </div>
  <div class="app-promo-media" aria-hidden="true">
    <img class="app-promo-dash" src="<?= e(asset('assets/img/app/direcao.webp')) ?>" alt="" width="2000" height="1362" loading="lazy">
    <span class="device-phone"><img src="<?= e(asset('assets/img/app/hoje.webp')) ?>" alt="" width="780" height="1688" loading="lazy"></span>
  </div>
</<?= $el ?>>
