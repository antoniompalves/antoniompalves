<?php
/** @var array $c  Programme card (content/courses.php). Optional $label: link text (default "Conhecer o Programa"). */
$href = url('courses', null, $c['slug'][lang()]);
?>
<a class="course-card has-cover reveal" href="<?= e($href) ?>">
  <?php if (!empty($c['cover'])): ?><span class="course-cover"><img src="<?= e(asset('assets/img/' . $c['cover'] . '.webp')) ?>" alt="" width="920" height="518" loading="lazy"></span><?php endif; ?>
  <h3><?= e(tr($c['title'])) ?></h3>
  <p><?= e(tr($c['excerpt'])) ?></p>
  <span class="link-arrow"><?= e($label ?? t('cta.programme')) ?> <?= icon('arrow', 16) ?></span>
</a>
