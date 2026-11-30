/* ===== 1.62: «Mis turnos» en el turnero online: la app manda la lista de turnos que vienen (DNI, últimos 4 del celular, día, hora, profesional, práctica y si está confirmado) para que el paciente la consulte con su DNI ===== */
(function () {
  'use strict';
  const A = window.App, CL = A.cloud;
  if (!CL || !CL.api || !A.tnPublish) return;
  const O = () => A.CFG.online || {};
  const real = () => !!(CL.session && CL.conf && CL.conf() && !A.DEMO && !CL.readonly);
  const OK_ST = { pendiente: 1, confirmado: 1, llego: 1, 'en-atencion': 1 };
  /* lista de turnos que vienen, de pacientes que tienen DNI y celular (sin nombres ni datos clínicos) */
  A.tnApptList = () => {
    const out = [], t0 = A.today(), t1 = A.add(t0, 90);
    Object.keys(A.S.days || {}).forEach(d => {
      if (d < t0 || d > t1) return;
      (A.S.days[d] || []).forEach(a => {
        if (!a || a.type === 'block' || !OK_ST[a.status]) return;
        const p = A.PAT(a.pid); if (!p) return; const dni = String(p.dni || '').replace(/\D/g, ''), tel = String(p.phone || '').replace(/\D/g, '');
        if (dni.length < 6 || tel.length < 4) return;
        const pro = A.PRO(a.pro) || {};
        out.push({ dni, tel: tel.slice(-4), date: a.date || d, start: a.start, pro: pro.name || '', what: String(a.what || '').slice(0, 80), st: a.status === 'pendiente' ? 'pendiente' : 'confirmado' });
      });
    });
    return out.slice(0, 1000);
  };
  let last = null, busy = false, t = null;
  A.tnSyncAppts = async force => {
    if (busy || !real() || O().on === false || O().link === false || navigator.onLine === false) return false;
    const list = A.tnApptList(), js = JSON.stringify(list);
    if (!force && js === last) return true;
    busy = true;
    try { await CL.api('/rest/v1/rpc/ov_booking_sync_appts', { method: 'POST', body: { p_list: list } }); last = js; return true; }
    catch (e) { return false; } finally { busy = false; }
  };
  const sv = A.saveNow;
  if (sv) A.saveNow = function () { const r = sv.apply(this, arguments); clearTimeout(t); t = setTimeout(() => { A.tnSyncAppts(); }, 6000); return r; };
  setInterval(() => { A.tnSyncAppts(); }, 10 * 60000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) A.tnSyncAppts(); });
  setTimeout(() => { A.tnSyncAppts(true); }, 9000);
})();
