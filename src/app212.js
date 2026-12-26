/* ===== 1.157: anamnesis detallada: Sí / No en cada punto, un renglón de detalle y un cuadro para escribir en cada apartado ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc;
  if (!A || !A.ANAM) return;

  /* se guarda aparte de las casillas de siempre (hc.conds sigue siendo el «Sí»), así lo cargado no cambia:
     hc.det[punto] = detalle escrito · hc.no[punto] = contestó que no · hc.gtx[apartado] = aclaraciones */
  const GK = { 'Corazón y sangre': 'cora', 'Metabólicas y órganos': 'meta', 'Infecciones e inmunidad': 'infe', 'Alergias': 'aler', 'Otras': 'otra', 'Hábitos': 'habi' };
  const PH = {
    penicilina: '¿Qué reacción tuvo? ¿Cómo se trató?', aines: '¿A cuál? ¿Qué reacción tuvo?', latex: '¿Qué reacción tuvo?', anestesia: '¿Qué pasó?',
    alergOtra: '¿A qué? ¿Qué reacción tuvo? ¿Qué toleró?', tiroides: 'Medicación que toma', embarazo: '¿Meses? ¿Lactancia?', fuma: '¿Cuánto por día?'
  };
  const GPH = { aler: 'Ej.: reacción a un antibiótico, cuál, qué pasó y cómo se trató' };
  const clean = v => String(v == null ? '' : v).trim();
  const det = (hc, k) => clean(hc && hc.det && hc.det[k]);
  const gtx = (hc, g) => clean(hc && hc.gtx && hc.gtx[g]);
  const short = t => (t.length > 60 ? t.slice(0, 57).trim() + '…' : t);

  /* ---------- para mostrar (ficha, firma, PDF, secretaría) ---------- */
  A.anamName = (hc, x) => x[1] + (det(hc, x[0]) ? ': ' + det(hc, x[0]) : '');
  A.anamNos = hc => A.ANAM.filter(x => hc && hc.no && hc.no[x[0]] && !(hc.conds || {})[x[0]]).map(x => x[1]);
  A.anamNotes = hc => Object.keys(GK).filter(n => gtx(hc, GK[n])).map(n => [n, gtx(hc, GK[n])]);
  A.anamAny = hc => !!(hc && (Object.keys(hc.no || {}).some(k => hc.no[k]) || A.anamNotes(hc).length));
  /* texto de alergias escrito a mano (para avisar al hacer una receta) */
  A.anamAllergyText = hc => [gtx(hc, 'aler'), clean(hc && hc.alertExtra)].concat(['penicilina', 'aines', 'alergOtra'].filter(k => (hc.conds || {})[k]).map(k => det(hc, k))).filter(Boolean).join(' · ');

  const hcOf = pid => (A.pd(pid) || {}).hc || {};
  const alPrev = A.alertsOf;
  A.alertsOf = pid => {
    const hc = hcOf(pid);
    const out = alPrev(pid).map(l => { const x = A.ANAM.filter(y => y[1] === l)[0]; return x && det(hc, x[0]) ? l + ': ' + short(det(hc, x[0])) : l; });
    if (gtx(hc, 'aler')) out.push('Alergias: ' + short(gtx(hc, 'aler')));
    return out;
  };
  A.antecOf = pid => {
    const hc = hcOf(pid), c = hc.conds || {};
    return A.ANAM.filter(x => c[x[0]] && !x[2]).map(x => x[1].replace(/\s*\(.*$/, '').split(' / ')[0] + (det(hc, x[0]) ? ': ' + short(det(hc, x[0])) : ''));
  };

  /* ---------- el formulario ---------- */
  const paint = it => {
    const inp = it.querySelector('input[type=checkbox]'), yes = !!inp.checked, no = !yes && it.hasAttribute('data-no');
    it.querySelector('[data-v="1"]').setAttribute('aria-pressed', String(yes));
    it.querySelector('[data-v="0"]').setAttribute('aria-pressed', String(no));
    const box = it.querySelector('.an-more'); box.hidden = !yes; if (yes) grow(box.querySelector('.an-det'));
  };
  /* el renglón de detalle crece solo, para que lo largo se lea entero */
  const grow = t => { if (!t.scrollHeight) return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; };
  document.addEventListener('input', e => { const t = e.target; if (t && t.classList && t.classList.contains('an-det')) grow(t); });
  const saved = () => { const s = document.querySelector('#savedH'); if (s) s.textContent = 'Guardado ✓'; if (A.refreshAlerts) A.refreshAlerts(); };
  const put = (field, k, v) => {
    const pid = S.fichaPid; if (!pid) return; const hc = A.pd(pid).hc, o = hc[field] || {};
    if (!v && o[k] === undefined) return;
    hc[field] = o; o[k] = v;
    if (v && field === 'gtx' && hc.none) hc.none = false;
    A.touchPd(pid); saved();
  };

  function enhance(grid) {
    if (!grid || grid.getAttribute('data-an') || !grid.getAttribute('data-grp')) return;
    const np = !!grid.querySelector('input.np-cond');
    const pid = !np && grid.closest('#view-ficha') ? S.fichaPid : null;
    if (!np && !pid) return;
    grid.setAttribute('data-an', '1');
    const hc = pid ? hcOf(pid) : {};
    let group = '', last = null;
    const flush = () => {
      if (!group || !last) return;
      const g = GK[group] || 'otra';
      last.insertAdjacentHTML('afterend', '<label class="an-gtx"><span>Aclaraciones · ' + esc(group) + '</span><textarea class="inp" rows="2" data-an-g="' + g + '"' + (pid ? ' data-chg="anGtx"' : '') + ' placeholder="' + esc(GPH[g] || 'Escribí lo que haga falta') + '">' + esc(gtx(hc, g)) + '</textarea></label>');
      last = null;
    };
    [].slice.call(grid.children).forEach(el => {
      if (el.matches('h4.anam-g')) { flush(); group = el.textContent; return; }
      const inp = el.tagName === 'LABEL' && el.querySelector('input[data-k], input.np-cond'); if (!inp) return;
      const k = inp.getAttribute('data-k') || inp.value;
      const it = document.createElement('div'); it.className = 'an-it' + (el.classList.contains('anam-al') ? ' al' : '');
      it.setAttribute('data-ak', k);
      if (hc.no && hc.no[k] && !inp.checked) it.setAttribute('data-no', '');
      el.parentNode.insertBefore(it, el);
      const row = document.createElement('div'); row.className = 'an-row'; row.appendChild(el);
      row.insertAdjacentHTML('beforeend', '<span class="an-sn" role="group" aria-label="Sí o no"><button type="button" class="an-b si" data-act="anSN" data-v="1">Sí</button><button type="button" class="an-b no" data-act="anSN" data-v="0">No</button></span>');
      it.appendChild(row);
      it.insertAdjacentHTML('beforeend', '<div class="an-more">' +
        (k === 'tiroides' ? '<span class="an-q"><button type="button" class="an-chip" data-act="anTir" data-v="Hipo">Hipo</button><button type="button" class="an-chip" data-act="anTir" data-v="Hiper">Hiper</button></span>' : '') +
        '<textarea class="an-det inp" rows="1" data-k="' + esc(k) + '"' + (pid ? ' data-chg="anDet"' : '') + ' aria-label="Detalle" placeholder="' + esc(PH[k] || 'Detalle · medicación que toma') + '">' + esc(det(hc, k)) + '</textarea></div>');
      paint(it); last = it;
    });
    flush();
  }

  A.acts.anSN = el => {
    const it = el.closest('.an-it'); if (!it) return;
    const inp = it.querySelector('input[type=checkbox]'), on = el.getAttribute('aria-pressed') === 'true';
    if (el.getAttribute('data-v') === '1') { it.removeAttribute('data-no'); inp.checked = !on; }
    else { inp.checked = false; if (on) it.removeAttribute('data-no'); else it.setAttribute('data-no', ''); }
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  };
  A.acts.anTir = el => {
    const inp = el.closest('.an-it').querySelector('.an-det'), v = el.getAttribute('data-v');
    const rest = inp.value.replace(/^\s*hip(o|er)(tiroidismo)?\b[\s,·:;-]*/i, '');
    inp.value = v + 'tiroidismo' + (rest ? ' · ' + rest : '');
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  };
  A.chg.anDet = el => put('det', el.getAttribute('data-k'), el.value);
  A.chg.anGtx = el => put('gtx', el.getAttribute('data-an-g'), el.value);

  /* cualquier cambio en una casilla (tocando Sí, No o el nombre) deja los botones al día */
  document.addEventListener('change', e => {
    const t = e.target; if (!t || t.type !== 'checkbox' || !t.closest) return;
    const it = t.closest('.an-it');
    if (it) {
      if (t.checked) it.removeAttribute('data-no');
      if (t.hasAttribute('data-k')) put('no', t.getAttribute('data-k'), it.hasAttribute('data-no'));
      paint(it); return;
    }
    const grid = t.closest('.anam-sp') && t.closest('.check-grid');   /* «Sin particularidades» destilda todo */
    if (grid) setTimeout(() => grid.querySelectorAll('.an-it').forEach(paint), 0);
  });

  /* paciente nuevo: lo escrito se guarda junto con la ficha */
  const npPrev = A.acts.npSave;
  if (npPrev) A.acts.npSave = function () {
    const got = { det: {}, no: {}, gtx: {} };
    document.querySelectorAll('#modalHost .an-it').forEach(it => {
      const k = it.getAttribute('data-ak'), yes = it.querySelector('input[type=checkbox]').checked, v = clean(it.querySelector('.an-det').value);
      if (yes && v) got.det[k] = v;
      if (!yes && it.hasAttribute('data-no')) got.no[k] = true;
    });
    document.querySelectorAll('#modalHost textarea[data-an-g]').forEach(t => { if (clean(t.value)) got.gtx[t.getAttribute('data-an-g')] = clean(t.value); });
    const before = {}; A.PATS.forEach(p => { before[p.id] = 1; });
    const r = npPrev.apply(this, arguments);
    const pid = S.fichaPid;
    if (pid && !before[pid] && ['det', 'no', 'gtx'].some(f => Object.keys(got[f]).length)) {
      const hc = A.pd(pid).hc;
      ['det', 'no', 'gtx'].forEach(f => { if (Object.keys(got[f]).length) hc[f] = Object.assign({}, hc[f], got[f]); });
      if (Object.keys(got.gtx).length) hc.none = false;
      A.touchPd(pid); A.refresh();
    }
    return r;
  };

  const run = () => { document.querySelectorAll('.check-grid[data-grp]:not([data-an])').forEach(g => { try { enhance(g); } catch (e) { /* nada */ } }); };
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; run(); }); }).observe(document.body, { childList: true, subtree: true });
  run();

  document.head.insertAdjacentHTML('beforeend', '<style id="ovApp212">' +
    '.anam-grid .an-it{display:flex;flex-direction:column;gap:6px;min-width:0;padding:2px 0}' +
    '.anam-grid .an-row{display:flex;gap:8px;align-items:center}.anam-grid .an-row>label{flex:1;min-width:0;margin:0}' +
    '.anam-grid .an-row>label input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}' +
    '.an-sn{display:inline-flex;flex:none;border:1px solid var(--line);border-radius:999px;overflow:hidden}' +
    '.an-b{border:0;background:var(--surface);color:var(--ink-2);font:inherit;font-size:13px;font-weight:600;padding:5px 11px;min-width:40px;cursor:pointer}.an-b+.an-b{border-left:1px solid var(--line)}' +
    '.an-b.si[aria-pressed="true"]{background:var(--accent);color:var(--accent-ink)}.an-it.al .an-b.si[aria-pressed="true"]{background:var(--red);color:var(--surface)}' +
    '.an-b.no[aria-pressed="true"]{background:var(--surface-2);color:var(--ink);box-shadow:inset 0 0 0 2px var(--ink-2)}' +
    '.an-more{display:flex;gap:6px;flex-wrap:wrap}.an-more[hidden]{display:none}.an-more .an-det{flex:1 1 180px;min-width:0}' +
    '.an-q{display:inline-flex;gap:6px}.an-chip{border:1px solid var(--line);border-radius:999px;background:var(--surface-2);color:var(--ink);font:inherit;font-size:13px;padding:5px 12px;cursor:pointer}' +
    '.anam-grid .an-gtx{grid-column:1/-1;display:flex;flex-direction:column;align-items:stretch;gap:4px;margin:2px 0 8px}.anam-grid .an-gtx>span{font-size:13px;color:var(--ink-2)}.anam-grid .an-gtx textarea{width:100%;min-height:52px;resize:vertical;font:inherit}.an-more .an-det{font:inherit;resize:none;overflow:hidden;min-height:38px;line-height:1.35}.anam-grid .anam-sp{flex-wrap:wrap}' +
    '</style>');
})();
