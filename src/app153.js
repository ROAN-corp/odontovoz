/* ===== 1.66: anuncios de ROAN a quienes tienen la app abierta: una ventanita chica («a las 13 hs vamos a actualizar la app…») ===== */
(function () {
  'use strict';
  const A = window.App, CL = A.cloud, esc = A.esc;
  const KEY = 'odontovoz.annSeen';
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* nada */ } } };
  const seen = () => { try { return JSON.parse(ls.get(KEY, '[]')) || []; } catch (e) { return []; } };
  const conf = () => { try { return CL && CL.conf && CL.conf(); } catch (e) { return null; } };
  const hhmm = iso => { const d = new Date(iso); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  function show(a) {
    const old = document.getElementById('ovAnn'); if (old) { if (old.getAttribute('data-id') === a.id) return; old.remove(); }
    const el = document.createElement('div'); el.id = 'ovAnn'; el.setAttribute('data-id', a.id); el.setAttribute('role', 'status'); el.className = 'ann' + (a.level === 'importante' ? ' imp' : '');
    el.innerHTML = '<div class="ann-h"><b>' + (a.level === 'importante' ? '⚠ Aviso importante' : '📣 Aviso de OdontoVoz') + '</b><small>' + esc(hhmm(a.at)) + '</small></div><p>' + esc(a.text) + '</p><button class="btn small primary" data-act="annOk">Entendido</button>';
    document.body.appendChild(el);
  }
  A.acts.annOk = () => { const el = document.getElementById('ovAnn'); if (!el) return; const l = seen(); l.push(el.getAttribute('data-id')); ls.set(KEY, JSON.stringify(l.slice(-30))); el.remove(); };
  /* trae los anuncios vigentes (sin datos de nadie; sirve aunque no haya sesión) */
  A.annCheck = async () => {
    const c = conf(); if (!c || navigator.onLine === false) return null;
    try {
      const r = await fetch(c.url + '/rest/v1/rpc/ov_announce_get', { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: '{}' }); if (!r.ok) return null;
      const L = await r.json(); if (!Array.isArray(L)) return null; const s = seen(), n = L.filter(x => x && s.indexOf(x.id) < 0);
      /* los importantes primero; se muestra de a uno */
      n.sort((a, b) => (b.level === 'importante') - (a.level === 'importante')); if (n.length) show(n[0]); else { const old = document.getElementById('ovAnn'); if (old && !L.some(x => x.id === old.getAttribute('data-id'))) old.remove(); }
      return L;
    } catch (e) { return null; }
  };
  const tick = () => { if (!document.hidden) A.annCheck(); };
  setInterval(tick, 3 * 60000); setTimeout(tick, 7000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) A.annCheck(); });
  const css = document.createElement('style'); css.id = 'ovApp153';
  css.textContent = '.ann{position:fixed;right:14px;bottom:14px;z-index:9000;max-width:min(340px,calc(100vw - 28px));background:var(--surface);color:var(--ink);border:1px solid var(--line);border-left:5px solid var(--accent);border-radius:14px;padding:10px 12px;box-shadow:0 10px 30px -12px rgba(0,0,0,.45)}.ann.imp{border-left-color:var(--warn)}.ann-h{display:flex;justify-content:space-between;gap:8px;align-items:baseline;font-size:.82rem}.ann-h small{color:var(--ink-2)}.ann p{margin:4px 0 8px;font-size:.92rem;line-height:1.35;white-space:pre-line}@media (max-width:560px){.ann{left:10px;right:10px;bottom:74px;max-width:none}}';
  document.head.appendChild(css);
})();
