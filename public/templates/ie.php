<?php
/** Inteligência Emocional nas Empresas (proposal by Damiana, Dec 2026). Copy: content/copy/{lang}/ie.php. */
$I = page_copy('ie');
[$hero, $what, $why, $sk, $ben, $when, $pub, $train, $help, $faq] =
    [$I['hero'], $I['what'], $I['why'], $I['skills'], $I['benefits'], $I['when'], $I['public'], $I['train'], $I['help'], $I['faq']];
$GLOBALS['jsonld'][] = [
    '@type' => 'FAQPage',
    'mainEntity' => array_map(fn($q) => ['@type' => 'Question', 'name' => $q[0],
        'acceptedAnswer' => ['@type' => 'Answer', 'text' => implode(' ', $q[1])]], $faq['items']),
];
?>
<?php partial('page-hero', ['k' => $hero['k'], 'h1' => $hero['h1'], 'p' => $hero['p'],
    'img' => 'photos/stage-keynote', 'w' => 960, 'h' => 640, 'alt' => '',
    'btns' => [[$hero['cta1'], url('courses')], [$hero['cta2'], null]]]); ?>

<!-- What it is -->
<section class="section">
  <div class="wrap split">
    <?= sec_head($what) ?>
    <div class="split-body">
      <div class="contrast reveal">
        <p class="contrast-not"><?= icon('close', 18) ?><span><?= e($what['not']) ?></span></p>
        <p class="contrast-is"><?= icon('check', 18) ?><span><?= e($what['is']) ?></span></p>
      </div>
      <div class="sub-block reveal">
        <h3 class="sub-block-h"><?= e($what['work_h']) ?></h3>
        <?= paras($what['work_p']) ?>
      </div>
    </div>
  </div>
</section>

<!-- Why it matters -->
<section class="section section-paper">
  <div class="wrap split">
    <?= sec_head($why, ['p' => false]) ?>
    <div class="split-body section-text intro-big reveal"><?= paras($why['p']) ?></div>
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

<!-- Benefits -->
<section class="section section-paper">
  <div class="wrap">
    <?= sec_head($ben) ?>
    <div class="cols3">
      <?php foreach ($ben['items'] as [$ic, $h, $ps]): ?>
        <article class="col-card reveal"><span class="pillar-ic"><?= icon($ic, 20) ?></span><h3><?= e($h) ?></h3><?= paras($ps) ?></article>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<!-- When it becomes especially important -->
<section class="section section-dark">
  <div class="hero-glow" aria-hidden="true"></div>
  <div class="wrap">
    <?= sec_head($when, ['dark' => true]) ?>
    <ul class="ticks ticks-light ticks-2 reveal">
      <?php foreach ($when['items'] as $it): ?><li><?= icon('check', 18) ?><span><?= e($it) ?></span></li><?php endforeach; ?>
    </ul>
    <p class="end-note end-note-dark reveal"><?= e($when['end']) ?></p>
  </div>
</section>

<!-- Public sector -->
<section class="section">
  <div class="wrap">
    <?= sec_head($pub) ?>
    <h3 class="h-sm reveal"><?= e($pub['list_k']) ?></h3>
    <ul class="icards icards-3">
      <?php foreach ($pub['items'] as [$ic, $h, $p]): ?>
        <li class="icard icard-box reveal"><span class="pillar-ic"><?= icon($ic, 20) ?></span><div><h3><?= e($h) ?></h3><p><?= e($p) ?></p></div></li>
      <?php endforeach; ?>
    </ul>
    <p class="end-note reveal"><?= e($pub['end']) ?></p>
  </div>
</section>

<!-- It can be trained -->
<section class="section section-paper">
  <div class="wrap split">
    <?= sec_head($train, ['p' => false]) ?>
    <div class="split-body section-text intro-big reveal"><?= paras($train['p']) ?></div>
  </div>
</section>

<!-- How we can help -->
<?php partial('cta', ['c' => $help, 'btns' => [[$help['cta2'], null], [$help['cta1'], url('courses')]]]); ?>

<!-- FAQ -->
<section class="section section-flush">
  <div class="wrap faq-grid">
    <?= sec_head($faq) ?>
    <div class="faq">
      <?php foreach ($faq['items'] as $i => [$q, $as]): ?>
        <details class="faq-item reveal"<?= $i === 0 ? ' open' : '' ?>>
          <summary><span><?= e($q) ?></span><span class="faq-ic" aria-hidden="true"></span></summary>
          <?= paras($as) ?>
        </details>
      <?php endforeach; ?>
    </div>
  </div>
</section>
