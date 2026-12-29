/* ===== 1.165: una cuenta nueva no trae ninguna agenda armada: los días y horarios los carga cada uno (antes venían lunes a viernes mañana y tarde y se pisaban con los del centro) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, $ = q => document.querySelector(q);
  const FABRICA = JSON.stringify([[540, 780], [900, 1140]]);
  const conTurnos = () => Object.keys(S.days || {}).some(d => (S.days[d] || []).some(a => a && a.type !== 'block'));
  const deFabrica = sc => { const days = Object.keys(sc || {}).filter(k => (sc[k] || []).length); return days.join() === '1,2,3,4,5' && days.every(k => JSON.stringify(sc[k].map(r => [r[0], r[1]])) === FABRICA); };

  /* cuenta recién creada: se saca el horario de relleno. A las cuentas que ya existen no se les toca nada */
  const goPrev = A.acts.setupGo;
  A.acts.setupGo = function (el) {
    const nueva = !A.DEMO && !(S.setup && S.setup.type);
    const r = goPrev.apply(this, arguments);
    try {
      const p = A.PROS[0];
      if (nueva && S.setup && S.setup.type && A.PROS.length === 1 && p && p.blank && (deFabrica(p.sched) || !conHoras(p)) && !conTurnos()) {      /* 1.166.5: ya nace sin horarios */
        p.sched = {}; A.CFG.sinFab = 1;                 /* desde acá, cualquier horario lo cargó la persona */
        if (A.dropDayCache) A.dropDayCache(); (A.saveNow || A.save)(); A.refresh();
      }
    } catch (e) { if (A.logError) A.logError('sinFab', e); }
    return r;
  };

  /* ---------- aviso mientras no haya días y horarios cargados ---------- */
  const conHoras = p => Object.keys((p && p.sched) || {}).some(k => (p.sched[k] || []).length) || ((p && p.extra) || []).some(x => (x.r || []).length);
  const enCentro = () => !!(A.centroLocId && A.centroLocId() && !(A.centroOn && A.centroOn()));
  function falta() {
    if (A.DEMO || !S.setup || !S.setup.type || S.setup.type === 'empresa') return false;
    if (A.memberRaw && A.memberRaw()) return false;                 /* los usuarios del equipo no arman la agenda */
    let L = A.isSolo && A.isSolo() ? [A.PRO((A.myProId && A.myProId()) || A.PROS[0].id)] : (A.ownPros ? A.ownPros(A.PROS) : A.PROS);
    if (!L.length) { if (A.CFG.ctrSoloAdm || (A.centroOn && A.centroOn())) return false; L = A.PROS; }
    return !!L.length && !L.some(conHoras);
  }
  const AVISO = '<div class="ovhrs" role="status"><div><b>Todavía no cargaste tus días y horarios</b><span>La agenda arranca vacía: cargalos para ver tus horas libres y ofrecer turnos.</span></div><button class="btn primary small" data-act="hrsGo">Cargar mis horarios</button></div>';
  A.acts.hrsGo = el => {
    if (A.hideDrawer) A.hideDrawer();
    if (enCentro()) { if (A.acts.misHrs && A.ctrEnCentro && A.ctrEnCentro()) A.acts.misHrs(el); else A.acts.cagHrs(); return; }
    if (A.locMulti && A.locMulti()) { A.acts.locsOpen(el); return; }
    A.acts.cfgOpen({ getAttribute: () => 'pros' });
    const p = A.isSolo && A.isSolo() ? A.PRO((A.myProId && A.myProId()) || A.PROS[0].id) : (A.PROS.length === 1 ? A.PROS[0] : null);
    if (p && S.modal && S.modal.type === 'cfg') { S.modal.sel = p.id; A.renderModal(); }
  };
  function paint() {
    const f = falta();
    ['#view-inicio', '#view-agenda'].forEach(id => {
      const v = $(id); if (!v) return;
      const now = v.querySelector(':scope > .ovhrs');
      if (!f) { if (now) now.remove(); return; }
      if (!now && v.childElementCount) v.insertAdjacentHTML('afterbegin', AVISO);
    });
  }
  const css = document.createElement('style'); css.id = 'ovApp218';
  css.textContent = '.ovhrs{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 12px;padding:12px 14px;border:1px solid var(--accent);border-radius:14px;background:var(--accent-soft);color:var(--ink)}' +
    '.ovhrs>div{flex:1 1 220px;display:flex;flex-direction:column;gap:2px}.ovhrs span{color:var(--ink-2);font-size:.9em}';
  document.body.appendChild(css);
  const arPrev = A.afterRefresh; A.afterRefresh = function () { if (arPrev) arPrev.apply(this, arguments); try { paint(); } catch (e) { /* nada */ } };
  /* el inicio y la agenda también se redibujan solos (cada minuto, al sincronizar): el aviso se repone */
  if (window.MutationObserver) ['#view-inicio', '#view-agenda'].forEach(id => { const v = $(id); if (v) new MutationObserver(() => { try { paint(); } catch (e) { /* nada */ } }).observe(v, { childList: true }); });
})();
