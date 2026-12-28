/* ===== 1.166: centro en red: obra social elegida de una lista (la del centro y sus odontólogos) con número de afiliado, y recuadros de escritura con más contraste ===== */
(function () {
  'use strict';
  const A = window.App; if (!A || !A.chg) return;
  const esc = A.esc, $ = q => document.querySelector(q);
  const key = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const isPart = s => /^PARTICULAR/.test(key(s));
  const uniq = L => { const seen = {}; return L.map(x => String(x || '').trim()).filter(x => { const k = key(x); if (!k || isPart(x) || seen[k]) return false; seen[k] = 1; return true; }).sort((a, b) => a.localeCompare(b, 'es')); };
  let central = [], at = 0, from = '';
  const code = () => (A.cagCode && A.cagCode()) || (((A.centroInfo && A.centroInfo()) || {}).center || {}).code || '';
  /* sin lista del centro ni de sus odontólogos se ofrecen las de esta cuenta */
  A.osCentroList = () => uniq(central.length ? central : (A.osList ? A.osList() : []).filter(o => o.on && o.kind !== 'particular').map(o => o.sigla));
  A.osCentroReset = () => { at = 0; };
  A.osCentroLoad = async c => {
    const CL = A.cloud; c = c || code(); if (!CL || !CL.api || !c || (c === from && Date.now() - at < 60000)) return;
    from = c; at = Date.now();
    const rpc = fn => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: { p_code: c } }).catch(() => null);
    const r = await Promise.all([rpc('ov_cbook_os'), rpc('ov_cbook_profile')]); if (c !== from) return;
    let L = [];
    if (r[0] && typeof r[0] === 'object') Object.keys(r[0]).forEach(h => { if (Array.isArray(r[0][h])) L = L.concat(r[0][h]); });
    if (r[1] && Array.isArray(r[1].os)) L = L.concat(r[1].os);
    central = L; refill();
  };
  const pickOf = cov => { const c = String(cov || '').trim(); if (!c) return ''; if (isPart(c)) return 'Particular'; return A.osCentroList().filter(x => key(x) === key(c))[0] || '*'; };
  const options = v => [['', 'Sin cargar'], ['Particular', 'Particular (sin obra social)']].concat(A.osCentroList().map(s => [s, s]), [['*', 'Otra (escribirla)']]).map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('');
  const hide = on => (on ? '' : ' style="display:none"');
  /* dos campos: la obra social y, si tiene, el número de afiliado. «pre» es el comienzo de los ids (cg_, cp_) */
  A.covPickHTML = (pre, cov, afil) => {
    const v = pickOf(cov);
    setTimeout(() => A.osCentroLoad(), 0);
    return '<div class="field"><label for="' + pre + 'cov">Obra social (opcional)</label><select id="' + pre + 'cov" data-chg="covPick" data-pre="' + pre + '">' + options(v) + '</select>' +
      '<input id="' + pre + 'covx" maxlength="60" autocomplete="off" placeholder="Nombre de la obra social" aria-label="Nombre de la obra social" value="' + esc(v === '*' ? cov : '') + '"' + hide(v === '*') + '></div>' +
      '<div class="field" id="' + pre + 'afilBox"' + hide(v && v !== 'Particular') + '><label for="' + pre + 'afil">N.º de afiliado (opcional)</label><input id="' + pre + 'afil" maxlength="40" autocomplete="off" value="' + esc(afil || '') + '"></div>';
  };
  /* afil: undefined = no se tocó (no hay obra social elegida); '' = sin número */
  A.covPickRead = pre => {
    const sel = $('#' + pre + 'cov'); if (!sel) return null;
    const cov = sel.value === '*' ? (($('#' + pre + 'covx') || {}).value || '').trim() : sel.value;
    return { cov, afil: !cov ? undefined : isPart(cov) ? '' : (($('#' + pre + 'afil') || {}).value || '').trim() };
  };
  A.chg.covPick = el => {
    const pre = el.getAttribute('data-pre'), v = el.value, x = $('#' + pre + 'covx'), box = $('#' + pre + 'afilBox');
    if (x) { x.style.display = v === '*' ? '' : 'none'; if (v === '*') x.focus(); }
    if (box) box.style.display = v && v !== 'Particular' ? '' : 'none';
  };
  /* llegó la lista del centro con la ventana abierta: se cambian las opciones sin redibujar (no se pierde lo escrito) */
  function refill() {
    document.querySelectorAll('select[data-chg="covPick"]').forEach(s => {
      const x = $('#' + s.getAttribute('data-pre') + 'covx'), cur = s.value === '*' ? ((x || {}).value || '') : s.value, v = pickOf(cur) || (s.value === '*' ? '*' : '');
      s.innerHTML = options(v); if (x) { x.style.display = v === '*' ? '' : 'none'; if (v === '*' && !x.value) x.value = cur; }
    });
  }
  /* los recuadros para escribir se veían casi iguales al fondo: borde bien marcado, en claro y en oscuro */
  const T = ':not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file])';
  const SEL = ['.field input' + T, '.field select', '.field textarea', '.modal .field input' + T, '.modal .field select', '.modal .field textarea', '.modal input' + T, '.modal select', '.modal textarea', '.inp', 'input[type=search]', '.cag-f input', '.ps-w .ps-btn'];
  const css = document.createElement('style'); css.id = 'ovApp219';
  css.textContent = ':root{--field-line:color-mix(in srgb,var(--ink-2) 68%,var(--surface))}' + SEL.join(',') + '{border-color:var(--field-line)}' + SEL.map(s => s + ':focus').join(',') + ',.ps-w.ps-open>.ps-btn{border-color:var(--accent)}';
  document.body.appendChild(css);
})();
