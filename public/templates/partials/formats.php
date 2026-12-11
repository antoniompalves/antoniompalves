<?php
/**
 * The three formats (Workshop · Formação · EQ 365) as cards. Names, durations and the general description come from
 * content/copy/{lang}/formats.php. Optional:
 *   $texts  [format id => paragraph(s)] a page's own description of each format (replaces the general one)
 *   $names  [format id => name] a page's own name for a format (e.g. EQ 365's long name)
 *   $fit    bool: show "Adequado a …" under each card (default true when $texts is not given)
 */
$texts ??= [];
$names ??= [];
$fit   ??= !$texts;
?>
<div class="fmt3">
  <?php foreach (formats() as $f): $id = $f['id']; ?>
    <article class="fmt3-card<?= $id === 'eq365' ? ' is-eq365' : '' ?> reveal" id="fmt-<?= e($id) ?>">
      <div class="fmt3-top">
        <h3><?= e($f['name']) ?></h3>
        <span class="depth" aria-label="<?= e(t('fmt.depth')) ?>: <?= (int) $f['depth'] ?>/3"><?php for ($i = 1; $i <= 3; $i++): ?><i class="<?= $i <= $f['depth'] ? 'on' : '' ?>"></i><?php endfor; ?></span>
      </div>
      <p class="fmt3-dur"><?= icon('clock', 15) ?><?= e($f['dur']) ?></p>
      <?php if (!empty($names[$id])): ?><p class="fmt3-alt"><?= e($names[$id]) ?></p><?php endif; ?>
      <p class="fmt3-tag"><?= e($f['tag']) ?></p>
      <div class="fmt3-body"><?= paras($texts[$id] ?? $f['p']) ?></div>
      <?php if ($fit && !empty($f['fit'])): ?><p class="fmt3-fit"><?= e($f['fit']) ?></p><?php endif; ?>
    </article>
  <?php endforeach; ?>
</div>
