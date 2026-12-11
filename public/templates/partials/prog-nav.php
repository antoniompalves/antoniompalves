<?php
/** In-page menu of a programme page (Porquê · Objetivos · Conteúdos · Formatos · Abordagem · Contacto). Sticks under the header; main.js marks the part in view. */
?>
<nav class="chap-nav" aria-label="<?= e(t('prog.nav')) ?>" data-chap-nav>
  <div class="wrap">
    <ol class="chap-list">
      <?php foreach (prog_chapters() as $i => $id): ?>
        <li><a class="chap-link" href="#<?= e($id) ?>" data-chap-link><span class="chap-n"><?= sprintf('%02d', $i + 1) ?></span><?= e(t('prog.' . $id)) ?></a></li>
      <?php endforeach; ?>
    </ol>
  </div>
</nav>
