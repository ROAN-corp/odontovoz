/* ===== 1.154: Centro en red · la secretaría ve la ficha del paciente igual que el odontólogo (la misma pantalla, solo para mirar) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, MF = A.modalFns;
  const CL = A.cloud;
  const digits = x => String(x || '').replace(/\D/g, '');

  /* =================== ADENTRO DEL MARCO: la app de siempre, con esta ficha sola y sin poder cambiar nada =================== */
  const V = window.OV_HCV;
  if (V) {
    /* botones que cargan, cambian o cobran: no se muestran */
    const NO = /^(avEdit|photoOK|preOpen|motivoEdit|newAppt|patMenu|patMore|roEdit|secSave|dictate|addNote|hx|hcpOpen|hcxOpen|pracFrom|hcConfirm|hcVoice|anSN|anTir|signDoc|consentPick|signBudgetPick|ofnNew|frnOpenPat|fornOpen|frnSig|od(?!Zoom)|pc|tpWa|tpMore|tpPh|tpAdd|tpUp|tpUndo|tpDel|tpBud|tpClear|addTx|rxCfg|rxChoose|rxPad|imNew|enNew|enPay|dvNew|oxStart|oxSave|evDel|evVoid|evRestore|evEdit|mvn|ctr|viewCierre|waOpen|waChat|waTpl|mud|cuota|pay|cobr|fbOpen|stk|apEdit|labNew|labOrder|evo|tx|gear|drawer)/;
    const NOEND = /(Edit|Del|Add|New|Save|Start|Void|Go|Ask|Remove|Sign|Pick|Up|Cfg)$/;
    /* 1.158: lo único que la secretaría puede hacer acá: indicaciones, pedidos de estudios y abrir la receta electrónica. Nunca firmar por el odontólogo */
    const RXOK = /^(rxChoose|rxNew|rxxOpen|rxxTpl|rxxPre|rxxSave|rxSave|rxView|rxDel|rxWa|pdfRx|rxGo|copyText)$/;
    const rxModal = () => !!(S.modal && /^(rx|rxX|rxKind|rxView)$/.test(S.modal.type));
    const inRx = el => rxModal() && !!(el.closest && el.closest('#modalHost'));
    const blocked = a => !!a && !RXOK.test(a) && (/^rx/.test(a) || !/^(fichaTab|goFicha|fichaVista|fselToggle|closeModal|toastClose|drawerClose|odZoom)$/.test(a) && (NO.test(a) || NOEND.test(a)));
    /* filtros y buscadores de la historia: esos sí */
    const VIEWF = /^(evQ|evFrom|evTo|evKind|evPro|evAnul|imFilter)/;
    const field = el => el.getAttribute('data-chg') || el.getAttribute('data-in') || '';

    A.media.get = async id => { try { return await V.media(id); } catch (e) { return null; } };
    A.media.put = async () => {}; A.media.del = async () => {};
    A.save = () => {}; A.saveNow = () => {};
    /* los carteles que la app abre sola (novedades, aranceles, etc.) acá no van: solo las ventanas que se abren tocando algo */
    let tap = 0; const okM = new WeakSet(), rm = A.renderModal;
    document.addEventListener('click', () => { tap = Date.now(); }, true);
    A.renderModal = function () { if (S.modal && S.modal.type === 'rxPad') S.modal = { type: 'rxView', pid: S.modal.pid, id: S.modal.id };   /* la firma es del odontólogo */
      const m = S.modal; if (m && /^(fornSrc|setup)$/.test(m.type)) S.modal = null;   /* estas se abren solas y pueden caer justo después de un toque */
      else if (m && !okM.has(m)) { if (Date.now() - tap < 2000) okM.add(m); else S.modal = null; } return rm.apply(this, arguments); };

    document.addEventListener('click', e => {
      const el = e.target.closest && e.target.closest('[data-act]');
      if (el && blocked(el.getAttribute('data-act'))) { e.preventDefault(); e.stopImmediatePropagation(); A.toast('Solo lectura: esto lo carga el odontólogo.'); }
    }, true);
    ['change', 'input', 'submit'].forEach(t => document.addEventListener(t, e => {
      if (t === 'submit') { e.preventDefault(); e.stopImmediatePropagation(); return; }
      const el = e.target; if (!el.getAttribute || el.type === 'search' || VIEWF.test(field(el)) || inRx(el)) return;
      e.stopImmediatePropagation();
    }, true));

    const tidy = () => {
      document.querySelectorAll('.tp-prog span').forEach(el => { if (el.innerHTML.indexOf(' · ') > 0) el.innerHTML = el.innerHTML.replace(/ · .*$/, ''); });
      document.querySelectorAll('#view-ficha button').forEach(el => { if (/^\s*Ver todas y agregar\s*$/.test(el.textContent)) el.textContent = 'Ver todas'; });
      document.querySelectorAll('[data-act]').forEach(el => { if (blocked(el.getAttribute('data-act'))) el.classList.add('hcv-no'); });
      document.querySelectorAll('#view-ficha input, #view-ficha textarea, #view-ficha select, #modalHost input, #modalHost textarea, #modalHost select').forEach(el => {
        if (el.type === 'file') { (el.closest('label') || el).classList.add('hcv-no'); return; }
        if (el.type === 'search' || VIEWF.test(field(el)) || inRx(el)) return;
        if (el.tagName === 'TEXTAREA') { if (!el.value) el.classList.add('hcv-no'); el.readOnly = true; return; }
        if (!el.disabled) el.disabled = true;
      });
    };
    /* «atrás» adentro del marco: cierra la ventana abierta y, si no hay ninguna, cierra el visor */
    A.back = () => { if (S.modal) { A.closeModal(); return true; } V.close(); return true; };

    A.saveFile = (n, b) => V.save(n, b);
    /* al guardar una indicación o un pedido, se manda a la historia compartida */
    ['rxSave', 'rxxSave'].forEach(k => { const prev = A.acts[k]; if (!prev) return; A.acts[k] = function () {
      const list = () => A.pd(V.pid).rx || [], before = (list()[0] || {}).id, r = prev.apply(this, arguments), x = list()[0];
      if (x && x.id !== before) {
        const items = (x.items || []).map(i => i.name + (i.pos ? ', ' + i.pos : '') + (i.dur ? ' durante ' + i.dur : '')).join('; ');
        const text = x.kind === 'estudio' ? 'Pedido de estudios: ' + items + (x.zone ? '. Zona o pieza: ' + x.zone : '') + (x.dx ? '. Motivo: ' + x.dx : '') + (x.notes ? '. ' + x.notes : '')
          : x.kind === 'indic' ? (x.title || 'Indicaciones') + ': ' + x.notes : 'Indicaciones de medicamentos: ' + items + (x.dx ? '. Motivo: ' + x.dx : '') + (x.notes ? '. ' + x.notes : '');
        const pro = A.PRO(x.pro) || {};
        Promise.resolve(V.rx({ id: x.id, text, name: pro.name || '', mat: pro.mat || '' })).then(msg => { if (msg) A.toast(msg, null, 6000); });
      }
      return r;
    }; });
    A.hcvRx = () => { tap = Date.now(); A.openFicha(V.pid, 'rx'); A.acts.rxChoose(); tidy(); };

    setTimeout(() => {
      document.body.classList.add('hcv');
      S.modal = null; A.renderModal();
      S.role = 'profesional'; S.uimode = 'admin';
      A.openFicha(V.pid, 'datos');
      tidy();
      new MutationObserver(tidy).observe(document.body, { childList: true, subtree: true });
    }, 0);
    const css = document.createElement('style');
    css.textContent = '.hcv-no{display:none!important}' +
      'body.hcv header.appbar,body.hcv #vdock,body.hcv #gearMenu,body.hcv #updPop,body.hcv #intro,body.hcv #view-ficha .fh [data-act="fichaBack"],body.hcv #view-ficha .fh .top-right,' +
      'body.hcv [data-act="fichaTab"][data-tab="cuenta"],body.hcv [data-act="fichaTab"][data-tab="lab"]{display:none!important}' +
      'body.hcv main.wrap{padding-top:8px;padding-bottom:24px}' +
      /* dónde se pinta, se dicta o se agrega: no va. El dibujo se mira, no se toca */
      'body.hcv #drHandle,body.hcv .od-toolbar,body.hcv .od-voice,body.hcv .od-red,body.hcv form.say,body.hcv .chips-ex,body.hcv .ev-bnr{display:none!important}' +
      'body.hcv #odonHost *{pointer-events:none}' +
      'body.hcv [data-chg="txPrice"],body.hcv #pfCard,body.hcv .tp-opts,body.hcv .tp-finbox,body.hcv .tp-guide,body.hcv .filebtn{display:none!important}';
    document.body.appendChild(css);
    return;
  }

  /* =================== AFUERA: juntar lo que hay del paciente y abrir el visor =================== */
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  const remote = () => !!(CL && CL.conf && CL.conf() && CL.session && !A.DEMO && !(A.CFG && A.CFG.demo));
  const clone = o => JSON.parse(JSON.stringify(o || {}));
  const arr = x => (Array.isArray(x) ? x : []);
  const rich = s => arr(s.pd.notes).length + arr(s.pd.tx).length * 2 + arr(s.pd.images).length * 3 + Object.keys(s.pd.odon || {}).length * 2 + Object.keys((s.pd.hc && s.pd.hc.conds) || {}).length;
  const label = s => (s.center ? 'Ficha del centro' : 'Ficha de ' + (s.who || 'otro odontólogo'));
  let cur = null;

  /* lo que la cuenta del centro tiene en este equipo (sin conexión, o mientras no esté el SQL nuevo) */
  const localSource = pid => {
    const p = pid && A.PAT(pid); if (!p) return null;
    const pd = clone(S.pd && S.pd[pid]); delete pd.ledger; delete pd.budgets; delete pd.labs; delete pd.factNotes;
    return { center: true, turn: false, who: null, owner: (A.ownerId && A.ownerId()) || '', pat: clone(p), pd, pros: clone(A.PROS) };
  };

  /* una sola evolución: las notas de la ficha elegida, las de las otras fichas y la historia compartida del centro */
  const notesOf = (main, rest, shared) => {
    const out = arr(main.pd.notes).slice(), have = {};
    const mark = id => { have[id] = 1; if (id.indexOf('ctr-') === 0) have[id.slice(4)] = 1; };
    out.forEach(n => mark(String(n.id)));
    rest.forEach(o => arr(o.pd.notes).forEach(n => {
      const id = String(n.id); if (!n.text || have[id]) return; mark(id);
      const pr = arr(o.pros).filter(x => x.id === n.pro)[0] || {}, own = n.autor || (n.ext && n.ext.name) || (/^profesional$/i.test(pr.name || '') ? '' : pr.short || pr.name) || (o.center ? '' : o.who) || '';
      out.push(Object.assign({}, n, { ext: { name: own, from: 'centro' } }));
    }));
    const voids = {}; arr(shared).filter(e => e.kind === 'anulacion' && e.ref).forEach(e => { voids[e.ref] = { date: String(e.date).slice(0, 10), why: String(e.text || '').replace(/^Anulada: /, ''), who: e.name || '' }; });
    arr(shared).filter(e => e.kind !== 'anulacion').forEach(e => {
      const id = String(e.id); if (have[id]) return; mark(id);
      const n = { id: 'ctr-' + id, date: String(e.date || '').slice(0, 10), text: e.text || '', who: e.name || '', auto: e.kind === 'practica' || undefined, ext: { name: e.name || '', mat: e.mat || '', room: e.room || '', from: 'centro', at: e.at } };
      if (voids[id]) n.void = voids[id];
      out.push(n);
    });
    return out;
  };

  /* arma lo que la app va a «tener guardado» adentro del marco */
  const build = (sources, k, shared) => {
    const main = sources[k], rest = sources.filter((s, i) => i !== k);
    const pat = clone(main.pat), pd = clone(main.pd), owners = {};
    rest.forEach(o => Object.keys(o.pat).forEach(f => { const v = pat[f]; if (f !== 'id' && f !== 'pro' && (v === undefined || v === null || v === '' || (f === 'cov' && /particular/i.test(v))) && o.pat[f]) pat[f] = o.pat[f]; }));
    pat.id = String(pat.id || 'x1-hcv'); pat.debt = 0; pat.seed = pat.seed || []; pat.conds = pat.conds || [];
    pat.name = pat.name || [pat.first, pat.last].filter(Boolean).join(' ');
    const emptyHc = h => !h || (!Object.keys(h.conds || {}).length && !h.meds && !h.ant && !h.alertExtra && !h.none && !(A.anamAny && A.anamAny(h)));
    if (emptyHc(pd.hc)) { const o = rest.filter(s => !emptyHc(s.pd.hc))[0]; if (o) pd.hc = clone(o.pd.hc); }
    pd.hc = pd.hc || { conds: {} };
    const images = [];
    [main].concat(rest).forEach(s => arr(s.pd.images).forEach(i => { if (i && i.id && !owners[i.id]) { owners[i.id] = s.owner; images.push(i); } }));
    pd.images = images;
    pd.notes = notesOf(main, rest, shared);
    pd.ledger = []; pd.budgets = []; pd.labs = []; delete pd.factNotes;
    pd.tx = arr(pd.tx).map(t => Object.assign({}, t, { price: 0 }));
    pd.prof = Object.assign({}, pd.prof, { birth: pat.birth, addr: pat.addr, loc: pat.loc, afil: pat.afil || pat.afiliado });
    Object.keys(pd.prof).forEach(f => { if (!pd.prof[f]) delete pd.prof[f]; });
    let pros = clone(arr(main.pros).length ? main.pros : A.PROS);
    pros = pros.map(p => Object.assign({ color: '#0b6b6f', sched: {}, rx: { k: 'rcta', name: 'RCTA', url: 'https://rcta.me' } }, p, { short: p.short || p.name || 'Odontólogo' }));
    if (pros[0] && !pros.some(p => p.id === pat.pro)) pat.pro = pros[0].id;
    const cfg = { demo: false, addr: A.CFG.addr || '', phone: A.CFG.phone || '', logo: A.CFG.logo || null, mail: A.CFG.mail || '', web: A.CFG.web || '' };
    const state = { v: 2, schema: 5, days: {}, pd: { [pat.id]: pd }, newPats: [pat], seq: 1, pros, prosOld: [], cfg,
      ui: { conv: S.conv, theme: S.theme, mode: 'consultorio', me: pros[0] && pros[0].id, uimode: 'admin', tut: true, setup: { type: 'solo', clinic: A.CLINIC || '' } } };
    return { state: JSON.stringify(state), pid: pat.id, owners, name: pat.name };
  };

  const toData = blob => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(null); r.readAsDataURL(blob); });
  const fetchMedia = async (owner, id) => {
    if (owner && remote() && CL.token) {
      const c = CL.conf(), r = await fetch(c.url + '/storage/v1/object/authenticated/ov-media/' + owner + '/' + id + '.jpg', { headers: { apikey: c.key, Authorization: 'Bearer ' + await CL.token() } });
      if (r.ok) return toData(await r.blob());
    }
    return A.media.get(id);
  };

  const close = () => { if (!cur) return; cur.el.remove(); cur = null; window.__hcv = null; document.body.classList.remove('hcv-on'); };
  A.hcViewerClose = close;
  const backPrev = A.back;
  if (backPrev) A.back = function (opt) {
    if (!cur) return backPrev.apply(this, arguments);
    try { const f = cur.el.querySelector('iframe'), inner = f && f.contentWindow && f.contentWindow.App; if (inner && f.contentDocument.body.classList.contains('lbx-open')) { inner.acts.lbxClose(); return true; }   /* primero la foto en grande */
      if (inner && inner.S.modal) { inner.closeModal(); return true; } } catch (e) { /* nada */ }
    close(); return true;
  };

  /* lo que la secretaría indica queda anotado en la historia compartida, a nombre del odontólogo de la ficha que está mirando */
  const keepRx = async (src, e) => {
    const no = 'El documento está listo, pero NO quedó anotado en la historia: ';
    const dni = digits(src && src.pat && src.pat.dni);
    if (dni.length < 6) return no + 'el paciente no tiene DNI cargado.';
    if (!remote()) return no + 'no hay conexión.';
    try { return (await api('ov_chc_rx', { p_dni: dni, p_owner: src.owner || null, p_e: e })) ? 'Anotado en la historia del paciente.' : no + 'avisale al odontólogo.'; }
    catch (er) { return no + (/ov_chc_rx|could not find|PGRST202/i.test(String((er && er.message) || '')) ? 'falta correr el SQL nuevo (centro-rx).' : 'revisá la conexión.'); }
  };

  const show = k => {
    const c = cur, b = build(c.sources, k, c.shared);
    c.k = k;
    window.__hcv = { state: b.state, pid: b.pid, media: id => fetchMedia(b.owners[id], id), close, save: (n, blob) => A.saveFile(n, blob), rx: e => keepRx(c.sources[k], e) };
    const host = c.el.querySelector('.hcv-body'); host.innerHTML = '';
    const f = document.createElement('iframe'); f.className = 'hcv-f'; f.title = 'Historia clínica de ' + b.name; f.src = location.pathname + '?hcview=1'; f.allow = 'web-share; clipboard-write';
    host.appendChild(f);
  };
  const paint = () => {
    const c = cur, sel = c.el.querySelector('.hcv-src');
    sel.innerHTML = c.sources.map((s, i) => '<option value="' + i + '">' + esc(label(s)) + '</option>').join('');
    sel.value = String(c.k); sel.hidden = c.sources.length < 2;
    c.el.querySelector('.hcv-who').textContent = c.sources.length < 2 ? label(c.sources[c.k]) : '';
  };
  const overlay = (name, from) => {
    close();
    const el = document.createElement('div'); el.className = 'hcv-ov'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Historia clínica');
    el.innerHTML = '<div class="hcv-bar"><div class="hcv-t"><b>Historia clínica</b><span><span class="hcv-who"></span><select class="hcv-src" aria-label="Qué ficha ver" hidden></select><em>Solo lectura</em></span></div>' +
      (from ? '<button type="button" class="btn small hcv-turn">Ver el turno</button>' : '') + '<button type="button" class="btn small hcv-rx">Receta / indicaciones</button><button type="button" class="btn small primary hcv-x">Cerrar</button></div>' +
      '<div class="hcv-body"><p class="small-note">Abriendo la historia de ' + esc(name || 'el paciente') + '…</p></div>';
    document.body.appendChild(el); document.body.classList.add('hcv-on');
    cur = { el, sources: [], shared: [], k: 0 };
    el.querySelector('.hcv-x').addEventListener('click', close);
    el.querySelector('.hcv-src').addEventListener('change', e => { show(+e.target.value); paint(); });
    el.querySelector('.hcv-rx').addEventListener('click', () => {
      if (!cur || !cur.sources.length) return;                     /* todavía abriendo */
      const turn = cur.sources.findIndex(s => s.turn); if (turn >= 0 && turn !== cur.k) { show(turn); paint(); }   /* a nombre del odontólogo del turno */
      let n = 0;
      const go = () => { try { const f = el.querySelector('iframe'), inner = f && f.contentWindow && f.contentWindow.App; if (inner && inner.hcvRx && f.contentDocument.body.classList.contains('hcv')) { inner.hcvRx(); return; } } catch (e) { /* cargando */ } if (n++ < 60 && el.isConnected) setTimeout(go, 150); };
      go();
    });
    const t = el.querySelector('.hcv-turn');
    if (t) t.addEventListener('click', () => {
      close();
      const d = document.createElement('button');
      if (from.id) { d.setAttribute('data-id', from.id); A.acts.openAppt(d); }
      else { d.setAttribute('data-h', from.h); d.setAttribute('data-i', from.i); d.setAttribute('data-d', from.d); A.acts.cagApptOpen(d); }
    });
    return cur;
  };

  /* devuelve false si no se puede armar acá (queda la ventana simple de antes) */
  A.hcViewer = async o => {
    const c = overlay(o.name, o.from), still = () => cur === c;
    let pid = o.pid || '', sources = [], shared = [], dni = digits(o.dni || (pid && (A.PAT(pid) || {}).dni));
    try {
      if (remote() && (o.i || dni.length >= 6)) {      /* sin documento ni turno no hay con qué buscarlo: se muestra la ficha del centro */
        const r = await api('ov_chc_full', { p_h: o.h || '', p_i: o.i ? String(o.i) : '', p_dni: dni });
        if (!still()) return true;
        if (r && r.ok) {
          dni = digits(r.dni) || dni;
          sources = arr(r.sources).map(s => Object.assign(s, { pat: s.pat || {}, pd: s.pd || {}, pros: arr(s.pros) }));
          const sh = dni.length >= 6 ? await api('ov_chc_list', { p_dni: dni }) : null;
          if (!still()) return true;
          shared = sh && sh.ok ? arr(sh.entries) : [];
        } else if (!(r && r.msg === 'nodni')) { close(); return false; }
      }
    } catch (e) {
      if (!still()) return true;
      if (/ov_chc_full|could not find|PGRST202/i.test(String((e && e.message) || ''))) { close(); return false; }
      A.toast('Sin conexión con el centro: se muestra lo que hay en este equipo.');
    }
    if (!sources.some(s => s.center)) {
      if (!pid && dni.length >= 6) pid = ((A.PATS || []).filter(p => digits(p.dni) === dni)[0] || {}).id || '';
      const l = localSource(pid); if (l) sources.push(l);
    }
    if (!sources.length) { close(); return false; }
    let k = sources.findIndex(s => s.turn && rich(s) > 0);
    if (k < 0) k = sources.reduce((best, s, i) => (rich(s) > rich(sources[best]) ? i : best), 0);
    c.sources = sources; c.shared = shared; c.k = k;
    show(k); paint();
    return true;
  };

  /* ---------- el odontólogo vinculado decide: por defecto la secretaría ve sus historias; puede no permitirlo ---------- */
  let mine = null, loading = false;
  const loadMine = async () => {
    if (loading || !remote()) return; loading = true;
    try { const r = await api('ov_center_hc_mine'); mine = arr(r); } catch (e) { mine = []; }
    loading = false;
    if (S.modal && S.modal.type === 'ctr') A.renderModal(); else if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan();
  };
  A.ctrHcHTML = lk => {
    if (!lk || lk.status !== 'activo') return '';
    if (mine === null) { loadMine(); return ''; }
    if (!mine.length) return '';
    return '<h3 class="sl-h">Historias clínicas</h3>' + mine.map(m => '<label class="chk"><input type="checkbox" data-chg="ctrHcOff" data-c="' + esc(m.center) + '"' + (m.off ? '' : ' checked') + '> La secretaría del centro puede ver las historias clínicas de mis pacientes del centro</label>').join('') +
      '<p class="small-note">Las ve en solo lectura, sin tu cuenta ni tus precios. Si no querés, destildalo.</p>';
  };
  const setOff = async (center, off) => {
    try { if (!(await api('ov_center_hc_optout', { p_center: center, p_off: off }))) throw new Error('no'); arr(mine).forEach(m => { if (m.center === center) m.off = off; });
      A.toast(off ? 'Listo: la secretaría ya no ve tus historias.' : 'Listo: la secretaría puede ver tus historias.'); return true;
    } catch (e) { A.toast('No se pudo guardar. Revisá la conexión y probá de nuevo.'); return false; }
  };
  A.chg.ctrHcOff = async el => { if (!(await setOff(el.getAttribute('data-c'), !el.checked))) el.checked = !el.checked; };

  /* se le avisa una sola vez */
  MF.ctrHcAviso = m => A.modalShell('Historias clínicas y el centro', '<p class="m-lead">Desde ahora la secretaría de <b>' + esc(m.name || 'tu centro') + '</b> puede ver las historias clínicas de tus pacientes del centro, en solo lectura y sin tu cuenta ni tus precios.</p><p class="small-note">Lo podés cambiar cuando quieras en «Centro odontológico».</p>',
    '<button class="btn" data-act="ctrHcNo">No permitir</button><button class="btn primary" data-act="closeModal">Entendido</button>');
  A.acts.ctrHcNo = async () => { const m = S.modal; if (!m || m.type !== 'ctrHcAviso') return; if (await setOff(m.center, true)) A.closeModal(); };
  let warned = false;
  const warn = async () => {
    if (warned || S.modal || !remote() || !(A.centroLink && A.centroLink())) return;
    const key = 'odontovoz.hcAviso.' + ((A.ownerId && A.ownerId()) || '');
    if (localStorage.getItem(key)) { warned = true; return; }
    warned = true;
    let r; try { r = arr(await api('ov_center_hc_mine')); } catch (e) { warned = false; return; }      /* sin el SQL nuevo: se avisa cuando esté */
    mine = r; const m = r.filter(x => !x.off)[0];
    if (!m || S.modal) { warned = false; return; }
    localStorage.setItem(key, '1'); S.modal = { type: 'ctrHcAviso', center: m.center, name: m.name }; A.renderModal();
  };
  A.ctrHcWarn = warn;
  setTimeout(() => warn(), 9000);
  const arPrev = A.afterRefresh; A.afterRefresh = function () { const r = arPrev ? arPrev.apply(this, arguments) : undefined; if (!warned && S.tab === 'inicio') setTimeout(warn, 1500); return r; };

  const css = document.createElement('style');
  css.textContent = '.hcv-ov{position:fixed;inset:0;z-index:400;background:var(--bg,var(--surface));display:flex;flex-direction:column;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}' +
    '.hcv-bar{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--line);background:var(--surface);color:var(--ink)}' +
    '.hcv-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.hcv-t>span{display:flex;align-items:center;gap:8px;flex-wrap:wrap;color:var(--ink-2);font-size:.85em}' +
    '.hcv-t em{font-style:normal;background:var(--accent-soft);color:var(--ink);border-radius:20px;padding:1px 9px}.hcv-src{width:auto;max-width:100%;padding:3px 8px}' +
    '.hcv-body{flex:1;min-height:0;display:flex;flex-direction:column}.hcv-body>p{margin:16px}.hcv-f{flex:1;width:100%;border:0;background:var(--bg,var(--surface))}' +
    'body.hcv-on{overflow:hidden}';
  document.body.appendChild(css);
})();
