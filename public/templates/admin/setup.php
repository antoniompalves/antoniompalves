<div class="adm-login">
  <img class="adm-login-logo" src="<?= asset('assets/img/logo.png') ?>" alt="<?= e(cfg('site_name')) ?>" width="180" height="21">
  <h1>Backoffice do blog</h1>
  <div class="adm-card adm-prose">
    <p>O backoffice ainda não tem palavra-passe.</p>
    <p>No ficheiro <code>config.php</code>, preencha <code>'admin_password_hash'</code> com o resultado deste comando (no Terminal do cPanel), trocando a palavra-passe pela sua:</p>
    <pre><code>php -r "echo password_hash('a-sua-palavra-passe', PASSWORD_DEFAULT);"</code></pre>
  </div>
</div>
