/* ===== 1.91: SalaVoz · editar el aspecto del tótem y del televisor: fondo blanco, oscuro, de un color, degradé o difuminado, y color de acento ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, esc = A.esc, $ = q => document.querySelector(q);
  if (!A.acts.salaOpen) return;
  const CF = () => A.CFG.sala || (A.CFG.sala = {});
  const MODES = [['def', 'Predeterminado', 'Turquesa de OdontoVoz'], ['light', 'Blanco', 'Fondo claro y limpio'], ['dark', 'Oscuro', 'Fondo oscuro, suave a la vista'], ['solid', 'Un color', 'Elegí el que combine con tu consultorio'], ['grad', 'Degradé', 'Dos colores que se mezclan'], ['soft', 'Difuminado', 'Manchas de color suaves']];
  const hex = c => (/^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : null);
  const lum = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(x => (x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4))); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  /* el mismo cálculo que hace la pantalla del tótem (sitio/sala.html) */
  function vars(st) {
    if (!st || !st.mode || st.mode === 'def') return { bg: 'radial-gradient(120% 140% at 12% 0%, #0f7a7e 0%, #0b6b6f 30%, #08484b 80%)', fg: '#ffffff', fg2: '#d9f1ec', acc: '#f6c453', ink: '#0f2a2b', light: false };
    const c1 = hex(st.c1) || '#0b6b6f', c2 = hex(st.c2) || '#08484b'; let bg, base = c1;
    if (st.mode === 'light') { bg = base = '#f2f6f5'; } else if (st.mode === 'dark') { bg = base = '#0d1b1c'; } else if (st.mode === 'solid') { bg = c1; }
    else if (st.mode === 'grad') { bg = 'linear-gradient(' + (st.dir === 'h' ? '90deg' : st.dir === 'v' ? '180deg' : '135deg') + ', ' + c1 + ', ' + c2 + ')'; }
    else { bg = 'radial-gradient(70% 70% at 15% 10%, ' + c1 + ' 0%, transparent 70%), radial-gradient(70% 70% at 90% 90%, ' + c2 + ' 0%, transparent 72%), radial-gradient(50% 50% at 60% 40%, ' + c1 + '66 0%, transparent 70%), ' + c2; }
    const L = st.mode === 'grad' || st.mode === 'soft' ? (lum(c1) + lum(c2)) / 2 : lum(base), light = L > .42, acc = hex(st.acc) || (light ? '#0b6b6f' : '#f6c453');
    return { bg, fg: light ? '#0f2a2b' : '#ffffff', fg2: light ? '#35585a' : '#d9f1ec', acc, ink: lum(acc) > .4 ? '#0f2a2b' : '#ffffff', light };
  }
  const keyOf = k => (k === 'tv' ? 'tv' : 'totem');
  A.acts.salaStyleOpen = el => {
    const k = keyOf(el.getAttribute('data-kind')), cur = (CF().st || {})[k] || {};
    S.modal = { type: 'salaStyle', kind: k, st: Object.assign({ mode: 'def', c1: '#0b6b6f', c2: '#08484b', acc: '', dir: 'd' }, cur) }; A.renderModal();
  };
  function prevHTML(m) {
    const v = vars(m.st), tv = m.kind === 'tv', wh = v.light ? '15,42,43' : '255,255,255';
    const box = (txt, a) => '<div style="flex:1;border-radius:10px;padding:6px 10px;background:rgba(' + wh + ',.14);border:1px solid rgba(' + wh + ',.3);font-weight:700;' + (a ? 'background:' + v.acc + ';color:' + v.ink + ';border:0' : '') + '">' + txt + '</div>';
    return '<div id="ssPrev" style="border-radius:16px;padding:16px;min-height:190px;background:' + v.bg + ';color:' + v.fg + ';text-align:center;display:flex;flex-direction:column;gap:8px;align-items:center;justify-content:center;overflow:hidden">' +
      (tv ? '<div style="font-weight:800;font-size:15px;color:' + v.fg + '">Consultorio <span style="color:' + v.acc + '">Allen</span></div><div style="font-size:26px;font-weight:800">María P.</div><div style="font-size:20px;font-weight:800;color:' + v.acc + '">Consultorio 1</div><div style="font-size:12px;color:' + v.fg2 + '">Próximos: Juan R. · Ana G.</div>'
        : '<div style="font-weight:800;font-size:18px">Bienvenido/a a <span style="color:' + v.acc + '">Consultorio Allen</span></div><div style="font-size:12px;color:' + v.fg2 + '">Tocá la opción que necesitás</div><div style="display:flex;gap:8px;width:100%">' + box('Ya tengo un turno hoy', 1) + box('Quiero sacar un turno') + '</div>') + '</div>';
  }
  MF.salaStyle = m => {
    const s = m.st, name = m.kind === 'tv' ? 'del televisor' : 'del tótem', hasC1 = ['solid', 'grad', 'soft'].indexOf(s.mode) >= 0, hasC2 = s.mode === 'grad' || s.mode === 'soft';
    const col = (id, l, v) => '<div class="field" style="flex:1;min-width:130px"><label for="' + id + '">' + l + '</label><input type="color" id="' + id + '" data-in="ssIn" value="' + esc(v) + '" style="width:100%;height:44px;padding:2px"></div>';
    return A.modalShell('Aspecto ' + name,
      '<p class="m-lead" style="margin-top:0">Elegí cómo se ve. Se aplica a todos los equipos de este tipo la próxima vez que se actualice la pantalla.</p>' +
      '<div id="ssPrevBox">' + prevHTML(m) + '</div>' +
      '<div class="field" style="margin-top:12px"><label>Fondo</label><div class="row-btns" style="flex-wrap:wrap">' + MODES.map(x => '<button class="btn small' + (s.mode === x[0] ? ' primary' : '') + '" data-act="ssMode" data-m="' + x[0] + '" title="' + esc(x[2]) + '">' + esc(x[1]) + '</button>').join('') + '</div></div>' +
      '<div class="row-btns" style="align-items:flex-end;flex-wrap:wrap;gap:10px">' + (hasC1 ? col('ssC1', hasC2 ? 'Color 1' : 'Color de fondo', s.c1) : '') + (hasC2 ? col('ssC2', 'Color 2', s.c2) : '') + (s.mode !== 'def' ? col('ssAcc', 'Color de acento (títulos y botones)', hex(s.acc) || vars(s).acc) : '') + '</div>' +
      (s.mode === 'grad' ? '<div class="field"><label for="ssDir">Dirección del degradé</label><select id="ssDir" data-chg="ssIn"><option value="d"' + (s.dir !== 'v' && s.dir !== 'h' ? ' selected' : '') + '>Diagonal</option><option value="v"' + (s.dir === 'v' ? ' selected' : '') + '>De arriba hacia abajo</option><option value="h"' + (s.dir === 'h' ? ' selected' : '') + '>De izquierda a derecha</option></select></div>' : '') +
      '<p class="small-note">La letra se pone sola clara u oscura para que se lea bien sobre el fondo que elijas.</p>',
      '<button class="btn" data-act="ssBack">Cancelar</button><button class="btn" data-act="ssReset">Volver al predeterminado</button><button class="btn primary" data-act="ssSave">Guardar</button>');
  };
  const read = () => { const m = S.modal; if (!m || m.type !== 'salaStyle') return null; const g = id => { const e = $('#' + id); return e ? e.value : null; }; const c1 = g('ssC1'), c2 = g('ssC2'), ac = g('ssAcc'), d = g('ssDir'); if (c1) m.st.c1 = c1; if (c2) m.st.c2 = c2; if (ac) m.st.acc = ac; if (d) m.st.dir = d; return m; };
  A.ins.ssIn = A.chg.ssIn = () => { const m = read(); if (!m) return; const b = $('#ssPrevBox'); if (b) b.innerHTML = prevHTML(m); };
  A.acts.ssMode = el => { const m = read(); if (!m) return; m.st.mode = el.getAttribute('data-m'); m.st.acc = m.st.mode === 'def' ? '' : (m.st.acc && hex(m.st.acc)) || ''; A.renderModal(); };
  const back = () => { A.acts.salaOpen(); };
  A.acts.ssBack = back;
  A.acts.ssReset = () => { const m = S.modal; if (!m || m.type !== 'salaStyle') return; const c = CF(); c.st = Object.assign({}, c.st || {}); delete c.st[m.kind]; if (!Object.keys(c.st).length) delete c.st; A.save(); if (A.salaSync) A.salaSync(true); A.toast('Volvió al aspecto predeterminado.'); back(); };
  A.acts.ssSave = () => {
    const m = read(); if (!m) return; const c = CF(); c.st = Object.assign({}, c.st || {});
    if (m.st.mode === 'def') delete c.st[m.kind]; else c.st[m.kind] = { mode: m.st.mode, c1: hex(m.st.c1) || '', c2: hex(m.st.c2) || '', acc: hex(m.st.acc) || '', dir: m.st.dir || 'd' };
    if (!Object.keys(c.st).length) delete c.st;
    A.save(); if (A.salaSync) A.salaSync(true); A.toast('Aspecto guardado.'); back();
  };
})();
