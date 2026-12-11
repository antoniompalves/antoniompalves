<?php
/** Contactos (proposal by Damiana, Dec 2026). Copy: content/copy/{lang}/contact.php. ?p={programme id} preselects the area of interest. */
$C = page_copy('contact');
[$head, $f, $dir] = [$C['head'], $C['form'], $C['direct']];
$pre = $f['by_programme'][$_GET['p'] ?? ''] ?? null;
?>
<section class="page-head">
  <div class="wrap">
    <p class="eyebrow"><?= e($head['k']) ?></p>
    <h1 class="display"><?= e($head['h1']) ?></h1>
    <div class="section-text"><?= paras($head['p']) ?></div>
  </div>
</section>

<section class="section section-flush">
  <div class="wrap contact-grid">
    <form class="contact-form card" id="form" data-lead-form novalidate>
      <div class="form-head">
        <p class="eyebrow"><?= e($f['k']) ?></p>
        <h2 class="display"><?= e($f['h']) ?></h2>
        <p><?= e($f['p']) ?></p>
      </div>
      <input type="hidden" name="source" value="contact">
      <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="field-row">
        <label class="field"><span><?= e($f['name']) ?> *</span><input name="name" required autocomplete="name"></label>
        <label class="field"><span><?= e($f['org']) ?></span><input name="org" autocomplete="organization"></label>
      </div>
      <div class="field-row">
        <label class="field"><span><?= e($f['role']) ?></span><input name="role" autocomplete="organization-title"></label>
        <label class="field"><span><?= e($f['email']) ?> *</span><input name="email" type="email" required autocomplete="email"></label>
      </div>
      <div class="field-row">
        <label class="field"><span><?= e($f['phone']) ?></span><input name="phone" type="tel" autocomplete="tel"></label>
        <label class="field"><span><?= e($f['interest']) ?></span>
          <select name="interest">
            <option value=""><?= e($f['choose']) ?></option>
            <?php foreach ($f['options'] as $i => $o): ?><option<?= $pre === $i ? ' selected' : '' ?>><?= e($o) ?></option><?php endforeach; ?>
          </select>
        </label>
      </div>
      <label class="field"><span><?= e($f['message']) ?> *</span><textarea name="message" rows="5" required></textarea></label>
      <label class="check"><input type="checkbox" name="consent" required><span><?= sprintf(e(t('form.consent')), '<a href="' . e(url('privacy')) . '" target="_blank" rel="noopener">' . e(t('footer.privacy')) . '</a>') ?></span></label>
      <button class="btn btn-primary btn-lg" type="submit"><?= e($f['send']) ?> <?= icon('arrow', 18) ?></button>
      <p class="form-status" role="status" aria-live="polite"></p>
    </form>

    <aside class="contact-side">
      <div class="card">
        <p class="eyebrow"><?= e($dir['k']) ?></p>
        <h2 class="contact-side-h"><?= e($dir['h']) ?></h2>
        <p class="contact-side-p"><?= e($dir['p']) ?></p>
        <ul class="contact-list">
          <li><?= icon('mail', 18) ?><span class="sr-only"><?= e($dir['email']) ?>: </span><a href="mailto:<?= e(cfg('email_to')) ?>"><?= e(cfg('email_to')) ?></a></li>
          <li><?= icon('phone', 18) ?><span class="sr-only"><?= e($dir['phone']) ?>: </span><a href="tel:<?= e(cfg('phone_raw')) ?>"><?= e(cfg('phone')) ?></a></li>
        </ul>
      </div>
      <div class="card agent-card">
        <span class="book-avatar" aria-hidden="true"><?= agent_avatar() ?></span>
        <div>
          <strong><?= e(cfg('agent_fullname')) ?></strong>
          <span><?= e(t('agent.role')) ?></span>
        </div>
        <button class="btn btn-primary btn-block" type="button" data-open-agent><?= icon('chat', 18) ?><?= e(t('cta.talk', cfg('agent_name'))) ?></button>
      </div>
      <div class="card">
        <?php partial('social', ['labels' => true, 'only' => cfg('footer_social')]); ?>
      </div>
    </aside>
  </div>
</section>
