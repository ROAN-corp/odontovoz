/* ===== 1.100.5: Anamnesis «Sin particularidades (S/P)»: se aclara que la anamnesis se hizo aunque el paciente no tenga ningún antecedente ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, $ = q => document.querySelector(q);
  const grid = el => (el.closest && el.closest('.check-grid')) || document;
  const hcPrev = A.chg.hcCond;
  /* al tildar S/P se destildan los antecedentes; al tildar un antecedente se destilda S/P */
  A.chg.hcNone = el => {
    const pid = S.fichaPid; if (!pid) return; const hc = A.pd(pid).hc;
    hc.none = !!el.checked;
    if (hc.none) { Object.keys(hc.conds || {}).forEach(k => { hc.conds[k] = false; }); grid(el).querySelectorAll('input[data-k]').forEach(i => { i.checked = false; }); }
    A.touchPd(pid); const s = $('#savedH'); if (s) s.textContent = 'Guardado ✓'; hcPrev({ getAttribute: () => '__none', checked: false });
  };
  A.chg.hcCond = function (el) {
    if (el.checked && S.fichaPid) { const hc = A.pd(S.fichaPid).hc; if (hc.none) { hc.none = false; const sp = grid(el).querySelector('.anam-sp input'); if (sp) sp.checked = false; } }
    return hcPrev.apply(this, arguments);
  };
  /* ficha de paciente nuevo: misma lógica */
  document.addEventListener('change', e => {
    const t = e.target; if (!t || !t.classList) return;
    if (t.classList.contains('np-none') && t.checked) grid(t).querySelectorAll('.np-cond').forEach(i => { i.checked = false; });
    else if (t.classList.contains('np-cond') && t.checked) { const sp = grid(t).querySelector('.np-none'); if (sp) sp.checked = false; }
  });
  /* «Guardar anamnesis» sin nada marcado: queda asentado como S/P y no en blanco */
  const ssPrev = A.acts.secSave;
  if (ssPrev) A.acts.secSave = async function (el) {
    const pid = S.fichaPid, isAnam = /anam/.test((el && el.getAttribute && el.getAttribute('data-sec')) || '');
    const r = await ssPrev.apply(this, arguments);
    try {
      if (pid && isAnam) {
        const hc = A.pd(pid).hc || {}, any = Object.keys(hc.conds || {}).some(k => hc.conds[k]) || hc.meds || hc.ant || hc.alertExtra || (A.anamNotes && A.anamNotes(hc).length);
        const want = !any; if (!!hc.none !== want) { hc.none = want; A.touchPd(pid); A.refresh(); }
      }
    } catch (x) { /* nada */ }
    return r;
  };
  document.head.insertAdjacentHTML('beforeend', '<style id="ovApp184">.anam-grid .anam-sp{grid-column:1/-1;display:flex;gap:8px;align-items:center;padding:8px 10px;border:1px dashed var(--accent);border-radius:12px;background:var(--accent-soft);color:var(--ink);margin-bottom:6px}.anam-grid .anam-sp:has(input:checked){border-style:solid;font-weight:600}</style>');
})();
