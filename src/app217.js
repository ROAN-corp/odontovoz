/* ===== 1.164: en un Centro en red, la configuración del profesional va separada de la del consultorio propio (que es opcional) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, $ = q => document.querySelector(q);
  if (!A.centroLocId) return;
  /* odontólogo con su cuenta individual que además atiende en un centro (el consultorio del centro solo existe mientras está vinculado) */
  const enCentro = () => !!(A.isSolo && A.isSolo() && !(A.centroOn && A.centroOn()) && A.centroLocId());
  A.ctrEnCentro = enCentro;
  const propios = () => A.locs().filter(l => l.id !== A.centroLocId());

  /* «Mis horarios»: una sola entrada. Sin consultorio propio, va directo a los horarios del centro */
  A.acts.misHrs = el => {
    if (A.hideDrawer) A.hideDrawer();
    if (!A.CFG.sinCons && propios().length) A.acts.locsOpen(el); else A.acts.cagHrs();
  };

  /* ---------- las entradas de Ajustes ---------- */
  const HOUSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10M10 20v-6h4v6"/></svg>';
  const texto = (b, t, sub) => {
    const s = b.querySelector('.t') || b.querySelector('span'); if (!s) return;
    const now = s.textContent; if (now === t + (sub || '')) return;
    s.textContent = t; if (sub) { const sm = document.createElement('small'); sm.textContent = sub; s.appendChild(sm); }
  };
  function menus() {
    const cfg = $('#cfgBtn'), nav = $('#gearMenu .loc-nav'), on = enCentro();
    let cons = $('#drCons');
    if (!on) {
      if (cons) cons.remove();
      if (cfg && cfg.getAttribute('data-t') === 'pros') { cfg.setAttribute('data-t', 'centro'); texto(cfg, A.isSolo && A.isSolo() ? 'Mi consultorio y horarios' : 'Centro, profesionales y horarios'); }
      if (nav && nav.getAttribute('data-act') === 'misHrs') { nav.setAttribute('data-act', 'locsOpen'); texto(nav, 'Mis consultorios y horarios'); }
      return;
    }
    if (cfg) { cfg.setAttribute('data-t', 'pros'); texto(cfg, 'Mis datos profesionales', 'Nombre, matrícula y firma'); }
    if (nav) { nav.setAttribute('data-act', 'misHrs'); texto(nav, 'Mis horarios', A.CFG.sinCons || !propios().length ? 'Los días que atendés en el centro' : 'En el centro y en tu consultorio'); }
    if (cfg) {
      if (!cons) { cfg.insertAdjacentHTML('afterend', '<button class="dnav" id="drCons" data-act="cfgOpen" data-t="centro">' + HOUSE + '<span class="t"></span></button>'); cons = $('#drCons'); }
      texto(cons, 'Consultorio propio', A.CFG.sinCons ? 'No tenés: no hace falta cargar nada' : 'Opcional: datos para tus PDF');
    }
  }
  const arPrev = A.afterRefresh; A.afterRefresh = function () { if (arPrev) arPrev.apply(this, arguments); try { menus(); } catch (e) { /* nada */ } };
  const ajPrev = MF.ajustes; if (ajPrev) MF.ajustes = function () { try { menus(); } catch (e) { /* nada */ } return ajPrev.apply(this, arguments); };

  /* ---------- la ventana de configuración ---------- */
  const MSG = '<div id="cfgMsg" class="hint bad" role="status"></div>';
  const cfgPrev = MF.cfg;
  MF.cfg = function (m) {
    let h = cfgPrev.apply(this, arguments);
    if (!enCentro()) return h;
    h = h.replace('>Consultorio</button>', '>Consultorio propio</button>').replace('>Mis datos y horarios</button>', '>Mis datos</button>')
      .replace('>Mi consultorio<', '>' + (m.tab === 'pros' ? 'Mis datos profesionales' : 'Mi configuración') + '<').replace(/>Editar datos y horarios</g, '>Editar datos<');
    if (m.tab === 'centro') h = h.replace(MSG, MSG + '<div class="block"><label class="chk"><input type="checkbox" data-chg="sinCons"' + (A.CFG.sinCons ? ' checked' : '') + '> <b>No tengo consultorio propio</b>: atiendo solo en el centro</label><div class="hint">' +
      (A.CFG.sinCons ? 'No hace falta completar nada de esta pestaña. Si querés, el nombre, el teléfono y el logo salen en tus PDF y mensajes.' : 'Acá van solo los datos de tu consultorio. Tus horarios se cargan en «Mis horarios».') + '</div></div>');
    return h;
  };
  /* en la ficha del profesional, los horarios no se cargan sueltos (no llegarían al centro): se cargan en «Mis horarios» */
  const rmPrev = A.renderModal;
  A.renderModal = function () {
    const r = rmPrev.apply(this, arguments);
    const m = S.modal; if (!m || m.type !== 'cfg' || !m.sel || m.wiz || !enCentro()) return r;
    const blk = Array.prototype.slice.call(document.querySelectorAll('.modal .block')).filter(b => /Días y horarios de atención/.test((b.querySelector('h3') || {}).textContent || ''))[0];
    if (blk) blk.innerHTML = '<h3>Días y horarios de atención</h3><div class="hint">Atendés en un centro: tus días y horarios se cargan en un solo lugar.</div><div class="row-btns"><button class="btn small primary" data-act="misHrs">Cargar mis horarios</button></div>';
    return r;
  };

  /* ---------- «No tengo consultorio propio» ---------- */
  A.chg.sinCons = el => {
    const cl = A.centroLocId(), me = A.PROS[0]; if (!cl || !me) return;
    if (el.checked) {
      const own = {}; propios().forEach(l => { own[l.id] = 1; });
      const today = A.today(); let prox = 0, antes = false;
      Object.keys(S.days || {}).forEach(d => (S.days[d] || []).forEach(a => {
        if (!a || a.type === 'block' || !own[A.locOf(a)]) return; antes = true; if (d >= today && a.status !== 'cancelado') prox++;
      }));
      if (prox) { el.checked = false; A.toast('Tenés ' + prox + (prox === 1 ? ' turno cargado' : ' turnos cargados') + ' en tu consultorio propio. Pasalos al centro o cancelalos primero.', null, 8000); return; }
      const sc = me.sched || (me.sched = {});
      if (Object.keys(sc).some(k => (sc[k] || []).some(r => r[2] !== cl)) && !window.confirm('Se van a borrar los horarios de tu consultorio propio. Los del centro no se tocan. ¿Seguir?')) { el.checked = false; return; }
      Object.keys(sc).forEach(k => { sc[k] = (sc[k] || []).filter(r => r[2] === cl); if (!sc[k].length) delete sc[k]; });
      if (Array.isArray(me.extra)) me.extra = me.extra.map(x => Object.assign({}, x, { r: (x.r || []).filter(r => !r[2] || r[2] === cl) })).filter(x => x.r.length);
      if (!antes) A.CFG.locs = A.locs().filter(l => l.id === cl);          /* con turnos viejos se conserva, para no cambiar el historial */
      const ks = Object.keys(sc).map(Number).sort(); if (ks.length) A.CFG.days = ks;
      A.CFG.sinCons = true; delete S.locSel;
    } else {
      delete A.CFG.sinCons; A.CFG.sinFab = 1;
      if (!propios().length) A.locs().unshift({ id: 'c' + Date.now().toString(36), name: A.CLINIC || 'Mi consultorio', addr: A.CFG.addr || '', color: '#0b6b6f', kind: 'propio', pct: 100, notes: '', mio: 1 });
    }
    if (A.dropDayCache) A.dropDayCache(); (A.saveNow || A.save)(); A.refresh(); A.renderModal();
    try { if (A.tnPublish) A.tnPublish(true); if (A.cagPublish) A.cagPublish(true); } catch (e) { /* nada */ }
    A.toast(el.checked ? 'Listo: no hace falta configurar un consultorio.' : 'Listo: cargá los horarios de tu consultorio en «Mis horarios».');
  };
})();
