<?php
/** Back-office page frame. @var string $title  @var string $content */
$flash = adm_take_flash();
$logged = is_admin();
$a = (string) ($_GET['a'] ?? 'list');
?><!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<title><?= e($title) ?> · Backoffice <?= e(cfg('site_name')) ?></title>
<link rel="icon" href="<?= asset('assets/img/favicon.svg') ?>" type="image/svg+xml">
<link rel="stylesheet" href="<?= asset('assets/fonts/fonts.css') ?>">
<link rel="stylesheet" href="<?= asset('assets/admin/admin.css') ?>">
<script src="<?= asset('assets/admin/admin.js') ?>" defer></script>
</head>
<body class="adm<?= $logged ? '' : ' adm-out' ?>" data-admin="<?= e(admin_url()) ?>" data-csrf="<?= e(csrf_token()) ?>">
<?php if ($logged): ?>
<header class="adm-top">
  <div class="adm-top-in">
    <a class="adm-brand" href="<?= e(admin_url()) ?>"><img src="<?= asset('assets/img/logo-white.png') ?>" alt="<?= e(cfg('site_name')) ?>" width="128" height="15"><span>Blog</span></a>
    <nav class="adm-nav" aria-label="Backoffice">
      <a href="<?= e(admin_url()) ?>"<?= $a === 'list' ? ' aria-current="page"' : '' ?>>Artigos</a>
      <a href="<?= e(admin_url(['a' => 'edit'])) ?>" aria-label="Novo artigo"<?= $a === 'edit' && empty($_GET['id']) ? ' aria-current="page"' : '' ?>><span class="adm-hide-xs">Novo artigo</span><span class="adm-only-xs" aria-hidden="true">+ Novo</span></a>
      <a href="<?= e(admin_url(['a' => 'seo'])) ?>"<?= in_array($a, ['seo', 'seo-edit'], true) ? ' aria-current="page"' : '' ?>>SEO</a>
      <a href="<?= e(url('blog')) ?>" target="_blank" rel="noopener">Ver blog <span aria-hidden="true">↗</span></a>
      <details class="adm-more">
        <summary aria-label="Conta">Conta</summary>
        <div class="adm-more-pop">
          <a class="adm-only-xxs" href="<?= e(admin_url()) ?>">Artigos</a>
          <a class="adm-only-sm" href="<?= e(url('blog')) ?>" target="_blank" rel="noopener">Ver o blog <span aria-hidden="true">↗</span></a>
          <a href="<?= e(admin_url(['a' => 'password'])) ?>">Alterar palavra-passe</a>
          <form method="post" action="<?= e(admin_url()) ?>">
            <input type="hidden" name="a" value="logout"><input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
            <button type="submit">Sair</button>
          </form>
        </div>
      </details>
    </nav>
  </div>
</header>
<?php endif; ?>
<main class="adm-main" id="main">
  <?php if ($flash): ?><div class="adm-flash adm-flash-<?= e($flash[0]) ?>" role="<?= $flash[0] === 'error' ? 'alert' : 'status' ?>"><?= e($flash[1]) ?></div><?php endif; ?>
  <?= $content ?>
</main>
</body>
</html>
