/* ===== 1.152: Centro en red · turnero online del centro: el link, quién aparece y por qué, mostrar u ocultar a alguien ===== */
(function () {
  'use strict';
  const A = window.App; if (!A || !A.acts || !A.cloud || !A.cloud.api) return;
  const S = A.S, CL = A.cloud;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cen = () => { const i = A.centroInfo && A.centroInfo(); return (i && i.center) || null; };
  const url = () => 'https://odontovoz.com.ar/centro.html?c=' + encodeURIComponent((cen() || {}).code || '');
  let st = null, at = 0, busy = false, err = '';
  const repaint = () => { if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan(); };
  async function load() {
    if (busy || !cen()) return; busy = true;
    try { const r = await CL.api('/rest/v1/rpc/ov_center_book_status', { method: 'POST', body: {} }); st = (r && r.ok) ? (r.items || []) : []; err = ''; }
    catch (e) { st = []; err = e && e.status === 404 ? 'Falta correr el SQL nuevo (centro-turnero) para ver quién aparece.' : 'No hay conexión: probá de nuevo.'; }
    at = Date.now(); busy = false; repaint();
  }
  const why = x => {
    if (x.web === false) return 'Oculto: no aparece en el turnero.';
    if (x.st === 'ok') return '✓ Aparece · ' + x.n + (x.n === 1 ? ' horario libre' : ' horarios libres');
    if (x.st === 'licencia') return '✗ No aparece: su cuenta de OdontoVoz no está activa.';
    if (x.st === 'apagado') return '✗ No aparece: en su app tiene que entrar a «Turnero online» y dejar tildado «Recibir pedidos online».';
    return x.m ? '✗ Sin horarios: en su app tiene que cargar sus horarios en el consultorio del centro (Agenda › Horarios) y abrirla con internet.' : '✗ Sin horarios libres: cargalos en Ajustes › Profesionales.';
  };
  const linkRow = () => '<div class="tl-u"><input readonly value="' + esc(url()) + '" aria-label="Link del turnero del centro" onclick="this.select()"><button class="btn small primary" data-act="ctrTurCopy">Copiar</button><button class="btn small" data-act="ctrTurWa">WhatsApp</button><a class="btn small" style="text-decoration:none" href="' + esc(url()) + '" target="_blank" rel="noopener">Abrir</a></div>';
  A.ctrTurneroHTML = () => {
    if (!cen()) return '<p class="small-note">Solo la administración del centro puede ver esto.</p>';
    if (!busy && (st === null || Date.now() - at > 30000)) setTimeout(load, 0);
    const rows = (st || []).map(x => '<li class="sl-row"><div class="sl-who"><b>' + esc(x.name || 'Odontólogo') + '</b><span>' + esc(why(x)) + '</span></div><div class="sl-b">' +
      (x.m ? '<label class="chk"><input type="checkbox" data-chg="ctrWeb" data-m="' + esc(x.m) + '"' + (x.web !== false ? ' checked' : '') + '> Mostrar en el turnero</label>' : '') + '</div></li>').join('');
    return '<h3 class="sl-h">Turnero online del centro</h3><p class="small-note">Este es el link para tus pacientes: muestra a todos los que atienden en el centro. El tótem usa el mismo en «Quiero sacar un turno».</p>' + linkRow() +
      (err ? '<p class="m-msg">' + esc(err) + '</p>' : '') +
      (st === null ? '<p class="small-note">Buscando…</p>' : rows ? '<ul class="sl-ul">' + rows + '</ul>' : err ? '' : '<p class="small-note">Todavía no hay odontólogos vinculados.</p>') +
      '<p class="small-note">Los horarios libres los publica solo la app de cada odontólogo. Los motivos y lo que dura cada turno los elige cada uno en su «Turnero online».</p>' +
      '<div class="row-btns"><button class="btn small" data-act="ctrTurLoad">Actualizar</button></div>';
  };
  A.acts.ctrTurLoad = () => { st = null; load(); repaint(); };
  A.acts.ctrTurCopy = () => { const u = url(); try { navigator.clipboard.writeText(u).then(() => A.toast('Link copiado.'), () => A.toast('Copialo a mano: ' + u)); } catch (e) { A.toast('Copialo a mano: ' + u); } };
  A.acts.ctrTurWa = () => window.open('https://wa.me/?text=' + encodeURIComponent('Hola! Podés sacar tu turno en ' + ((cen() || {}).name || A.CLINIC || 'el centro') + ' desde este link: ' + url()), '_blank', 'noopener');
  A.chg.ctrWeb = async el => {
    const on = !!el.checked;
    try { const ok = await CL.api('/rest/v1/rpc/ov_center_book_set', { method: 'POST', body: { p_member: el.getAttribute('data-m'), p_on: on } }); if (ok === false) throw new Error('no'); A.toast(on ? 'Ahora aparece en el turnero.' : 'Ya no aparece en el turnero.'); }
    catch (e) { A.toast('No se pudo guardar. Revisá la conexión.'); }
    load();
  };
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
