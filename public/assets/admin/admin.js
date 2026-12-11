/* EQ-Training — blog back-office (/admin/): article list, editor, image upload, session keep-alive. */
(() => {
  'use strict';
  const body = document.body;
  const ADMIN = body.dataset.admin || '/admin/';
  let CSRF = body.dataset.csrf || '';
  const q = (s, r = document) => r.querySelector(s);
  const qa = (s, r = document) => [...r.querySelectorAll(s)];
  const api = (a) => ADMIN + '?a=' + a;
  const WPM = 185;
  let dirty = false;

  const setCsrf = (t) => {
    if (!t) return;
    CSRF = t;
    body.dataset.csrf = t;
    qa('input[name="csrf"]').forEach((i) => { i.value = t; });
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slugify = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90).replace(/-+$/, '');
  const countWords = (t) => (String(t).match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;

  // ---- confirmations, account menu ----------------------------------------------------
  qa('form[data-confirm]').forEach((f) => f.addEventListener('submit', (e) => {
    if (!window.confirm(f.dataset.confirm)) e.preventDefault();
    else dirty = false;
  }));
  const more = q('.adm-more');
  if (more) {
    document.addEventListener('click', (e) => { if (more.open && !more.contains(e.target)) more.open = false; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && more.open) { more.open = false; q('summary', more).focus(); } });
  }

  // ---- article list: search and filters ------------------------------------------------
  const list = q('[data-list]');
  if (list) {
    const qi = q('[data-filter-q]');
    const cat = q('[data-filter-cat]');
    const chips = qa('[data-filter-st]');
    const empty = q('[data-empty]');
    const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    let st = '';
    const apply = () => {
      const t = norm(qi.value.trim());
      let n = 0;
      qa('.adm-row', list).forEach((r) => {
        const ok = (!st || r.dataset.st === st) && (!cat.value || r.dataset.cat === cat.value) && (!t || norm(r.dataset.q).includes(t));
        r.hidden = !ok;
        if (ok) n++;
      });
      empty.hidden = n > 0;
    };
    chips.forEach((c) => c.addEventListener('click', () => {
      st = c.dataset.filterSt;
      chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
      apply();
    }));
    qi.addEventListener('input', apply);
    cat.addEventListener('change', apply);
  }

  // ---- server calls (with re-login when the session has ended) ----------------------------
  function relogin() {
    return new Promise((resolve, reject) => {
      const dlg = q('[data-relogin]');
      if (!dlg || typeof dlg.showModal !== 'function') { reject(new Error('A sessão terminou. Abra o backoffice noutro separador, entre, e volte a tentar.')); return; }
      const f = q('[data-relogin-form]', dlg);
      const pw = q('[data-relogin-pw]', dlg);
      const err = q('[data-relogin-err]', dlg);
      const cancel = q('[data-relogin-cancel]', dlg);
      err.hidden = true;
      pw.value = '';
      const done = () => { f.removeEventListener('submit', onSubmit); cancel.removeEventListener('click', onCancel); dlg.removeEventListener('cancel', onCancel); if (dlg.open) dlg.close(); };
      const onCancel = (e) => { if (e) e.preventDefault(); done(); reject(new Error('cancel')); };
      const onSubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.append('ajax', '1');
        fd.append('password', pw.value);
        fd.append('csrf', CSRF);
        try {
          const res = await fetch(api('login'), { method: 'POST', body: fd, credentials: 'same-origin' });
          const d = await res.json().catch(() => ({}));
          if (d.csrf) setCsrf(d.csrf);
          if (d.ok) { done(); resolve(); return; }
          err.textContent = d.error || 'Não foi possível entrar.';
        } catch (x) {
          err.textContent = 'Sem ligação ao servidor. Verifique a internet e tente de novo.';
        }
        err.hidden = false;
        pw.select();
      };
      f.addEventListener('submit', onSubmit);
      cancel.addEventListener('click', onCancel);
      dlg.addEventListener('cancel', onCancel);
      dlg.showModal();
      pw.focus();
    });
  }

  async function ping() {
    const res = await fetch(api('ping'), { credentials: 'same-origin', cache: 'no-store' });
    const d = await res.json();
    if (d.csrf) setCsrf(d.csrf);
    return !!d.ok;
  }

  async function apiPost(a, fields, retry = true) {
    const fd = fields instanceof FormData ? fields : Object.entries(fields).reduce((x, [k, v]) => { x.append(k, v); return x; }, new FormData());
    fd.set('csrf', CSRF);
    let res;
    try {
      res = await fetch(api(a), { method: 'POST', body: fd, credentials: 'same-origin', headers: { 'X-CSRF': CSRF } });
    } catch (x) {
      throw new Error('Sem ligação ao servidor. Verifique a internet e tente de novo.');
    }
    const d = await res.json().catch(() => null);
    if (d && d.csrf) setCsrf(d.csrf);
    if (retry && (res.status === 401 || res.status === 403)) {
      if (res.status === 401) await relogin();
      return apiPost(a, fd, false);
    }
    if (!res.ok || !d || !d.ok) {
      throw new Error((d && d.error) || (res.status === 413 ? 'A imagem é demasiado grande para o servidor.' : 'O servidor respondeu com um erro (' + res.status + ').'));
    }
    return d;
  }

  // ---- images: reduce big photos in the browser, then upload ------------------------------
  const MAXDIM = 2200;
  async function shrink(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Formato não suportado. Use JPG, PNG ou WebP.');
    if (typeof createImageBitmap !== 'function') return file;
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (x) { return file; }
    const w = bmp.width;
    const h = bmp.height;
    if (w <= MAXDIM && h <= MAXDIM && file.size <= 1.5e6) { if (bmp.close) bmp.close(); return file; }
    const k = Math.min(1, MAXDIM / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    if (bmp.close) bmp.close();
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));
    if (!blob) return file;
    return new File([blob], (file.name || 'imagem').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  }

  async function upload(file, name) {
    const small = await shrink(file);
    const fd = new FormData();
    fd.append('image', small);
    fd.append('name', name || 'imagem');
    return apiPost('upload', fd);
  }

  // ---- rich-text editor -------------------------------------------------------------------
  const BLOCKS = ['P', 'H2', 'H3', 'BLOCKQUOTE', 'LI', 'FIGURE', 'DIV', 'TD', 'TH'];

  function textToHtml(text) {
    const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    if (lines.filter((l) => l.trim()).length <= 1) return esc(text.trim());
    let out = '';
    let list = null;
    const close = () => { if (list) { out += '</' + list + '>'; list = null; } };
    lines.forEach((raw) => {
      const l = raw.trim();
      if (!l) { close(); return; }
      let m = l.match(/^[-•*–]\s+(.*)$/);
      let type = 'ul';
      if (!m) { m = l.match(/^\d+[.)]\s+(.*)$/); type = 'ol'; }
      if (m) {
        if (list !== type) { close(); out += '<' + type + '>'; list = type; }
        out += '<li>' + esc(m[1]) + '</li>';
        return;
      }
      close();
      out += '<p>' + esc(l) + '</p>';
    });
    close();
    return out;
  }

  function videoEmbed(url) {
    let m = String(url).match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (m) return 'https://www.youtube-nocookie.com/embed/' + m[1];
    m = String(url).match(/vimeo\.com\/(?:video\/)?(\d{6,12})/);
    if (m) return 'https://player.vimeo.com/video/' + m[1];
    return null;
  }

  class Editor {
    constructor(root, opts) {
      this.root = root;
      this.opts = opts || {};
      this.area = q('.ed-area', root);
      this.field = q('.ed-field', root);
      this.bar = q('.ed-bar', root);
      this.stats = q('.ed-stats', root);
      this.source = false;
      this.range = null;
      this.load(this.field.value);
      this.area.hidden = false;
      this.field.hidden = true;
      root.classList.add('ed-on');
      try { document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, false); } catch (x) { /* old browser */ }

      this.bar.addEventListener('mousedown', (e) => { if (e.target.closest('button') && !this.source) e.preventDefault(); });
      this.bar.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-cmd]');
        if (b) this.cmd(b.dataset.cmd);
      });
      this.area.addEventListener('input', () => { this.ensureBlock(); this.update(); });
      this.area.addEventListener('paste', (e) => this.onPaste(e));
      this.area.addEventListener('drop', (e) => this.onDrop(e));
      this.area.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); this.cmd('link'); }
      });
      this.area.addEventListener('blur', () => this.saveRange());
      this.area.addEventListener('dblclick', (e) => {   // describe an image (alt text)
        const img = e.target.closest && e.target.closest('img');
        if (!img || !this.area.contains(img)) return;
        const v = window.prompt('Descrição curta da imagem (para quem não a consegue ver e para o Google):', img.getAttribute('alt') || '');
        if (v === null) return;
        img.setAttribute('alt', v.trim());
        this.changed();
      });
      this.field.addEventListener('input', () => this.update());
      document.addEventListener('selectionchange', () => { if (this.area.contains(document.getSelection().anchorNode)) this.active(); });
      this.update();
    }

    load(html) {
      this.area.innerHTML = html.trim() || '<p><br></p>';
      qa('.prose-video', this.area).forEach((v) => v.setAttribute('contenteditable', 'false'));
    }

    html() {
      if (this.source) return this.field.value;
      const c = this.area.cloneNode(true);
      qa('[contenteditable]', c).forEach((n) => n.removeAttribute('contenteditable'));
      const h = c.innerHTML.trim();
      return /^(<p>(<br>|\s|&nbsp;)*<\/p>)?$/.test(h) ? '' : h;
    }

    sync() { this.field.value = this.html(); }

    changed() {
      this.update();
      this.root.dispatchEvent(new Event('input', { bubbles: true }));
    }

    update() {
      const text = this.source ? this.field.value.replace(/<[^>]+>/g, ' ') : this.area.innerText;
      const w = countWords(text);
      this.stats.textContent = w ? w.toLocaleString('pt-PT') + ' palavras · cerca de ' + Math.max(1, Math.round(w / WPM)) + ' min de leitura' : '';
    }

    ensureBlock() {
      const f = this.area.firstChild;
      if (!f || (f.nodeType === 3 && f.textContent.trim()) || (f.nodeType === 1 && f.tagName === 'BR')) {
        document.execCommand('formatBlock', false, '<p>');
      }
    }

    saveRange() {
      const s = document.getSelection();
      if (s.rangeCount && this.area.contains(s.getRangeAt(0).commonAncestorContainer)) this.range = s.getRangeAt(0).cloneRange();
    }

    restoreRange() {
      this.area.focus({ preventScroll: true });
      if (!this.range) return;
      const s = document.getSelection();
      s.removeAllRanges();
      s.addRange(this.range);
    }

    /** Top-level block (direct child of the editing area) holding the caret. */
    currentTop() {
      const s = document.getSelection();
      let n = s.rangeCount ? s.getRangeAt(0).startContainer : null;
      if (!n || !this.area.contains(n)) n = this.range ? this.range.startContainer : null;
      while (n && n.parentNode !== this.area) n = n.parentNode;
      return n && n !== this.area ? n : null;
    }

    blockTag() {
      const s = document.getSelection();
      let n = s.rangeCount ? s.getRangeAt(0).startContainer : null;
      while (n && n !== this.area) {
        if (n.nodeType === 1 && BLOCKS.includes(n.tagName)) {
          if (n.tagName === 'LI') return n.parentNode.tagName;
          if (n.closest && n.closest('blockquote') && this.area.contains(n.closest('blockquote'))) return 'BLOCKQUOTE';
          return n.tagName;
        }
        n = n.parentNode;
      }
      return 'P';
    }

    active() {
      if (this.source) return;
      const tag = this.blockTag();
      const map = { p: tag === 'P', h2: tag === 'H2', h3: tag === 'H3', ul: tag === 'UL', ol: tag === 'OL', quote: tag === 'BLOCKQUOTE' };
      ['bold', 'italic'].forEach((c) => { try { map[c] = document.queryCommandState(c); } catch (x) { map[c] = false; } });
      qa('button[data-cmd]', this.bar).forEach((b) => {
        if (b.dataset.cmd in map) b.setAttribute('aria-pressed', String(!!map[b.dataset.cmd]));
      });
    }

    /** Put a block element after the paragraph holding the caret (replacing it when empty). */
    insertBlock(el) {
      const top = this.currentTop();
      if (top) {
        const empty = top.nodeType === 1 && top.tagName === 'P' && !top.textContent.trim() && !top.querySelector('img');
        if (empty) top.replaceWith(el); else top.after(el);
      } else {
        this.area.appendChild(el);
      }
      let next = el.nextElementSibling;
      if (!next || next.tagName !== 'P') {
        next = document.createElement('p');
        next.innerHTML = '<br>';
        el.after(next);
      }
      const r = document.createRange();
      r.setStart(next, 0);
      r.collapse(true);
      const s = document.getSelection();
      s.removeAllRanges();
      s.addRange(r);
      this.changed();
    }

    cmd(c) {
      if (c === 'source') { this.toggleSource(); return; }
      if (this.source) return;
      if (!this.area.contains(document.getSelection().anchorNode)) this.restoreRange();
      const tag = this.blockTag();
      switch (c) {
        case 'p': document.execCommand('formatBlock', false, '<p>'); break;
        case 'h2': case 'h3':
          document.execCommand('formatBlock', false, tag === c.toUpperCase() ? '<p>' : '<' + c + '>');
          break;
        case 'bold': document.execCommand('bold'); break;
        case 'italic': document.execCommand('italic'); break;
        case 'ul': document.execCommand('insertUnorderedList'); break;
        case 'ol': document.execCommand('insertOrderedList'); break;
        case 'quote': {
          const s = document.getSelection();
          const bq = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode).closest('blockquote');
          if (bq && this.area.contains(bq)) {   // remove the quote, keep the text
            const frag = document.createDocumentFragment();
            const kids = [...bq.childNodes];
            const inline = kids.every((k) => k.nodeType === 3 || !BLOCKS.includes(k.tagName));
            if (inline) { const p = document.createElement('p'); kids.forEach((k) => p.appendChild(k)); frag.appendChild(p); } else kids.forEach((k) => frag.appendChild(k));
            bq.replaceWith(frag);
            this.changed();
          } else {
            document.execCommand('formatBlock', false, '<blockquote>');
          }
          break;
        }
        case 'link': this.link(); break;
        case 'image': this.pickImage(); break;
        case 'video': this.video(); break;
        case 'undo': document.execCommand('undo'); break;
        case 'redo': document.execCommand('redo'); break;
      }
      this.changed();
      this.active();
    }

    link() {
      const s = document.getSelection();
      const node = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode);
      const a = node && node.closest('a');
      const cur = a && this.area.contains(a) ? a.getAttribute('href') : '';
      this.saveRange();
      let url = window.prompt(cur ? 'Endereço da ligação (apague tudo para remover a ligação):' : 'Endereço da ligação (ex.: https://www.exemplo.pt):', cur || 'https://');
      this.restoreRange();
      if (url === null) return;
      url = url.trim();
      if (a && this.area.contains(a) && (url === '' || url === 'https://')) {
        const r = document.createRange();
        r.selectNodeContents(a);
        s.removeAllRanges();
        s.addRange(r);
        document.execCommand('unlink');
        return;
      }
      if (url === '' || url === 'https://') return;
      if (/^[\w.-]+@[\w.-]+\.\w+$/.test(url)) url = 'mailto:' + url;
      else if (!/^(https?:|mailto:|tel:|\/|#)/i.test(url)) url = 'https://' + url;
      if (a && this.area.contains(a)) { a.setAttribute('href', url); return; }
      if (s.isCollapsed) document.execCommand('insertHTML', false, '<a href="' + esc(url) + '">' + esc(url.replace(/^mailto:/, '')) + '</a>');
      else document.execCommand('createLink', false, url);
    }

    pickImage() {
      this.saveRange();
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/jpeg,image/png,image/webp';
      inp.addEventListener('change', () => { if (inp.files.length) this.insertImages([...inp.files]); });
      inp.click();
    }

    async insertImages(files) {
      for (const file of files) {
        const ph = document.createElement('p');
        ph.className = 'ed-uploading';
        ph.setAttribute('contenteditable', 'false');
        ph.textContent = 'A enviar imagem…';
        this.restoreRange();
        this.insertBlock(ph);
        try {
          const r = await upload(file, this.opts.name ? this.opts.name() : 'imagem');
          const alt = window.prompt('Descrição curta da imagem (para quem não a consegue ver):', '') || '';
          const cap = window.prompt('Legenda por baixo da imagem (opcional):', '') || '';
          const fig = document.createElement('figure');
          fig.innerHTML = '<img src="' + esc(r.url) + '" alt="' + esc(alt) + '" width="' + r.width + '" height="' + r.height + '">' + (cap.trim() ? '<figcaption>' + esc(cap.trim()) + '</figcaption>' : '');
          ph.replaceWith(fig);
        } catch (x) {
          ph.remove();
          if (x.message !== 'cancel') window.alert('A imagem não foi enviada: ' + x.message);
        }
        this.changed();
      }
    }

    video() {
      this.saveRange();
      const url = window.prompt('Cole o endereço do vídeo do YouTube ou do Vimeo:', '');
      this.restoreRange();
      if (!url) return;
      const src = videoEmbed(url);
      if (!src) { window.alert('Não reconheci esse endereço. Use um link do YouTube (youtube.com ou youtu.be) ou do Vimeo.'); return; }
      const box = document.createElement('div');
      box.className = 'prose-video';
      box.setAttribute('contenteditable', 'false');
      box.innerHTML = '<iframe src="' + esc(src) + '" title="Vídeo" loading="lazy" allowfullscreen></iframe>';
      this.insertBlock(box);
    }

    async onPaste(e) {
      if (this.source) return;
      const cd = e.clipboardData;
      if (!cd) return;
      const html = cd.getData('text/html');
      const text = cd.getData('text/plain');
      const files = [...(cd.files || [])].filter((f) => /^image\//.test(f.type));
      e.preventDefault();
      if (files.length && !text) { this.saveRange(); this.insertImages(files); return; }
      this.saveRange();
      let out = '';
      if (html) {
        try { out = (await apiPost('clean', { html })).html; } catch (x) { out = ''; }
      }
      if (!out && text) out = textToHtml(text);
      if (!out) return;
      out = out.replace(/>\n+</g, '><').replace(/\n/g, ' ');   // line breaks between blocks would become empty paragraphs
      const one = out.match(/^<p>([\s\S]*)<\/p>$/);
      if (one && !/<\/?p>/.test(one[1])) out = one[1];   // a single line goes into the current paragraph
      this.restoreRange();
      document.execCommand('insertHTML', false, out);
      this.changed();
    }

    onDrop(e) {
      const files = [...((e.dataTransfer && e.dataTransfer.files) || [])].filter((f) => /^image\//.test(f.type));
      if (!files.length) return;
      e.preventDefault();
      const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
      if (r) { const s = document.getSelection(); s.removeAllRanges(); s.addRange(r); }
      this.saveRange();
      this.insertImages(files);
    }

    toggleSource() {
      const btn = q('[data-cmd="source"]', this.bar);
      if (!this.source) {
        this.field.value = this.html().replace(/(<\/(p|h2|h3|ul|ol|blockquote|figure|div|table)>)(?!\n)/g, '$1\n');
        this.source = true;
        this.area.hidden = true;
        this.field.hidden = false;
        this.field.focus();
      } else {
        this.load(this.field.value);
        this.source = false;
        this.field.hidden = true;
        this.area.hidden = false;
        this.area.focus();
      }
      btn.setAttribute('aria-pressed', String(this.source));
      this.root.classList.toggle('ed-is-src', this.source);
      qa('button[data-cmd]', this.bar).forEach((b) => { if (b !== btn) b.disabled = this.source; });
      this.update();
    }
  }

  // ---- SEO analysis (article editor and page SEO screen) --------------------------------------
  const SEO = (() => {
    const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const STOP = new Set('a o as os ao aos à às de da do das dos e em no na nos nas num numa um uma uns umas para por pelo pela pelos pelas com sem que se ou como the of and in to for an on with at by from is are or how'.split(' ').map(norm));
    const words = (kw) => norm(kw).match(/[\p{L}\p{N}]+/gu) || [];
    const reEsc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const B1 = '(?<![\\p{L}\\p{N}])';
    const B2 = '(?![\\p{L}\\p{N}])';
    /** The keyword as a phrase: any separator between its words, plural endings allowed. */
    const phrase = (kw) => {
      const w = words(kw);
      return w.length ? new RegExp(B1 + w.map((x) => reEsc(x) + '(?:s|es)?').join('[^\\p{L}\\p{N}]+') + B2, 'gu') : null;
    };
    const count = (text, kw) => { const re = phrase(kw); return re ? (norm(text).match(re) || []).length : 0; };
    /** 2 = the whole expression, 1 = all its main words in any order, 0 = no. */
    const has = (text, kw) => {
      if (count(text, kw)) return 2;
      const t = norm(text);
      const main = words(kw).filter((w) => !STOP.has(w));
      return main.length && main.every((w) => new RegExp(B1 + reEsc(w) + '(?:s|es)?' + B2, 'u').test(t)) ? 1 : 0;
    };
    const at = (text, kw) => { const re = phrase(kw); if (!re) return -1; const m = re.exec(norm(text)); return m ? m.index : -1; };
    let c2d = null;
    const px = (text, font) => { c2d = c2d || document.createElement('canvas').getContext('2d'); c2d.font = font; return c2d.measureText(text).width; };
    /** Text as Google would cut it (titles: about 580 px of Arial 20 px). */
    const cut = (text, max, font) => {
      if (px(text, font) <= max) return text;
      let t = text;
      while (t.length > 1 && px(t + ' …', font) > max) t = t.slice(0, -1);
      return t.replace(/\s+\S*$/, '').replace(/[\s|:,–-]+$/, '') + ' …';
    };
    /** Visible text of a fragment (scripts and hidden parts left out). */
    const textOf = (root) => {
      if (!root) return '';
      const out = [];
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement && n.parentElement.closest('script,style,noscript,svg,template,[hidden],[aria-hidden="true"]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
      while (tw.nextNode()) out.push(tw.currentNode.nodeValue);
      return out.join(' ').replace(/\s+/g, ' ').trim();
    };
    const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
    const chars = (t) => [...String(t)].length;

    /**
     * d = { kw, lang, title (as shown in Google), headline (article title or page H1), desc, slug, root (the text),
     *       others [{kw, l, where}], article, cover, noindex, host }
     */
    function analyse(d) {
      const items = [];
      const add = (st, t) => items.push({ st, t });
      const kw = String(d.kw || '').trim();
      const root = d.root;
      const text = textOf(root);
      const nWords = countWords(text);
      const heads = root ? qa('h2, h3', root) : [];
      const paras = root ? qa('p', root).filter((p) => textOf(p).length > 0) : [];
      const tw = px(d.title, '20px Arial');

      if (!kw) add('bad', 'Escolha a palavra-chave principal para ver a análise completa.');
      else {
        const h = has(d.title, kw);
        const pos = at(d.title, kw);
        if (h === 2 && pos <= Math.max(3, norm(d.title).length * 0.15)) add('good', 'A palavra-chave está no início do título para o Google.');
        else if (h === 2) add('ok', 'A palavra-chave está no título para o Google; fica ainda melhor no início.');
        else if (h === 1) add('ok', 'O título para o Google tem as palavras da palavra-chave, mas não a expressão completa.');
        else add('bad', 'O título para o Google não tem a palavra-chave.');

        const hd = has(d.desc, kw);
        add(hd === 2 ? 'good' : hd ? 'ok' : 'bad', hd === 2 ? 'A descrição tem a palavra-chave.' : hd ? 'A descrição tem as palavras da palavra-chave, mas não a expressão completa.' : 'A descrição não tem a palavra-chave.');

        if (d.slug) {   // (the home page has no address of its own)
          const main = words(kw).filter((w) => !STOP.has(w));
          const sl = String(d.slug).split('-');
          const inSlug = main.filter((w) => sl.some((x) => x === w || x === w + 's' || x + 's' === w)).length;
          add(inSlug === main.length ? 'good' : inSlug ? 'ok' : 'bad', inSlug === main.length ? 'O endereço tem a palavra-chave.' : inSlug ? 'O endereço tem parte da palavra-chave.' : 'O endereço não tem a palavra-chave.');
        }

        const hh = has(d.headline, kw);
        const hLabel = d.article ? 'O título do artigo' : 'O título principal da página (H1)';
        add(hh ? 'good' : 'ok', hh ? hLabel + ' tem a palavra-chave.' : hLabel + ' não tem a palavra-chave.');

        const first = paras.length ? textOf(paras[0]) : '';
        if (first) add(has(first, kw) ? 'good' : 'ok', has(first, kw) ? 'A palavra-chave aparece logo no primeiro parágrafo.' : 'Use a palavra-chave no primeiro parágrafo.');

        if (heads.length) {
          const n = heads.filter((x) => has(textOf(x), kw)).length;
          add(n ? 'good' : 'ok', n ? 'A palavra-chave aparece em ' + plural(n, 'subtítulo', 'subtítulos') + '.' : 'Use a palavra-chave em pelo menos um subtítulo (H2 ou H3).');
        }

        // density of the words the expression takes up: 0.5 % to 3 % (a longer expression needs fewer repetitions)
        const c = count(text, kw);
        const len = Math.max(1, words(kw).length);
        const dens = nWords ? c * len / nWords * 100 : 0;
        const lo = Math.max(1, Math.ceil(nWords * 0.005 / len));
        const hi = Math.max(lo + 1, Math.floor(nWords * 0.025 / len));
        const pct = dens.toLocaleString('pt-PT', { maximumFractionDigits: 1 }) + '%';
        if (!c) add('bad', 'A palavra-chave não aparece no texto.');
        else if (c < lo) add('ok', 'A palavra-chave aparece ' + plural(c, 'vez', 'vezes') + ' no texto (' + pct + '). Use-a um pouco mais: ' + lo + ' a ' + hi + ' vezes.');
        else if (dens > 3) add('bad', 'A palavra-chave aparece ' + plural(c, 'vez', 'vezes') + ' (' + pct + '): soa a repetição. Use sinónimos.');
        else add('good', 'A palavra-chave aparece ' + plural(c, 'vez', 'vezes') + ' no texto (' + pct + ').');

        const dup = (d.others || []).find((o) => o.l === d.lang && norm(o.kw).trim() === norm(kw).trim());
        add(dup ? 'bad' : 'good', dup ? 'Esta palavra-chave já é usada ' + dup.where + '. Escolha outra, para não competirem no Google.' : 'Palavra-chave ainda não usada noutro artigo ou página.');
      }

      const tc = chars(d.title);
      if (!tc) add('bad', 'Falta o título.');
      else if (tw > 600) add('ok', 'O título para o Google é comprido (' + tc + ' caracteres): vai aparecer cortado.');
      else if (tc < 30) add('ok', 'O título para o Google é curto (' + tc + ' caracteres): pode aproveitar até cerca de 60.');
      else add('good', 'O título para o Google tem um bom comprimento (' + tc + ' caracteres).');

      const dc = chars(d.desc);
      if (!dc) add('bad', d.article ? 'Falta a descrição (ou o resumo).' : 'Falta a descrição.');
      else if (dc < 120) add('ok', 'A descrição tem ' + dc + ' caracteres: aproveite até 160.');
      else if (dc > 160) add('ok', 'A descrição tem ' + dc + ' caracteres: o Google corta a partir de cerca de 160.');
      else add('good', 'A descrição tem um bom comprimento (' + dc + ' caracteres).');

      if (d.article) {
        if (nWords < 300) add('bad', 'O texto tem ' + plural(nWords, 'palavra', 'palavras') + '. Um artigo deve ter pelo menos 300 (idealmente 600 ou mais).');
        else if (nWords < 600) add('ok', 'O texto tem ' + nWords + ' palavras. Artigos com 600 ou mais costumam ficar mais bem posicionados.');
        else add('good', 'O texto tem ' + nWords.toLocaleString('pt-PT') + ' palavras.');
        if (!heads.length && nWords > 300) add('ok', 'Divida o texto com subtítulos: ajuda a ler e o Google percebe melhor os temas.');
        const long = paras.filter((p) => countWords(textOf(p)) > 150).length;
        if (long) add('ok', plural(long, 'parágrafo tem', 'parágrafos têm') + ' mais de 150 palavras: divida-os para ler bem no telemóvel.');
        const imgs = root ? qa('img', root) : [];
        const noAlt = imgs.filter((i) => !(i.getAttribute('alt') || '').trim()).length;
        if (noAlt) add('ok', plural(noAlt, 'imagem do texto não tem', 'imagens do texto não têm') + ' descrição. Clique duas vezes na imagem, no modo HTML, para a acrescentar no atributo alt.');
        else if (imgs.length) add('good', 'Todas as imagens do texto têm descrição.');
        if (!d.cover) add('bad', 'Falta a imagem de capa (também aparece nas partilhas).');
        const links = root ? qa('a[href]', root).map((a) => a.getAttribute('href')) : [];
        const internal = links.filter((h) => /^\/(?!\/)/.test(h) || (d.host && h.includes('//' + d.host)) || (d.host && h.includes('//www.' + d.host))).length;
        const external = links.filter((h) => /^https?:\/\//i.test(h) && !(d.host && (h.includes('//' + d.host) || h.includes('//www.' + d.host)))).length;
        add(internal ? 'good' : 'ok', internal ? plural(internal, 'ligação', 'ligações') + ' para outras páginas do site.' : 'Acrescente uma ligação para outro artigo ou programa do site.');
        add(external ? 'good' : 'ok', external ? plural(external, 'ligação', 'ligações') + ' para outros sites (fontes).' : 'Cite uma fonte: acrescente uma ligação para um estudo ou site de referência.');
      }
      if (d.noindex) add('bad', 'Está escondido dos motores de busca (ver «Avançado»).');

      const pts = { good: 1, ok: 0.5, bad: 0 };
      let score = Math.round(items.reduce((x, i) => x + pts[i.st], 0) / items.length * 100);
      if (!kw) score = Math.min(score, 45);
      if (d.noindex) score = Math.min(score, 30);
      const order = { bad: 0, ok: 1, good: 2 };
      items.sort((a, b) => order[a.st] - order[b.st]);
      const cls = score >= 80 ? 'good' : score >= 50 ? 'ok' : 'bad';
      return { items, score, cls, label: !kw ? 'Sem palavra-chave' : { good: 'Bom', ok: 'Pode melhorar', bad: 'Fraco' }[cls] };
    }

    function render(list, badge, res) {
      const sr = { good: 'bom', ok: 'a melhorar', bad: 'problema' };
      list.innerHTML = res.items.map((i) => '<li class="is-' + i.st + '"><span class="adm-check-dot" aria-hidden="true"></span><span><span class="sr-only">' + sr[i.st] + ': </span>' + esc(i.t) + '</span></li>').join('');
      if (badge) { badge.textContent = res.label; badge.className = 'adm-seo-badge is-' + (res.label === 'Sem palavra-chave' ? 'none' : res.cls); }
    }

    /** Google result: site, address, title cut like Google does, date and description. */
    function serp(box, o) {
      if (!box) return;
      q('[data-serp-title]', box).textContent = cut(o.title || 'Título', 580, '20px Arial');
      q('[data-serp-url]', box).textContent = o.url;
      const dt = q('[data-serp-date]', box);
      if (dt) dt.textContent = o.date ? o.date + ' — ' : '';
      const de = q('[data-serp-desc]', box);
      de.textContent = o.desc ? (chars(o.desc) > 158 ? [...o.desc].slice(0, 155).join('').replace(/\s+\S*$/, '') + ' …' : o.desc) : 'A descrição aparece aqui.';
    }

    return { analyse, render, serp, px, cut, textOf, norm };
  })();

  const fmtShortDate = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return '';
    return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  /** Language tabs of an SEO card (without JavaScript both languages show one under the other). */
  function seoTabs(card) {
    const tabs = q('[data-seo-tabs]', card);
    const btns = qa('[role="tab"]', tabs);
    const panels = qa('[data-seo-panel]', card);
    if (btns.length < 2) return;
    const show = (l, focus) => {
      btns.forEach((b) => { const on = b.dataset.lang === l; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
      panels.forEach((p) => { p.hidden = p.dataset.seoPanel !== l; });
    };
    tabs.hidden = false;
    card.classList.add('has-tabs');
    btns.forEach((b, i) => {
      b.addEventListener('click', () => show(b.dataset.lang));
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        show(btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length].dataset.lang, true);
      });
    });
    show(card.dataset.tab === 'en' ? 'en' : 'pt');
    const bad = q('[aria-invalid="true"]', card);   // an error in the other language: show it
    if (bad && bad.closest('[data-seo-panel]')) show(bad.closest('[data-seo-panel]').dataset.seoPanel);
  }

  /** Google and social previews + title length bar of one language panel. */
  function seoPreviews(P, o) {
    const meter = q('[data-seo-meter] span', P);
    const w = SEO.px(o.title, '20px Arial');
    meter.style.width = Math.min(100, w / 600 * 100) + '%';
    meter.parentNode.className = 'adm-meter ' + (w > 600 ? 'is-bad' : w < 250 ? 'is-ok' : 'is-good');
    SEO.serp(q('[data-serp]', P), o);
    const img = q('[data-social-img]', P);
    img.hidden = !o.img;
    if (o.img && img.getAttribute('src') !== o.img) img.src = o.img;
    q('[data-social-title]', P).textContent = o.title || 'Título';
    q('[data-social-desc]', P).textContent = o.desc;
  }

  /** Show an analysis in a panel (badge, list, tab dot, saved score). */
  function seoShow(card, P, l, res, hasKw) {
    SEO.render(q('[data-seo-checks]', P), q('[data-seo-badge]', P), res);
    const dot = q('[data-tab-dot="' + l + '"]', card);
    if (dot) dot.className = 'adm-dot is-' + (hasKw ? res.cls : 'none');
    q('[data-seo-score]', P).value = hasKw ? String(res.score) : '';
  }

  /** Optional social-network image: upload or remove; otherwise opts.fallback() (the cover, or the site image). */
  function ogPicker(scope, opts) {
    const file = q('[data-og-file]', scope);
    if (!file) return null;
    const val = q('[data-og-val]', scope);
    const img = q('[data-og-img]', scope);
    const lbl = q('[data-og-label]', scope);
    const rm = q('[data-og-remove]', scope);
    const st = q('[data-og-status]', scope);
    const note = q('[data-og-note]', scope);
    const api = { url: val.value ? img.getAttribute('src') : '' };
    api.src = () => api.url || opts.fallback();
    api.show = () => { const x = api.src(); img.hidden = !x; if (x && img.getAttribute('src') !== x) img.src = x; };
    api.set = (v, url) => {
      val.value = v;
      api.url = url;
      rm.hidden = !v;
      lbl.textContent = v ? 'Trocar imagem' : 'Escolher imagem';
      note.textContent = v ? opts.ownNote : opts.fallbackNote;
      api.show();
      opts.changed();
    };
    file.addEventListener('change', async () => {
      const f = file.files[0];
      if (!f) return;
      st.textContent = 'A enviar a imagem…';
      file.disabled = true;
      try {
        const r = await upload(f, opts.name());
        api.set(r.img, r.url);
        st.textContent = r.width < 1200 ? 'Atenção: a imagem tem só ' + r.width + ' px de largura; o ideal são 1200 px.' : '';
      } catch (x) {
        st.textContent = x.message === 'cancel' ? '' : 'A imagem não foi enviada: ' + x.message;
      }
      file.disabled = false;
      file.value = '';
    });
    rm.addEventListener('click', () => { st.textContent = ''; api.set('', ''); });
    return api;
  }

  qa('[data-confirm-btn]').forEach((b) => b.addEventListener('click', (e) => { if (!window.confirm(b.dataset.confirmBtn)) e.preventDefault(); }));

  // ---- SEO of a fixed page: fields + analysis of the public page (read in the background) ---------
  const pageForm = q('[data-seo-page]');
  if (pageForm) {
    const card = q('[data-seo]', pageForm);
    let others = [];
    try { others = JSON.parse(card.dataset.kws || '[]'); } catch (x) { others = []; }
    const host = card.dataset.host || location.hostname;
    let pDirty = false;
    seoTabs(card);
    const og = ogPicker(card, {
      fallback: () => q('[data-og-img]', card).dataset.default,
      ownNote: 'Imagem própria desta página.',
      fallbackNote: 'É usada a imagem geral do site. Escolha outra se quiser (ideal: 1200 × 630 px).',
      name: () => 'pagina-partilha',
      changed: () => { pDirty = true; refresh(); },
    });
    const pages = {};   // lang => parsed public page
    const load = async (P) => {
      const l = P.dataset.seoPanel;
      const st = q('[data-seo-load]', P);
      st.hidden = false;
      st.textContent = 'A ler a página…';
      try {
        const res = await fetch(P.dataset.url, { credentials: 'same-origin', cache: 'no-store' });
        if (!res.ok) throw new Error(res.status);
        const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
        pages[l] = doc.querySelector('main') || doc.body;
        st.hidden = true;
      } catch (x) {
        pages[l] = null;
        st.textContent = 'Não foi possível ler a página para a analisar. Verifique a ligação e tente de novo.';
      }
      q('[data-seo-reload]', P).hidden = false;
      run(P);
    };
    const run = (P) => {
      const l = P.dataset.seoPanel;
      const kwI = q('[data-seo-kw]', P);
      const tI = q('[data-seo-title]', P);
      const dI = q('[data-seo-desc]', P);
      const title = tI.value.trim() || tI.dataset.auto;
      const desc = dI.value.trim() || dI.dataset.auto;
      const segs = (P.dataset.path || '').split('/').filter(Boolean);
      const isHome = !segs.length || (segs.length === 1 && segs[0] === 'en');
      const own = og && og.url;
      seoPreviews(P, { title, desc, url: [host].concat(segs).join(' › '), img: own || q('[data-social-img]', P).dataset.default });
      const root = pages[l];
      if (root === undefined) return;   // still loading
      const h1 = root ? root.querySelector('h1') : null;
      const res = SEO.analyse({
        kw: kwI.value, lang: l, title, desc, slug: isHome ? null : segs[segs.length - 1], headline: h1 ? SEO.textOf(h1) : '',
        root, others, article: false, host,
      });
      seoShow(card, P, l, res, !!kwI.value.trim());
    };
    let timer = 0;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => qa('[data-seo-panel]', card).forEach(run), 150); };
    pageForm.addEventListener('input', () => { pDirty = true; refresh(); });
    qa('[data-seo-panel]', card).forEach((P) => {
      load(P);
      q('[data-seo-reload]', P).addEventListener('click', () => load(P));
    });
    qa('[data-count]', pageForm).forEach((el) => {
      const out = q('[data-count-for="' + el.name + '"]', pageForm);
      if (!out) return;
      const upd = () => { const n = [...el.value].length; out.textContent = n + '/' + out.dataset.max; out.classList.toggle('is-near', n > out.dataset.max * 0.9); };
      el.addEventListener('input', upd);
      upd();
    });
    refresh();
    window.addEventListener('beforeunload', (e) => { if (pDirty) { e.preventDefault(); e.returnValue = ''; } });
    pageForm.addEventListener('submit', async (e) => {
      if (pageForm.dataset.ok) { pDirty = false; return; }
      e.preventDefault();
      const sub = e.submitter;
      try { if (!(await ping())) await relogin(); } catch (x) { if (x.message === 'cancel') return; }
      pageForm.dataset.ok = '1';
      if (sub) sub.click(); else pageForm.requestSubmit();
    });
    const errs = q('[data-errors]');
    if (errs) errs.focus();
  }

  // ---- article form ---------------------------------------------------------------------
  const form = q('[data-edit]');
  if (!form) return;

  const field = (n) => form.elements.namedItem(n);
  const title = q('[data-title]', form);
  const slug = q('[data-slug]', form);
  const enTitle = q('[data-en-title]', form);
  const enSlug = q('[data-en-slug]', form);
  const editors = qa('[data-editor]', form).map((r) => new Editor(r, { name: () => slug.value || slugify(title.value) || 'imagem' }));
  const isNew = form.dataset.new === '1';

  // Title grows with its text; Enter does not add lines
  const grow = () => { title.style.height = 'auto'; title.style.height = title.scrollHeight + 'px'; };
  title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const ed = editors[0]; if (ed) ed.area.focus(); } });
  title.addEventListener('input', grow);
  window.addEventListener('resize', grow);
  grow();

  // Address from the title until it is edited by hand (never automatic for an existing article)
  const autoSlug = (src, dst) => {
    let touched = dst.hasAttribute('data-locked') || (dst.value !== '' && dst.value !== slugify(src.value));
    if (!isNew && dst === slug) touched = true;
    dst.addEventListener('input', () => { touched = dst.value !== ''; });
    dst.addEventListener('blur', () => { dst.value = slugify(dst.value) || (touched = false, slugify(src.value)); seoRefresh(); });
    src.addEventListener('input', () => { if (!touched) { dst.value = slugify(src.value); seoRefresh(); } });
  };
  autoSlug(title, slug);
  if (enTitle && enSlug) autoSlug(enTitle, enSlug);

  // Character counters
  qa('[data-count]', form).forEach((el) => {
    const out = q('[data-count-for="' + el.name + '"]', form);
    if (!out) return;
    const max = +out.dataset.max;
    const upd = () => {
      const n = [...el.value].length;
      out.textContent = n + '/' + max;
      out.classList.toggle('is-near', n > max * 0.9);
    };
    el.addEventListener('input', upd);
    upd();
  });

  // SEO panel (filled in further down); called when something it shows changes
  let seoRefresh = () => {};

  // Future date = scheduled
  const date = q('[data-date]', form);
  const dateNote = q('[data-date-note]', form);
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dateUpd = () => { dateNote.hidden = !(date.value > today()); };
  date.addEventListener('input', dateUpd);
  dateUpd();

  // Cover image
  const coverFile = q('[data-cover-file]', form);
  const coverVal = q('[data-cover-val]', form);
  const coverBox = q('[data-cover-box]', form);
  const coverImg = q('[data-cover-img]', form);
  const coverLbl = q('[data-cover-label]', form);
  const coverRm = q('[data-cover-remove]', form);
  const coverSt = q('[data-cover-status]', form);
  coverFile.addEventListener('change', async () => {
    const file = coverFile.files[0];
    if (!file) return;
    coverSt.textContent = 'A enviar a imagem…';
    coverFile.disabled = true;
    try {
      const r = await upload(file, (slug.value || slugify(title.value) || 'capa') + '-capa');
      coverVal.value = r.img;
      coverImg.src = r.url;
      coverBox.hidden = false;
      coverRm.hidden = false;
      coverLbl.textContent = 'Trocar imagem';
      coverSt.textContent = r.width < 1200 ? 'Atenção: a imagem tem só ' + r.width + ' px de largura e pode ficar desfocada no topo do artigo.' : '';
      markDirty();
      seoRefresh();
    } catch (x) {
      coverSt.textContent = x.message === 'cancel' ? '' : 'A imagem não foi enviada: ' + x.message;
    }
    coverFile.disabled = false;
    coverFile.value = '';
  });
  coverRm.addEventListener('click', () => {
    coverVal.value = '';
    coverBox.hidden = true;
    coverRm.hidden = true;
    coverLbl.textContent = 'Escolher imagem';
    markDirty();
    seoRefresh();
  });

  // Social image (optional; the cover is used when there is none)
  const coverSrc = () => (coverVal.value && !coverBox.hidden ? coverImg.getAttribute('src') : '');
  const og = ogPicker(form, {
    fallback: coverSrc,
    ownNote: 'Imagem própria para as partilhas.',
    fallbackNote: 'É usada a imagem de capa. Escolha outra se quiser uma imagem diferente nas partilhas (ideal: 1200 × 630 px).',
    name: () => (slug.value || slugify(title.value) || 'partilha') + '-partilha',
    changed: () => { markDirty(); seoRefresh(); },
  });

  // SEO panel: one tab per language, previews and analysis updated while writing
  const seoCard = q('[data-seo]', form);
  if (seoCard) {
    let others = [];
    try { others = JSON.parse(seoCard.dataset.kws || '[]'); } catch (x) { others = []; }
    const host = seoCard.dataset.host || location.hostname;
    const site = seoCard.dataset.site || '';
    const mini = q('[data-seo-mini] .adm-seo-badge', form);
    const noindex = q('[data-seo-noindex]', seoCard);
    seoTabs(seoCard);
    const SRC = {
      pt: { title, slug, excerpt: field('excerpt'), ed: editors[0], base: 'blog' },
      en: { title: enTitle, slug: enSlug, excerpt: field('en_excerpt'), ed: editors[1], base: 'en › blog' },
    };
    const run = (l) => {
      const P = q('[data-seo-panel="' + l + '"]', seoCard);
      const S = SRC[l];
      if (!P || !S.title) return;
      const kwI = q('[data-seo-kw]', P);
      const tI = q('[data-seo-title]', P);
      const dI = q('[data-seo-desc]', P);
      const headline = S.title.value.trim();
      const bodyHtml = S.ed ? S.ed.html() : '';
      const exists = l === 'pt' || headline !== '' || bodyHtml !== '';
      const note = q('[data-seo-en-note]', P);
      if (note) note.hidden = exists;
      tI.placeholder = headline || 'Título do artigo';
      dI.placeholder = S.excerpt.value.trim() || 'Usa o resumo do artigo';
      const base = tI.value.trim() || headline;
      const shown = base ? ([...base].length <= 52 ? base + ' | ' + site : base) : '';
      const desc = dI.value.trim() || S.excerpt.value.trim();
      seoPreviews(P, { title: shown, desc, url: host + ' › ' + S.base + ' › ' + (S.slug.value || '…'), date: fmtShortDate(date.value), img: og ? og.src() : coverSrc() });
      if (!exists) {
        q('[data-seo-checks]', P).innerHTML = '';
        const badge = q('[data-seo-badge]', P);
        badge.textContent = '';
        badge.className = 'adm-seo-badge';
        q('[data-tab-dot="' + l + '"]', seoCard).className = 'adm-dot';
        q('[data-seo-score]', P).value = '';
        return;
      }
      const tpl = document.createElement('template');
      tpl.innerHTML = bodyHtml;
      const res = SEO.analyse({
        kw: kwI.value, lang: l, title: shown, headline, desc, slug: S.slug.value, root: tpl.content,
        others, article: true, cover: !!coverVal.value, noindex: !!(noindex && noindex.checked), host,
      });
      const hasKw = !!kwI.value.trim();
      seoShow(seoCard, P, l, res, hasKw);
      if (l === 'pt' && mini) { mini.textContent = res.label; mini.className = 'adm-seo-badge is-' + (hasKw ? res.cls : 'none'); }
    };
    let timer = 0;
    const runAll = () => { if (og) og.show(); run('pt'); run('en'); };
    seoRefresh = () => { clearTimeout(timer); timer = setTimeout(runAll, 200); };
    form.addEventListener('input', seoRefresh);
    form.addEventListener('change', seoRefresh);
    runAll();
  }

  // Unsaved changes: warning on leave + copy kept in this browser
  const KEY = 'eqadm:' + form.dataset.key;
  const NAMES = ['title', 'slug', 'cat', 'excerpt', 'meta_title', 'img', 'date', 'status', 'body', 'en_title', 'en_slug', 'en_excerpt', 'en_meta_title', 'en_body',
    'focus_kw', 'meta_desc', 'canonical', 'en_focus_kw', 'en_meta_desc', 'en_canonical', 'og_img', 'noindex'];
  const note = q('[data-dirty-note]', form);
  const snapshot = () => {
    editors.forEach((ed) => ed.sync());
    const o = {};
    NAMES.forEach((n) => { const el = field(n); if (!el) return; o[n] = el.type === 'checkbox' ? (el.checked ? '1' : '') : el.value; });
    return o;
  };
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (x) { return null; } },
    set(v) { try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), v })); } catch (x) { /* private mode */ } },
    del(k) { try { localStorage.removeItem(k || KEY); } catch (x) { /* ignore */ } },
  };
  function markDirty() {
    dirty = true;
    if (note) note.textContent = 'Alterações por guardar';
  }
  const initial = JSON.stringify(snapshot());
  form.addEventListener('input', markDirty);
  form.addEventListener('change', markDirty);
  setInterval(() => { if (dirty) store.set(snapshot()); }, 4000);
  window.addEventListener('beforeunload', (e) => {
    if (!dirty) return;
    store.set(snapshot());
    e.preventDefault();
    e.returnValue = '';
  });

  if (form.dataset.saved === '1' || q('[data-errors]', form)) {   // saved, or shown again with the text just sent
    store.del();
    const nw = (() => { try { return JSON.parse(localStorage.getItem('eqadm:new') || 'null'); } catch (x) { return null; } })();
    if (nw && nw.v && nw.v.title === title.value) store.del('eqadm:new');
  } else {
    const b = store.get();
    if (b && b.v && JSON.stringify(b.v) !== initial) {
      const box = q('[data-restore]', form);
      q('[data-restore-when]', box).textContent = new Date(b.t).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
      box.hidden = false;
      q('[data-restore-yes]', box).addEventListener('click', () => {
        NAMES.forEach((n) => {
          const el = field(n);
          if (!el || !(n in b.v)) return;
          if (el instanceof RadioNodeList) qa('input[name="' + n + '"]', form).forEach((r) => { r.checked = r.value === b.v[n]; });
          else if (el.type === 'checkbox') el.checked = b.v[n] === '1';
          else el.value = b.v[n];
        });
        editors.forEach((ed) => { ed.load(ed.field.value); ed.update(); });
        if (b.v.img) {
          coverBox.hidden = false; coverRm.hidden = false;
          coverImg.src = (ADMIN.replace(/admin\/$/, '')) + (b.v.img.startsWith('uploads/') ? b.v.img : 'assets/img/' + b.v.img) + '.webp';
        }
        if (og && b.v.og_img !== undefined) og.set(b.v.og_img, b.v.og_img ? ADMIN.replace(/admin\/$/, '') + b.v.og_img + '.webp' : '');
        if (b.v.en_title || b.v.en_body) q('.adm-en', form).open = true;
        grow(); dateUpd(); seoRefresh();
        qa('[data-count]', form).forEach((el) => el.dispatchEvent(new Event('input')));
        box.hidden = true;
        markDirty();
      });
      q('[data-restore-no]', box).addEventListener('click', () => { store.del(); box.hidden = true; });
    }
  }

  // Save: check the session first (a long writing session may have outlived it)
  let checked = false;
  form.addEventListener('submit', async (e) => {
    const sub = e.submitter;
    editors.forEach((ed) => ed.sync());
    const preview = sub && sub.getAttribute('formtarget') === '_blank';
    if (preview) return;   // opens in a new tab; this page stays as it is
    if (checked) { checked = false; store.set(snapshot()); dirty = false; return; }
    e.preventDefault();
    try {
      if (!(await ping())) await relogin();
    } catch (x) {
      if (x.message === 'cancel') return;
      // no connection: let the browser try anyway
    }
    checked = true;
    if (sub) sub.click(); else if (form.requestSubmit) form.requestSubmit(); else form.submit();
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); q('[data-save]', form).click(); }
  });

  // Keep the session alive while the page is open
  setInterval(() => { if (document.visibilityState === 'visible') ping().catch(() => {}); }, 4 * 60 * 1000);

  const errs = q('[data-errors]', form);
  if (errs) { errs.focus(); errs.scrollIntoView({ block: 'start' }); }
})();
