/* ===== 1.69: Centro odontológico (vínculo de cuentas): un centro habilitado por ROAN tiene un código; cada odontólogo, con su cuenta propia, se une con ese código (o con su invitación personal) y el centro lo aprueba. Nada de lo existente cambia ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, CL = A.cloud, esc = A.esc, $ = q => document.querySelector(q);
  if (!CL || !CL.api) return;
  const PUBLIC = 'https://odontovoz.com.ar/';
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* nada */ } } };
  const real = () => !!(CL.session && CL.conf && CL.conf() && !A.DEMO && !CL.readonly);
  const lic = () => CL.lic || null;
  const isOwner = () => !!(CL.session && CL.session.user && CL.ownerId && CL.session.user.id === CL.ownerId);
  /* ¿esta cuenta es un centro (lo habilita ROAN desde el panel)? */
  A.centroOn = () => !!(real() && lic() && lic().centro === true);
  /* administran el centro: el titular de la cuenta, sus socios (equipo) y los odontólogos con el rol «Administra el centro» (el servidor lo decide; acá solo se abre la ventana) */
  /* 1.147: también las personas del equipo de la cuenta del centro con «acceso total» (Administración lo trae; a la Secretaría se le da con el tilde) */
  const isStaff = () => !!(A.centroOn() && A.memberRaw && A.memberRaw() && A.perm && A.perm('ctr'));
  const canSee = () => isOwner() || !!(A.isSocio && A.isSocio()) || isStaff();
  const linked = () => ls.get('odontovoz.centroLink', '') === '1';
  const shown = () => real() && canSee() && (A.centroOn() || linked() || !!(info && (info.center || info.link)));
  let info = null, msg = '', pre = '', tok = '', draft = {}, invs = null;
  /* el centro es un consultorio más de la cuenta del odontólogo (usa los varios consultorios de siempre): horarios propios, color en la agenda y filtro */
  A.centroLocId = () => (A.CFG.centroLoc && A.locById && A.locById(A.CFG.centroLoc)) ? A.CFG.centroLoc : null;
  const isCentroLoc = l => !!l && l.kind === 'institucion' && l.notes === 'Centro odontológico';
  /* ¿la cuenta nunca usó un consultorio propio? Sin dirección, sin turnos propios y sin horarios (o con los que la app ponía de fábrica).
     El nombre solo no alcanza: muchos ponen el suyo al crear la cuenta. Desde 1.165 las cuentas nuevas no traen horarios (A.CFG.sinFab) */
  const FABRICA = JSON.stringify([[540, 780], [900, 1140]]);
  const sinConsultorio = () => {
    if (!CL.pulled) return false;                 /* un equipo que todavía no bajó los datos no decide nada */
    const p = A.PROS[0] || {}, sc = p.sched || {}, days = Object.keys(sc).filter(k => (sc[k] || []).length);
    if (A.CFG.addr) return false;
    if (Object.keys(S.days || {}).some(d => (S.days[d] || []).some(a => a && a.type !== 'block' && !a.centro))) return false;
    return !days.length || (!A.CFG.sinFab && !!p.blank && days.join() === '1,2,3,4,5' && days.every(k => JSON.stringify(sc[k].map(r => [r[0], r[1]])) === FABRICA));
  };
  /* 1.165: cuentas que ya estaban en un centro con dos consultorios: si el propio es el que armó la app y nunca se usó, se saca.
     Se mira una sola vez por cuenta (después, lo que haya lo cargó la persona) */
  A.centroLimpiar = () => {
    const cl = A.centroLocId(), p = A.PROS[0];
    if (!cl || !p || !CL.pulled || A.centroOn() || A.ctrMulti() || A.CFG.sinFab || (S.setup && S.setup.type === 'empresa')) return false;
    const L = A.locs(), own = L.filter(l => l.id !== cl), o = own[0];
    A.CFG.sinFab = 1; (A.saveNow || A.save)();
    if (own.length !== 1 || isCentroLoc(o) || (o.kind && o.kind !== 'propio') || o.addr || A.CFG.addr || !p.blank) return false;
    if (Object.keys(S.days || {}).some(d => (S.days[d] || []).some(a => a && a.type !== 'block' && !a.centro && A.locOf(a) !== cl))) return false;
    if ((p.extra || []).some(x => (x.r || []).some(r => r[2] !== cl))) return false;
    const sc = p.sched || {}, mias = {}; Object.keys(sc).forEach(d => { const r = (sc[d] || []).filter(x => x[2] !== cl); if (r.length) mias[d] = r; });
    const days = Object.keys(mias);
    if (days.length && !(days.join() === '1,2,3,4,5' && days.every(d => JSON.stringify(mias[d].map(r => [r[0], r[1]])) === FABRICA))) return false;
    Object.keys(sc).forEach(d => { sc[d] = (sc[d] || []).filter(x => x[2] === cl); if (!sc[d].length) delete sc[d]; });
    A.CFG.locs = L.filter(l => l.id === cl); A.CFG.sinCons = true; delete S.locSel;
    if (A.dropDayCache) A.dropDayCache(); (A.saveNow || A.save)(); return true;
  };
  /* 1.114: une los consultorios del centro repetidos (dos equipos lo crearon a la vez): los turnos y horarios pasan al que queda */
  A.centroDedupe = () => {
    const L = A.locs ? A.locs() : []; const all = L.filter(isCentroLoc); if (all.length < 2) return 0;
    const keep = all.filter(l => l.id === A.CFG.centroLoc)[0] || all[0], dups = all.filter(l => l !== keep), ids = {}; dups.forEach(d => { ids[d.id] = 1; });
    Object.keys(S.days || {}).forEach(d => (S.days[d] || []).forEach(a => { if (a && ids[a.loc]) a.loc = keep.id; }));
    (A.PROS || []).forEach(p => { const sc = p.sched; if (!sc) return; Object.keys(sc).forEach(d => { const seen = {}, out = []; (sc[d] || []).forEach(r => { const rr = ids[r[2]] ? [r[0], r[1], keep.id] : r, k = rr[0] + '-' + rr[1] + '-' + rr[2]; if (!seen[k]) { seen[k] = 1; out.push(rr); } }); sc[d] = out; }); });
    A.CFG.locs = L.filter(l => !ids[l.id]); A.CFG.centroLoc = keep.id; (A.saveNow || A.save)(); return dups.length;
  };
  /* 1.166.5: ¿ya bajó lo que la cuenta tiene guardado en la nube? Hasta entonces no se arma ni se borra nada */
  const alDia = () => !(CL.session && CL.sync && !A.DEMO) || !!CL.pulled;
  A.ctrAlDia = alDia;
  /* 1.166.5: cada vez que se entraba con la bajada lenta, la app armaba sola un «Mi consultorio» que quedaba sumado en la nube.
     Se sacan esos, y solo esos: con el nombre y color automáticos, sin dirección, sin horarios y sin nada anotado. Los que creó la persona llevan «mio» */
  A.centroFantasmas = () => {
    const cl = A.centroLocId(), p = A.PROS[0];
    if (!cl || !p || !CL.pulled || A.centroOn() || A.ctrMulti() || A.CFG.addr || (S.setup && S.setup.type === 'empresa')) return 0;
    const L = A.locs();
    const horas = id => { const sc = p.sched || {}, o = {}; Object.keys(sc).forEach(d => { const r = (sc[d] || []).filter(x => x[2] === id); if (r.length) o[d] = r; }); return o; };
    const sinHoras = id => {
      if ((p.extra || []).some(x => (x.r || []).some(r => r[2] === id))) return false;
      const o = horas(id), days = Object.keys(o);
      return !days.length || (!!p.blank && days.join() === '1,2,3,4,5' && days.every(d => JSON.stringify(o[d].map(r => [r[0], r[1]])) === FABRICA));
    };
    let ref = null;
    const sinUso = id => {
      if (ref === null) ref = JSON.stringify([S.pd || {}, S.cash || null, S.liq || null, S.days || {}]);
      if (ref.indexOf('"' + id + '"') >= 0) return false;
      return !Object.keys(S.days || {}).some(d => (S.days[d] || []).some(a => a && a.type !== 'block' && !a.centro && A.locOf(a) === id));
    };
    const fant = L.filter(l => l.id !== cl && !l.mio && !isCentroLoc(l) && (!l.kind || l.kind === 'propio') && !l.addr && !l.notes && l.color === '#0b6b6f' && (l.name === 'Mi consultorio' || l.name === A.CLINIC) && sinHoras(l.id) && sinUso(l.id));
    if (!fant.length) return 0;
    const ids = {}; fant.forEach(l => { ids[l.id] = 1; });
    const sc = p.sched || {}; Object.keys(sc).forEach(d => { sc[d] = (sc[d] || []).filter(r => !ids[r[2]]); if (!sc[d].length) delete sc[d]; });
    A.CFG.locs = L.filter(l => !ids[l.id]); if (!A.CFG.locs.some(l => l.id !== cl)) A.CFG.sinCons = true; delete S.locSel;
    if (A.dropDayCache) A.dropDayCache(); (A.saveNow || A.save)(); return fant.length;
  };
  /* 1.164: cuenta de odontólogo con varios profesionales (tipo «Centro odontológico» o sin configurar): al Centro en red va SOLO el dueño */
  A.ctrMulti = () => !A.centroOn() && !(A.isSolo && A.isSolo()) && (A.PROS || []).length > 1;
  A.ctrRep = () => {
    const L = A.PROS || [];
    if (!A.ctrMulti()) return (A.myProId && A.PRO && A.PRO(A.myProId())) || L[0] || null;
    /* el que eligió; si no, «Atendo como…»; si no, el primer profesional cargado (el dueño que se anotó al crear la cuenta) */
    const id = A.CFG.ctrPro || A.CFG.ownerPro || '';
    return L.filter(p => p.id === id)[0] || L.filter(p => !(p.blank && !p.custom && p.name === 'Profesional'))[0] || L[0] || null;
  };
  /* ¿este turno se muestra en el centro? Con un solo profesional, como siempre (todo menos lo de otro consultorio propio) */
  A.ctrMine = a => {
    const cl = A.centroLocId();
    if (!A.ctrMulti()) return !(cl && a.loc && a.loc !== cl);
    const rep = A.ctrRep(); if (!rep || !cl || a.pro !== rep.id) return false;
    if (a.centro) return true;                                   /* lo que dio el centro */
    /* si tiene otros horarios (los de su propia clínica), va solo lo que cae en sus horarios del centro: sus otros pacientes no se ven */
    const sc = rep.sched || {}; if (!Object.keys(sc).some(k => (sc[k] || []).some(r => r[2] !== cl))) return !a.loc || a.loc === cl;
    return (A.hoursFor(rep, a.date) || []).some(r => r[2] === cl && r[0] <= a.start && a.start < r[1]);
  };
  A.ctrWhoHTML = () => {
    if (!A.ctrMulti()) return '';
    const rep = A.ctrRep();
    return '<div class="field ctr-who"><label>En el centro, ¿cuál sos vos?</label><select data-chg="ctrWho" aria-label="En el centro, cuál sos vos">' + A.PROS.map(p => '<option value="' + esc(p.id) + '"' + (rep && rep.id === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select><p class="small-note">Tu cuenta tiene varios profesionales: en Centro en red aparecés <b>solo vos</b> (tus horarios, turnos y pacientes). Lo de los demás no se publica.</p></div>';
  };
  A.chg.ctrWho = el => {
    if (el.value) A.CFG.ctrPro = el.value; else delete A.CFG.ctrPro;
    (A.saveNow || A.save)(); if (A.dropDayCache) A.dropDayCache();
    if ($('#ctrCode')) draft = { code: $('#ctrCode').value, name: '', room: ($('#ctrRoom') || {}).value || '' };
    if (S.modal && S.modal.type === 'cagHrs' && A.acts.cagHrs) A.acts.cagHrs(); else if (S.modal) A.renderModal(); if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan();
    try { if (A.tnPublish) A.tnPublish(true); if (A.cagPublish) A.cagPublish(true); } catch (e) { /* nada */ }
  };
  A.centroEnsureLoc = name => {
    /* 1.163.1: en cualquier cuenta de odontólogo, también si quedó como «Centro odontológico» o sin configurar (antes solo «profesional», y no podían cargar horarios) */
    if (!A.locs || !A.PROS[0] || A.centroOn() || (S.setup && S.setup.type === 'empresa')) return null;
    if (A.centroLocId()) return A.CFG.centroLoc;
    if (!alDia()) return null;                  /* 1.166.5: primero, que baje la cuenta */
    const L = A.locs();
    /* 1.114: si ya hay un consultorio del centro (por ejemplo, creado desde otro equipo) se usa ese y no se crea otro */
    const ya = L.filter(isCentroLoc)[0]; if (ya) { A.CFG.centroLoc = ya.id; (A.saveNow || A.save)(); return ya.id; }
    if (!L.length && !A.ctrMulti() && sinConsultorio()) { A.PROS[0].sched = {}; A.CFG.sinCons = true; }      /* 1.164: nunca configuró un consultorio: no se le inventa uno */
    if (CL.pulled) A.CFG.sinFab = 1;
    if (!L.length && !A.ctrMulti() && !A.CFG.sinCons) {                        /* la primera vez: el consultorio de siempre pasa a ser el consultorio 1 con sus horarios */
      const id0 = 'c' + Date.now().toString(36); L.push({ id: id0, name: A.CLINIC || 'Mi consultorio', addr: A.CFG.addr || '', color: '#0b6b6f', kind: 'propio', pct: 100, notes: '' });
      const pr = A.PROS[0], sc = pr.sched || (pr.sched = {}); Object.keys(sc).forEach(d => { sc[d] = (sc[d] || []).map(r => [r[0], r[1], r[2] || id0]); });
    }
    const id = 'c' + (Date.now() + 1).toString(36); L.push({ id, name: String(name || 'Centro odontológico').slice(0, 40), addr: '', color: '#c2571a', kind: 'institucion', pct: 100, notes: 'Centro odontológico' });
    A.CFG.centroLoc = id; (A.saveNow || A.save)(); return id;
  };
  A.centroInfo = () => info;
  A.centroLink = () => (info && info.link && info.link.status === 'activo' ? info.link : null);
  A.centroActive = () => !!(info && (info.center || (info.link && info.link.status === 'activo')));
  A.ctrExtra = A.ctrExtra || [];                       /* otros módulos suman secciones a la ventana del centro */
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  /* el nombre de relleno («Dr/a.», «Profesional») no se manda: pisaba el que el centro puso en la invitación */
  const myName = () => { try { const p = A.ctrRep(), n = String((p && p.name) || '').trim(); return /^(dr\/a|dra?|od|profesional)\.?$/i.test(n) ? '' : n; } catch (e) { return ''; } };
  async function load() {
    if (!(real() && canSee())) { info = null; menu(); return null; }      /* una sola consulta al abrir: así el vínculo se ve también desde otro equipo */
    try { info = await api('ov_center_me'); if (info && info.link) ls.set('odontovoz.centroLink', '1'); else if (!A.centroOn()) ls.set('odontovoz.centroLink', ''); }
    catch (e) { info = null; if (S.modal && S.modal.type === 'ctr') msg = 'No se pudo traer la información del centro.'; }
    acomodar();
    /* 1.163: matrícula de cada odontólogo (sale en la ficha que se imprime en el centro); sin el SQL nuevo no se muestra */
    mats = null; if (info && info.center) { try { const r = await api('ov_center_mats'); mats = r && typeof r === 'object' && !Array.isArray(r) ? r : null; } catch (e) { /* falta centro-web */ } }
    menu(); if (S.modal && S.modal.type === 'ctr') A.renderModal(); if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan(); return info;
  }
  A.centroLoad = load;
  /* lo del consultorio del centro dentro de la cuenta. Si todavía no bajaron los datos, se prueba de nuevo en un rato */
  let espera = 0;
  function acomodar() {
    clearTimeout(espera);
    if (!info) return;                          /* 1.166.5: si la consulta falló no se toca nada (antes la cuenta «se iba» del centro) */
    if (!alDia()) { espera = setTimeout(acomodar, 2000); return; }
    try {
      const lk = info.link;
      if (lk && lk.status === 'activo' && !A.centroLocId()) { const id = A.centroEnsureLoc('Centro · ' + (lk.name || 'odontológico')); if (id) { A.toast('Se creó el consultorio «' + (A.locById(id) || {}).name + '» en tu agenda. Cargá tus horarios en «Centro en red»: son los que ve el turnero del centro.'); if (A.tnPublish) A.tnPublish(true); A.refresh(); } }
      if (lk && lk.status === 'activo') {
        const n = A.centroDedupe(); if (n) A.toast('Se unieron los consultorios repetidos del centro.');
        const f = A.centroFantasmas(), v = A.centroLimpiar();
        if (f || v) { A.toast('Sacamos el consultorio propio que la app había armado sola y no usabas. Si tenés uno, activalo en Ajustes › Consultorio propio.', null, 12000); if (A.tnPublish) A.tnPublish(true); if (A.cagPublish) A.cagPublish(true); A.refresh(); }
        const cl = A.centroLocId() && A.locById(A.centroLocId()); if (cl && lk.name && /^Centro · odontológico$/.test(cl.name || '')) { cl.name = ('Centro · ' + lk.name).slice(0, 40); (A.saveNow || A.save)(); }
      }
      if (!lk && A.CFG.centroLoc && !A.centroOn()) { delete A.CFG.centroLoc; delete A.CFG.sinCons; (A.saveNow || A.save)(); if (A.tnPublish) A.tnPublish(true); }      /* se fue del centro: sus horas vuelven a ser comunes */
    } catch (e) { if (A.logError) A.logError('centro', e); }
  }

  /* ---------- ventana ---------- */
  const stTxt = s => (s === 'activo' ? 'Aprobado' : s === 'pendiente' ? 'Esperando aprobación' : s);
  const linkOf = (code, t) => PUBLIC + 'app/?centro=' + encodeURIComponent(code) + (t ? '&i=' + encodeURIComponent(t) : '');
  let mats = null;
  const matField = l => { if (!mats || l.status !== 'activo') return ''; const x = mats[l.member] || {}; return '<label class="ctr-room ctr-nom">Matrícula <input id="ctrM' + esc(l.member) + '" data-was="' + esc(x.typed || '') + '" value="' + esc(x.typed || '') + '" maxlength="30" placeholder="' + esc(x.own ? 'La que cargó: ' + x.own : 'Falta: escribila acá') + '"></label>'; };
  /* 1.102.11: las dos vistas de «quién sos» se comparten con la pantalla nueva del centro */
  const linksHTML = c => ((c.links || []).length ? '<ul class="sl-ul">' + c.links.map(l => '<li class="sl-row"><div class="sl-who"><b>' + esc(l.name || l.email || 'Odontólogo') + '</b><span>' + esc(l.email || '') + ' · ' + esc(stTxt(l.status)) + (l.admin ? ' · <b>Administra el centro</b>' : '') + '</span></div><div class="sl-b"><label class="ctr-room ctr-nom">Nombre en el centro <input id="ctrN' + esc(l.member) + '" data-was="' + esc(l.name || '') + '" value="' + esc(l.name || '') + '" maxlength="60"></label><label class="ctr-room">Consultorio <input id="ctrR' + esc(l.member) + '" value="' + esc(l.room || '') + '" maxlength="30"></label>' + matField(l) +
          '<button class="btn small primary" data-act="ctrSet" data-m="' + esc(l.member) + '" data-st="activo">' + (l.status === 'activo' ? 'Guardar' : 'Aprobar') + '</button>' + (l.status === 'activo' ? '<button class="btn small" data-act="ctrAdm" data-m="' + esc(l.member) + '" data-on="' + (l.admin ? '0' : '1') + '">' + (l.admin ? 'Quitar rol de administrador' : 'Hacer administrador') + '</button>' : '') + '<button class="btn small danger" data-act="ctrSet" data-m="' + esc(l.member) + '" data-st="baja">Quitar</button></div></li>').join('') + '</ul>'
          : '<p class="small-note">Todavía no se unió nadie.</p>');
  A.ctrLinksHTML = () => (info && info.center ? linksHTML(info.center) : '');
  const linkedHTML = lk => '<p class="m-lead">Estás vinculado a <b>' + esc(lk.name || 'un centro odontológico') + '</b>.</p>' +
        '<div class="ctr-code"><span>Tu consultorio</span><b>' + esc(lk.room || '—') + '</b></div>' +
        '<p class="small-note">Estado: <b>' + esc(stTxt(lk.status)) + '</b>. Tu agenda, tu caja, tu stock y tus notas privadas siguen siendo solo tuyos.</p>' +
        (lk.status === 'activo' && lk.code && lk.h ? '<h3 class="sl-h">Tu link personal para el centro</h3><p class="small-note">Mandáselo a tus pacientes: ven solo tus horarios del consultorio del centro y piden turno con vos.</p><div class="row-btns"><button class="btn small primary" data-act="ctrCopy" data-t="' + esc(PUBLIC + 'centro.html?c=' + lk.code + '&d=' + lk.h) + '">Copiar mi link personal</button><button class="btn small" data-act="ctrWa" data-t="' + esc(PUBLIC + 'centro.html?c=' + lk.code + '&d=' + lk.h) + '">Mandar por WhatsApp</button></div>' : '') +
        (A.ctrHcHTML ? A.ctrHcHTML(lk) : '') +
        '<div class="row-btns"><button class="btn small danger" data-act="ctrLeave">Salir del centro</button></div>';
  const joinHTML = () => '<p class="m-lead">Unite al centro donde atendés con el código que te dio el centro.</p>' +
        '<div class="field"><label for="ctrCode">Código del centro</label><input id="ctrCode" value="' + esc(draft.code || pre) + '" maxlength="12" autocapitalize="characters" placeholder="Ej.: C7K2M9QX"></div>' +
        '<div class="field"><label for="ctrName">Tu nombre (como te ve el centro)</label><input id="ctrName" value="' + esc(draft.name || (tok ? '' : myName())) + '" maxlength="60"></div>' +
        '<div class="field"><label for="ctrRoom">Tu número de consultorio</label><input id="ctrRoom" value="' + esc(draft.room || '') + '" maxlength="30" placeholder="Ej.: 5"></div>' +
        A.ctrWhoHTML() + (tok ? '<p class="small-note">Tenés una invitación personal del centro: si dejás nombre y consultorio vacíos, se usan los que el centro puso.</p>' : '') +
        '<div class="row-btns"><button class="btn primary" data-act="ctrJoin">' + (tok ? 'Unirme al centro' : 'Enviar solicitud') + '</button></div>';
  A.ctrLinkedHTML = () => (info && info.link ? linkedHTML(info.link) : '');
  A.ctrJoinHTML = joinHTML;
  A.ctrPre = () => pre;
  A.ctrMsg = () => msg;
  MF.ctr = () => {
    let b = '';
    const c = info && info.center, lk = info && info.link;
    if (c) {
      const url = linkOf(c.code);
      b = (pre ? '<p class="m-msg">Esta cuenta ya es un centro y no puede unirse a otro. Para sumarte como odontólogo, entrá con tu cuenta de odontólogo (otro mail).</p>' : '') + '<div class="row-btns"><button class="btn primary" data-act="ctrToPanel">Abrir la agenda del centro</button></div><p class="m-lead">Este es tu centro. Los odontólogos se unen con su propia cuenta: ellos manejan su agenda, su caja y su stock; vos ves quién está vinculado.</p>' +
        '<div class="ctr-code"><span>Código del centro</span><b>' + esc(c.code) + '</b></div>' +
        '<div class="row-btns"><button class="btn small primary" data-act="ctrCopy" data-t="' + esc(url) + '">Copiar el link para invitar</button><button class="btn small" data-act="ctrCopy" data-t="' + esc(PUBLIC + 'centro.html?c=' + c.code) + '">Copiar el link del turnero del centro</button></div>' +
        '<p class="small-note">El link del turnero es el que ven los pacientes para pedir turno con cualquier odontólogo del centro (nuevo o ya atendido).</p>' +
        '<h3 class="sl-h">Odontólogos del centro</h3>' +
        linksHTML(c) +
        '<p class="small-note"><b>Quiénes administran el centro:</b> la cuenta del centro, sus usuarios socios (Menú › Usuarios del equipo › «Dueño/a (socio/a)») y los odontólogos con el rol de administrador. Todos ven y manejan esta ventana por igual.</p>' +
        '<h3 class="sl-h">Invitar a todos de una vez</h3>' +
        '<div class="field"><label for="ctrInv">Una línea por odontólogo: nombre y consultorio</label><textarea id="ctrInv" rows="4" placeholder="Dra. Pérez, 5&#10;Dr. Ruiz, 7">' + esc(draft.inv || '') + '</textarea></div>' +
        '<label class="chk"><input type="checkbox" id="ctrInvAdm"> Estas invitaciones son para socios: van a poder administrar el centro</label>' +
        '<div class="row-btns"><button class="btn small primary" data-act="ctrInvite">Crear invitaciones</button>' + (invs && invs.length ? '<button class="btn small" data-act="ctrCopyAll">Copiar todas para WhatsApp</button>' : '') + '</div>' +
        (invs && invs.length ? '<ul class="sl-ul">' + invs.map(i => '<li class="sl-row"><div class="sl-who"><b>' + esc(i.name) + '</b><span>Consultorio ' + esc(i.room || '—') + '</span></div><div class="sl-b"><button class="btn small" data-act="ctrCopy" data-t="' + esc(linkOf(c.code, i.token)) + '">Copiar link personal</button></div></li>').join('') + '</ul><p class="small-note">Cada link es personal: quien lo abre, entra con su cuenta y queda aprobado con ese nombre y consultorio.</p>' : '');
    } else if (lk) {
      b = linkedHTML(lk);
    } else {
      b = joinHTML();
    }
    if (c || (lk && lk.status === 'activo')) b += A.ctrExtra.map(f => { try { return f(); } catch (e) { return ''; } }).join('');
    return A.modalShell('Centro en red', b + (msg ? '<p class="m-msg">' + esc(msg) + '</p>' : ''), '<button class="btn primary" data-act="closeModal">Listo</button>', true);
  };
  A.acts.ctrToPanel = () => { S.modal = null; A.renderModal(); if (A.acts.cagOpen) A.acts.cagOpen(); };
  A.acts.ctrOpen = async () => { msg = ''; if (!real()) { A.toast('Entrá con tu cuenta para unirte a un centro.'); return; } S.modal = { type: 'ctr' }; A.renderModal(); await load(); };
  A.acts.ctrJoin = async () => {
    const code = (($('#ctrCode') || {}).value || '').trim(), name = (($('#ctrName') || {}).value || '').trim(), room = (($('#ctrRoom') || {}).value || '').trim();
    draft = { code, name, room };
    if (!code) { msg = 'Escribí el código del centro.'; A.renderModal(); if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan(); return; }
    if (!room && !tok) { msg = 'Escribí tu número de consultorio.'; A.renderModal(); if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan(); return; }
    try { const r = await api('ov_center_join', { p_code: code, p_name: name, p_room: room, p_token: tok || null }); if (r && r.ok) { ls.set('odontovoz.centroLink', '1'); try { localStorage.removeItem('odontovoz.ctrPend'); } catch (e) { /* nada */ } msg = ''; pre = ''; tok = ''; draft = {}; A.toast(r.status === 'activo' ? 'Listo: ya sos parte del centro.' : 'Solicitud enviada. El centro tiene que aprobarla.'); } else msg = (r && r.msg) || 'No se pudo enviar.'; }
    catch (e) { msg = 'No se pudo enviar. Revisá la conexión.'; }
    await load(); A.renderModal(); if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan();
  };
  A.acts.ctrSet = async el => {
    const m = el.getAttribute('data-m'), st = el.getAttribute('data-st'), li = el.closest('li'), field = p => (li && li.querySelector('[id="' + p + m + '"]')) || {};   /* la lista puede estar en la vista y en una ventana */
    const room = (field('ctrR').value || '').trim(), nm = (field('ctrN').value || '').trim(), was = field('ctrN').getAttribute ? field('ctrN').getAttribute('data-was') : '';
    if (st === 'baja' && !window.confirm('¿Quitar a este odontólogo del centro?')) return;
    try {
      await api('ov_center_set', { p_member: m, p_status: st, p_room: room || null }); msg = '';
      const mi = field('ctrM');
      if (st !== 'baja' && mi.getAttribute && mi.value.trim() !== mi.getAttribute('data-was')) { try { if (await api('ov_center_mat_set', { p_member: m, p_mat: mi.value.trim() })) A.toast('Matrícula guardada.'); } catch (e) { A.toast('No se pudo guardar la matrícula.'); } }
      if (st !== 'baja' && nm && nm !== was) {
        if (nm.length < 2) A.toast('El nombre es muy corto: quedó el anterior.');
        else { try { if (await api('ov_center_rename', { p_member: m, p_name: nm })) A.toast('Listo: en el centro figura como «' + nm + '».'); else A.toast('No se pudo cambiar el nombre.'); } catch (e) { A.toast(e.status === 404 || /could not find the function|schema cache/i.test(String(e.message)) ? 'Falta correr el SQL nuevo en Supabase (centro-nombre.sql).' : 'No se pudo cambiar el nombre.'); } }
      }
    } catch (e) { msg = 'No se pudo guardar.'; }
    await load(); A.renderModal();
  };
  A.acts.ctrAdm = async el => {
    const m = el.getAttribute('data-m'), on = el.getAttribute('data-on') === '1';
    if (!window.confirm(on ? '¿Darle control total del centro a este odontólogo? Va a poder aprobar, quitar y dar roles, igual que vos.' : '¿Sacarle el rol de administrador?')) return;
    try { await api('ov_center_admin_set', { p_member: m, p_on: on }); msg = ''; } catch (e) { msg = 'No se pudo cambiar el rol.'; }
    await load(); A.renderModal();
  };
  A.acts.ctrInvite = async () => {
    const txt = (($('#ctrInv') || {}).value || ''); draft.inv = txt;
    const list = txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const p = l.split(/[,;\t]/); return { name: (p[0] || '').trim(), room: (p.slice(1).join(' ') || '').trim(), admin: !!($('#ctrInvAdm') || {}).checked }; }).filter(x => x.name.length >= 2);
    if (!list.length) { msg = 'Escribí al menos un odontólogo (una línea por cada uno).'; A.renderModal(); return; }
    try { invs = await api('ov_center_invite', { p_list: list }); msg = ''; draft.inv = ''; A.toast('Invitaciones creadas.'); } catch (e) { msg = 'No se pudieron crear las invitaciones.'; }
    A.renderModal();
  };
  A.acts.ctrCopyAll = () => {
    const c = info && info.center; if (!c || !invs) return; const t = invs.map(i => i.name + (i.room ? ' (consultorio ' + i.room + ')' : '') + ': ' + linkOf(c.code, i.token)).join('\n');
    try { navigator.clipboard.writeText(t).then(() => A.toast('Copiado: pegalo en WhatsApp.'), () => A.toast('No se pudo copiar.')); } catch (e) { A.toast('No se pudo copiar.'); }
  };
  A.acts.ctrLeave = async () => {
    if (!window.confirm('¿Salir del centro? Tu cuenta y tus datos siguen siendo tuyos.')) return;
    try { await api('ov_center_leave'); ls.set('odontovoz.centroLink', ''); info = null; msg = ''; delete A.CFG.centroLoc; delete A.CFG.sinCons; (A.saveNow || A.save)(); if (A.tnPublish) A.tnPublish(true); } catch (e) { msg = 'No se pudo salir.'; }
    S.modal = null; A.renderModal(); A.toast('Saliste del centro.'); menu();
  };
  A.acts.ctrWa = el => { const u = el.getAttribute('data-t'); const t = 'Podés pedir turno conmigo en el centro desde acá: ' + u; try { window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank'); } catch (e) { A.toast('No se pudo abrir WhatsApp.'); } };
  A.acts.ctrCopy = el => { const u = el.getAttribute('data-t'); try { navigator.clipboard.writeText(u).then(() => A.toast('Link copiado.'), () => A.toast('Copialo a mano: ' + u)); } catch (e) { A.toast('Copialo a mano: ' + u); } };

  /* ---------- entrada en el menú: solo si la cuenta es un centro o ya está vinculada ---------- */
  const ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18M5 21V8l7-4 7 4v13"/><path d="M9 21v-5h6v5M9 11h.01M15 11h.01"/></svg>';
  function menu() {
    const nav = $('#gearMenu .dr-nav'); if (!nav) return; const ex = $('#drCentro');
    if (!shown()) { if (ex) ex.remove(); return; }
    if (ex) return;
    nav.insertAdjacentHTML('afterbegin', '<button class="dnav" id="drCentro" data-act="ctrOpen">' + ICO + '<span class="t">Centro en red</span></button>');
  }
  const arPrev = A.afterRefresh; A.afterRefresh = function () { if (arPrev) arPrev.apply(this, arguments); try { menu(); } catch (e) { /* nada */ } };
  setTimeout(load, 4000); setInterval(() => { if ((shown() || linked()) && !document.hidden) load(); }, 3 * 60000);   /* 1.149: también el vinculado, para enterarse de una SalaVoz nueva */

  /* el link de invitación: /app/?centro=CODIGO (y &i=INVITACION personal) abre «Unirme» con todo puesto.
     1.102.10: la invitación se guarda y se espera a que la persona entre con su cuenta (antes se perdía si tardaba más de un minuto o cerraba la app) */
  const clean = (v, n) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, n);
  const pend = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
  try {
    const q = new URLSearchParams(location.search), code = q.get('centro');
    if (code) {
      pend('odontovoz.ctrPend', { code: clean(code, 12), tok: clean(q.get('i'), 12), at: Date.now() });
      q.delete('centro'); q.delete('i'); const qs = q.toString(); history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    }
    const P = pend('odontovoz.ctrPend');
    if (P && P.code && Date.now() - (P.at || 0) < 14 * 864e5) {
      pre = P.code; tok = P.tok || '';
      let asked = false;
      const t = setInterval(async () => {
        if (!real()) { if (!asked && document.querySelector('#view-login, .login, #loginBox')) { asked = true; A.toast('Entrá con tu cuenta para unirte al centro: la invitación queda guardada.'); } return; }
        clearInterval(t);
        await load();
        if (linked() || (info && info.link)) { pend('odontovoz.ctrPend', null); return; }
        pend('odontovoz.ctrPend', null); A.acts.ctrOpen();
      }, 1500);
    } else if (P) pend('odontovoz.ctrPend', null);
  } catch (e) { /* nada */ }

  const css = document.createElement('style'); css.id = 'ovApp158';
  css.textContent = '.ctr-code{display:flex;flex-direction:column;gap:2px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2);padding:10px 14px;margin:10px 0}.ctr-code span{font-size:12.5px;color:var(--ink-2)}.ctr-code b{font-size:26px;letter-spacing:.14em}' +
    '.ctr-room{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--ink-2)}.ctr-room input{width:90px}.ctr-nom{flex:1 1 100%}.ctr-nom input{flex:1;width:auto;min-width:0}';
  document.head.appendChild(css);
})();
