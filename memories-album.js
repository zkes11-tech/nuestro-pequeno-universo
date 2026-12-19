/* Álbum personal. Las fotos se reducen antes de guardarse en este navegador. */
function createMemoryAlbum({ h, slot, setText, humanDate, Sheet, toast, getMemories, hasSeen }) {
  const key = 'danna.personal-album.v1';
  let dbPromise, entries = [], loaded = false;
  const readDb = () => {
    if (!dbPromise) dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(key, 1);
        req.onupgradeneeded = () => req.result.createObjectStore('album');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch (e) { resolve(null); }
    });
    return dbPromise;
  };
  async function load() {
    if (loaded) return entries;
    const db = await readDb();
    let data;
    if (db) {
      data = await new Promise((resolve, reject) => {
        const req = db.transaction('album').objectStore('album').get('entries');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } else {
      data = JSON.parse(localStorage.getItem(key) || '[]');
    }
    entries = Array.isArray(data) ? data : [];
    loaded = true;
    return entries;
  }
  async function save(next) {
    const db = await readDb();
    if (db) {
      await new Promise((resolve, reject) => {
        const tx = db.transaction('album', 'readwrite');
        tx.objectStore('album').put(next, 'entries');
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } else localStorage.setItem(key, JSON.stringify(next));
    entries = next;
  }
  const button = (label, fn, primary = false) => h('button', {
    type: 'button', class: 'btn btn--small ' + (primary ? 'btn--rose' : 'btn--ghost'), text: label, onclick: fn
  });
  function lineIcon(name) {
    const paths = {
      camera: ['M4 8h4l2-3h4l2 3h4v11H4z', 'M15.5 13.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z'],
      plus: ['M12 5v14', 'M5 12h14'],
      export: ['M12 15V3m-4 4 4-4 4 4', 'M5 13v6h14v-6'],
      edit: ['m4 20 4-1 11-11-3-3L5 16z', 'm14 7 3 3'],
      book: ['M3 5c4-1 7 0 9 2v13c-2-2-5-3-9-2z', 'M21 5c-4-1-7 0-9 2v13c2-2 5-3 9-2z'],
      trash: ['M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13', 'M10 10v7m4-7v7']
    };
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.6'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
    for (const d of paths[name] || []) {
      const path = document.createElementNS(ns, 'path'); path.setAttribute('d', d); svg.append(path);
    }
    return svg;
  }
  function albumAction(label, icon, fn, primary = false, disabled = false) {
    return h('button', { type: 'button', class: 'album-action' + (primary ? ' album-action--primary' : ''), disabled, onclick: fn },
      lineIcon(icon), h('span', { text: label }));
  }
  function coverArt() {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 150 128'); svg.setAttribute('aria-hidden', 'true');
    function shape(tag, attrs) {
      const el = document.createElementNS(ns, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v)); svg.append(el);
    }
    shape('rect', { x: 22, y: 20, width: 91, height: 96, rx: 4, fill: '#8b645c', stroke: '#e4b780', transform: 'rotate(-12 67 68)' });
    shape('rect', { x: 35, y: 12, width: 91, height: 101, rx: 4, fill: '#e7c6a0', stroke: '#fae2bf', transform: 'rotate(9 80 62)' });
    const g = document.createElementNS(ns, 'g'); g.setAttribute('transform', 'rotate(9 80 62)'); svg.append(g);
    function detail(tag, attrs) {
      const el = document.createElementNS(ns, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v)); g.append(el);
    }
    detail('rect', { x: 42, y: 20, width: 77, height: 68, rx: 2, fill: '#a56f71' });
    detail('circle', { cx: 91, cy: 39, r: 11, fill: '#f5ce91' });
    detail('path', { d: 'M42 70 Q58 45 77 64 T119 56 V88 H42Z', fill: '#78535d' });
    detail('path', { d: 'M42 76 Q64 59 85 76 T119 70 V88 H42Z', fill: '#4d3b49' });
    detail('path', { d: 'M69 99 q4-6 8 0 q4-6 8 0 q-1 5-8 9 q-7-4-8-9', fill: '#a66e65' });
    shape('path', { d: 'M126 14v12m-6-6h12 M16 82v10m-5-5h10', stroke: '#e7bc84', 'stroke-width': 1.5, 'stroke-linecap': 'round' });
    return h('div', { class: 'album-cover-art', 'aria-hidden': 'true' }, svg);
  }
  function renderPages(content, scene) {
    content.replaceChildren();
    if (!entries.length) {
      content.append(h('p', { class: 'album-empty', text: 'Tu primera página está esperando. Añade un recuerdo para empezar.' }));
      return;
    }
    const grid = h('div', { class: 'album-grid', 'aria-label': 'Tus recuerdos' });
    entries.forEach((entry, i) => {
      const open = () => {
        const photos = h('div', { class: 'album-reading-photos' },
          (entry.photos || []).map((src) => h('img', { class: 'album-reading-photo', src, alt: 'Foto de ' + entry.title })));
        Sheet.open({ title: entry.title, body: [
          entry.photos?.length ? photos : null,
          h('p', { class: 'album-reading-text', text: entry.text }),
          h('div', { class: 'album-export__actions' },
            albumAction('Editar recuerdo', 'edit', () => edit(entry, scene)),
            deleteAction(entry, scene))
        ] });
      };
      grid.append(h('button', { type: 'button', class: 'album-tile', onclick: open,
        'aria-label': 'Abrir recuerdo ' + (i + 1) + ' · ' + entry.title },
        entry.photos?.length ? h('img', { src: entry.photos[0], alt: '', loading: 'lazy' }) :
          h('span', { class: 'album-tile__placeholder', 'aria-hidden': 'true' }, lineIcon('camera')),
        h('span', { class: 'album-tile__title', text: entry.title })));
    });
    content.append(h('p', { class: 'album-grid-hint', text: 'Toca una foto para abrir su recuerdo.' }), grid);
  }
  const image = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
  async function reducePhoto(file) {
    if (!file.type.startsWith('image/')) throw new Error('Selecciona una imagen.');
    const url = URL.createObjectURL(file);
    try {
      const img = await image(url);
      const ratio = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', .8);
    } finally { URL.revokeObjectURL(url); }
  }
  function progress() {
    const memories = getMemories();
    const seen = memories.filter((m) => hasSeen(m.id)).length;
    return { seen, total: memories.length, unlocked: seen === memories.length };
  }
  function chainArt() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 80 92');
    svg.setAttribute('aria-hidden', 'true');
    function shape(tag, attrs) {
      const el = document.createElementNS(ns, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      svg.append(el);
    }
    for (const direction of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = 40 + direction * (i * 10 - 25), y = 16 + i * 12;
        const transform = 'rotate(' + (-direction * 38) + ' ' + x + ' ' + y + ')';
        shape('ellipse', { cx: x, cy: y, rx: 5, ry: 9, fill: 'none', stroke: '#241c25', 'stroke-width': 5, transform });
        shape('ellipse', { cx: x, cy: y, rx: 5, ry: 9, fill: 'none', stroke: '#b7a498', 'stroke-width': 2.5, transform });
      }
    }
    shape('path', { d: 'M32 46v-6a8 8 0 0 1 16 0v6', fill: 'none', stroke: '#edd0a0', 'stroke-width': 4 });
    shape('rect', { x: 28, y: 44, width: 24, height: 21, rx: 5, fill: '#c99a65', stroke: '#f4d5a3', 'stroke-width': 1.5 });
    shape('path', { d: 'M40 50a3 3 0 0 0-1.5 5.6l-.8 4.4h4.6l-.8-4.4A3 3 0 0 0 40 50', fill: '#473039' });
    return h('span', { class: 'memory-choice__art memory-choice__art--locked', 'aria-hidden': 'true' }, svg);
  }
  function openScope(scene) {
    if (document.querySelector('.scope-dialog')) return;
    const memories = getMemories();
    const points = [[28, 30], [65, 23], [49, 48], [26, 68], [70, 70]];
    const positions = memories.map((_, i) => points[i] || [50 + 30 * Math.cos(i * 2.4), 50 + 30 * Math.sin(i * 2.4)]);
    const count = h('p', { class: 'scope-count', role: 'status' });
    const instruction = h('p', { class: 'scope-instruction' });
    const field = h('div', { class: 'scope-field' });
    const trail = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    trail.setAttribute('class', 'scope-trail');
    trail.setAttribute('viewBox', '0 0 100 100');
    trail.setAttribute('preserveAspectRatio', 'none');
    trail.setAttribute('aria-hidden', 'true');
    const segments = [];
    for (let i = 1; i < positions.length; i++) {
      const [x1, y1] = positions[i - 1], [x2, y2] = positions[i];
      const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2 - (i % 2 ? 3 : -3);
      const group = document.createElementNS(trail.namespaceURI, 'g');
      const path = document.createElementNS(trail.namespaceURI, 'path');
      path.setAttribute('d', 'M' + x1 + ' ' + y1 + ' Q' + cx + ' ' + cy + ' ' + x2 + ' ' + y2);
      const t = .65, ax = (1-t)*(1-t)*x1 + 2*(1-t)*t*cx + t*t*x2;
      const ay = (1-t)*(1-t)*y1 + 2*(1-t)*t*cy + t*t*y2;
      const angle = Math.atan2((1-t)*(cy-y1) + t*(y2-cy), (1-t)*(cx-x1) + t*(x2-cx)) * 180 / Math.PI;
      const arrow = document.createElementNS(trail.namespaceURI, 'path');
      arrow.setAttribute('class', 'scope-trail__arrow');
      arrow.setAttribute('d', 'M-1.5 -1.2 L1.2 0 L-1.5 1.2');
      arrow.setAttribute('transform', 'translate(' + ax + ' ' + ay + ') rotate(' + angle + ')');
      group.append(path, arrow); trail.append(group); segments.push(group);
    }
    field.append(trail);
    const stars = [];
    let entering = false, flashTimer = 0;
    function enterStar(i, star) {
      if (entering) return;
      if (document.documentElement.classList.contains('rm')) { scene.open(i, update); return; }
      entering = true;
      const rect = star.getBoundingClientRect();
      const flash = h('div', { class: 'scope-flash', 'aria-hidden': 'true', style: {
        '--flash-x': (rect.left + rect.width / 2) + 'px', '--flash-y': (rect.top + rect.height / 2) + 'px'
      } });
      dialog.append(flash);
      flashTimer = setTimeout(() => {
        scene.open(i, update);
        flash.remove(); entering = false;
      }, 570);
    }
    const update = () => {
      const status = progress();
      count.textContent = status.seen + ' de ' + status.total + ' estrellas exploradas';
      const firstUnread = memories.findIndex((m) => !hasSeen(m.id));
      instruction.textContent = firstUnread < 0 ? 'Ya recorriste todo el camino. Puedes volver a cualquier estrella.' : 'Sigue el camino y toca la estrella ' + (firstUnread + 1) + '.';
      const available = memories.map((_, i) => memories.slice(0, i).every((m) => hasSeen(m.id)));
      stars.forEach((star, i) => {
        star.hidden = !available[i];
        star.classList.toggle('is-seen', hasSeen(memories[i].id));
        star.classList.toggle('is-current', i === firstUnread && available[i]);
      });
      segments.forEach((segment, i) => segment.classList.toggle('is-visible', available[i + 1]));
    };
    memories.forEach((memory, i) => {
      const pos = positions[i];
      const star = h('button', { type: 'button', class: 'scope-star',
        style: { left: pos[0] + '%', top: pos[1] + '%' },
        'aria-label': 'Estrella ' + (i + 1) + ' · ' + memory.title,
        onclick: (event) => enterStar(i, event.currentTarget) }, h('span', { text: String(i + 1), 'aria-hidden': 'true' }));
      stars.push(star); field.append(star);
    });
    const dialog = h('dialog', { class: 'scope-dialog', 'aria-labelledby': 'scope-title' },
      h('div', { class: 'scope-layout' },
        h('div', { class: 'scope-heading' }, h('h2', { id: 'scope-title', text: 'A través del telescopio' }),
          h('button', { type: 'button', class: 'btn btn--small btn--ghost', text: 'Cerrar ocular', onclick: () => { if (!entering) dialog.close(); } })),
        h('div', { class: 'scope-rim' }, h('div', { class: 'scope-lens' }, field)),
        instruction, count));
    update();
    dialog.addEventListener('cancel', (event) => { if (entering) event.preventDefault(); });
    dialog.addEventListener('close', () => { clearTimeout(flashTimer); dialog.remove(); render(scene); });
    document.body.append(dialog);
    dialog.showModal();
  }
  function render(scene) {
    const host = slot('memories-album');
    const sky = slot('memories-sky'), list = slot('memories-list');
    const nav = slot('memories-nav');
    const telescope = scene.el.querySelector('[data-memory-telescope]');
    const garden = scene.el.querySelector('[data-memory-garden]');
    scene.el.querySelector('#memories-title').textContent = scene.mode === 'hers' ? 'Tu álbum de recuerdos' : 'Nuestros recuerdos';
    telescope.hidden = scene.mode !== 'mine';
    nav.hidden = scene.mode === 'choose';
    garden.hidden = scene.mode !== 'choose';
    sky.hidden = list.hidden = true;
    host.hidden = false;
    const status = progress();
    const go = (mode) => {
      if (mode === 'hers' && !progress().unlocked) return;
      scene.mode = mode; scene.el.scrollTop = 0; render(scene);
    };
    telescope.onclick = () => { if (scene.mode === 'mine') openScope(scene); };
    nav.replaceChildren(button('← Volver a los dos caminos', () => go('choose')));
    if (scene.mode === 'mine') {
      setText('memories-lede', 'Hay recuerdos escondidos entre las estrellas.');
      host.replaceChildren(h('div', { class: 'scope-prompt' },
        h('p', { class: 'scope-prompt__instruction', text: 'Mira el telescopio y tócalo para descubrir nuestros recuerdos.' }),
        h('p', { class: 'album-note', text: status.seen + ' de ' + status.total + ' recuerdos vistos' }),
        status.unlocked ? button('Abrir tu álbum', () => go('hers')) : null));
      return;
    }
    list.replaceChildren();
    if (scene.mode === 'choose') {
      setText('memories-lede', 'Dos maneras de guardar nuestros momentos.');
      const choice = (symbol, title, desc, mode) => h('button', { type: 'button', class: 'memory-choice', onclick: () => go(mode) },
        h('span', { class: 'memory-choice__art', 'aria-hidden': 'true', text: symbol }),
        h('span', {}, h('strong', { text: title }), h('small', { text: desc })),
        h('span', { 'aria-hidden': 'true', text: '›' }));
      const locked = h('button', { type: 'button', class: 'memory-choice memory-choice--locked', disabled: true },
        chainArt(), h('span', {}, h('strong', { text: 'Tu álbum de recuerdos' }),
          h('small', { text: 'Bloqueado · Abre todos los recuerdos para desbloquearlo.' })),
        h('span', { 'aria-hidden': 'true', text: '⌑' }));
      host.replaceChildren(h('div', { class: 'memory-choices' },
        choice('✦', 'Mis recuerdos contigo', 'Mira por el telescopio para descubrir cada relato.', 'mine'),
        status.unlocked ? choice('▤', 'Tu álbum de recuerdos', 'Escribe tus momentos, añade fotos y crea una imagen del álbum.', 'hers') : locked,
        h('div', { class: 'memory-progress' },
          h('p', { role: 'status', text: status.unlocked ? 'Tu álbum está desbloqueado.' : status.seen + ' de ' + status.total + ' recuerdos vistos' }),
          h('progress', { max: Math.max(1, status.total), value: status.unlocked ? Math.max(1, status.total) : status.seen, 'aria-label': 'Recuerdos vistos' }))));
      return;
    }
    setText('memories-lede', 'Un cuaderno para guardar tus momentos favoritos.');
    const exportButton = albumAction('Exportar cuaderno', 'export', () => exportAlbum(), false, true);
    const clearButton = albumAction('Vaciar álbum', 'trash', () => clearAlbum(scene));
    clearButton.classList.add('album-action--danger'); clearButton.hidden = true;
    const content = h('div', { class: 'album-pages' });
    host.replaceChildren(h('section', { class: 'album-cover', 'aria-label': 'Portada de tu álbum' },
      h('div', { class: 'album-cover__top' }, coverArt(),
        h('div', { class: 'album-cover__copy' }, h('span', { class: 'album-kicker', text: 'Cuaderno personal' }),
          h('h2', { text: 'Momentos tuyos' }),
          h('p', { text: 'Una foto y unas palabras para recordar lo vivido.' }))),
      h('div', { class: 'album-cover__actions' },
        albumAction('Añadir recuerdo', 'plus', () => edit(null, scene), true), exportButton, clearButton)), content);
    content.append(h('p', { text: 'Cargando álbum…' }));
    load().then(() => {
      if (scene.mode !== 'hers' || !content.isConnected) return;
      exportButton.disabled = !entries.length;
      clearButton.hidden = !entries.length;
      renderPages(content, scene);
    }).catch(() => content.replaceChildren(h('p', { class: 'album-error', text: 'No se pudo leer el álbum en este navegador.' })));
  }
  function clearAlbum(scene) {
    const error = h('p', { class: 'album-note album-error', role: 'status' });
    const confirm = albumAction('Borrar todos los recuerdos', 'trash', async () => {
      confirm.disabled = true;
      try {
        await save([]);
        try { localStorage.removeItem(key); } catch (e) {}
        Sheet.close(); render(scene); toast('Álbum personal vacío.');
      } catch (e) { error.textContent = 'No se pudo vaciar el álbum. Inténtalo de nuevo.'; confirm.disabled = false; }
    });
    confirm.classList.add('album-action--danger');
    Sheet.open({ title: 'Vaciar álbum personal', body: [
      h('p', { class: 'album-reading-text', text: 'Se borrarán todas las fotos y relatos de este álbum en este navegador. Esta acción no se puede deshacer.' }),
      confirm, error
    ] });
  }
  function deleteAction(entry, scene) {
    const action = albumAction('Eliminar recuerdo', 'trash', () => deleteEntry(entry, scene));
    action.classList.add('album-action--danger');
    return action;
  }
  function deleteEntry(entry, scene) {
    const error = h('p', { class: 'album-note album-error', role: 'status' });
    const confirm = albumAction('Sí, eliminar recuerdo', 'trash', async () => {
      confirm.disabled = true;
      try {
        await save(entries.filter((item) => item.id !== entry.id));
        Sheet.close(); render(scene); toast('Recuerdo eliminado.');
      } catch (e) { error.textContent = 'No se pudo eliminar el recuerdo.'; confirm.disabled = false; }
    });
    confirm.classList.add('album-action--danger');
    Sheet.open({ title: 'Eliminar recuerdo', body: [
      h('p', { class: 'album-reading-text', text: 'Se borrarán «' + entry.title + '» y sus fotos de este álbum. Los demás recuerdos se conservarán.' }),
      h('div', { class: 'album-export__actions' }, confirm, button('Cancelar', () => Sheet.close())), error
    ] });
  }
  async function edit(entry, scene) {
    try { await load(); } catch (e) { toast('No se pudo abrir el álbum.'); return; }
    let photos = (entry?.photos || []).slice(), busy = false;
    const title = h('input', { type: 'text', maxlength: '90', required: true, placeholder: 'Un título para recordar' });
    const text = h('textarea', { maxlength: '1800', required: true, placeholder: 'Cuéntalo con tus palabras…' });
    title.value = entry?.title || ''; text.value = entry?.text || '';
    const files = h('input', { type: 'file', accept: 'image/*', class: 'album-file-input', 'aria-label': 'Elegir foto del recuerdo' });
    const preview = h('div', { class: 'album-photo-picker__preview' });
    const pickerLabel = h('span', { class: 'album-photo-picker__label' });
    const picker = h('label', { class: 'album-photo-picker' }, files, preview, pickerLabel);
    const error = h('p', { class: 'album-note album-error', role: 'status' });
    const refresh = () => {
      preview.replaceChildren(photos.length ? h('img', { src: photos[0], alt: 'Vista previa de la foto' }) :
        h('span', { class: 'album-photo-picker__icon', 'aria-hidden': 'true' }, lineIcon('camera')));
      picker.classList.toggle('has-photo', Boolean(photos.length));
      pickerLabel.textContent = photos.length ? 'Cambiar foto' : 'Elegir una foto';
    };
    refresh();
    files.addEventListener('change', async () => {
      if (busy) return;
      const selected = files.files?.[0];
      files.value = ''; error.textContent = '';
      if (!selected) return;
      busy = true; submit.disabled = true;
      try { photos[0] = await reducePhoto(selected); refresh(); }
      catch (e) { refresh(); error.textContent = 'No se pudo leer una foto. Prueba con JPG o PNG.'; }
      finally { busy = false; submit.disabled = false; }
    });
    const submit = h('button', { type: 'submit', class: 'album-action album-action--primary album-editor__save', text: 'Guardar recuerdo' });
    const form = h('form', { class: 'album-editor' }, picker,
      h('label', { class: 'album-editor__field' }, h('span', { text: 'Título' }), title),
      h('label', { class: 'album-editor__field' }, h('span', { text: '¿Qué pasó?' }), text), error, submit);
    if (entry) form.append(deleteAction(entry, scene));
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      if (!title.value.trim() || !text.value.trim() || !photos.length) { error.textContent = 'Añade una foto, un título y tu relato.'; return; }
      busy = true; submit.disabled = true;
      const item = { id: entry?.id || Date.now().toString(36) + Math.random().toString(36).slice(2), title: title.value.trim(), text: text.value.trim(), photos: photos.slice(), ...(entry?.date ? { date: entry.date } : {}) };
      const next = entry ? entries.map((e) => e.id === entry.id ? item : e) : entries.concat(item);
      try { await save(next); Sheet.close(); render(scene); toast('Recuerdo guardado.'); }
      catch (e) { error.textContent = 'No hay espacio disponible o el navegador no permite guardar. Conserva esta ventana e inténtalo de nuevo.'; }
      finally { busy = false; submit.disabled = false; }
    });
    Sheet.open({ title: entry ? 'Editar recuerdo' : 'Nuevo recuerdo', body: form });
  }
  function rounded(ctx, x, y, w, height, r) {
    r = Math.min(r, w / 2, height / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + height, r);
    ctx.arcTo(x + w, y + height, x, y + height, r); ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function wrap(ctx, text, width) {
    const lines = [];
    for (const paragraph of String(text).split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const candidate = line ? line + ' ' + word : word;
        if (ctx.measureText(candidate).width <= width) { line = candidate; continue; }
        if (line) { lines.push(line); line = ''; }
        for (const char of Array.from(word)) {
          if (line && ctx.measureText(line + char).width > width) { lines.push(line); line = ''; }
          line += char;
        }
      }
      lines.push(line);
    }
    return lines;
  }
  async function makeImage(items, pageNumber = 1, totalPages = 1) {
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    const marker = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
    const width = 960, left = 94, right = 38, gap = 30;
    const columns = items.length === 1 ? 1 : 2;
    const cardW = columns === 1 ? 660 : (width - left - right - gap) / 2;
    const photoH = columns === 1 ? 330 : 224;
    const pages = [];
    for (const item of items) {
      ctx.font = '600 25px ' + marker;
      const title = wrap(ctx, item.title, cardW - 34);
      ctx.font = '21px ' + marker;
      const lines = wrap(ctx, item.text, cardW - 16);
      const pics = await Promise.all((item.photos || []).map(image));
      const frameH = photoH + 24 + title.length * 32 + 12;
      pages.push({ title, lines, pics, frameH, height: frameH + 30 + lines.length * 29 + 28 });
    }
    const rows = [];
    for (let i = 0; i < pages.length; i += columns) rows.push(pages.slice(i, i + columns));
    const rowHeight = (row) => Math.max(...row.map((p) => p.height)) + 22;
    const height = 172 + rows.reduce((sum, row) => sum + rowHeight(row), 0) + 52;
    const scale = Math.min(1.6, 8192 / height, Math.sqrt(16000000 / (width * height)));
    canvas.width = Math.max(1, Math.floor(width * scale));
    canvas.height = Math.max(1, Math.floor(height * scale));
    ctx.scale(canvas.width / width, canvas.height / height);
    const paper = ctx.createLinearGradient(0, 0, width, height);
    paper.addColorStop(0, '#fff4dc'); paper.addColorStop(.55, '#f4e3c4'); paper.addColorStop(1, '#e8d2ae');
    ctx.fillStyle = paper; ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#795c48';
    for (let i = 0; i < Math.min(9000, height * 1.1); i++) {
      ctx.globalAlpha = .025 + (i % 4) * .012;
      ctx.fillRect((i * 137.51) % width, (i * 271.83) % height, 1.3, 1.3);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#8ba6ad50'; ctx.lineWidth = 1;
    for (let y = 150; y < height - 30; y += 33) {
      ctx.beginPath(); ctx.moveTo(72, y); ctx.lineTo(width - 22, y); ctx.stroke();
    }
    ctx.strokeStyle = '#c97c7580'; ctx.beginPath(); ctx.moveTo(75, 0); ctx.lineTo(75, height); ctx.stroke();
    // Anillas de la libreta.
    for (let y = 24; y < height - 12; y += 42) {
      ctx.fillStyle = '#6d5245'; ctx.beginPath(); ctx.arc(53, y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#65564f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(28, y, 27, 8, -.12, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#c5b2a0'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(28, y - 2, 25, 6, -.12, Math.PI, Math.PI * 2); ctx.stroke();
    }
    function heart(x, y, size, color) {
      ctx.save(); ctx.translate(x, y); ctx.scale(size / 20, size / 20);
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 5); ctx.bezierCurveTo(-12, -5, -9, -13, 0, -5);
      ctx.bezierCurveTo(9, -14, 13, -4, 0, 5); ctx.stroke(); ctx.restore();
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#69404c'; ctx.font = '600 42px ' + marker;
    ctx.fillText('Mis recuerdos', (left + width - right) / 2, 65);
    ctx.strokeStyle = '#c67d5c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(370, 79); ctx.quadraticCurveTo(525, 88, 675, 77); ctx.stroke();
    ctx.fillStyle = '#76574d'; ctx.font = '20px ' + marker;
    ctx.fillText('Momentos que quiero guardar', (left + width - right) / 2, 119);
    heart(width - 85, 75, 26, '#ab6671');
    let y = 172, index = 0;
    for (const row of rows) {
      row.forEach((page, col) => {
        const x = left + (columns === 1 ? (width - left - right - cardW) / 2 : col * (cardW + gap));
        const { title, lines, pics, frameH } = page;
        const tilt = (index++ % 2 ? 1 : -1) * .018;
        ctx.save(); ctx.translate(x + cardW / 2, y + frameH / 2); ctx.rotate(tilt);
        const fx = -cardW / 2, fy = -frameH / 2;
        ctx.save(); ctx.shadowColor = '#60493455'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
        rounded(ctx, fx, fy, cardW, frameH, 3); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.restore();
        const px = fx + 12, py = fy + 12, pw = cardW - 24;
        ctx.fillStyle = '#dcc7ab'; ctx.fillRect(px, py, pw, photoH);
        if (pics.length) {
          const spacing = 5, each = (pw - spacing * (pics.length - 1)) / pics.length;
          pics.forEach((img, n) => {
            const ratio = Math.min(each / img.naturalWidth, photoH / img.naturalHeight);
            const w = img.naturalWidth * ratio, h = img.naturalHeight * ratio;
            ctx.drawImage(img, px + n * (each + spacing) + (each - w) / 2, py + (photoH - h) / 2, w, h);
          });
        } else heart(0, py + photoH / 2, 40, '#a77669');
        ctx.textAlign = 'left'; ctx.font = '600 25px ' + marker;
        let ty = py + photoH + 30;
        for (const line of title) {
          const tw = Math.min(pw, ctx.measureText(line).width);
          ctx.fillStyle = '#f2cf6080'; ctx.fillRect(px - 2, ty - 13, tw + 5, 14);
          ctx.fillStyle = '#55343e'; ctx.fillText(line, px, ty); ty += 32;
        }
        ctx.restore();
        // Cinta de papel sobre la esquina de la foto.
        ctx.save(); ctx.translate(x + cardW * .18, y + 4); ctx.rotate(-.18);
        ctx.fillStyle = '#d6b37b99'; ctx.fillRect(-26, -7, 52, 16); ctx.restore();
        ctx.textAlign = 'left'; ctx.font = '21px ' + marker; ctx.fillStyle = '#493a3c';
        let storyY = y + frameH + 28;
        for (const line of lines) { ctx.fillText(line, x + 8, storyY + 19); storyY += 29; }
      });
      y += rowHeight(row);
    }
    ctx.textAlign = 'center'; ctx.font = 'italic 18px ' + marker; ctx.fillStyle = '#79594e';
    ctx.fillText('Guardado con cariño · ' + pageNumber + ' / ' + totalPages, (left + width - right) / 2, height - 20);
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Imagen no disponible')), 'image/png'));
  }
  function splitPages(items) {
    const pages = []; let page = [], chars = 0;
    for (const item of items) {
      const size = (item.title || '').length + (item.text || '').length;
      if (page.length && (page.length >= 4 || chars + size > 2200)) { pages.push(page); page = []; chars = 0; }
      page.push(item); chars += size;
    }
    if (page.length) pages.push(page);
    return pages;
  }
  let exporting = false;
  async function exportAlbum() {
    if (exporting) return;
    exporting = true;
    const urls = [];
    try {
      await load();
      if (!entries.length) { toast('Añade un recuerdo antes de exportar.'); return; }
      const pages = splitPages(entries), files = [];
      if (pages.length > 1) toast('Preparando las páginas del cuaderno…');
      for (let i = 0; i < pages.length; i++) {
        const blob = await makeImage(pages[i], i + 1, pages.length);
        files.push({ blob, name: 'recuerdos-pagina-' + String(i + 1).padStart(2, '0') + '.png' });
        urls.push(URL.createObjectURL(blob));
      }
      let current = 0;
      const preview = h('img', { class: 'album-export-preview', src: urls[0], alt: 'Vista previa de la página 1' });
      const savePage = h('a', { class: 'album-action album-action--primary', href: urls[0], download: files[0].name },
        lineIcon('export'), h('span', { text: 'Guardar PNG' }));
      const actions = h('div', { class: 'album-export__actions' }, savePage);
      const indicator = h('span', { class: 'album-viewer__count', 'aria-live': 'polite', text: '1 / ' + pages.length });
      const previous = h('button', { type: 'button', class: 'album-viewer__step', 'aria-label': 'Página anterior', text: '←', disabled: true });
      const next = h('button', { type: 'button', class: 'album-viewer__step', 'aria-label': 'Página siguiente', text: '→', disabled: pages.length < 2 });
      function show(i) {
        current = Math.max(0, Math.min(pages.length - 1, i));
        preview.src = urls[current]; preview.alt = 'Vista previa de la página ' + (current + 1);
        savePage.href = urls[current]; savePage.download = files[current].name;
        indicator.textContent = (current + 1) + ' / ' + pages.length;
        previous.disabled = current === 0; next.disabled = current === pages.length - 1;
      }
      previous.onclick = () => show(current - 1); next.onclick = () => show(current + 1);
      let shareFiles = null;
      if (typeof File !== 'undefined' && navigator.canShare && navigator.share) {
        const candidates = files.map((f) => new File([f.blob], f.name, { type: 'image/png' }));
        try { if (navigator.canShare({ files: candidates })) shareFiles = candidates; } catch (e) {}
      }
      if (files.length > 1) {
        savePage.querySelector('span').textContent = 'Guardar esta PNG';
        actions.prepend(albumAction('Guardar todas las PNG', 'export', async () => {
          if (shareFiles && navigator.maxTouchPoints > 0) {
            try { await navigator.share({ files: shareFiles }); }
            catch (e) { if (e.name !== 'AbortError') toast('No se pudieron guardar juntas. Guarda cada PNG desde su página.'); }
            return;
          }
          files.forEach((file, i) => {
            const link = document.createElement('a');
            link.href = urls[i]; link.download = file.name;
            document.body.append(link); link.click(); link.remove();
          });
        }, true));
        savePage.classList.remove('album-action--primary');
      } else if (shareFiles) {
        actions.append(albumAction('Compartir imagen', 'export', async () => {
          try { await navigator.share({ files: shareFiles }); }
          catch (e) { if (e.name !== 'AbortError') toast('No se pudo compartir la imagen.'); }
        }));
      }
      Sheet.open({ title: 'Tu cuaderno para guardar', body: h('div', { class: 'album-export' },
        pages.length > 1 ? h('div', { class: 'album-viewer__controls album-export__pager' }, previous, indicator, next) : null,
        h('div', { class: 'album-export__paper' }, preview), actions,
        h('p', { class: 'album-note', text: pages.length > 1 ? 'En el celular, elige Guardar imágenes en el menú nativo si aparece. También puedes guardar cada PNG por separado.' : 'Guarda la imagen o mantenla pulsada para conservarla en tu teléfono.' })),
        onClose: () => urls.forEach((url) => URL.revokeObjectURL(url)) });
    } catch (e) { urls.forEach((url) => URL.revokeObjectURL(url)); toast('No se pudo crear la imagen del álbum.'); }
    finally { exporting = false; }
  }
  return { render };
}
