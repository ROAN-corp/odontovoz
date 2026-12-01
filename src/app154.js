/* ===== 1.67: motivos del turno nuevo: se suman «Prótesis», «Ortodoncia» y «Otro motivo» (con un campo para escribirlo) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, $ = q => document.querySelector(q);
  if (!A.TYPES || !A.wrapNewAppt) return;
  const OTRO = 'Otro motivo (escribir)';
  /* se agregan a la lista de motivos (el turnero online solo ofrece los que la persona tilde) */
  if (!A.TYPES.protesis) A.TYPES.protesis = ['Prótesis', 45];
  if (!A.TYPES.ortodoncia_i) A.TYPES.ortodoncia_i = ['Ortodoncia', 45];
  if (!A.TYPES.otro_ag) A.TYPES.otro_ag = [OTRO, 30];
  const wp = A.wrapNewAppt;
  A.wrapNewAppt = (m, h) => {
    h = wp ? wp(m, h) : h; const sel = (m.f && m.f.what) === OTRO;
    return h.replace('<div class="field"><label for="naMot">', '<div class="field" id="naWOw"' + (sel ? '' : ' hidden') + '><label for="naWO">Escribí el motivo</label><input id="naWO" maxlength="60" placeholder="Ej.: prueba de prótesis, retiro de puntos" value="' + esc((m.f && m.f.whatOther) || '') + '"></div><div class="field"><label for="naMot">');
  };
  const show = () => { const s = $('#naWhat'), w = $('#naWOw'); if (!s || !w) return; const on = s.value === OTRO; w.hidden = !on; if (on) { const i = $('#naWO'); if (i && document.activeElement === s) setTimeout(() => i.focus(), 0); } };
  document.addEventListener('change', e => { if (e.target && e.target.id === 'naWhat') show(); });
  document.addEventListener('input', e => { if (e.target && e.target.id === 'naWO' && S.modal && S.modal.f) S.modal.f.whatOther = e.target.value; });
  const maPrev = A.modalAfter.newAppt; A.modalAfter.newAppt = m => { if (maPrev) maPrev(m); show(); };
  const saveP = A.acts.naSave;
  A.acts.naSave = function (el, ev) {
    const s = $('#naWhat'); let opt = null;
    if (s && s.value === OTRO) { const t = (($('#naWO') || {}).value || '').trim(); opt = s.options[s.selectedIndex]; opt.value = opt.text = t || 'Otro'; }
    try { return saveP.call(this, el, ev); } finally { if (opt && S.modal && S.modal.type === 'newAppt') { opt.value = opt.text = OTRO; } }
  };
})();
