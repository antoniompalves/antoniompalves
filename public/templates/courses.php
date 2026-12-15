<?php
/** Programas (proposal by Damiana, Dec 2026): the four programmes and the three formats. Copy: content/copy/{lang}/programmes.php. */
$P = page_copy('programmes');
[$hero, $list, $fm, $sk, $ad] = [$P['hero'], $P['list'], $P['formats'], $P['skills'], $P['adapted']];
?>
<?php partial('page-hero', ['k' => $hero['k'], 'h1' => $hero['h1'], 'p' => $hero['p'],
    'img' => 'photos/workshop-session', 'w' => 1600, 'h' => 1200, 'alt' => $hero['img_alt']]); ?>

<!-- The four programmes -->
<section class="section">
  <div class="wrap">
    <?= sec_head($list) ?>
    <ol class="prog-list">
      <?php foreach (programmes() as $i => $c): $href = url('courses', null, $c['slug'][lang()]); ?>
        <li class="prog-row reveal">
          <a class="prog-media" href="<?= e($href) ?>" tabindex="-1" aria-hidden="true"><img src="<?= e(asset('assets/img/' . $c['cover'] . '.webp')) ?>" alt="" width="920" height="518" loading="lazy"></a>
          <div class="prog-copy">
            <span class="prog-n"><?= sprintf('%02d', $i + 1) ?></span>
            <h3 class="display"><a href="<?= e($href) ?>"><?= e(tr($c['title'])) ?></a></h3>
            <?= paras($list['items'][$c['id']] ?? [tr($c['excerpt'])]) ?>
            <a class="link-arrow" href="<?= e($href) ?>"><?= e($list['cta']) ?> <span class="sr-only">: <?= e(tr($c['title'])) ?></span><?= icon('arrow', 16) ?></a>
          </div>
        </li>
      <?php endforeach; ?>
    </ol>
  </div>
</section>

<!-- Three formats -->
<section class="section section-paper" id="formats">
  <div class="wrap">
    <?= sec_head($fm) ?>
    <?php partial('formats'); ?>
    <div class="sec-actions reveal"><a class="link-arrow" href="<?= e(url('approach')) ?>"><?= e($fm['cta']) ?> <?= icon('arrow', 16) ?></a></div>
  </div>
</section>

<!-- Competencies -->
<section class="section">
  <div class="wrap">
    <?= sec_head($sk) ?>
    <ul class="icards icards-3">
      <?php foreach ($sk['items'] as [$ic, $h, $p]): ?>
        <li class="icard icard-box reveal"><span class="pillar-ic"><?= icon($ic, 20) ?></span><div><h3><?= e($h) ?></h3><p><?= e($p) ?></p></div></li>
      <?php endforeach; ?>
    </ul>
  </div>
</section>

<!-- Adapted to the organisation -->
<section class="section section-paper">
  <div class="wrap split">
    <?= sec_head($ad, ['p' => false, 'cls' => 'sticky-head']) ?>
    <div class="split-body">
      <div class="section-text reveal"><?= paras($ad['p']) ?></div>
      <a class="link-arrow reveal" href="<?= e(url('approach')) ?>"><?= e($ad['cta']) ?> <?= icon('arrow', 16) ?></a>
    </div>
  </div>
</section>

<?php partial('cta', ['c' => $P['cta']]); ?>
