<?php
/**
 * Closing call-to-action band. $c: page copy with 'h', 'p' (paragraph or list), 'cta1' (books a conversation)
 * and optional 'cta2' (label of a second button) with $href2 (its link; default: the contact page).
 * $btns replaces the buttons: [[label, href|null (null = books a conversation)], …].
 */
$c ??= page_copy('home')['cta'];
$btns ??= array_values(array_filter([
    [$c['cta1'] ?? t('nav.cta'), null],
    !empty($c['cta2']) ? [$c['cta2'], $href2 ?? url('contact')] : null,
]));
?>
<section class="cta-band">
  <div class="wrap cta-inner reveal">
    <div class="cta-copy">
      <h2 class="display"><?= e($c['h']) ?></h2>
      <?= paras($c['p'] ?? []) ?>
    </div>
    <div class="cta-actions">
      <?php foreach ($btns as $i => [$label, $href]): ?>
        <a class="btn <?= $i ? 'btn-outline-light' : 'btn-light' ?>" href="<?= e($href ?? booking_href()) ?>"<?= $href === null ? ' data-open-agent' : '' ?>><?= $href === null ? icon('calendar', 18) : '' ?><?= e($label) ?></a>
      <?php endforeach; ?>
    </div>
  </div>
</section>
