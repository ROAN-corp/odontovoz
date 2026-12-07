/* ===== 1.91: SalaVoz · el tótem reconoce al paciente por su documento: la app sube una lista mínima (documento, nombre, apellido y obra social) cuando SalaVoz y el turnero online están encendidos ===== */
(function () {
  'use strict';
  const A = window.App, CL = A.cloud;
  if (!CL || !CL.api || !A.salaSync || !A.salaOn) return;
  const api = (path, o) => CL.api(path, o);
  const digits = s => String(s || '').replace(/\D/g, '');
  const KEY = 'odontovoz.salaPats';
  let busy = false;
  const list = () => (A.PATS || []).map(p => {
    const nm = String(p.name || '').trim(), first = String(p.first || nm.split(/\s+/)[0] || '').trim(), last = String(p.last || nm.split(/\s+/).slice(1).join(' ') || '').trim();
    return { dni: digits(p.dni), first: first.slice(0, 40), last: last.slice(0, 40), cov: String(p.cov || '').slice(0, 40) };
  }).filter(x => x.dni.length >= 6 && x.dni.length <= 9 && x.first);
  const hash = L => { let h = 5381; const s = L.map(x => x.dni + '|' + x.first + '|' + x.last + '|' + x.cov).join('\n'); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return L.length + ':' + h; };
  const bkOn = () => { const o = A.CFG && A.CFG.online; return !!(o && o.slug && o.on !== false && o.link !== false); };
  async function push() {
    if (busy || !bkOn() || !A.salaOn() || navigator.onLine === false) return;
    const L = list(), h = hash(L); let last = ''; try { last = localStorage.getItem(KEY) || ''; } catch (e) { /* nada */ }
    if (last === h) return;
    busy = true;
    try {
      for (let i = 0; i < Math.max(1, L.length); i += 300) {
        const r = await api('/rest/v1/rpc/ov_sala_pats_sync', { method: 'POST', body: { p_list: L.slice(i, i + 300), p_reset: i === 0 } });
        if (r && r.off) return;
      }
      try { localStorage.setItem(KEY, h); } catch (e) { /* nada */ }
    } catch (e) { /* si todavía no está el SQL en la base, no pasa nada: el tótem pide los datos a mano */ }
    finally { busy = false; }
  }
  const prev = A.salaSync;
  A.salaSync = async function () { const r = await prev.apply(this, arguments); try { setTimeout(push, 1500); } catch (e) { /* nada */ } return r; };
})();
