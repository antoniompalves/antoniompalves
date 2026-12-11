<?php /** @var ?string $error */ ?>
<div class="adm-narrow">
  <p class="adm-back"><a href="<?= e(admin_url()) ?>">← Artigos</a></p>
  <h1 class="adm-h1">Alterar palavra-passe</h1>
  <?php if ($error): ?><p class="adm-flash adm-flash-error" role="alert"><?= e($error) ?></p><?php endif; ?>
  <form method="post" action="<?= e(admin_url(['a' => 'password'])) ?>" class="adm-card">
    <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
    <input type="text" name="username" value="editor" autocomplete="username" hidden aria-hidden="true" tabindex="-1">
    <label class="adm-field"><span class="adm-label">Palavra-passe atual</span><input type="password" name="current" required autocomplete="current-password"></label>
    <label class="adm-field"><span class="adm-label">Nova palavra-passe</span><input type="password" name="new" required minlength="10" autocomplete="new-password"><span class="adm-help">Pelo menos 10 caracteres.</span></label>
    <label class="adm-field"><span class="adm-label">Repetir a nova palavra-passe</span><input type="password" name="repeat" required minlength="10" autocomplete="new-password"></label>
    <button class="adm-btn adm-btn-primary" type="submit">Guardar palavra-passe</button>
  </form>
</div>
