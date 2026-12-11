/* ===== 1.98: Videos tutoriales por categorías dentro de la app (lista armada desde scripts/tutoriales/catalogo.json con scripts/tutoriales/catalogo.js) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, esc = A.esc;
  if (!A.acts || !MF) return;
  const VBASE = 'https://odontovoz.com.ar/video/';
  const CATS = /*CATALOGO*/[];
  const all = () => [].concat.apply([], CATS.map(c => c.items.map(i => Object.assign({ cat: c.cat }, i))));
  const first = () => 'configurar';
  const find = id => all().filter(i => i.id === id)[0] || all()[0];
  A.tutCats = CATS;
  A.acts.tutVid = el => { if (A.hideDrawer) A.hideDrawer(); const v = (el && el.getAttribute && el.getAttribute('data-v')) || first(); S.modal = { type: 'tutVid', v }; A.renderModal(); };
  A.acts.tutCat = el => { const c = CATS.filter(x => x.cat === el.getAttribute('data-c'))[0]; if (c) { S.modal = { type: 'tutVid', v: c.items[0].id }; A.renderModal(); } };
  MF.tutVid = m => {
    const it = find(m.v || first()), cat = CATS.filter(c => c.cat === it.cat)[0] || CATS[0], file = it.file || ('tut-' + it.id), poster = it.poster || ('poster-tut-' + it.id);
    const idx = cat.items.map(x => x.id).indexOf(it.id), nxt = cat.items[idx + 1];
    return A.modalShell('Videos tutoriales',
      '<div class="seg tv-seg tv-cats" role="group" aria-label="Categorías">' + CATS.map(c => '<button data-act="tutCat" data-c="' + esc(c.cat) + '" aria-pressed="' + (c.cat === cat.cat) + '">' + esc(c.titulo) + '</button>').join('') + '</div>' +
      '<p class="hint tv-desc">' + esc(cat.desc) + '</p>' +
      '<div class="tv-box' + (/^(instalar|avisos-iphone)$/.test(it.id) ? '' : ' tv-w') + '"><video src="' + VBASE + file + '.mp4" poster="' + VBASE + poster + '.jpg" controls playsinline preload="metadata"></video></div>' +
      '<h3 class="tv-ttl">' + esc(it.titulo) + '</h3><p class="hint">' + esc(it.desc) + ' Tiene voz y subtítulos; si no carga, revisá la conexión a internet.</p>' +
      '<div class="tv-list">' + cat.items.map((x, i) => '<button class="tv-it" data-act="tutVid" data-v="' + esc(x.id) + '" aria-pressed="' + (x.id === it.id) + '"><span class="tv-n">' + (i + 1) + '</span><span><b>' + esc(x.titulo) + '</b><small>' + esc(x.desc) + '</small></span></button>').join('') + '</div>',
      '<button class="btn" data-act="tutorialOpen">Tutorial paso a paso</button>' + (nxt ? '<button class="btn primary" data-act="tutVid" data-v="' + esc(nxt.id) + '">Siguiente ›</button>' : '<button class="btn primary" data-act="closeModal">Cerrar</button>'), true);
  };
  /* el manual de uso en PDF, en el menú justo debajo de los videos */
  A.acts.manualOpen = () => { if (A.hideDrawer) A.hideDrawer(); window.open('https://odontovoz.com.ar/manual/OdontoVoz-Manual.pdf', '_blank', 'noopener'); };
  let raf = 0;
  const addManual = () => { raf = 0; const v = document.getElementById('drTutVid'); if (v && !document.getElementById('drManual')) v.insertAdjacentHTML('afterend', '<button class="dnav" id="drManual" data-act="manualOpen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 0 6.5 24H20"/></svg><span class="t">Manual de uso (PDF)<small>Todo explicado, con imágenes</small></span></button>'); };
  new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(addManual); }).observe(document.body, { childList: true, subtree: true });
  const css = document.createElement('style'); css.id = 'ovApp180';
  css.textContent = '.tv-box.tv-w video{height:auto;width:100%;aspect-ratio:16/9}.tv-cats{flex-wrap:wrap}.tv-desc{margin:6px 0}.tv-ttl{margin:10px 0 2px}.tv-list{display:grid;gap:6px;margin-top:10px}.tv-it{display:flex;gap:10px;align-items:flex-start;text-align:left;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:12px;padding:8px 10px;cursor:pointer}' +
    '.tv-it[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft)}.tv-it small{display:block;color:var(--ink-2)}.tv-n{flex:none;width:24px;height:24px;border-radius:50%;background:var(--accent-soft);color:var(--accent-ink);display:grid;place-items:center;font-weight:700;font-size:13px}';
  document.head.appendChild(css);
})();
