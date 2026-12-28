/* ===== 1.152: Centro en red · turnero online del centro: el link, quién aparece y por qué, mostrar u ocultar a alguien ===== */
/* 1.163: también se puede ocultar a los cargados en la cuenta del centro y elegir qué prácticas se ofrecen con cada uno (supabase/centro-web.sql) */
(function () {
  'use strict';
  const A = window.App; if (!A || !A.acts || !A.cloud || !A.cloud.api) return;
  const S = A.S, CL = A.cloud;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cen = () => { const i = A.centroInfo && A.centroInfo(); return (i && i.center) || null; };
  const url = () => 'https://odontovoz.com.ar/centro.html?c=' + encodeURIComponent((cen() || {}).code || '');
  let st = null, at = 0, busy = false, err = '', pending = 0, chain = Promise.resolve();   /* guardados en fila */
  const repaint = () => { if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan(); };
  async function load() {
    if (busy || pending || !cen()) return; busy = true;
    try { const r = await CL.api('/rest/v1/rpc/ov_center_book_status', { method: 'POST', body: {} }); if (!pending) st = (r && r.ok) ? (r.items || []) : []; err = ''; }
    catch (e) { st = []; err = e && e.status === 404 ? 'Falta correr el SQL nuevo (centro-turnero) para ver quién aparece.' : 'No hay conexión: probá de nuevo.'; }
    at = Date.now(); busy = false; if (!pending) repaint();
  }
  const hidden = (x, k) => (x.hide || []).indexOf(k) >= 0;
  const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  /* «lunes a viernes · de 08:00 a 20:00», sacado de sus horarios libres (sirve para ver de dónde salen) */
  const hours = x => {
    const d = (x.dows || []).map(Number).sort((a, b) => a - b); if (!d.length || x.t0 == null) return '';
    const seguidos = d.length > 2 && d[d.length - 1] - d[0] === d.length - 1;
    const t = seguidos ? DIAS[d[0] - 1] + ' a ' + DIAS[d[d.length - 1] - 1] : d.map(n => DIAS[n - 1]).join(', ');
    return t.charAt(0).toUpperCase() + t.slice(1) + ' · de ' + hhmm(x.t0) + ' a ' + hhmm(x.t1);
  };
  const why = x => {
    if (x.web === false) return 'Oculto: no aparece en el turnero.';
    if (x.types && x.types.length && x.types.every(t => hidden(x, t.k))) return '✗ No aparece: le destildaste todas las prácticas.';
    if (x.st === 'ok') return '✓ Aparece · ' + x.n + (x.n === 1 ? ' horario libre' : ' horarios libres');
    if (x.st === 'licencia') return '✗ No aparece: su cuenta de OdontoVoz no está activa.';
    if (x.st === 'apagado') return '✗ No aparece: en su app tiene que entrar a «Turnero online» y dejar tildado «Recibir pedidos online».';
    return x.m ? '✗ Sin horarios: en su app tiene que cargar sus horarios en el consultorio del centro (Agenda › Horarios) y abrirla con internet.' : '✗ Sin horarios libres: cargalos en Ajustes › Profesionales.';
  };
  const linkRow = () => '<div class="tl-u"><input readonly value="' + esc(url()) + '" aria-label="Link del turnero del centro" onclick="this.select()"><button class="btn small primary" data-act="ctrTurCopy">Copiar</button><button class="btn small" data-act="ctrTurWa">WhatsApp</button><a class="btn small" style="text-decoration:none" href="' + esc(url()) + '" target="_blank" rel="noopener">Abrir</a></div>';
  A.ctrTurneroHTML = () => {
    if (!cen()) return '<p class="small-note">Solo la administración del centro puede ver esto.</p>';
    if (!busy && (st === null || Date.now() - at > 30000)) setTimeout(load, 0);
    const full = (st || []).some(x => x.key);                         /* sin el SQL nuevo se ve como antes */
    const rows = (st || []).map(x => {
      const who = x.key || x.m, hs = hours(x), casa = x.key && !x.m;
      const web = who ? '<label class="chk"><input type="checkbox" data-chg="ctrWeb"' + (x.m ? ' data-m="' + esc(x.m) + '"' : '') + (x.key ? ' data-key="' + esc(x.key) + '"' : '') + (x.web !== false ? ' checked' : '') + '> Mostrar en el turnero</label>' : '';
      const mots = x.key && (x.types || []).length ? '<div class="tw-p' + (x.web === false ? ' tw-hid' : '') + '" role="group" aria-label="Prácticas de ' + esc(x.name || '') + '"><span>Qué prácticas hace</span>' +
        x.types.map(t => '<label class="chk"><input type="checkbox" data-chg="ctrMot" data-key="' + esc(x.key) + '" data-k="' + esc(t.k) + '"' + (hidden(x, t.k) ? '' : ' checked') + '> ' + esc(t.label || t.k) + '</label>').join('') + '</div>' : '';
      return '<li class="sl-row"><div class="sl-who"><b>' + esc(x.name || 'Odontólogo') + '</b><span>' + esc(why(x)) + '</span>' + (hs && x.web !== false ? '<span>' + esc(hs) + '</span>' : '') + (casa ? '<span>Cargado en la cuenta del centro</span>' : '') + '</div><div class="sl-b">' + web + '</div>' + mots + '</li>';
    }).join('');
    return '<h3 class="sl-h">Turnero online del centro</h3><p class="small-note">Este es el link para tus pacientes: muestra a todos los que atienden en el centro. El tótem usa el mismo en «Quiero sacar un turno».</p>' + linkRow() +
      (err ? '<p class="m-msg">' + esc(err) + '</p>' : '') +
      (full ? '<p class="small-note">Elegí quién aparece y qué prácticas hace cada uno: lo que destildes no se ofrece en este turnero.</p>' : st && st.length ? '<p class="m-msg">Para elegir las prácticas de cada uno falta correr el SQL nuevo (centro-web).</p>' : '') +
      (st === null ? '<p class="small-note">Buscando…</p>' : rows ? '<ul class="sl-ul">' + rows + '</ul>' : err ? '' : '<p class="small-note">Todavía no hay odontólogos vinculados.</p>') +
      '<p class="small-note">Los horarios libres los publica solo la app de cada odontólogo. Lo que dura cada turno, y las prácticas que figuran en esta lista, los define cada uno en su «Turnero online».</p>' +
      '<div class="row-btns"><button class="btn small" data-act="ctrTurLoad">Actualizar</button></div>';
  };
  A.acts.ctrTurLoad = () => { st = null; load(); repaint(); };
  A.acts.ctrTurCopy = () => { const u = url(); try { navigator.clipboard.writeText(u).then(() => A.toast('Link copiado.'), () => A.toast('Copialo a mano: ' + u)); } catch (e) { A.toast('Copialo a mano: ' + u); } };
  A.acts.ctrTurWa = () => window.open('https://wa.me/?text=' + encodeURIComponent('Hola! Podés sacar tu turno en ' + ((cen() || {}).name || A.CLINIC || 'el centro') + ' desde este link: ' + url()), '_blank', 'noopener');
  /* se ve al instante y se guarda en orden; al terminar el último se vuelve a preguntar al servidor */
  function save(fn, body, msg) {
    pending++;
    chain = chain.then(async () => {
      try { const ok = await CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body }); if (ok === false) throw new Error('no'); if (msg) A.toast(msg); }
      catch (e) { A.toast('No se pudo guardar. Revisá la conexión.'); }
    }).then(() => { if (--pending === 0) load(); });
  }
  const find = key => (st || []).filter(x => x.key === key)[0];
  A.chg.ctrWeb = el => {
    const on = !!el.checked, key = el.getAttribute('data-key'), msg = on ? 'Ahora aparece en el turnero.' : 'Ya no aparece en el turnero.';
    const x = key ? find(key) : (st || []).filter(y => y.m === el.getAttribute('data-m'))[0]; if (x) x.web = on;
    if (key) save('ov_center_book_cfg', { p_key: key, p_show: on }, msg);
    else save('ov_center_book_set', { p_member: el.getAttribute('data-m'), p_on: on }, msg);
    repaint();
  };
  A.chg.ctrMot = el => {
    const x = find(el.getAttribute('data-key')); if (!x) return;
    const k = el.getAttribute('data-k'), hide = (x.hide || []).filter(h => h !== k); if (!el.checked) hide.push(k); x.hide = hide;
    save('ov_center_book_cfg', { p_key: x.key, p_hide: hide }, el.checked ? 'Se vuelve a ofrecer.' : 'Ya no se ofrece en el turnero del centro.');
    repaint();
  };
  const css = document.createElement('style'); css.id = 'ovApp207';
  css.textContent = '.tw-p{flex-basis:100%;display:flex;flex-wrap:wrap;gap:4px 14px;border-top:1px solid var(--line);padding-top:8px}.tw-p>span{flex-basis:100%;font-size:12.5px;font-weight:600;color:var(--ink-2)}' +
    '.tw-p .chk{font-size:13.5px;margin:0;min-height:32px;align-items:center}.tw-p.tw-hid{opacity:.55}';
  document.body.appendChild(css);
  /* en «Turnero online» de una cuenta que es centro: primero el link del centro, que es el que hay que repartir */
  function box() {
    const h = document.getElementById('tnHost'); if (!h || !document.body.classList.contains('tn-on')) return;
    const old = h.querySelector('#tnCentro'); if (!cen()) { if (old) old.remove(); return; }
    if (old) return;
    h.insertAdjacentHTML('afterbegin', '<div class="tn-link" id="tnCentro"><b>Sos un centro: a tus pacientes mandales este link</b>' + linkRow() + '<p class="hint" style="margin:4px 0 0">Muestra a todos los odontólogos del centro. El link de abajo es solo el de tu consultorio.</p><label class="chk"><input type="checkbox" data-chg="tnRed"' + (A.CFG.tnRed ? ' checked' : '') + '> Que el link de abajo también lleve al turnero de todo el centro</label><div class="row-btns"><button class="btn small primary" data-act="ctrTurVer">Ver quién aparece</button></div></div>');
  }
  A.chg.tnRed = el => { A.CFG.tnRed = !!el.checked; (A.saveNow || A.save)(); try { if (A.tnPublish) A.tnPublish(true); } catch (e) { /* nada */ } A.toast(el.checked ? 'Tu link ahora muestra a todo el centro.' : 'Tu link ahora muestra solo tu consultorio.'); };
  A.acts.ctrTurVer = () => { if (A.acts.tnClose) A.acts.tnClose(); st = null; if (A.cagGo) A.cagGo('turnero'); };
  /* esa pantalla se redibuja sola: se repone el recuadro */
  let seen = null;
  function watch() { const h = document.getElementById('tnHost'); if (h && h !== seen) { seen = h; new MutationObserver(box).observe(h, { childList: true }); } box(); }
  const prevTn = A.acts.tnOpen;
  if (prevTn) A.acts.tnOpen = function () { const r = prevTn.apply(this, arguments); setTimeout(watch, 0); setTimeout(watch, 600); return r; };
})();
