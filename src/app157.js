/* ===== 1.69: sello de integridad de la historia clínica: cada evolución de un día anterior se sella (huella SHA-256 con fecha); si después alguien la modifica, se marca «modificada» ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc;
  const enc = s => new TextEncoder().encode(s);
  const hex = b => Array.prototype.map.call(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc(s)));
  /* lo que queda sellado de cada nota (no incluye la anulación: anular no altera lo escrito) */
  const core = n => [n.id, n.date, n.who || '', n.auto ? 'a' : 'm', n.text || ''].join('\u001f');
  const sealable = n => n && n.id && n.date && n.date < A.today() && !n.seal;
  /* sella las notas de días anteriores de un paciente (las de hoy se pueden completar hasta que termine el día) */
  A.hcSeal = async pid => {
    if (!window.crypto || !crypto.subtle) return 0; const pd = A.S.pd && A.S.pd[pid]; if (!pd || !pd.notes) return 0; let n = 0;
    for (const x of pd.notes) { if (!sealable(x)) continue; const t = new Date().toISOString(); x.seal = { t, h: await sha(core(x) + '\u001f' + t) }; n++; }
    if (n) A.touchPd(pid); return n;
  };
  /* revisa que ninguna nota sellada haya cambiado: devuelve { total, ok, bad: [ids] } */
  A.hcVerify = async pid => {
    const pd = A.S.pd && A.S.pd[pid], out = { total: 0, ok: 0, bad: [] }; if (!pd || !pd.notes || !window.crypto || !crypto.subtle) return out;
    for (const x of pd.notes) { if (!x.seal) continue; out.total++; const h = await sha(core(x) + '\u001f' + x.seal.t); if (h === x.seal.h) out.ok++; else out.bad.push(x.id); }
    return out;
  };
  let busy = false, lastPid = '', res = null;
  async function paint() {
    const pid = S.fichaPid; if (!pid || busy || !S.pd || !S.pd[pid]) return; busy = true;
    try {
      await A.hcSeal(pid); const v = await A.hcVerify(pid); res = v; lastPid = pid;
      const pd = A.S.pd[pid];
      document.querySelectorAll('#view-ficha .ev-n').forEach(li => {
        const b = li.querySelector('[data-id]'); const n = b && pd.notes.filter(x => x.id === b.getAttribute('data-id'))[0]; if (!n || !n.seal || li.querySelector('.ev-seal')) return;
        const bad = v.bad.indexOf(n.id) >= 0, meta = li.querySelector('.meta'); if (!meta) return;
        meta.insertAdjacentHTML('beforeend', '<span class="ev-seal' + (bad ? ' bad' : '') + '" title="' + (bad ? 'Esta nota cambió después de sellarse el ' : 'Sellada el ') + esc(n.seal.t.slice(0, 16).replace('T', ' ')) + ' · huella ' + esc(n.seal.h.slice(0, 12)) + '">' + (bad ? '⚠ modificada' : '🔒 sellada') + '</span>');
      });
    } catch (e) { /* nada */ } finally { busy = false; }
  }
  const arPrev = A.afterRefresh; A.afterRefresh = function () { const r = arPrev ? arPrev.apply(this, arguments) : undefined; setTimeout(paint, 60); return r; };
  (A.evPainted = A.evPainted || []).push(() => setTimeout(paint, 60));
  A.hcSealState = () => res;
  const css = document.createElement('style'); css.id = 'ovApp157';
  css.textContent = '.ev-seal{font-size:11.5px;color:var(--ink-2);border:1px solid var(--line);border-radius:999px;padding:0 8px;margin-left:6px;white-space:nowrap}.ev-seal.bad{color:var(--red);border-color:var(--red);font-weight:700}';
  document.head.appendChild(css);
})();
