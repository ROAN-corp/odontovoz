/* ===== 1.65: «Optimizar imágenes guardadas»: reduce el peso de las radiografías y fotos que ya estaban subidas (mismo ajuste que las nuevas) para liberar espacio en la nube ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, esc = A.esc, $ = q => document.querySelector(q);
  if (!A.imgShrink || !A.media || !A.render || !A.render.imgTab) return;
  const KEEP = /^(consent|hcpapel)$/;
  const mb = n => (n / 1048576).toFixed(n >= 10485760 ? 0 : 1).replace('.', ',') + ' MB';
  /* las imágenes nuevas ya salen optimizadas: se marcan para no volver a tocarlas */
  const addPrev = A.imgAdd;
  A.imgAdd = async function () { const it = await addPrev.apply(this, arguments); if (it && typeof it === 'object') it.opt = 1; return it; };

  let busy = false, cancel = false;
  /* recorre las imágenes de un paciente (o de todos) y reduce las que pesan de más; solo reemplaza si el resultado pesa menos */
  A.imgOptimize = async function (opts) {
    opts = opts || {}; if (busy) return null; busy = true; cancel = false;
    const Q = A.IMG_Q || { foto: [1280, 0.72], rx: [1600, 0.74] }, ids = opts.pid ? [opts.pid] : (A.PATS || []).map(p => p.id), st = { total: 0, done: 0, saved: 0, skipped: 0, failed: 0 };
    const jobs = []; ids.forEach(pid => { (A.pd(pid).images || []).forEach(i => { if (i && !i.opt && !KEEP.test(i.kind || '')) jobs.push([pid, i]); }); }); st.total = jobs.length;
    try {
      for (const [pid, i] of jobs) {
        if (cancel) break;
        try {
          const data = await A.media.get(i.id);
          if (!data || typeof data !== 'string' || !/^data:image\//.test(data)) { st.skipped++; i.opt = 1; continue; }
          const rx = /^rx/.test(i.kind || '') || i.kind === 'estudio', cfg = rx ? Q.rx : Q.foto, small = await A.imgShrink(data, cfg[0], cfg[1]);
          if (small.length < data.length * 0.85) { await A.media.put(i.id, small); st.saved += (data.length - small.length) * 0.75; st.done++; } else st.skipped++;
          i.opt = 1; A.touchPd(pid);
        } catch (e) { st.failed++; }
        if (opts.onProgress) opts.onProgress(st);
        await new Promise(r => setTimeout(r, 0));
      }
    } finally { busy = false; }
    if (opts.onProgress) opts.onProgress(st, true); return st;
  };

  /* tarjeta en la pestaña Imágenes */
  const tabPrev = A.render.imgTab;
  A.render.imgTab = function (pid) {
    const h = tabPrev.apply(this, arguments); if (typeof h !== 'string') return h;
    return h + '<section class="card io-card"><h3 style="margin:0">Espacio de las imágenes</h3><p class="hint" style="margin:4px 0 8px">Las radiografías y fotos nuevas ya se guardan más livianas. Con este botón se reducen también las que ya estaban subidas: se ven igual de bien y ocupan menos en tu cuenta.</p><button class="btn" data-act="imgOptOpen">Optimizar imágenes guardadas</button></section>';
  };
  A.acts.imgOptOpen = () => { S.modal = { type: 'imgOpt', pid: S.fichaPid, state: 'ask' }; A.renderModal(); };
  MF.imgOpt = m => {
    const L = m.pid ? ((A.pd(m.pid).images || []).filter(i => !i.opt && !KEEP.test(i.kind || '')).length) : 0;
    const body = m.state === 'run' ? '<p id="ioStat" class="m-lead">Optimizando…</p><div class="io-bar"><i id="ioBar" style="width:0%"></i></div><p class="hint">Dejá esta ventana abierta hasta que termine. Si la cerrás, se detiene y lo ya hecho queda guardado.</p>'
      : m.state === 'end' ? '<p class="m-lead">' + esc(m.msg || '') + '</p>'
      : '<p class="m-lead">Se reduce el peso de las radiografías y fotos ya subidas (hasta 1280 px las fotos y 1600 px las radiografías), igual que las nuevas. Los consentimientos y las historias de papel no se tocan.</p><p class="hint">Esto no se puede deshacer, pero la lectura de las imágenes se mantiene. Este paciente tiene <b>' + L + '</b> imagen' + (L === 1 ? '' : 'es') + ' para optimizar.</p>';
    const foot = m.state === 'run' ? '<button class="btn" data-act="imgOptStop">Detener</button>' : m.state === 'end' ? '<button class="btn primary" data-act="closeModal">Listo</button>'
      : '<button class="btn" data-act="closeModal">Cancelar</button><button class="btn" data-act="imgOptGo" data-s="all">Todos los pacientes</button><button class="btn primary" data-act="imgOptGo" data-s="one">Solo este paciente</button>';
    return A.modalShell('Optimizar imágenes', body, foot);
  };
  A.acts.imgOptStop = () => { cancel = true; };
  A.acts.imgOptGo = async el => {
    const all = el.getAttribute('data-s') === 'all', pid = S.modal && S.modal.pid; S.modal = { type: 'imgOpt', pid, state: 'run' }; A.renderModal();
    const st = await A.imgOptimize({ pid: all ? null : pid, onProgress: (s, fin) => { const t = $('#ioStat'), b = $('#ioBar'); if (t) t.textContent = 'Optimizando… ' + (s.done + s.skipped + s.failed) + ' de ' + s.total + ' · liberaste ' + mb(s.saved); if (b) b.style.width = (s.total ? Math.round(100 * (s.done + s.skipped + s.failed) / s.total) : 100) + '%'; } });
    if (!st) { A.toast('Ya hay una optimización en curso.'); return; }
    const msg = st.total === 0 ? 'No hay imágenes para optimizar: todas ya están livianas.' : (cancel ? 'Detenido. ' : 'Listo. ') + 'Se optimizaron ' + st.done + ' imagen' + (st.done === 1 ? '' : 'es') + ' y se liberaron ' + mb(st.saved) + '.' + (st.skipped ? ' ' + st.skipped + ' ya estaban livianas.' : '') + (st.failed ? ' ' + st.failed + ' no se pudieron procesar (quedan como estaban).' : '');
    if (S.modal && S.modal.type === 'imgOpt') { S.modal = { type: 'imgOpt', pid, state: 'end', msg }; A.renderModal(); } else A.toast(msg);
    A.refresh();
  };
  const css = document.createElement('style'); css.id = 'ovApp150';
  css.textContent = '.io-bar{height:10px;border-radius:99px;background:var(--surface-2);overflow:hidden;margin:6px 0}.io-bar i{display:block;height:100%;background:var(--accent);transition:width .2s}.io-card{margin-top:12px}';
  document.head.appendChild(css);
})();
