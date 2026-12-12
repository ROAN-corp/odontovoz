/* ===== 1.100.4: Laboratorios · pantalla propia (resumen, trabajos, mis laboratorios con anexos propios, buscar en OdontoLAB, cotizaciones) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, esc = A.esc, $ = q => document.querySelector(q);
  const L = A.lv; if (!L) return;
  const N = L.N, money = L.money, dmy = L.dmy;
  const st = S.lb = S.lb || { tab: 'resumen', f: 'curso', lab: '', q: '', dq: '', city: '', spec: '', cities: [], list: null, busy: false, err: '' };
  A.lvTabState = () => st;
  const LSTL = { porenviar: 'Por enviar', enviado: 'Enviado', prueba: 'Volvió para prueba', ajuste: 'Reenviado con ajustes', listo: 'Listo / recibido', instalado: 'Instalado / entregado', cancelado: 'Cancelado' };
  const isOpen = l => ['enviado', 'ajuste', 'porenviar'].indexOf(l.status) >= 0;
  const isLate = l => (l.status === 'enviado' || l.status === 'ajuste') && l.due && l.due < A.today();
  const days = (a, b) => (a && b) ? Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5) : null;
  const dirs = () => A.labDir();
  const isLv = d => !!(d && d.lv);

  function allJobs() {
    const r = [];
    Object.keys(S.pd || {}).forEach(pid => { const pd = S.pd[pid]; if (pd && pd.labs && A.PAT(pid)) pd.labs.forEach(l => r.push({ l, pid })); });
    return r;
  }
  const jobsOf = (jobs, d) => jobs.filter(x => N(x.l.lab) === N(d.name));
  function stats(js) {
    const done = js.filter(x => x.l.recv && x.l.sent), ds = done.map(x => days(x.l.sent, x.l.recv)).filter(v => v != null && v >= 0);
    const cost = js.reduce((a, x) => a + (+x.l.cost || 0), 0), debe = js.filter(x => !x.l.paid && x.l.status !== 'cancelado').reduce((a, x) => a + (+x.l.cost || 0), 0);
    return { curso: js.filter(x => isOpen(x.l) || x.l.status === 'prueba' || x.l.status === 'listo').length, tot: js.length, late: js.filter(x => isLate(x.l)).length, avg: ds.length ? Math.round(ds.reduce((a, b) => a + b, 0) / ds.length) : null, cost, debe };
  }
  const tabs = [['resumen', 'Resumen'], ['trabajos', 'Trabajos'], ['mis', 'Mis laboratorios'], ['buscar', 'Buscar en OdontoLAB'], ['cot', 'Cotizaciones']];
  const kpi = (n, t, cls, go) => '<button class="lbp-k' + (cls ? ' ' + cls : '') + '"' + (go ? ' data-act="lbpGo" data-t="' + go[0] + '" data-f="' + (go[1] || '') + '"' : '') + '><b>' + n + '</b><span>' + t + '</span></button>';

  /* ---------- resumen ---------- */
  function vResumen(jobs) {
    const s = stats(jobs), D = L.data() || {}, mon = A.today().slice(0, 7);
    const listos = jobs.filter(x => x.l.status === 'listo' || x.l.status === 'prueba'), late = jobs.filter(x => isLate(x.l));
    const mes = jobs.filter(x => x.l.status === 'instalado' && (x.l.recv || '').slice(0, 7) === mon).length;
    let h = '<div class="lbp-ks">' + kpi(s.curso, 'En curso', '', ['trabajos', 'curso']) + kpi(late.length, 'Atrasados', late.length ? 'bad' : '', ['trabajos', 'atrasados']) + kpi(listos.length, 'Para retirar / probar', listos.length ? 'acc' : '', ['trabajos', 'listos']) + kpi(mes, 'Entregados este mes', '', ['trabajos', 'hechos']) + kpi(money(s.debe), 'Por pagar a laboratorios', s.debe ? 'warn' : '', null) + '</div>';
    const att = [];
    late.slice(0, 6).forEach(x => att.push('<div class="lbp-it bad"><b>' + esc(x.l.work) + (x.l.teeth ? ' · ' + esc(x.l.teeth) : '') + '</b><span>' + esc((A.PAT(x.pid) || {}).name || '') + ' · ' + esc(x.l.lab || 'sin laboratorio') + ' · debía volver el ' + dmy(x.l.due) + '</span><button class="btn small" data-act="labGoPat" data-pid="' + x.pid + '">Ver ficha</button></div>'));
    listos.slice(0, 6).forEach(x => att.push('<div class="lbp-it"><b>' + esc(x.l.work) + (x.l.teeth ? ' · ' + esc(x.l.teeth) : '') + '</b><span>' + esc((A.PAT(x.pid) || {}).name || '') + ' · ' + esc(x.l.lab || '') + ' · ' + esc(LSTL[x.l.status]) + '</span><button class="btn small primary" data-act="labSt" data-pid="' + x.pid + '" data-id="' + x.l.id + '" data-st="instalado">Instalado</button></div>'));
    ((D.quotes) || []).filter(q => q.status === 'abierta' && (q.answers || []).some(a => a.status === 'respondida')).slice(0, 3).forEach(q => att.push('<div class="lbp-it acc"><b>Cotización de ' + esc(q.kind) + '</b><span>Ya hay laboratorios que respondieron</span><button class="btn small primary" data-act="lbpGo" data-t="cot">Ver</button></div>'));
    h += '<section class="card"><h2>Para mirar hoy <span class="count">' + att.length + '</span></h2>' + (att.length ? '<div class="lbp-list">' + att.join('') + '</div>' : '<div class="empty">Todo al día: no hay trabajos atrasados ni esperando que los retires.</div>') + '</section>';
    const ds = dirs();
    h += '<section class="card"><h2>Mis laboratorios <span class="count">' + ds.length + '</span></h2>' + (ds.length ? '<div class="lbp-mini">' + ds.map(d => { const q = stats(jobsOf(jobs, d)); return '<button class="lbp-m" data-act="lbpLab" data-id="' + esc(d.id) + '"><b>' + esc(d.name) + '</b><span>' + (isLv(d) ? '<i class="chip ok">OdontoLAB</i>' : '<i class="chip">Propio</i>') + ' ' + q.curso + ' en curso</span></button>'; }).join('') + '</div>' : '<div class="empty">Todavía no cargaste laboratorios.</div>') +
      '<div class="row-btns" style="margin-top:10px"><button class="btn small" data-act="lbpGo" data-t="mis">Administrar</button><button class="btn small" data-act="lbpGo" data-t="buscar">Buscar uno nuevo</button></div></section>';
    if (!L.linked().length) h += '<section class="card lbp-promo"><h2>Conectate con laboratorios de tu zona</h2><p>Con OdontoLAB mandás el trabajo con escáner, fotos y radiografías, seguís cada etapa desde acá y pedís cotizaciones a varios laboratorios a la vez. El laboratorio nunca ve tu historia clínica.</p><div class="row-btns"><button class="btn primary" data-act="lbpGo" data-t="buscar">Buscar laboratorios</button><button class="btn" data-act="lvInv">Invitar al mío</button></div></section>';
    return h;
  }

  /* ---------- trabajos ---------- */
  function vTrabajos(jobs) {
    const F = [['curso', 'En curso'], ['atrasados', 'Atrasados'], ['listos', 'Para retirar'], ['hechos', 'Terminados'], ['todos', 'Todos']];
    const q = N(st.q);
    let l = jobs.filter(x => {
      const s = x.l.status;
      if (st.f === 'curso' && !(isOpen(x.l) || s === 'prueba' || s === 'listo')) return false;
      if (st.f === 'atrasados' && !isLate(x.l)) return false;
      if (st.f === 'listos' && !(s === 'listo' || s === 'prueba')) return false;
      if (st.f === 'hechos' && !(s === 'instalado' || s === 'cancelado')) return false;
      if (st.lab && N(x.l.lab) !== N(st.lab)) return false;
      if (q && N([x.l.work, x.l.teeth, x.l.lab, (A.PAT(x.pid) || {}).name].join(' ')).indexOf(q) < 0) return false;
      return true;
    }).sort((a, b) => (isLate(b.l) - isLate(a.l)) || ((a.l.due || '9') < (b.l.due || '9') ? -1 : 1));
    let h = '<div class="lbp-bar"><div class="lb2-tabs" role="group">' + F.map(f => '<button class="lb2-t" data-act="lbpF" data-f="' + f[0] + '" aria-selected="' + (st.f === f[0]) + '">' + f[1] + '</button>').join('') + '</div>' +
      '<select data-chg="lbpLabSel" aria-label="Laboratorio"><option value="">Todos los laboratorios</option>' + dirs().map(d => '<option value="' + esc(d.name) + '"' + (N(d.name) === N(st.lab) ? ' selected' : '') + '>' + esc(d.name) + '</option>').join('') + '</select>' +
      '<input type="search" id="lbpQ" data-in="lbpQ" placeholder="Buscar paciente, trabajo o pieza" value="' + esc(st.q) + '"></div>';
    h += '<div id="lbpJobs">' + jobsHTML(l) + '</div>';
    return h;
  }
  function jobsHTML(l) {
    return l.length ? '<div class="lab-list">' + l.map(x => A.labCard(x.l, x.pid, true) + (x.l.ord ? '<div class="lbp-ord"><button class="btn small ghost" data-act="lvOrder" data-id="' + esc(x.l.ord) + '">Ver la orden en OdontoLAB</button></div>' : '')).join('') + '</div>' : '<div class="empty">No hay trabajos con este filtro. Cargá uno desde «+ Trabajo» o desde la ficha del paciente.</div>';
  }

  /* ---------- mis laboratorios ---------- */
  function vMis(jobs) {
    const ds = dirs().slice().sort((a, b) => (isLv(b) - isLv(a)) || (a.name < b.name ? -1 : 1));
    let h = '<div class="lbp-bar"><button class="btn primary" data-act="lbpNew">+ Agregar laboratorio propio</button><button class="btn" data-act="lbpGo" data-t="buscar">Buscar en OdontoLAB</button><button class="btn ghost" data-act="lvInv">Invitar a mi laboratorio</button></div>' +
      '<p class="hint">Acá están los laboratorios conectados por OdontoLAB y los que cargaste vos. Si trabajás con uno que no usa la aplicación, cargalo como propio: igual guardás sus trabajos, costos y teléfonos.</p>';
    if (!ds.length) return h + '<div class="empty">Todavía no cargaste laboratorios.</div>';
    const info = {}; L.linked().forEach(k => { info[k.lab] = k.info; });
    h += '<div class="lbp-grid">' + ds.map(d => {
      const js = jobsOf(jobs, d), s = stats(js), i = isLv(d) ? (info[d.lid] || {}) : {}, last = js.slice().sort((a, b) => ((b.l.sent || '') < (a.l.sent || '') ? -1 : 1))[0];
      const wa = String(d.phone || '').replace(/\D/g, '');
      return '<article class="lv-card lbp-lab' + (isLv(d) ? ' pub' : '') + '"><div class="lv-top"><b>' + esc(d.name) + '</b><span class="lv-bd">' + (isLv(d) ? '<span class="chip ok">OdontoLAB ✓</span>' : '<span class="chip">Propio</span>') + (s.late ? '<span class="chip bad">' + s.late + ' atrasado' + (s.late > 1 ? 's' : '') + '</span>' : '') + '</span></div>' +
        '<div class="lv-meta">' + esc([d.mech || d.contact ? 'Contacto: ' + (d.mech || d.contact) : '', d.phone, d.addr || d.city, i.hours].filter(Boolean).join(' · ') || 'Sin datos de contacto') + '</div>' +
        '<div class="lbp-stats"><span><b>' + s.curso + '</b> en curso</span><span><b>' + s.tot + '</b> trabajos</span><span><b>' + (s.avg != null ? s.avg + ' días' : '—') + '</b> de demora</span><span><b>' + money(s.debe) + '</b> por pagar</span></div>' +
        (i.stats && i.stats.stars != null ? '<div class="lv-stats">★ ' + String(i.stats.stars).replace('.', ',') + ' (' + i.stats.votes + ')' + (i.stats.ontime != null ? ' · ' + i.stats.ontime + ' % en fecha' : '') + '</div>' : '') +
        ((i.specs || []).length ? '<div class="lv-chips">' + i.specs.map(x => '<span class="chip">' + esc(x) + '</span>').join('') + '</div>' : '') +
        (d.notes ? '<p class="lv-about">' + esc(d.notes) + '</p>' : '') +
        ((d.items || []).length ? '<details class="lv-det"><summary>Lista de precios (' + d.items.length + ')</summary><ul class="lv-pr">' + d.items.map(x => '<li><span>' + esc(x.name) + '</span><b>' + (x.price ? money(+x.price) : 'Consultar') + '</b></li>').join('') + '</ul></details>' : '') +
        (last ? '<div class="lv-meta">Último trabajo: ' + esc(last.l.work) + ' · ' + esc((A.PAT(last.pid) || {}).name || '') + (last.l.sent ? ' · ' + dmy(last.l.sent) : '') + '</div>' : '') +
        '<div class="row-btns"><button class="btn small primary" data-act="lbpJob" data-id="' + esc(d.id) + '">Nuevo trabajo</button>' + (wa ? '<a class="btn small ghost" target="_blank" rel="noopener" href="https://wa.me/' + wa + '">WhatsApp</a>' : '') + '<button class="btn small ghost" data-act="lbpFilt" data-id="' + esc(d.id) + '">Ver sus trabajos</button>' + (isLv(d) ? '' : '<button class="btn small ghost" data-act="lbpEdit" data-id="' + esc(d.id) + '">Editar</button><button class="btn small ghost" data-act="lbpInvOne" data-id="' + esc(d.id) + '">Invitar a OdontoLAB</button>') + '</div></article>';
    }).join('') + '</div>';
    return h;
  }

  /* ---------- buscar en OdontoLAB ---------- */
  async function loadDir() {
    st.busy = true; redraw();
    try { if (!st.cities.length) st.cities = await L.loadCities(); st.list = await L.loadDir(st.city); st.err = ''; }
    catch (e) { st.err = 'No se pudo traer la lista. Revisá tu conexión.'; }
    st.busy = false; redraw();
  }
  function vBuscar() {
    if (!L.real()) return '<div class="empty">Para buscar laboratorios hace falta entrar con tu cuenta de OdontoVoz y tener internet. Mientras tanto podés cargar tus laboratorios como propios en «Mis laboratorios».</div>';
    if (st.list == null && !st.busy) setTimeout(loadDir, 0);
    const q = N(st.dq), specs = {}; (st.list || []).forEach(l => (l.specs || []).forEach(x => { specs[x] = 1; }));
    let list = (st.list || []).filter(l => (!q || N([l.name, l.city, l.mech, l.about, (l.specs || []).join(' '), (l.prices || []).map(x => x.n).join(' ')].join(' ')).indexOf(q) >= 0) && (!st.spec || (l.specs || []).indexOf(st.spec) >= 0));
    let h = '<div class="lbp-bar"><input type="search" id="lbpDQ" data-in="lbpDQ" placeholder="Buscar por nombre, zona, trabajo (ej. zirconio)" value="' + esc(st.dq) + '"><button class="btn ghost" data-act="lvInv">Invitar al mío</button></div>' +
      '<div class="lv-cities"><button class="chip-ex' + (st.city ? '' : ' on') + '" data-act="lbpCity" data-city="">Todas las zonas</button>' + st.cities.map(c => '<button class="chip-ex' + (N(st.city) === N(c.city) ? ' on' : '') + '" data-act="lbpCity" data-city="' + esc(c.city) + '">' + esc(c.city) + ' · ' + c.n + '</button>').join('') + '</div>';
    if (Object.keys(specs).length) h += '<div class="lv-cities"><button class="chip-ex' + (st.spec ? '' : ' on') + '" data-act="lbpSpec" data-s="">Todas las especialidades</button>' + Object.keys(specs).map(x => '<button class="chip-ex' + (st.spec === x ? ' on' : '') + '" data-act="lbpSpec" data-s="' + esc(x) + '">' + esc(x) + '</button>').join('') + '</div>';
    h += '<p class="hint">Los números (trabajos entregados, plazos, puntualidad y estrellas) salen de trabajos reales hechos con la aplicación. Tocá «Agregar» y, cuando te acepten, les mandás trabajos desde la ficha del paciente.</p>';
    if (st.busy) h += '<div class="empty">Buscando laboratorios…</div>';
    else if (st.err) h += '<div class="empty">' + esc(st.err) + '</div>';
    else h += list.length ? '<div class="lbp-grid">' + list.map(l => L.card(l, st)).join('') + '</div>' : '<div class="empty">No hay laboratorios con ese filtro. ¿Tenés uno de confianza? Invitalo o cargalo como propio.</div>';
    return h;
  }

  /* ---------- cotizaciones ---------- */
  function vCot() {
    const D = L.data() || {}, Q = D.quotes || [];
    return '<p class="hint">Pedí cotización desde la ficha del paciente (pestaña Laboratorio › «Enviar trabajo a un laboratorio» › «Pedir cotización»): le llega a hasta 5 laboratorios y elegís la mejor oferta.</p>' + L.quotesHTML(Q) + '<h3 class="lv-h">Órdenes de OdontoLAB</h3>' + ordersHTML(D);
  }
  function ordersHTML(D) {
    const O = (D.orders || []).slice().sort((a, b) => (b.num || 0) - (a.num || 0));
    return O.length ? '<div class="lv-rows">' + O.slice(0, 40).map(L.row).join('') + '</div>' : '<div class="empty">Todavía no mandaste órdenes por OdontoLAB.</div>';
  }

  /* ---------- pantalla ---------- */
  function redraw() { if (S.tab === 'labos') A.render.labos(); }
  A.render.labos = () => {
    const host = $('#view-labos'); if (!host) return;
    if (!L.data() && L.real()) L.sync(true);
    const jobs = allJobs(), s = stats(jobs), D = L.data() || {};
    const n = { trabajos: s.curso, mis: dirs().length, cot: ((D.quotes) || []).filter(q => q.status === 'abierta').length };
    let h = '<div class="ag-bar"><h1 class="ag-title">Laboratorios<small>' + esc(A.CLINIC) + ' · ' + s.curso + ' en curso' + (s.late ? ' · ' + s.late + ' atrasado' + (s.late > 1 ? 's' : '') : '') + '</small></h1><div class="ag-actions"><button class="btn primary" data-act="labPick">+ Trabajo</button></div></div>';
    h += '<div class="lb2-tabs lbp-tabs" role="tablist">' + tabs.map(t => '<button role="tab" class="lb2-t" data-act="lbpTab" data-t="' + t[0] + '" aria-selected="' + (st.tab === t[0]) + '">' + t[1] + (n[t[0]] ? ' <b>' + n[t[0]] + '</b>' : '') + '</button>').join('') + '</div>';
    h += st.tab === 'trabajos' ? vTrabajos(jobs) : st.tab === 'mis' ? vMis(jobs) : st.tab === 'buscar' ? vBuscar() : st.tab === 'cot' ? vCot() : vResumen(jobs);
    const keep = document.activeElement && document.activeElement.id, pos = host.scrollTop;
    host.innerHTML = '<div class="lbp">' + h + '</div>';
    if (keep) { const e = document.getElementById(keep); if (e && /^(INPUT)$/.test(e.tagName)) { e.focus(); try { e.setSelectionRange(e.value.length, e.value.length); } catch (x) { /* nada */ } } }
  };
  const open = (t) => { A.hideDrawer && A.hideDrawer(); if (t) st.tab = t; S.tab = 'labos'; S.modal = null; A.renderModal(); A.refresh(); window.scrollTo(0, 0); };
  A.acts.labAllOpen = () => open();
  A.acts.lvQuick = () => open('trabajos');
  A.acts.lvOrders = el => { const t = el && el.getAttribute && el.getAttribute('data-tab'); open(t === 'cot' ? 'cot' : 'trabajos'); };
  A.acts.lvDir = () => open('buscar');
  A.acts.lbpTab = el => { st.tab = el.getAttribute('data-t'); A.render.labos(); window.scrollTo(0, 0); };
  A.acts.lbpGo = el => { st.tab = el.getAttribute('data-t'); const f = el.getAttribute('data-f'); if (f) { st.f = f; st.lab = ''; st.q = ''; } A.render.labos(); window.scrollTo(0, 0); };
  A.acts.lbpF = el => { st.f = el.getAttribute('data-f'); A.render.labos(); };
  A.chg.lbpLabSel = el => { st.lab = el.value; A.render.labos(); };
  A.ins.lbpQ = el => { st.q = el.value; A.render.labos(); };
  A.ins.lbpDQ = el => { st.dq = el.value; A.render.labos(); };
  A.acts.lbpCity = el => { st.city = el.getAttribute('data-city') || ''; loadDir(); };
  A.acts.lbpSpec = el => { st.spec = el.getAttribute('data-s') || ''; A.render.labos(); };
  A.acts.lbpLab = el => { st.tab = 'mis'; A.render.labos(); };
  A.acts.lbpFilt = el => { const d = dirs().filter(x => x.id === el.getAttribute('data-id'))[0]; if (!d) return; st.tab = 'trabajos'; st.lab = d.name; st.f = 'todos'; st.q = ''; A.render.labos(); window.scrollTo(0, 0); };
  A.acts.lbpJob = el => { const d = dirs().filter(x => x.id === el.getAttribute('data-id'))[0]; if (!d) return; S._lbpPre = d; A.acts.labPick(); };
  const prevPickGo = A.acts.labPickGo;
  A.acts.labPickGo = el => {
    const d = S._lbpPre; S._lbpPre = null;
    if (!d) return prevPickGo(el);
    S.modal = null; A.acts.labNew(el, null, { lab: d.name });
    if (isLv(d) && L.real()) setTimeout(() => { const m = S.modal; if (m && m.type === 'labEdit') A.toast('Este laboratorio usa OdontoLAB: para mandarle archivos y seguir la orden usá «Enviar trabajo» en la ficha del paciente.'); }, 300);
  };

  /* laboratorio propio (anexo) */
  const FLD = [['name', 'Nombre del laboratorio', 'Ej.: Laboratorio Otto'], ['mech', 'Contacto / mecánico dental', ''], ['phone', 'Teléfono con código de área (WhatsApp)', ''], ['addr', 'Dirección o zona', ''], ['notes', 'Notas (horarios, cómo trabajan, precios...)', '']];
  A.acts.lbpNew = () => { S.modal = { type: 'lbpLab', f: { id: null, name: '', mech: '', phone: '', addr: '', notes: '' } }; A.renderModal(); };
  A.acts.lbpEdit = el => { const d = dirs().filter(x => x.id === el.getAttribute('data-id'))[0]; if (!d) return; S.modal = { type: 'lbpLab', f: Object.assign({ mech: d.mech || d.contact || '', addr: d.addr || '' }, d) }; A.renderModal(); };
  MF.lbpLab = m => {
    const f = m.f;
    return A.modalShell(f.id ? 'Laboratorio propio' : 'Agregar laboratorio propio', '<p class="m-lead">Para laboratorios que no usan OdontoVoz: guardás sus datos, mandás los pedidos por WhatsApp y llevás los trabajos y costos como siempre.</p>' + FLD.map(x => x[0] === 'notes' ? '<div class="field"><label for="lbp_' + x[0] + '">' + x[1] + '</label><textarea id="lbp_' + x[0] + '" rows="3">' + esc(f[x[0]] || '') + '</textarea></div>' : '<div class="field"><label for="lbp_' + x[0] + '">' + x[1] + '</label><input id="lbp_' + x[0] + '"' + (x[0] === 'phone' ? ' inputmode="tel"' : '') + ' value="' + esc(f[x[0]] || '') + '" placeholder="' + esc(x[2]) + '"></div>').join('') + '<div id="lbpMsg" class="hint bad"></div>',
      (f.id ? '<button class="btn danger" data-act="lbpDel">Quitar</button>' : '<button class="btn" data-act="closeModal">Cancelar</button>') + '<button class="btn primary" data-act="lbpSave">Guardar</button>');
  };
  A.acts.lbpSave = () => {
    const f = S.modal.f; FLD.forEach(x => { const e = $('#lbp_' + x[0]); if (e) f[x[0]] = e.value.trim(); });
    if (!f.name) { $('#lbpMsg').textContent = 'Escribí el nombre del laboratorio.'; return; }
    if (dirs().some(d => d.id !== f.id && N(d.name) === N(f.name))) { $('#lbpMsg').textContent = 'Ya tenés un laboratorio con ese nombre.'; return; }
    if (f.id) { const d = dirs().filter(x => x.id === f.id)[0]; if (d) { const old = d.name; Object.assign(d, f); if (old !== d.name) allJobs().forEach(x => { if (N(x.l.lab) === N(old)) { x.l.lab = d.name; A.touchPd && A.touchPd(x.pid); } }); } }
    else dirs().push({ id: A.uid(), name: f.name, mech: f.mech, phone: f.phone, addr: f.addr, notes: f.notes, contact: f.mech });
    A.save(); S.modal = null; A.renderModal(); redraw(); A.toast('Laboratorio guardado.');
  };
  A.acts.lbpDel = () => {
    const f = S.modal.f, has = allJobs().some(x => N(x.l.lab) === N(f.name));
    if (has && !confirm('Este laboratorio tiene trabajos cargados. Se quita de la lista, pero los trabajos quedan. ¿Seguro?')) return;
    const arr = dirs(); const i = arr.findIndex(x => x.id === f.id); if (i >= 0) arr.splice(i, 1);
    A.save(); S.modal = null; A.renderModal(); redraw();
  };
  A.acts.lbpInvOne = el => { const d = dirs().filter(x => x.id === el.getAttribute('data-id'))[0]; A.acts.lvInv(); if (d && S.modal && S.modal.type === 'lvInv') { S.modal.hint = d.name; A.renderModal(); } };

  document.head.insertAdjacentHTML('beforeend', '<style id="ovApp183">' +
    '.lbp a.btn{color:var(--ink);text-decoration:none}.lbp{display:flex;flex-direction:column;gap:12px;padding-bottom:40px}.lbp-tabs{overflow-x:auto;flex-wrap:nowrap}.lbp-tabs .lb2-t{white-space:nowrap}' +
    '.lbp-ks{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}.lbp-k{display:flex;flex-direction:column;align-items:flex-start;gap:2px;border:1px solid var(--line);border-radius:14px;padding:12px;background:var(--surface);color:var(--ink);font:inherit;text-align:left;cursor:pointer}' +
    '.lbp-k b{font-size:1.5rem;line-height:1.1}.lbp-k span{color:var(--ink-2);font-size:.85rem}.lbp-k.bad b{color:var(--red)}.lbp-k.acc b{color:var(--accent)}.lbp-k.warn b{color:var(--warn)}' +
    '.lbp-list{display:flex;flex-direction:column;gap:8px}.lbp-it{display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:10px;background:var(--surface)}.lbp-it span{grid-column:1;color:var(--ink-2);font-size:.85rem}.lbp-it button{grid-column:2;grid-row:1/3}.lbp-it.bad{border-color:var(--red)}.lbp-it.acc{border-color:var(--accent)}' +
    '.lbp-mini{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px}.lbp-m{display:flex;flex-direction:column;gap:2px;text-align:left;border:1px solid var(--line);border-radius:12px;padding:10px;background:var(--surface);color:var(--ink);font:inherit;cursor:pointer}.lbp-m span{color:var(--ink-2);font-size:.85rem}' +
    '.lbp-promo{border-color:var(--accent);background:var(--accent-soft)}.lbp-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.lbp-bar input[type=search]{flex:1;min-width:180px}' +
    '.lbp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}.lbp-stats{display:flex;gap:12px;flex-wrap:wrap;font-size:.85rem;color:var(--ink-2)}.lbp-stats b{color:var(--ink)}.lbp-ord{margin:-4px 0 8px}' +
    '</style>');
})();
