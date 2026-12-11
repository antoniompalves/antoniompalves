<?php
/** Sobre Nós (proposal by Damiana, Dec 2026). Copy: content/copy/{lang}/about.php. */
$A = page_copy('about');
$logos = client_logos();
[$hero, $story, $mis, $pr, $fd] = [$A['hero'], $A['story'], $A['mission'], $A['principles'], $A['founder']];
?>
<?php partial('page-hero', ['k' => $hero['k'], 'h1' => $hero['h1'], 'p' => [$hero['p'][0]],
    'img' => 'photos/training-room', 'w' => 1600, 'h' => 900, 'alt' => '']); ?>

<section class="section section-intro">
  <div class="wrap-narrow intro-big reveal"><?= paras(array_slice($hero['p'], 1)) ?></div>
</section>

<!-- A consolidated experience -->
<section class="section section-paper">
  <div class="wrap">
    <div class="split">
      <?= sec_head($story, ['p' => false, 'cls' => 'sticky-head']) ?>
      <div class="split-body">
        <div class="section-text reveal">
          <?php foreach ($story['p'] as $p): ?><p><?= brace_link($p, cfg('b2c_url')) ?></p><?php endforeach; ?>
        </div>
        <dl class="figs figs-3 reveal">
          <?php foreach ($story['figures'] as [$n, $t]): ?><div><dt><?= e($n) ?></dt><dd><?= e($t) ?></dd></div><?php endforeach; ?>
        </dl>
      </div>
    </div>
    <?php if ($logos): ?>
      <div class="client-logos reveal">
        <h3 class="client-logos-h"><?= e($story['logos_h']) ?></h3>
        <ul class="logo-grid">
          <?php foreach ($logos as [$file, $name, $w, $h]): ?>
            <li><img src="<?= e(asset('assets/img/clients/' . $file . '.png')) ?>" alt="<?= e($name) ?>" width="<?= (int) $w ?>" height="<?= (int) $h ?>" loading="lazy"></li>
          <?php endforeach; ?>
        </ul>
      </div>
    <?php endif; ?>
  </div>
</section>

<!-- Mission -->
<section class="section section-dark mission">
  <div class="hero-glow" aria-hidden="true"></div>
  <div class="wrap mission-grid">
    <div class="reveal">
      <p class="eyebrow on-dark"><?= e($mis['k']) ?></p>
      <h2 class="display mission-h"><?= e($mis['h']) ?></h2>
    </div>
    <div class="section-text reveal"><?= paras($mis['p']) ?></div>
  </div>
</section>

<!-- Principles -->
<section class="section">
  <div class="wrap">
    <?= sec_head($pr) ?>
    <ol class="principles principles-ic">
      <?php foreach ($pr['items'] as [$ic, $h, $p]): ?>
        <li class="reveal"><span class="pillar-ic"><?= icon($ic, 20) ?></span><h3><?= e($h) ?></h3><p><?= e($p) ?></p></li>
      <?php endforeach; ?>
    </ol>
  </div>
</section>

<!-- Founder -->
<section class="section section-paper">
  <div class="wrap founder founder-solo">
    <figure class="founder-portrait reveal">
      <img src="<?= e(asset('assets/img/photos/paulo-portrait.webp')) ?>" alt="<?= e($fd['img_alt']) ?>" width="462" height="715" loading="lazy">
    </figure>
    <div class="founder-copy reveal">
      <p class="eyebrow"><?= e($fd['k']) ?></p>
      <h2 class="display"><?= e($fd['name']) ?></h2>
      <p class="founder-role"><?= e($fd['role']) ?></p>
      <?= paras($fd['p']) ?>
      <div class="founder-actions"><?php partial('social', ['cls' => 'social-list-dark', 'only' => cfg('footer_social')]); ?></div>
    </div>
  </div>
</section>

<?php partial('cta', ['c' => $A['cta']]); ?>
