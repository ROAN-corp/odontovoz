/* ===== 1.65: las radiografías y fotos que ya estaban subidas se reducen solas, de a poco y en segundo plano (mismo ajuste que las nuevas), para no saturar la nube; sin botones ni avisos ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S;
  if (!A.imgShrink || !A.media) return;
  const KEEP = /^(consent|hcpapel)$/;
  /* las imágenes nuevas ya salen optimizadas: se marcan para no volver a tocarlas */
  const addPrev = A.imgAdd;
  A.imgAdd = async function () { const it = await addPrev.apply(this, arguments); if (it && typeof it === 'object') it.opt = 1; return it; };

  let busy = false, cancel = false;
  /* recorre las imágenes de un paciente (o de todos) y reduce las que pesan de más; solo reemplaza si el resultado pesa menos */
  A.imgOptimize = async function (opts) {
    opts = opts || {}; if (busy) return null; busy = true; cancel = false;
    const Q = A.IMG_Q || { foto: [1280, 0.72], rx: [1600, 0.74] }, ids = opts.pid ? [opts.pid] : (A.PATS || []).map(p => p.id), st = { total: 0, done: 0, saved: 0, skipped: 0, failed: 0 };
    let jobs = []; ids.forEach(pid => { (A.pd(pid).images || []).forEach(i => { if (i && !i.opt && !KEEP.test(i.kind || '')) jobs.push([pid, i]); }); }); st.total = jobs.length; if (opts.max) { jobs = jobs.slice(0, opts.max); st.total = jobs.length; }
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

  /* segundo plano: cada tanto toma pocas imágenes sin optimizar (primero las del paciente abierto) y las reduce. Solo con la app a la vista, con internet y sin ahorro de datos */
  let idle = false, tickAt = 0;
  A.imgAutoTick = async function (force) {
    if (busy || idle && !force) return null;
    if (!force && (document.hidden || navigator.onLine === false || (A.cloud && A.cloud.readonly) || (navigator.connection && navigator.connection.saveData))) return null;
    const first = S.fichaPid && A.pd(S.fichaPid) ? S.fichaPid : null;
    let st = first ? await A.imgOptimize({ pid: first, max: 2 }) : null;
    if (!st || st.total === 0) st = await A.imgOptimize({ max: 2 });
    if (st && st.total === 0) { idle = true; setTimeout(() => { idle = false; }, 15 * 60000); }
    return st;
  };
  setInterval(() => { A.imgAutoTick(); }, 45000);
  setTimeout(() => { A.imgAutoTick(); }, 25000);
})();
