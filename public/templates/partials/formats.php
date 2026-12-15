<?php
/**
 * The three formats (Workshop · Formação · EQ 365) as stacked rows with aligned columns:
 * name, depth and duration | aim and description (later paragraphs as a "how it works" list) | who it is for.
 * Names, durations and the general texts come from content/copy/{lang}/formats.php. Optional:
 *   $texts  [format id => paragraph(s)] a page's own description of each format (replaces the general one)
 *   $fits   [format id => sentence] a page's own "who it is for" (replaces the general 'fit')
 *   $names  [format id => name] a page's own name for a format (e.g. EQ 365's long name)
 *   $fit    bool: show the "who it is for" column (default true)
 *   $compact bool: one short row per format (name, duration, depth | aim | first paragraph), as on the home page
 */
$texts ??= [];
$fits  ??= [];
$names ??= [];
$compact ??= false;
$fit   = ($fit ?? true) && !$compact;
$howIcons = ['loop', 'chart', 'target'];
?>
<div class="fmts<?= $compact ? ' is-compact' : '' ?>">
  <?php foreach (formats() as $f):
      $id   = $f['id'];
      $ps   = (array) ($texts[$id] ?? $f['p']);
      $lead = array_shift($ps);
      $who  = $fit ? ($fits[$id] ?? $f['fit'] ?? '') : '';
  ?>
    <article class="fmtr<?= $id === 'eq365' ? ' is-eq365' : '' ?><?= $who === '' ? ' no-fit' : '' ?> reveal" id="fmt-<?= e($id) ?>">
      <header class="fmtr-head">
        <h3><?= e($f['name']) ?></h3>
        <?php if (!empty($names[$id])): ?><p class="fmtr-alt"><?= e($names[$id]) ?></p><?php endif; ?>
        <p class="fmtr-dur"><?= icon('clock', 16) ?><span><?= e($f['dur']) ?></span></p>
        <p class="fmtr-depth"><span><?= e(t('fmt.depth')) ?></span><span class="depth" role="img" aria-label="<?= e(t('fmt.depth')) ?>: <?= (int) $f['depth'] ?>/3"><?php for ($i = 1; $i <= 3; $i++): ?><i class="<?= $i <= $f['depth'] ? 'on' : '' ?>"></i><?php endfor; ?></span></p>
      </header>
      <div class="fmtr-main">
        <p class="fmtr-tag"><?= e($f['tag']) ?></p>
        <p class="fmtr-lead"><?= e($lead) ?></p>
        <?php if ($ps && !$compact): ?>
          <p class="fmtr-k"><?= e(t('fmt.how')) ?></p>
          <ul class="fmtr-how">
            <?php foreach ($ps as $i => $p): ?><li><span class="fmtr-ic"><?= icon($howIcons[$i] ?? 'check', 16) ?></span><span><?= e($p) ?></span></li><?php endforeach; ?>
          </ul>
        <?php endif; ?>
      </div>
      <?php if ($who !== ''): ?>
        <div class="fmtr-fit"><p class="fmtr-k"><?= icon('users', 15) ?><?= e(t('fmt.for')) ?></p><p><?= e($who) ?></p></div>
      <?php endif; ?>
    </article>
  <?php endforeach; ?>
</div>
