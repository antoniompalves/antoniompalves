<?php
/** Homepage (proposal by Damiana, Dec 2026): hero + eight sections. Copy: content/copy/{lang}/home.php. */
$H = page_copy('home');
$logos = client_logos();
[$hero, $ch, $help, $diff, $eq, $trust, $proc, $blog] = [$H['hero'], $H['challenges'], $H['help'], $H['diff'], $H['eq365'], $H['trust'], $H['process'], $H['blog']];
?>
<section class="hero hero-home">
  <div class="hero-glow" aria-hidden="true"></div>
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <p class="eyebrow on-dark"><?= e($hero['k']) ?></p>
      <h1 class="display hero-title"><?= e($hero['h1']) ?></h1>
      <div class="hero-text"><?= paras($hero['p'], 'hero-lead') ?></div>
      <div class="hero-ctas">
        <a class="btn btn-primary btn-lg" href="<?= e(booking_href()) ?>" data-open-agent><?= e($hero['cta1']) ?> <?= icon('arrow', 18) ?></a>
        <a class="btn btn-ghost-light btn-lg" href="<?= e(url('courses')) ?>"><?= e($hero['cta2']) ?></a>
      </div>
    </div>
    <figure class="hero-media">
      <img src="<?= e(asset('assets/img/photos/stage-dark.webp')) ?>" alt="<?= e($hero['img_alt']) ?>" width="1800" height="1200" fetchpriority="high">
    </figure>
  </div>
</section>

<!-- 1 · The organisations' challenges -->
<section class="section">
  <div class="wrap split">
    <?= sec_head($ch, ['cls' => 'sticky-head']) ?>
    <div class="split-body">
      <p class="h-sm reveal"><?= e($ch['list_k']) ?></p>
      <ul class="icards icards-1">
        <?php foreach ($ch['items'] as [$ic, $h, $p]): ?>
          <li class="icard reveal"><span class="pillar-ic"><?= icon($ic, 20) ?></span><div><h3><?= e($h) ?></h3><p><?= e($p) ?></p></div></li>
        <?php endforeach; ?>
      </ul>
      <p class="end-note reveal"><?= e($ch['end']) ?></p>
      <a class="link-arrow reveal" href="<?= e(url('ie')) ?>"><?= e($ch['cta']) ?> <?= icon('arrow', 16) ?></a>
    </div>
  </div>
</section>

<!-- 2 · How we can help: the four programmes and the three formats -->
<section class="section section-paper">
  <div class="wrap">
    <?= sec_head($help) ?>
    <h3 class="h-sm reveal"><?= e($help['list_k']) ?></h3>
    <div class="course-grid">
      <?php foreach (programmes() as $c) partial('course-card', ['c' => $c]); ?>
    </div>
    <div class="fmt-strip reveal">
      <div>
        <h3 class="fmt-strip-h"><?= e($help['formats_h']) ?></h3>
        <p><?= e($help['formats_p']) ?></p>
      </div>
      <ul class="fmt-strip-list">
        <?php foreach (formats() as $f): ?>
          <li><strong><?= e($f['name']) ?></strong><span><?= e($f['dur']) ?></span></li>
        <?php endforeach; ?>
      </ul>
    </div>
    <div class="sec-actions reveal"><a class="btn btn-primary" href="<?= e(url('courses')) ?>"><?= e($help['cta']) ?> <?= icon('arrow', 18) ?></a></div>
  </div>
</section>

<!-- 3 · What sets us apart -->
<section class="section">
  <div class="wrap">
    <?= sec_head($diff) ?>
    <ol class="principles principles-ic">
      <?php foreach ($diff['items'] as [$ic, $h, $p]): ?>
        <li class="reveal"><span class="pillar-ic"><?= icon($ic, 20) ?></span><h3><?= e($h) ?></h3><p><?= e($p) ?></p></li>
      <?php endforeach; ?>
    </ol>
    <div class="sec-actions reveal"><a class="link-arrow" href="<?= e(url('approach')) ?>"><?= e($diff['cta']) ?> <?= icon('arrow', 16) ?></a></div>
  </div>
</section>

<!-- 4 · EQ 365 and the digital platform -->
<section class="section section-dark eq365">
  <div class="hero-glow" aria-hidden="true"></div>
  <div class="wrap">
    <div class="eq365-top">
      <?= sec_head($eq, ['dark' => true]) ?>
      <div class="shots reveal">
        <figure class="device-browser shots-main">
          <div class="device-bar" aria-hidden="true"><i></i><i></i><i></i></div>
          <img src="<?= e(asset('assets/img/app/direcao.webp')) ?>" alt="<?= e($eq['shots']['direcao']) ?>" width="2000" height="1362" loading="lazy">
        </figure>
        <figure class="device-phone shots-phone">
          <img src="<?= e(asset('assets/img/app/hoje.webp')) ?>" alt="<?= e($eq['shots']['hoje']) ?>" width="780" height="1688" loading="lazy">
        </figure>
        <p class="demo-note"><?= icon('eye', 15) ?><?= e($eq['note']) ?></p>
      </div>
    </div>
    <div class="eq-groups">
      <?php foreach ($eq['groups'] as $g): ?>
        <div class="eq-group reveal">
          <h3 class="h-sm"><?= e($g['h']) ?></h3>
          <ul class="icards icards-1 icards-dark">
            <?php foreach ($g['items'] as [$ic, $h, $p]): ?>
              <li class="icard"><span class="pillar-ic"><?= icon($ic, 20) ?></span><div><h4><?= e($h) ?></h4><p><?= e($p) ?></p></div></li>
            <?php endforeach; ?>
          </ul>
        </div>
      <?php endforeach; ?>
    </div>
    <div class="eq365-end reveal">
      <div><h3 class="display"><?= e($eq['end_h']) ?></h3><p><?= e($eq['end_p']) ?></p></div>
      <a class="btn btn-light" href="<?= e(url('courses')) ?>"><?= e($eq['cta']) ?> <?= icon('arrow', 18) ?></a>
    </div>
  </div>
</section>

<!-- 5 · Experience and trust -->
<section class="section">
  <div class="wrap">
    <div class="split">
      <?= sec_head($trust, ['p' => false]) ?>
      <div class="split-body">
        <div class="section-text reveal"><?= paras($trust['p']) ?></div>
        <div class="dgert reveal">
          <img src="<?= e(asset('assets/img/dgert.png')) ?>" alt="DGERT" width="107" height="48" loading="lazy">
          <div><h3><?= e($trust['dgert_h']) ?></h3><p><?= e($trust['dgert_p']) ?></p></div>
        </div>
        <a class="link-arrow reveal" href="<?= e(url('about')) ?>"><?= e($trust['cta']) ?> <?= icon('arrow', 16) ?></a>
      </div>
    </div>
    <?php if ($logos): ?>
      <div class="client-logos reveal">
        <h3 class="client-logos-h"><?= e($trust['logos_h']) ?></h3>
        <ul class="logo-grid">
          <?php foreach ($logos as [$file, $name, $w, $h]): ?>
            <li><img src="<?= e(asset('assets/img/clients/' . $file . '.png')) ?>" alt="<?= e($name) ?>" width="<?= (int) $w ?>" height="<?= (int) $h ?>" loading="lazy"></li>
          <?php endforeach; ?>
        </ul>
      </div>
    <?php endif; ?>
  </div>
</section>

<!-- 6 · How we work -->
<section class="section section-paper">
  <div class="wrap">
    <?= sec_head($proc) ?>
    <ol class="process">
      <?php foreach ($proc['steps'] as $i => [$h, $p]): ?>
        <li class="process-step reveal"><span class="process-dot"><?= $i + 1 ?></span><h3><?= e($h) ?></h3><p><?= e($p) ?></p></li>
      <?php endforeach; ?>
    </ol>
    <div class="sec-actions reveal"><a class="link-arrow" href="<?= e(url('approach')) ?>"><?= e($proc['cta']) ?> <?= icon('arrow', 16) ?></a></div>
  </div>
</section>

<!-- 7 · Blog -->
<section class="section">
  <div class="wrap">
    <div class="section-head-row">
      <?= sec_head($blog) ?>
      <a class="link-arrow reveal" href="<?= e(url('blog')) ?>"><?= e($blog['cta']) ?> <?= icon('arrow', 16) ?></a>
    </div>
    <div class="post-grid">
      <?php foreach (featured_posts() as $p) partial('post-card', ['post' => $p]); ?>
    </div>
  </div>
</section>

<!-- 8 · Final call to action -->
<?php partial('cta', ['c' => $H['cta']]); ?>
