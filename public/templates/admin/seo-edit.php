<?php
/**
 * SEO of one fixed page. @var string $key  @var string $label  @var array $auto (lang => [title, desc])
 * @var array $f (lang => [title, desc, kw, score], img)  @var array $errors
 */
$err = static fn(string $k) => isset($errors[$k]) ? '<p class="adm-error" id="err-' . $k . '">' . e($errors[$k]) . '</p>' : '';
$inv = static fn(string $k) => isset($errors[$k]) ? ' aria-invalid="true" aria-describedby="err-' . $k . '"' : '';
$langs = cfg('langs');
$siteHost = (string) parse_url(absolute(url('home', 'pt')), PHP_URL_HOST);
$imgUrl = $f['img'] !== '' && adm_valid_img($f['img']) ? asset(post_img(['img' => $f['img']])) : '';
$defaultImg = asset('assets/img/og-pt.jpg');
// Keywords already chosen for articles and the other pages
$otherKws = [];
foreach (blog_all() as $o) foreach ((array) ($o['focus_kw'] ?? []) as $l => $k) {
    if (is_string($k) && $k !== '') $otherKws[] = ['kw' => $k, 'l' => $l, 'where' => 'no artigo «' . ($o['title'][$l] ?? $o['title']['pt'] ?? '') . '»'];
}
$pageLabels = seo_page_list();
foreach (seo_pages_store() as $k => $e) {
    if ($k === $key || !isset($pageLabels[$k])) continue;
    foreach ($langs as $l) if (!empty($e[$l]['kw'])) $otherKws[] = ['kw' => $e[$l]['kw'], 'l' => $l, 'where' => 'na página «' . $pageLabels[$k][0] . '»'];
}
$tab = array_filter(array_keys($errors), fn($k) => str_starts_with($k, 'en_')) && !array_filter(array_keys($errors), fn($k) => !str_starts_with($k, 'en_') && $k !== 'img') ? 'en' : 'pt';
$names = ['title' => 'Título', 'desc' => 'Descrição', 'kw' => 'Palavra-chave', 'en_title' => 'Título (inglês)', 'en_desc' => 'Descrição (inglês)', 'en_kw' => 'Palavra-chave (inglês)', 'img' => 'Imagem'];
?>
<p class="adm-back"><a href="<?= e(admin_url(['a' => 'seo'])) ?>">← SEO das páginas</a></p>
<div class="adm-head">
  <div>
    <h1 class="adm-h1"><?= e($label) ?></h1>
    <p class="adm-sub"><a href="<?= e(seo_page_url($key, 'pt')) ?>" target="_blank" rel="noopener"><?= e(preg_replace('#^https?://#', '', absolute(seo_page_url($key, 'pt')))) ?> <span aria-hidden="true">↗</span></a></p>
  </div>
</div>

<?php if ($errors): ?>
<div class="adm-flash adm-flash-error" role="alert" tabindex="-1" data-errors>
  <p><strong>Não foi guardado.</strong> Corrija:</p>
  <ul><?php foreach ($errors as $k => $m): ?><li><a href="#f-<?= e($k) ?>"><?= e($names[$k] ?? $k) ?></a>: <?= e($m) ?></li><?php endforeach; ?></ul>
</div>
<?php endif; ?>

<form class="adm-seo-page" method="post" action="<?= e(admin_url(['a' => 'seo-edit', 'key' => $key])) ?>" novalidate data-seo-page>
  <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
  <section class="adm-card adm-seo" data-seo data-tab="<?= $tab ?>" data-kws="<?= e(json_encode($otherKws, JSON_UNESCAPED_UNICODE)) ?>" data-host="<?= e($siteHost) ?>" aria-label="SEO da página">
    <div class="adm-tabs" role="tablist" aria-label="Língua" data-seo-tabs hidden>
      <?php foreach ($langs as $l): ?><button type="button" role="tab" id="seo-tab-<?= $l ?>" aria-controls="seo-<?= $l ?>" data-lang="<?= $l ?>"><?= $l === 'en' ? 'Inglês' : 'Português' ?> <span class="adm-dot" data-tab-dot="<?= $l ?>"></span></button><?php endforeach; ?>
    </div>
    <?php foreach ($langs as $l): $p = $l === 'pt' ? '' : $l . '_'; $lang = $l === 'en' ? 'en' : 'pt-PT'; $url = seo_page_url($key, $l); ?>
    <div class="adm-seo-panel" id="seo-<?= $l ?>" role="tabpanel" aria-labelledby="seo-tab-<?= $l ?>" data-seo-panel="<?= $l ?>" data-url="<?= e($url) ?>" data-path="<?= e(trim((string) preg_replace('#^' . preg_quote(rtrim(cfg('base_url'), '/'), '#') . '#', '', $url), '/')) ?>">
      <h3 class="adm-seo-lang"><?= $l === 'en' ? 'Versão inglesa' : 'Português' ?></h3>
      <label class="adm-field" id="f-<?= $p ?>kw">
        <span class="adm-label">Palavra-chave principal</span>
        <input name="<?= $p ?>kw" value="<?= e($f[$l]['kw']) ?>" maxlength="80" autocomplete="off" lang="<?= $lang ?>" data-seo-kw<?= $inv($p . 'kw') ?>>
        <span class="adm-help">A pesquisa no Google para a qual esta página deve aparecer<?= $l === 'en' ? ' (em inglês)' : '' ?>. Serve para a análise; não aparece no site.</span>
        <?= $err($p . 'kw') ?>
      </label>
      <label class="adm-field" id="f-<?= $p ?>title">
        <span class="adm-label">Título para o Google <span class="adm-count" data-count-for="<?= $p ?>title" data-max="70"></span></span>
        <input name="<?= $p ?>title" value="<?= e($f[$l]['title']) ?>" maxlength="70" lang="<?= $lang ?>" placeholder="<?= e($auto[$l]['title']) ?>" data-count data-seo-title data-auto="<?= e($auto[$l]['title']) ?>"<?= $inv($p . 'title') ?>>
        <span class="adm-meter" data-seo-meter aria-hidden="true"><span></span></span>
        <span class="adm-help">Vazio = o título automático (a cinzento). Cerca de 60 caracteres, a começar pela palavra-chave.</span>
        <?= $err($p . 'title') ?>
      </label>
      <label class="adm-field" id="f-<?= $p ?>desc">
        <span class="adm-label">Descrição para o Google <span class="adm-count" data-count-for="<?= $p ?>desc" data-max="160"></span></span>
        <textarea name="<?= $p ?>desc" rows="3" maxlength="160" lang="<?= $lang ?>" placeholder="<?= e($auto[$l]['desc']) ?>" data-count data-seo-desc data-auto="<?= e($auto[$l]['desc']) ?>"<?= $inv($p . 'desc') ?>><?= e($f[$l]['desc']) ?></textarea>
        <span class="adm-help">Vazia = a descrição automática. Ideal: 120 a 160 caracteres.</span>
        <?= $err($p . 'desc') ?>
      </label>
      <div class="adm-seo-previews">
        <figure class="adm-preview">
          <figcaption>No Google</figcaption>
          <div class="adm-serp" data-serp>
            <span class="adm-serp-site"><span class="adm-serp-fav"><img src="<?= asset('assets/img/favicon.svg') ?>" alt="" width="18" height="18"></span><span><span class="adm-serp-name"><?= e(cfg('site_name')) ?></span><span class="adm-serp-url" data-serp-url><?= e($siteHost) ?></span></span></span>
            <span class="adm-serp-title" data-serp-title></span>
            <span class="adm-serp-desc"><span data-serp-desc></span></span>
          </div>
        </figure>
        <figure class="adm-preview">
          <figcaption>Ao partilhar (LinkedIn, Facebook, WhatsApp)</figcaption>
          <div class="adm-social">
            <span class="adm-social-img"><img src="<?= e($imgUrl ?: asset('assets/img/og-' . $l . '.jpg')) ?>" alt="" data-social-img data-default="<?= e(asset('assets/img/og-' . $l . '.jpg')) ?>"></span>
            <span class="adm-social-body"><span class="adm-social-host"><?= e(strtoupper($siteHost)) ?></span><span class="adm-social-title" data-social-title></span><span class="adm-social-desc" data-social-desc></span></span>
          </div>
        </figure>
      </div>
      <div class="adm-seo-analysis">
        <h3 class="adm-seo-sub">Análise <span class="adm-seo-badge" data-seo-badge></span></h3>
        <p class="adm-help" data-seo-load aria-live="polite">A ler a página…</p>
        <ul class="adm-checks" data-seo-checks></ul>
        <button type="button" class="adm-btn adm-btn-sm adm-btn-ghost" data-seo-reload hidden>Analisar a página de novo</button>
      </div>
      <input type="hidden" name="<?= $p ?>score" value="<?= e($f[$l]['score']) ?>" data-seo-score>
    </div>
    <?php endforeach; ?>

    <div class="adm-seo-shared">
      <div class="adm-field adm-ogimg" id="f-img">
        <span class="adm-label">Imagem para redes sociais <span class="adm-opt">(opcional)</span></span>
        <input type="hidden" name="img" value="<?= e($f['img']) ?>" data-og-val>
        <div class="adm-ogimg-row">
          <span class="adm-ogimg-box"><img src="<?= e($imgUrl ?: $defaultImg) ?>" alt="" data-og-img data-default="<?= e($defaultImg) ?>"></span>
          <div>
            <p class="adm-help" data-og-note><?= $imgUrl ? 'Imagem própria desta página.' : 'É usada a imagem geral do site. Escolha outra se quiser (ideal: 1200 × 630 px).' ?></p>
            <div class="adm-cover-btns">
              <label class="adm-btn adm-btn-sm adm-file"><input type="file" accept="image/jpeg,image/png,image/webp" data-og-file><span data-og-label><?= $imgUrl ? 'Trocar imagem' : 'Escolher imagem' ?></span></label>
              <button type="button" class="adm-btn adm-btn-sm adm-btn-ghost" data-og-remove<?= $imgUrl ? '' : ' hidden' ?>>Usar a imagem geral</button>
            </div>
            <p class="adm-progress" data-og-status aria-live="polite"></p>
          </div>
        </div>
        <?= $err('img') ?>
      </div>
    </div>
  </section>

  <div class="adm-actions adm-seo-actions">
    <button class="adm-btn adm-btn-primary" type="submit" data-save>Guardar</button>
    <?php if (isset(seo_pages_store()[$key])): ?><button class="adm-btn adm-btn-ghost" type="submit" name="reset" value="1" data-confirm-btn="Voltar ao título, à descrição e à imagem automáticos desta página?">Repor o automático</button><?php endif; ?>
  </div>
</form>

<dialog class="adm-dialog" data-relogin>
  <form method="dialog" class="adm-dialog-in" data-relogin-form>
    <h2>A sessão terminou</h2>
    <p>Escreva a palavra-passe para continuar.</p>
    <input type="text" value="editor" autocomplete="username" hidden aria-hidden="true" tabindex="-1">
    <label class="adm-field"><span class="adm-label">Palavra-passe</span><input type="password" autocomplete="current-password" data-relogin-pw required></label>
    <p class="adm-error" data-relogin-err hidden></p>
    <div class="adm-actions"><button class="adm-btn adm-btn-primary" type="submit">Entrar</button><button class="adm-btn adm-btn-ghost" type="button" data-relogin-cancel>Cancelar</button></div>
  </form>
</dialog>
