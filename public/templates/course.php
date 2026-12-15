<?php
/**
 * Programme page (proposal by Damiana, Dec 2026): hero, then Porquê · Objetivos · Conteúdos · Formatos · Abordagem · Contacto.
 * Catalogue fields come from content/courses.php, the page copy from content/copy/{lang}/programme-{id}.php.
 * @var array $course
 */
$D   = programme_data($course['id']);
$L   = lang();
$ids = prog_chapters();
$GLOBALS['page_title'] = tr($course['title']);
$GLOBALS['page_desc']  = tr($course['meta_desc'] ?? $course['excerpt']);
$site = rtrim(absolute(url('home', cfg('default_lang'))), '/');
$mods = $D['contents']['modules'];
$GLOBALS['jsonld'][] = [
    '@type' => 'Course',
    'name' => tr($course['title']),
    'description' => tr($course['meta_desc'] ?? $course['excerpt']),
    'url' => absolute(url('courses', null, $course['slug'][$L])),
    'inLanguage' => ['pt-PT', 'en'],
    'provider' => ['@id' => $site . '/#org'],
    'instructor' => ['@id' => $site . '/#paulo'],
    'educationalLevel' => 'Professional',
    'teaches' => $D['objectives']['items'],
    'syllabusSections' => array_map(fn($m, $i) => ['@type' => 'Syllabus', 'name' => ($i + 1) . '. ' . $m[0], 'description' => implode(' ', $m[1])], $mods, array_keys($mods)),
    'hasCourseInstance' => [['@type' => 'CourseInstance', 'courseMode' => ['Onsite', 'Online'], 'instructor' => ['@id' => $site . '/#paulo']]],
];
[$hero, $why, $obj, $con, $fm, $ap, $cta] = [$D['hero'], $D['why'], $D['objectives'], $D['contents'], $D['formats'], $D['approach'], $D['cta']];
$label = fn($i) => t('prog.' . $ids[$i]);
$cover = $course['cover'] ?? null;
?>
<section class="hero hero-course">
  <img class="hero-backdrop" src="<?= e(asset('assets/img/photos/workshop-room.webp')) ?>" alt="" width="1600" height="900">
  <div class="hero-glow" aria-hidden="true"></div>
  <div class="wrap">
    <div class="hero-copy">
      <nav class="crumbs on-dark" aria-label="Breadcrumb">
        <a href="<?= e(url('home')) ?>"><?= e(t('nav.home')) ?></a><span>/</span>
        <a href="<?= e(url('courses')) ?>"><?= e(t('nav.courses')) ?></a><span>/</span>
        <span aria-current="page"><?= e(tr($course['title'])) ?></span>
      </nav>
      <p class="eyebrow on-dark"><?= e(t('prog.k')) ?> · <?= e(tr($course['title'])) ?></p>
      <h1 class="display hero-title-sm"><?= e($hero['h1']) ?></h1>
      <p class="hero-lead"><?= e($hero['p'][0]) ?></p>
      <div class="hero-ctas">
        <a class="btn btn-primary btn-lg" href="<?= e(booking_href()) ?>" data-open-agent><?= e($cta['cta1']) ?> <?= icon('arrow', 18) ?></a>
        <a class="btn btn-ghost-light btn-lg" href="#contents"><?= e(t('prog.see')) ?></a>
      </div>
    </div>
  </div>
</section>

<?php partial('prog-nav'); ?>

<?php if (count($hero['p']) > 1): ?>
<section class="section section-intro">
  <div class="wrap intro<?= $cover ? '' : ' intro-solo' ?>">
    <div class="intro-text intro-big reveal"><?= paras(array_slice($hero['p'], 1)) ?></div>
    <?php if ($cover): ?><figure class="intro-media reveal"><img src="<?= e(asset('assets/img/' . $cover . '.webp')) ?>" alt="" width="920" height="518" loading="lazy"></figure><?php endif; ?>
  </div>
</section>
<?php endif; ?>

<!-- 1 · Why -->
<div class="chapter" id="<?= $ids[0] ?>" data-chapter>
  <section class="section section-paper">
    <div class="wrap split">
      <?= sec_head(['k' => $label(0)] + $why, ['n' => 1, 'cls' => 'sticky-head']) ?>
      <div class="split-body">
        <p class="h-sm reveal"><?= e($why['list_k']) ?></p>
        <ul class="icards icards-1">
          <?php foreach ($why['items'] as [$ic, $h, $p]): ?>
            <li class="icard reveal"><span class="pillar-ic"><?= icon($ic, 20) ?></span><div><h3><?= e($h) ?></h3><p><?= e($p) ?></p></div></li>
          <?php endforeach; ?>
        </ul>
        <?php if (!empty($why['note'])): ?><p class="fineprint reveal"><?= e($why['note']) ?></p><?php endif; ?>
      </div>
    </div>
  </section>
</div>

<!-- 2 · Objectives -->
<div class="chapter" id="<?= $ids[1] ?>" data-chapter>
  <section class="section">
    <div class="wrap">
      <?= sec_head(['k' => $label(1)] + $obj, ['n' => 2]) ?>
      <ol class="goals">
        <?php foreach ($obj['items'] as $o): ?>
          <li class="goal reveal"><span class="goal-ic"><?= icon('check', 18) ?></span><p><?= e($o) ?></p></li>
        <?php endforeach; ?>
      </ol>
    </div>
  </section>
</div>

<!-- 3 · Contents -->
<div class="chapter" id="<?= $ids[2] ?>" data-chapter>
  <section class="section section-paper">
    <div class="wrap">
      <?= sec_head(['k' => $label(2)] + $con, ['n' => 3]) ?>
      <ol class="mods<?= count($mods) % 3 === 0 || count($mods) > 4 ? ' mods-3' : '' ?>">
        <?php foreach ($mods as $i => [$h, $topics]): ?>
          <li class="mod reveal">
            <p class="mod-k"><?= e(t('prog.mod')) ?> <?= sprintf('%02d', $i + 1) ?></p>
            <h3><?= e($h) ?></h3>
            <ul class="mod-topics"><?php foreach ($topics as $tp): ?><li><?= e($tp) ?></li><?php endforeach; ?></ul>
          </li>
        <?php endforeach; ?>
      </ol>
      <?php if (!empty($con['note'])): ?><p class="fineprint fmt-note reveal"><?= e($con['note']) ?></p><?php endif; ?>
    </div>
  </section>
</div>

<!-- 4 · Formats -->
<div class="chapter" id="<?= $ids[3] ?>" data-chapter>
  <section class="section">
    <div class="wrap">
      <?= sec_head(['k' => $label(3)] + $fm, ['n' => 4]) ?>
      <?php partial('formats', ['texts' => $fm['items']]); ?>
      <div class="sec-actions reveal"><a class="link-arrow" href="<?= e(url('approach')) ?>"><?= e($fm['cta']) ?> <?= icon('arrow', 16) ?></a></div>
    </div>
  </section>
</div>

<!-- 5 · Approach -->
<div class="chapter" id="<?= $ids[4] ?>" data-chapter>
  <section class="section section-paper">
    <div class="wrap split">
      <?= sec_head(['k' => $label(4)] + $ap, ['n' => 5, 'p' => false]) ?>
      <div class="split-body section-text intro-big reveal"><?= paras($ap['p']) ?></div>
    </div>
  </section>
</div>

<!-- 6 · Contact -->
<div class="chapter" id="<?= $ids[5] ?>" data-chapter>
  <?php partial('cta', ['c' => $cta, 'cls' => 'on-paper', 'btns' => [[$cta['cta1'], null], [t('prog.form'), url('contact') . '?p=' . rawurlencode($course['id']) . '#form']]]); ?>
</div>

<?php $others = array_values(array_filter(programmes(), fn($c) => $c['id'] !== $course['id'])); if ($others): ?>
<section class="section section-tint section-flush">
  <div class="wrap">
    <header class="section-head reveal"><h2 class="display"><?= e(t('prog.related')) ?></h2></header>
    <div class="course-grid course-grid-3">
      <?php foreach ($others as $c) partial('course-card', ['c' => $c]); ?>
    </div>
  </div>
</section>
<?php endif; ?>
