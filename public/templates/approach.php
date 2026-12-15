<?php
/**
 * A Nossa Abordagem (proposal by Damiana, Dec 2026): principles, the three formats, the process and the EQ 365
 * (platform, organisation dashboard, report, confidentiality). Copy: content/copy/{lang}/approach.php.
 * The app only appears here and on the home page, as part of the EQ 365 format.
 */
$A = page_copy('approach');
[$hero, $pr, $fm, $proc, $eq, $pl, $org, $rep, $priv, $read] =
    [$A['hero'], $A['principles'], $A['formats'], $A['process'], $A['eq365'], $A['platform'], $A['org'], $A['report'], $A['privacy'], $A['read']];
$img = fn($f) => e(asset('assets/img/app/' . $f . '.webp'));
?>
<?php partial('page-hero', ['k' => $hero['k'], 'h1' => $hero['h1'], 'p' => [$hero['p'][0]],
    'img' => 'photos/yale', 'w' => 1400, 'h' => 1050, 'alt' => '']); ?>

<section class="section section-intro">
  <div class="wrap-narrow intro-big reveal"><?= paras(array_slice($hero['p'], 1)) ?></div>
</section>

<!-- Principles -->
<section class="section section-paper">
  <div class="wrap">
    <?= sec_head($pr) ?>
    <div class="cols3">
      <?php foreach ($pr['items'] as [$ic, $h, $ps]): ?>
        <article class="col-card reveal"><span class="pillar-ic"><?= icon($ic, 20) ?></span><h3><?= e($h) ?></h3><?= paras($ps) ?></article>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<!-- Three formats -->
<section class="section" id="formats">
  <div class="wrap">
    <?= sec_head($fm) ?>
    <?php partial('formats', ['texts' => $fm['items'], 'fits' => $fm['fit'], 'names' => ['eq365' => $fm['eq365_name']]]); ?>
    <div class="sec-actions reveal"><a class="link-arrow" href="<?= e(url('courses')) ?>"><?= e($fm['cta']) ?> <?= icon('arrow', 16) ?></a></div>
  </div>
</section>

<!-- How we work -->
<section class="section section-paper">
  <div class="wrap split">
    <?= sec_head($proc, ['cls' => 'sticky-head']) ?>
    <ol class="vsteps">
      <?php foreach ($proc['steps'] as $i => [$h, $ps]): ?>
        <li class="vstep reveal"><span class="process-dot"><?= $i + 1 ?></span><div><h3><?= e($h) ?></h3><?= paras($ps) ?></div></li>
      <?php endforeach; ?>
    </ol>
  </div>
</section>

<!-- EQ 365 -->
<section class="section section-dark eq365" id="<?= e($eq['anchor']) ?>">
  <div class="hero-glow" aria-hidden="true"></div>
  <div class="wrap split">
    <?= sec_head($eq, ['dark' => true, 'p' => false]) ?>
    <div class="split-body section-text reveal"><?= paras($eq['p']) ?></div>
  </div>
</section>

<!-- The platform, for participants -->
<section class="section">
  <div class="wrap">
    <div class="split">
      <?= sec_head($pl) ?>
      <div class="split-body">
        <p class="h-sm reveal"><?= e($pl['list_k']) ?></p>
        <ul class="icards icards-1">
          <?php foreach ($pl['items'] as [$ic, $h, $p]): ?>
            <li class="icard reveal"><span class="pillar-ic"><?= icon($ic, 20) ?></span><div><h3><?= e($h) ?></h3><p><?= e($p) ?></p></div></li>
          <?php endforeach; ?>
        </ul>
      </div>
    </div>
    <div class="phones reveal">
      <?php foreach ($pl['shots'] as $f => $cap): ?>
        <figure><span class="device-phone"><img src="<?= $img($f) ?>" alt="<?= e($cap) ?>" width="780" height="1688" loading="lazy"></span><figcaption><?= e($cap) ?></figcaption></figure>
      <?php endforeach; ?>
    </div>
    <p class="demo-note demo-note-c reveal"><?= icon('eye', 15) ?><?= e($pl['note']) ?></p>
    <p class="end-note reveal"><?= e($pl['end']) ?></p>
  </div>
</section>

<!-- Dashboard, for the organisation -->
<section class="section section-paper">
  <div class="wrap">
    <?= sec_head($org) ?>
    <div class="org-grid">
      <div>
        <p class="h-sm reveal"><?= e($org['list_k']) ?></p>
        <ul class="icards icards-1">
          <?php foreach ($org['items'] as [$ic, $h, $p]): ?>
            <li class="icard reveal"><span class="pillar-ic"><?= icon($ic, 20) ?></span><div><h3><?= e($h) ?></h3><p><?= e($p) ?></p></div></li>
          <?php endforeach; ?>
        </ul>
      </div>
      <figure class="org-shot reveal">
        <div class="device-browser"><div class="device-bar" aria-hidden="true"><i></i><i></i><i></i></div><img src="<?= $img('direcao') ?>" alt="<?= e($org['shot']) ?>" width="2000" height="1362" loading="lazy"></div>
        <figcaption class="demo-note"><?= icon('eye', 15) ?><?= e($org['shot']) ?> · <?= e($pl['note']) ?></figcaption>
      </figure>
    </div>
  </div>
</section>

<!-- Final report -->
<section class="section">
  <div class="wrap report">
    <figure class="report-doc reveal">
      <img src="<?= $img('relatorio') ?>" alt="<?= e($rep['h']) ?>" width="1240" height="2011" loading="lazy">
      <figcaption class="demo-note"><?= icon('eye', 15) ?><?= e($rep['note']) ?></figcaption>
    </figure>
    <div class="reveal">
      <h2 class="display"><?= e($rep['h']) ?></h2>
      <div class="section-text"><?= paras($rep['p']) ?></div>
    </div>
  </div>
</section>

<!-- Confidentiality -->
<section class="section section-paper">
  <div class="wrap">
    <?= sec_head($priv) ?>
    <div class="roles">
      <?php foreach ($priv['roles'] as [$ic, $h, $p]): ?>
        <article class="col-card reveal"><span class="pillar-ic"><?= icon($ic, 20) ?></span><h3><?= e($h) ?></h3><p><?= e($p) ?></p></article>
      <?php endforeach; ?>
    </div>
    <div class="priv-figs reveal">
      <dl class="figs">
        <?php foreach ($priv['figures'] as [$n, $t]): ?><div><dt><?= e($n) ?></dt><dd><?= e($t) ?></dd></div><?php endforeach; ?>
      </dl>
      <p class="end-note"><?= e($priv['min']) ?></p>
    </div>
  </div>
</section>

<!-- Reading the results -->
<section class="section">
  <div class="wrap split">
    <header class="section-head reveal"><h2 class="display"><?= e($read['h']) ?></h2></header>
    <div class="split-body section-text reveal"><?= paras($read['p']) ?></div>
  </div>
</section>

<?php partial('cta', ['c' => $A['cta']]); ?>
