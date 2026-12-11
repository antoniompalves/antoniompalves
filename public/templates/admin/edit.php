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
    'en_title' => 'Título (inglês)', 'en_slug' => 'Endereço (inglês)', 'en_excerpt' => 'Resumo (inglês)', 'en_meta_title' => 'Título para o Google (inglês)', 'en_body' => 'Texto (inglês)'];
$limits = ['up' => ini_get('upload_max_filesize'), 'post' => ini_get('post_max_size')];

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

      <details class="adm-card adm-en" id="f-en"<?= $hasEn || array_filter(array_keys($errors), fn($k) => str_starts_with($k, 'en_')) ? ' open' : '' ?>>
        <summary><span>Versão em inglês</span> <span class="adm-help">opcional<?= $hasEn ? ' · preenchida' : '' ?></span></summary>
        <p class="adm-help">Sem versão inglesa, o artigo aparece no blog em inglês com a etiqueta «PT». Para a retirar, apague o título e o texto em inglês.</p>
        <label class="adm-field" id="f-en_title"><span class="adm-label">Title</span><input name="en_title" value="<?= e($f['en_title']) ?>" maxlength="200" lang="en" data-en-title<?= $inv('en_title') ?>><?= $err('en_title') ?></label>
        <div class="adm-field adm-slug" id="f-en_slug">
          <label for="en_slug" class="adm-label">Endereço (inglês)</label>
          <div class="adm-slug-row"><span class="adm-slug-base"><span class="adm-hide-xs"><?= e(preg_replace('#^https?://#', '', rtrim($blogBaseEn, '/'))) ?></span><span class="adm-only-xs">…/en/blog</span>/</span><input id="en_slug" name="en_slug" value="<?= e($f['en_slug']) ?>" maxlength="90" spellcheck="false" autocapitalize="off" data-en-slug<?= $f['en_slug'] !== '' ? ' data-locked' : '' ?><?= $inv('en_slug') ?>><span class="adm-slug-end">/</span></div>
          <?= $err('en_slug') ?>
        </div>
        <label class="adm-field" id="f-en_excerpt"><span class="adm-label">Summary <span class="adm-count" data-count-for="en_excerpt" data-max="160"></span></span><textarea name="en_excerpt" rows="3" maxlength="160" lang="en" data-count<?= $inv('en_excerpt') ?>><?= e($f['en_excerpt']) ?></textarea><?= $err('en_excerpt') ?></label>
        <label class="adm-field" id="f-en_meta_title"><span class="adm-label">Título para o Google (inglês, opcional) <span class="adm-count" data-count-for="en_meta_title" data-max="70"></span></span><input name="en_meta_title" value="<?= e($f['en_meta_title']) ?>" maxlength="70" lang="en" data-count<?= $inv('en_meta_title') ?>><?= $err('en_meta_title') ?></label>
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

      <section class="adm-card" aria-labelledby="seo-h">
        <h2 id="seo-h" class="adm-card-h">Resumo e Google</h2>
        <label class="adm-field" id="f-excerpt">
          <span class="adm-label">Resumo <span class="adm-count" data-count-for="excerpt" data-max="160"></span></span>
          <textarea name="excerpt" rows="4" maxlength="160" data-count data-excerpt<?= $inv('excerpt') ?>><?= e($f['excerpt']) ?></textarea>
          <span class="adm-help">Aparece na lista do blog e por baixo do título no Google.</span>
          <?= $err('excerpt') ?>
        </label>
        <label class="adm-field" id="f-meta_title">
          <span class="adm-label">Título para o Google <span class="adm-opt">(opcional)</span> <span class="adm-count" data-count-for="meta_title" data-max="70"></span></span>
          <input name="meta_title" value="<?= e($f['meta_title']) ?>" maxlength="70" data-count data-meta-title<?= $inv('meta_title') ?>>
          <span class="adm-help">Uma versão mais curta do título (até ~60 caracteres), se o título for longo.</span>
          <?= $err('meta_title') ?>
        </label>
        <div class="adm-serp" aria-hidden="true">
          <span class="adm-serp-url" data-serp-url><?= e(preg_replace('#^https?://#', '', $blogBase)) ?>…</span>
          <span class="adm-serp-title" data-serp-title></span>
          <span class="adm-serp-desc" data-serp-desc></span>
        </div>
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
