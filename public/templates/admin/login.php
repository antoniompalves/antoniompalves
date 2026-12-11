<?php /** @var ?string $error  @var string $next */ ?>
<div class="adm-login">
  <img class="adm-login-logo" src="<?= asset('assets/img/logo.png') ?>" alt="<?= e(cfg('site_name')) ?>" width="180" height="21">
  <h1>Backoffice do blog</h1>
  <?php if (!empty($_GET['out'])): ?><p class="adm-flash adm-flash-ok" role="status">Saiu do backoffice.</p><?php endif; ?>
  <?php if ($error): ?><p class="adm-flash adm-flash-error" role="alert"><?= e($error) ?></p><?php endif; ?>
  <form method="post" action="<?= e(admin_url(['a' => 'login'])) ?>" class="adm-card">
    <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
    <input type="hidden" name="next" value="<?= e($next) ?>">
    <input type="text" name="username" value="editor" autocomplete="username" hidden aria-hidden="true" tabindex="-1">
    <label class="adm-field">
      <span class="adm-label">Palavra-passe</span>
      <input type="password" name="password" required autofocus autocomplete="current-password">
    </label>
    <button class="adm-btn adm-btn-primary adm-btn-block" type="submit">Entrar</button>
  </form>
  <p class="adm-login-back"><a href="<?= e(url('home')) ?>">← Voltar ao site</a></p>
</div>
