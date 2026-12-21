/* ===== 1.110: Centro en red · todos los pacientes del centro llegan de entrada a cada odontólogo vinculado (se saca de la lista el que no se atiende) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, CL = A.cloud, $ = q => document.querySelector(q);
  if (!CL || !CL.api || !A.centroActive) return;
  const real = () => !!(CL.session && CL.conf && CL.conf() && !A.DEMO && !CL.readonly);
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  const digits = s => String(s || '').replace(/\D/g, '');
  /* odontólogo vinculado, aunque además administre ese centro (1.140.1). La cuenta dueña no tiene vínculo; si administra un centro y está vinculado a otro, no (el servidor le daría los del suyo) */
  const otroCentro = lk => { const c = A.centroInfo && A.centroInfo() && A.centroInfo().center; return !!(c && c.code && lk.code && c.code !== lk.code); };
  const linked = () => { const lk = real() && A.centroLink && A.centroLink(); return !!(lk && A.centroActive() && !otroCentro(lk)); };
  const hide = () => ((A.CFG = A.CFG || {}).ctrHide = A.CFG.ctrHide || {});
  /* un paciente de la lista automática que recibe un asiento pasa a ser del centro (para publicar su historia) */
  const tp = A.touchPd; A.touchPd = function (pid) { try { const p = A.PAT && A.PAT(pid); if (p && p.ctrAuto) { const pd = A.pd(pid); if (!pd.ctr) pd.ctr = 1; } } catch (e) { /* nada */ } return tp.apply(this, arguments); };
  let busy = false;
  A.ctrSyncAll = async function (manual) {
    if (busy || !linked() || navigator.onLine === false) return 0; busy = true; let added = 0;
    try {
      const have = {}; A.PATS.forEach(p => { const d = digits(p.dni); if (d) have[d] = 1; });
      const hd = hide(), fresh = []; let after = '';
      for (let g = 0; g < 40; g++) {
        const L = (await api('ov_cpat_list', { p_after: after, p_limit: 500 })) || []; if (!L.length) break;
        L.forEach(r => { const d = digits(r.dni); after = String(r.dni) > after ? String(r.dni) : after; if (!d || have[d] || hd[d]) return; have[d] = 1; fresh.push(r); });
        if (L.length < 500) break;
      }
      if (fresh.length) {
        const pro = (A.myProId && A.myProId()) || undefined, at = new Date().toISOString();
        fresh.forEach(r => {
          const n = (S.newPats = S.newPats || []).length + 1;
          const p = A.derive({ id: 'x' + n + '-' + A.devTag(), first: r.first || 'Paciente', last: r.last || '', age: r.age || 30, cov: r.cov || 'Particular', dni: digits(r.dni), phone: r.phone || '', email: r.email || '', seed: [], debt: 0, conds: [], pro: pro || 'pr1', custom: true, ctrAuto: at });
          S.newPats.push(p); A.PATS.push(p); if (A.PIDX) A.PIDX[p.id] = p; added++;
        });
        A.save();
        if (manual || added) A.toast('Se sumaron ' + added + ' paciente' + (added === 1 ? '' : 's') + ' del centro a tu lista.');
        if (A.refresh) A.refresh();
      }
    } catch (e) { /* se reintenta */ } finally { busy = false; }
    return added;
  };
  A.acts.ctrSyncAll = async () => { const n = await A.ctrSyncAll(true); if (!n) A.toast('Ya tenés todos los pacientes del centro.'); };
  /* sacar de mi lista: si no tiene nada propio se quita y no vuelve; si tiene historia o turnos propios no se puede quitar */
  A.acts.ctrHideMe = el => {
    const pid = el.getAttribute('data-pid'), p = A.PAT(pid); if (!p || !p.ctrAuto) return;
    const pd = (S.pd && S.pd[pid]) || {}, own = (pd.notes || []).length || Object.keys(S.days || {}).some(d => (S.days[d] || []).some(a => a && a.pid === pid));
    if (own) { A.toast('Tiene historia o turnos tuyos: no se puede sacar de la lista.'); return; }
    if (!window.confirm('¿Sacar a ' + p.name + ' de tu lista? Sigue siendo paciente del centro; no te va a volver a aparecer. Podés traerlo de nuevo buscándolo.')) return;
    hide()[digits(p.dni)] = 1;
    const i = A.PATS.indexOf(p); if (i >= 0) A.PATS.splice(i, 1); if (A.PIDX) delete A.PIDX[pid]; S.newPats = (S.newPats || []).filter(x => x.id !== pid); if (S.pd) delete S.pd[pid];
    A.save(); A.toast('Listo, lo sacaste de tu lista.'); S.tab = 'pacientes'; if (A.refresh) A.refresh();
  };
  setTimeout(() => A.ctrSyncAll(false), 15000); setInterval(() => { if (!document.hidden) A.ctrSyncAll(false); }, 30 * 60000);
  A.ctrExtra.push(() => linked() ? '<div class="cag-sec"><h3 class="sl-h">Pacientes del centro en tu lista</h3><p class="small-note">Todos los pacientes del centro te llegan solos a tu lista de pacientes. Si hay alguno nuevo y todavía no lo ves, tocá el botón. Para sacar a uno que no vas a atender, abrí su ficha y tocá «Sacarlo de mi lista».</p><div class="row-btns"><button class="btn primary" data-act="ctrSyncAll">Traer los pacientes del centro ahora</button></div></div>' : '');
})();
