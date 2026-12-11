<?php
/**
 * Article editor. @var array $f (form values)  @var ?array $post (stored article)  @var array $errors (field => message)
 */
$isNew = $post === null;
$st = $post ? post_status($post) : 'new';
$cats = blog_cats();
$err = static fn(string $k) => isset($errors[$k]) ? '<p class="adm-error" id="err-' . $k . '">' . e($errors[$k]) . '</p>' : '';
$inv = static fn(string $k) => isset($errors[$k]) ? ' aria-invalid="true" aria-describedby="err-' . $k . '"' : '';
$coverUrl = $f['img'] !== '' && adm_valid_img($f['img']) ? asset(post_img(['img' => $f['img']])) : '';
$blogBase = absolute(url('blog', 'pt'));
$blogBaseEn = absolute(url('blog', 'en'));
$hasEn = $f['en_title'] !== '' || trim(strip_tags($f['en_body'])) !== '' || $f['en_excerpt'] !== '';
$labels = ['published' => 'Publicado', 'scheduled' => 'Agendado', 'draft' => 'Rascunho', 'new' => 'Novo'];
$fieldNames = ['title' => 'Título', 'slug' => 'Endereço', 'cat' => 'Tema', 'excerpt' => 'Resumo', 'meta_title' => 'Título para o Google', 'body' => 'Texto', 'img' => 'Imagem de capa', 'date' => 'Data',
    'focus_kw' => 'Palavra-chave', 'meta_desc' => 'Descrição para o Google', 'canonical' => 'Endereço original', 'og_img' => 'Imagem para redes sociais',
    'en_title' => 'Título (inglês)', 'en_slug' => 'Endereço (inglês)', 'en_excerpt' => 'Resumo (inglês)', 'en_meta_title' => 'Título para o Google (inglês)', 'en_body' => 'Texto (inglês)',
    'en_focus_kw' => 'Palavra-chave (inglês)', 'en_meta_desc' => 'Descrição para o Google (inglês)', 'en_canonical' => 'Endereço original (inglês)'];
$limits = ['up' => ini_get('upload_max_filesize'), 'post' => ini_get('post_max_size')];

// SEO: keywords already chosen elsewhere (to avoid two pages competing for the same search), site address for the previews
$otherKws = [];
foreach (blog_all() as $o) {
    if ($o['id'] === ($post['id'] ?? null)) continue;
    foreach ((array) ($o['focus_kw'] ?? []) as $l => $k) if (is_string($k) && $k !== '') $otherKws[] = ['kw' => $k, 'l' => $l, 'where' => 'no artigo «' . ($o['title'][$l] ?? $o['title']['pt'] ?? '') . '»'];
}
$pageLabels = seo_page_list();
foreach (seo_pages_store() as $key => $e) foreach (['pt', 'en'] as $l) {
    if (!empty($e[$l]['kw']) && isset($pageLabels[$key])) $otherKws[] = ['kw' => $e[$l]['kw'], 'l' => $l, 'where' => 'na página «' . $pageLabels[$key][0] . '»'];
}
$siteHost = (string) parse_url(absolute(url('home', 'pt')), PHP_URL_HOST);
$ogUrl = $f['og_img'] !== '' && adm_valid_img($f['og_img']) ? asset(post_img(['img' => $f['og_img']])) : '';
$seoErr = array_intersect_key($errors, array_flip(['focus_kw', 'meta_title', 'meta_desc', 'en_focus_kw', 'en_meta_title', 'en_meta_desc', 'canonical', 'en_canonical', 'og_img']));
$seoTab = array_filter(array_keys($seoErr), fn($k) => str_starts_with($k, 'en_')) && !array_filter(array_keys($seoErr), fn($k) => !str_starts_with($k, 'en_') && !in_array($k, ['canonical', 'og_img'], true)) ? 'en' : 'pt';
$advOpen = $f['noindex'] === '1' || $f['canonical'] !== '' || $f['en_canonical'] !== '' || isset($errors['canonical']) || isset($errors['en_canonical']);

/** SEO fields, previews and analysis for one language. */
$seoPanel = static function (string $l) use ($f, $err, $inv, $siteHost) {
    $p = $l === 'en' ? 'en_' : '';
    $lang = $l === 'en' ? 'en' : 'pt-PT'; ?>
  <div class="adm-seo-panel" id="seo-<?= $l ?>" role="tabpanel" aria-labelledby="seo-tab-<?= $l ?>" data-seo-panel="<?= $l ?>">
    <h3 class="adm-seo-lang"><?= $l === 'en' ? 'Versão inglesa' : 'Português' ?></h3>
    <?php if ($l === 'en'): ?><p class="adm-note" data-seo-en-note hidden>Ainda não há versão inglesa: escreva primeiro o título e o texto em inglês (secção «Versão em inglês»).</p><?php endif; ?>
    <label class="adm-field" id="f-<?= $p ?>focus_kw">
      <span class="adm-label">Palavra-chave principal</span>
      <input name="<?= $p ?>focus_kw" value="<?= e($f[$p . 'focus_kw']) ?>" maxlength="80" autocomplete="off" lang="<?= $lang ?>" data-seo-kw<?= $inv($p . 'focus_kw') ?>>
      <span class="adm-help"><?= $l === 'en' ? 'O que alguém escreveria no Google em inglês, por exemplo «stress management at work».' : 'O que alguém escreveria no Google para encontrar este artigo, por exemplo «gestão do stress no trabalho».' ?></span>
      <?= $err($p . 'focus_kw') ?>
    </label>
    <label class="adm-field" id="f-<?= $p ?>meta_title">
      <span class="adm-label">Título para o Google <span class="adm-opt">(opcional)</span> <span class="adm-count" data-count-for="<?= $p ?>meta_title" data-max="70"></span></span>
      <input name="<?= $p ?>meta_title" value="<?= e($f[$p . 'meta_title']) ?>" maxlength="70" lang="<?= $lang ?>" data-count data-seo-title<?= $inv($p . 'meta_title') ?>>
      <span class="adm-meter" data-seo-meter aria-hidden="true"><span></span></span>
      <span class="adm-help">Se ficar vazio, usa o título do artigo. O Google mostra cerca de 60 caracteres: comece pela palavra-chave.</span>
      <?= $err($p . 'meta_title') ?>
    </label>
    <label class="adm-field" id="f-<?= $p ?>meta_desc">
      <span class="adm-label">Descrição para o Google <span class="adm-opt">(opcional)</span> <span class="adm-count" data-count-for="<?= $p ?>meta_desc" data-max="160"></span></span>
      <textarea name="<?= $p ?>meta_desc" rows="3" maxlength="160" lang="<?= $lang ?>" data-count data-seo-desc<?= $inv($p . 'meta_desc') ?>><?= e($f[$p . 'meta_desc']) ?></textarea>
      <span class="adm-help">Se ficar vazia, usa o resumo. Ideal: 120 a 160 caracteres, com a palavra-chave e um motivo para clicar.</span>
      <?= $err($p . 'meta_desc') ?>
    </label>
    <div class="adm-seo-previews">
      <figure class="adm-preview">
        <figcaption>No Google</figcaption>
        <div class="adm-serp" data-serp>
          <span class="adm-serp-site"><span class="adm-serp-fav"><img src="<?= asset('assets/img/favicon.svg') ?>" alt="" width="18" height="18"></span><span><span class="adm-serp-name"><?= e(cfg('site_name')) ?></span><span class="adm-serp-url" data-serp-url><?= e($siteHost) ?></span></span></span>
          <span class="adm-serp-title" data-serp-title></span>
          <span class="adm-serp-desc"><span class="adm-serp-date" data-serp-date></span><span data-serp-desc></span></span>
        </div>
      </figure>
      <figure class="adm-preview">
        <figcaption>Ao partilhar (LinkedIn, Facebook, WhatsApp)</figcaption>
        <div class="adm-social">
          <span class="adm-social-img"><img alt="" data-social-img hidden></span>
          <span class="adm-social-body"><span class="adm-social-host"><?= e(strtoupper($siteHost)) ?></span><span class="adm-social-title" data-social-title></span><span class="adm-social-desc" data-social-desc></span></span>
        </div>
      </figure>
    </div>
    <div class="adm-seo-analysis">
      <h3 class="adm-seo-sub">Análise <span class="adm-seo-badge" data-seo-badge></span></h3>
      <ul class="adm-checks" data-seo-checks></ul>
    </div>
    <input type="hidden" name="<?= $p ?>seo_score" value="<?= e($f[$p . 'seo_score']) ?>" data-seo-score>
  </div>
<?php };

/** Rich-text editor for one body field. */
$editor = static function (string $name, string $value, string $label) use ($inv) { ?>
  <div class="ed" data-editor>
    <div class="ed-bar" role="toolbar" aria-label="Formatação do texto">
      <div class="ed-group">
        <button type="button" class="ed-txt" data-cmd="p" title="Texto normal">Texto</button>
        <button type="button" class="ed-txt" data-cmd="h2" title="Título de secção">Título</button>
        <button type="button" class="ed-txt" data-cmd="h3" title="Subtítulo">Subtítulo</button>
      </div>
      <div class="ed-group">
        <button type="button" data-cmd="bold" title="Negrito (Ctrl+B)" aria-label="Negrito"><b>B</b></button>
        <button type="button" data-cmd="italic" title="Itálico (Ctrl+I)" aria-label="Itálico"><i>I</i></button>
      </div>
      <div class="ed-group">
        <button type="button" data-cmd="ul" title="Lista com pontos" aria-label="Lista com pontos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/></svg></button>
        <button type="button" data-cmd="ol" title="Lista numerada" aria-label="Lista numerada"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6h10M10 12h10M10 18h10M4 5l1.5-1v5M3.5 13.5c0-1 .8-1.6 1.6-1.6s1.5.6 1.5 1.3c0 1.3-3.1 2.2-3.1 3.8h3.2"/></svg></button>
        <button type="button" data-cmd="quote" title="Citação em destaque" aria-label="Citação"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18c3-1 4.5-3.5 4.5-7.5V6H4v5h4.5M13.5 18c3-1 4.5-3.5 4.5-7.5V6h-4.5v5H18"/></svg></button>
      </div>
      <div class="ed-group">
        <button type="button" data-cmd="link" title="Inserir ligação (Ctrl+K)" aria-label="Ligação"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg></button>
        <button type="button" data-cmd="image" title="Inserir imagem" aria-label="Imagem"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg></button>
        <button type="button" data-cmd="video" title="Inserir vídeo do YouTube ou Vimeo" aria-label="Vídeo"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z"/></svg></button>
      </div>
      <div class="ed-group">
        <button type="button" data-cmd="undo" title="Desfazer (Ctrl+Z)" aria-label="Desfazer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button>
        <button type="button" data-cmd="redo" title="Refazer" aria-label="Refazer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3"/></svg></button>
      </div>
      <button type="button" class="ed-txt ed-src-btn" data-cmd="source" title="Editar o código HTML" aria-pressed="false">HTML</button>
    </div>
    <div class="ed-area prose" contenteditable="true" role="textbox" aria-multiline="true" aria-label="<?= e($label) ?>" spellcheck="true" lang="<?= str_starts_with($name, 'en_') ? 'en' : 'pt-PT' ?>" hidden></div>
    <textarea class="ed-field" name="<?= e($name) ?>" rows="18" aria-label="<?= e($label) ?> (HTML)"<?= $inv($name) ?>><?= e($value) ?></textarea>
    <p class="ed-stats" aria-live="polite"></p>
  </div>
<?php };
?>
<form class="adm-edit" method="post" action="<?= e(admin_url(['a' => 'save'])) ?>" novalidate data-edit data-key="<?= e($f['id'] !== '' ? $f['id'] : 'new') ?>" data-new="<?= $isNew ? '1' : '0' ?>" data-saved="<?= !empty($_GET['saved']) ? '1' : '0' ?>" data-updated="<?= e($post['updated'] ?? '') ?>" data-limit="<?= e($limits['up']) ?>">
  <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>">
  <input type="hidden" name="id" value="<?= e($f['id']) ?>">
  <input type="hidden" name="rev" value="<?= e($f['rev']) ?>">

  <div class="adm-edit-top">
    <p class="adm-back"><a href="<?= e(admin_url()) ?>">← Artigos</a></p>
    <p class="adm-edit-state"><span class="adm-badge adm-badge-<?= $st ?>"><?= $labels[$st] ?></span><?php if ($post && $st === 'published'): ?> <a href="<?= e(post_url($post)) ?>" target="_blank" rel="noopener">Ver no site ↗</a><?php elseif ($post): ?> <a href="<?= e(url('blog', 'pt', $post['slug']['pt'])) ?>" target="_blank" rel="noopener">Ver página ↗</a><?php endif; ?></p>
  </div>
  <div class="adm-restore" data-restore hidden role="alert">
    <p>Há texto deste artigo que não chegou a ser guardado (<span data-restore-when></span>).</p>
    <div><button type="button" class="adm-btn adm-btn-sm adm-btn-primary" data-restore-yes>Recuperar</button> <button type="button" class="adm-btn adm-btn-sm" data-restore-no>Descartar</button></div>
  </div>

  <?php if ($errors): ?>
  <div class="adm-flash adm-flash-error" role="alert" tabindex="-1" data-errors>
    <?php if (isset($errors['_rev'])): ?>
      <p><?= e($errors['_rev']) ?></p>
      <label class="adm-check"><input type="checkbox" name="force" value="1"> Gravar mesmo assim (substitui a outra versão)</label>
    <?php elseif (isset($errors['_store'])): ?>
      <p><?= e($errors['_store']) ?></p>
    <?php else: ?>
      <p><strong>O artigo não foi guardado.</strong> Corrija:</p>
      <ul><?php foreach ($errors as $k => $m): if ($k[0] === '_') continue; ?><li><a href="#f-<?= e($k) ?>"><?= e($fieldNames[$k] ?? $k) ?></a>: <?= e($m) ?></li><?php endforeach; ?></ul>
    <?php endif; ?>
  </div>
  <?php endif; ?>

  <div class="adm-edit-grid">
    <div class="adm-edit-main">
      <label class="adm-field adm-field-title" id="f-title">
        <span class="adm-label">Título</span>
        <textarea name="title" rows="1" required maxlength="200" placeholder="Título do artigo" data-title<?= $inv('title') ?>><?= e($f['title']) ?></textarea>
        <?= $err('title') ?>
      </label>
      <div class="adm-field adm-slug" id="f-slug">
        <label for="slug" class="adm-label">Endereço</label>
        <div class="adm-slug-row"><span class="adm-slug-base"><span class="adm-hide-xs"><?= e(preg_replace('#^https?://#', '', rtrim($blogBase, '/'))) ?></span><span class="adm-only-xs">…/blog</span>/</span><input id="slug" name="slug" value="<?= e($f['slug']) ?>" maxlength="90" spellcheck="false" autocapitalize="off" data-slug<?= !$isNew ? ' data-locked' : '' ?><?= $inv('slug') ?>><span class="adm-slug-end">/</span></div>
        <?php if (!$isNew && $st === 'published'): ?><p class="adm-help">Se mudar o endereço, o antigo continua a funcionar (redireciona para o novo).</p><?php else: ?><p class="adm-help">Criado a partir do título. Use palavras-chave, sem acentos.</p><?php endif; ?>
        <?= $err('slug') ?>
      </div>
      <div class="adm-field" id="f-body">
        <span class="adm-label" id="lbl-body">Texto</span>
        <?php $editor('body', $f['body'], 'Texto do artigo'); ?>
        <?= $err('body') ?>
      </div>

      <section class="adm-card adm-seo" id="f-seo" aria-labelledby="seo-h" data-seo data-tab="<?= $seoTab ?>" data-kws="<?= e(json_encode($otherKws, JSON_UNESCAPED_UNICODE)) ?>" data-site="<?= e(cfg('site_name')) ?>" data-host="<?= e($siteHost) ?>">
        <div class="adm-seo-head">
          <h2 id="seo-h" class="adm-seo-h">SEO e partilha</h2>
          <p class="adm-help">Como o artigo aparece no Google e quando é partilhado. A análise atualiza enquanto escreve.</p>
        </div>
        <div class="adm-tabs" role="tablist" aria-label="Língua" data-seo-tabs hidden>
          <button type="button" role="tab" id="seo-tab-pt" aria-controls="seo-pt" data-lang="pt">Português <span class="adm-dot" data-tab-dot="pt"></span></button>
          <button type="button" role="tab" id="seo-tab-en" aria-controls="seo-en" data-lang="en">Inglês <span class="adm-dot" data-tab-dot="en"></span></button>
        </div>
        <?php $seoPanel('pt'); $seoPanel('en'); ?>
        <div class="adm-seo-shared">
          <div class="adm-field adm-ogimg" id="f-og_img">
            <span class="adm-label">Imagem para redes sociais <span class="adm-opt">(opcional)</span></span>
            <input type="hidden" name="og_img" value="<?= e($f['og_img']) ?>" data-og-val>
            <div class="adm-ogimg-row">
              <span class="adm-ogimg-box"><img src="<?= e($ogUrl ?: $coverUrl) ?>" alt="" data-og-img<?= $ogUrl || $coverUrl ? '' : ' hidden' ?>></span>
              <div>
                <p class="adm-help" data-og-note><?= $ogUrl ? 'Imagem própria para as partilhas.' : 'É usada a imagem de capa. Escolha outra se quiser uma imagem diferente nas partilhas (ideal: 1200 × 630 px).' ?></p>
                <div class="adm-cover-btns">
                  <label class="adm-btn adm-btn-sm adm-file"><input type="file" accept="image/jpeg,image/png,image/webp" data-og-file><span data-og-label><?= $ogUrl ? 'Trocar imagem' : 'Escolher imagem' ?></span></label>
                  <button type="button" class="adm-btn adm-btn-sm adm-btn-ghost" data-og-remove<?= $ogUrl ? '' : ' hidden' ?>>Usar a capa</button>
                </div>
                <p class="adm-progress" data-og-status aria-live="polite"></p>
              </div>
            </div>
            <?= $err('og_img') ?>
          </div>
          <details class="adm-seo-adv"<?= $advOpen ? ' open' : '' ?>>
            <summary>Avançado</summary>
            <label class="adm-check"><input type="checkbox" name="noindex" value="1"<?= $f['noindex'] === '1' ? ' checked' : '' ?> data-seo-noindex> Esconder do Google e de outros motores de busca</label>
            <p class="adm-help">O artigo continua no blog, mas deixa de aparecer nas pesquisas e sai do mapa do site.</p>
            <label class="adm-field" id="f-canonical">
              <span class="adm-label">Endereço original <span class="adm-opt">(opcional)</span></span>
              <input type="url" name="canonical" value="<?= e($f['canonical']) ?>" maxlength="300" placeholder="https://" spellcheck="false" autocapitalize="off"<?= $inv('canonical') ?>>
              <span class="adm-help">Só se o artigo foi publicado primeiro noutro site (por exemplo, no LinkedIn): o Google passa a considerar esse endereço como o principal.</span>
              <?= $err('canonical') ?>
            </label>
            <label class="adm-field" id="f-en_canonical">
              <span class="adm-label">Endereço original da versão inglesa <span class="adm-opt">(opcional)</span></span>
              <input type="url" name="en_canonical" value="<?= e($f['en_canonical']) ?>" maxlength="300" placeholder="https://" spellcheck="false" autocapitalize="off"<?= $inv('en_canonical') ?>>
              <?= $err('en_canonical') ?>
            </label>
          </details>
        </div>
      </section>

      <details class="adm-card adm-en" id="f-en"<?= $hasEn || array_filter(array_keys($errors), fn($k) => in_array($k, ['en_title', 'en_slug', 'en_excerpt', 'en_body'], true)) ? ' open' : '' ?>>
        <summary><span>Versão em inglês</span> <span class="adm-help">opcional<?= $hasEn ? ' · preenchida' : '' ?></span></summary>
        <p class="adm-help">Sem versão inglesa, o artigo aparece no blog em inglês com a etiqueta «PT». Para a retirar, apague o título e o texto em inglês.</p>
        <label class="adm-field" id="f-en_title"><span class="adm-label">Title</span><input name="en_title" value="<?= e($f['en_title']) ?>" maxlength="200" lang="en" data-en-title<?= $inv('en_title') ?>><?= $err('en_title') ?></label>
        <div class="adm-field adm-slug" id="f-en_slug">
          <label for="en_slug" class="adm-label">Endereço (inglês)</label>
          <div class="adm-slug-row"><span class="adm-slug-base"><span class="adm-hide-xs"><?= e(preg_replace('#^https?://#', '', rtrim($blogBaseEn, '/'))) ?></span><span class="adm-only-xs">…/en/blog</span>/</span><input id="en_slug" name="en_slug" value="<?= e($f['en_slug']) ?>" maxlength="90" spellcheck="false" autocapitalize="off" data-en-slug<?= $f['en_slug'] !== '' ? ' data-locked' : '' ?><?= $inv('en_slug') ?>><span class="adm-slug-end">/</span></div>
          <?= $err('en_slug') ?>
        </div>
        <label class="adm-field" id="f-en_excerpt"><span class="adm-label">Summary <span class="adm-count" data-count-for="en_excerpt" data-max="160"></span></span><textarea name="en_excerpt" rows="3" maxlength="160" lang="en" data-count<?= $inv('en_excerpt') ?>><?= e($f['en_excerpt']) ?></textarea><?= $err('en_excerpt') ?></label>
        <div class="adm-field" id="f-en_body"><span class="adm-label">Text</span><?php $editor('en_body', $f['en_body'], 'Texto em inglês'); ?><?= $err('en_body') ?></div>
        <div class="adm-actions"><button class="adm-btn adm-btn-sm" type="submit" formaction="<?= e(admin_url(['a' => 'preview'])) ?>" formtarget="_blank" formnovalidate name="plang" value="en">Pré-visualizar em inglês</button></div>
      </details>
    </div>

    <aside class="adm-edit-side">
      <section class="adm-card adm-publish" aria-labelledby="pub-h">
        <h2 id="pub-h" class="adm-card-h">Publicação</h2>
        <fieldset class="adm-radios">
          <legend class="sr-only">Estado</legend>
          <label class="adm-radio"><input type="radio" name="status" value="draft"<?= $f['status'] !== 'published' ? ' checked' : '' ?>><span><strong>Rascunho</strong><small>Só visível para si</small></span></label>
          <label class="adm-radio"><input type="radio" name="status" value="published"<?= $f['status'] === 'published' ? ' checked' : '' ?>><span><strong>Publicado</strong><small>Visível no blog</small></span></label>
        </fieldset>
        <label class="adm-field" id="f-date">
          <span class="adm-label">Data de publicação</span>
          <input type="date" name="date" value="<?= e($f['date']) ?>" required data-date<?= $inv('date') ?>>
          <span class="adm-help" data-date-note hidden>Data futura: o artigo fica agendado e só aparece no blog nesse dia.</span>
          <?= $err('date') ?>
        </label>
        <p class="adm-seo-mini"><a href="#f-seo" data-seo-mini>SEO: <span class="adm-seo-badge">—</span></a></p>
        <div class="adm-actions">
          <button class="adm-btn adm-btn-primary" type="submit" data-save>Guardar</button>
          <button class="adm-btn" type="submit" formaction="<?= e(admin_url(['a' => 'preview'])) ?>" formtarget="_blank" formnovalidate name="plang" value="pt" data-preview>Pré-visualizar</button>
        </div>
      </section>

      <section class="adm-card" id="f-cat">
        <label class="adm-field">
          <span class="adm-label adm-card-h">Tema</span>
          <select name="cat" required<?= $inv('cat') ?>>
            <option value="">Escolher…</option>
            <?php foreach ($cats as $pt => $c): ?><option value="<?= e($pt) ?>"<?= $f['cat'] === $pt ? ' selected' : '' ?>><?= e($pt) ?></option><?php endforeach; ?>
          </select>
          <?= $err('cat') ?>
        </label>
      </section>

      <section class="adm-card adm-cover" id="f-img" aria-labelledby="cover-h">
        <h2 id="cover-h" class="adm-card-h">Imagem de capa</h2>
        <input type="hidden" name="img" value="<?= e($f['img']) ?>" data-cover-val>
        <div class="adm-cover-box" data-cover-box<?= $coverUrl ? '' : ' hidden' ?>><img src="<?= e($coverUrl) ?>" alt="" data-cover-img></div>
        <p class="adm-help">Fotografia na horizontal (3:2), com pelo menos 1200 px de largura. JPG, PNG ou WebP.</p>
        <div class="adm-cover-btns">
          <label class="adm-btn adm-btn-sm adm-file"><input type="file" accept="image/jpeg,image/png,image/webp" data-cover-file><span data-cover-label><?= $coverUrl ? 'Trocar imagem' : 'Escolher imagem' ?></span></label>
          <button type="button" class="adm-btn adm-btn-sm adm-btn-ghost" data-cover-remove<?= $coverUrl ? '' : ' hidden' ?>>Remover</button>
        </div>
        <p class="adm-progress" data-cover-status aria-live="polite"></p>
        <?= $err('img') ?>
      </section>

      <section class="adm-card" aria-labelledby="exc-h">
        <label class="adm-field" id="f-excerpt">
          <span class="adm-label adm-card-h" id="exc-h">Resumo <span class="adm-count" data-count-for="excerpt" data-max="160"></span></span>
          <textarea name="excerpt" rows="4" maxlength="160" data-count data-excerpt<?= $inv('excerpt') ?>><?= e($f['excerpt']) ?></textarea>
          <span class="adm-help">Aparece na lista do blog e, se não escrever outra descrição em «SEO e partilha», no Google.</span>
          <?= $err('excerpt') ?>
        </label>
      </section>

      <?php if ($post): ?>
      <section class="adm-card adm-danger-zone" aria-label="Mais ações">
        <?php if (($post['source'] ?? '') === 'edited'): ?>
          <button class="adm-btn adm-btn-sm adm-btn-ghost" type="submit" form="restore-form">Repor a versão original</button>
          <p class="adm-help">Desfaz todas as alterações feitas aqui a este artigo importado do site antigo.</p>
        <?php endif; ?>
        <button class="adm-btn adm-btn-sm adm-btn-danger" type="submit" form="delete-form">Apagar artigo</button>
      </section>
      <?php endif; ?>
    </aside>
  </div>

  <div class="adm-savebar">
    <span class="adm-savebar-state" data-dirty-note></span>
    <button class="adm-btn" type="submit" formaction="<?= e(admin_url(['a' => 'preview'])) ?>" formtarget="_blank" formnovalidate name="plang" value="pt">Pré-visualizar</button>
    <button class="adm-btn adm-btn-primary" type="submit">Guardar</button>
  </div>
</form>

<?php if ($post): ?>
<form id="delete-form" method="post" action="<?= e(admin_url(['a' => 'delete'])) ?>" data-confirm="Apagar «<?= e($post['title']['pt'] ?? '') ?>»? O artigo sai do site.">
  <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="id" value="<?= e($post['id']) ?>">
</form>
<form id="restore-form" method="post" action="<?= e(admin_url(['a' => 'restore'])) ?>" data-confirm="Repor a versão original? As alterações feitas a este artigo perdem-se.">
  <input type="hidden" name="csrf" value="<?= e(csrf_token()) ?>"><input type="hidden" name="id" value="<?= e($post['id']) ?>">
</form>
<?php endif; ?>

<dialog class="adm-dialog" data-relogin>
  <form method="dialog" class="adm-dialog-in" data-relogin-form>
    <h2>A sessão terminou</h2>
    <p>O seu texto continua aqui. Escreva a palavra-passe para continuar a guardar.</p>
    <input type="text" value="editor" autocomplete="username" hidden aria-hidden="true" tabindex="-1">
    <label class="adm-field"><span class="adm-label">Palavra-passe</span><input type="password" autocomplete="current-password" data-relogin-pw required></label>
    <p class="adm-error" data-relogin-err hidden></p>
    <div class="adm-actions"><button class="adm-btn adm-btn-primary" type="submit">Entrar e guardar</button><button class="adm-btn adm-btn-ghost" type="button" data-relogin-cancel>Cancelar</button></div>
  </form>
</dialog>
