/* ===== 1.100: OdontoLAB · laboratorios dentales conectados (directorio por zona, órdenes digitales con archivos, estados, cotizaciones, calificaciones). Diseño en docs/ODONTOLAB.md, SQL en supabase/lab.sql, lado del laboratorio en sitio/lab.html ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, CL = A.cloud, esc = A.esc, $ = q => document.querySelector(q);
  if (!CL || !CL.api) return;
  const PUBLIC = 'https://odontovoz.com.ar/';
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* nada */ } } };
  const real = () => !!(CL.session && CL.conf && CL.conf() && !A.DEMO && !CL.readonly);
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  const N = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const money = v => (A.money ? A.money(v) : '$' + v);
  const dmy = s => (s && A.fmtDMY ? A.fmtDMY(String(s).slice(0, 10)).slice(0, 5) : '');
  const ST = { enviado: 'Enviado', recibido: 'Recibido', proceso: 'En proceso', prueba: 'Prueba lista', listo: 'Listo para retirar', entregado: 'Entregado', confirmado: 'Recibido ✓', ajuste: 'Ajuste pedido', cancelado: 'Cancelado', rechazado: 'Rechazado' };
  const LOCAL = { enviado: 'enviado', recibido: 'enviado', proceso: 'enviado', prueba: 'prueba', listo: 'listo', entregado: 'listo', confirmado: 'listo', ajuste: 'ajuste', cancelado: 'cancelado', rechazado: 'cancelado' };
  const LIVE = ['enviado', 'recibido', 'proceso', 'prueba', 'listo', 'ajuste'];
  const DONE = ['entregado', 'confirmado'];
  const COMUNES = ['Corona de zirconio', 'Corona metal-cerámica', 'Corona de disilicato de litio', 'Carilla', 'Incrustación', 'Perno muñón', 'Prótesis parcial acrílica', 'Prótesis completa', 'Prótesis flexible', 'Placa de descarga', 'Provisorio', 'Modelo de estudio', 'Guía quirúrgica', 'Aparato de ortodoncia'];
  let D = null, busy = false, pend = [];

  /* ---------- datos del odontólogo para el laboratorio ---------- */
  const me = () => {
    let p = null; try { p = (A.PROS || []).filter(x => x.id === (A.myProId && A.myProId()))[0] || (A.PROS || [])[0] || null; } catch (e) { p = null; }
    p = p || {};
    return { name: p.name || A.CLINIC || 'Odontólogo', mat: p.mat || p.matricula || (p.cred && (p.cred.mat || p.cred.mp)) || '', city: A.CFG.city || '', phone: A.CFG.phone || '' };
  };
  const initials = p => { const t = [p.first, p.last].filter(Boolean).join(' ') || p.name || ''; return t.split(/[\s,]+/).filter(Boolean).slice(0, 3).map(w => w[0].toUpperCase() + '.').join(' '); };
  const ageOf = b => { if (!/^\d{4}-\d{2}-\d{2}$/.test(b || '')) return ''; const t = A.today(); let a = +t.slice(0, 4) - +b.slice(0, 4); if (t.slice(5) < b.slice(5)) a--; return a >= 0 ? String(a) : ''; };

  /* ---------- sincronización ---------- */
  const labDir = () => A.labDir();
  const redraw = () => { if (S.modal) A.renderModal(); if (S.tab === 'labos' && A.render.labos) A.render.labos(); };
  function mirror(r) {
    let ch = false;
    (r.links || []).filter(k => k.status === 'activo' && k.info).forEach(k => {
      const i = k.info, items = (i.prices || []).map(x => ({ id: 'lv' + x.n, name: x.n, price: +x.p || 0 }));
      let x = labDir().filter(l => l.lid === k.lab)[0];
      if (!x) { x = { id: A.uid(), lid: k.lab, lv: true, name: i.name, mech: i.mech || '', phone: i.phone || '', addr: i.addr || '', notes: '', items }; labDir().push(x); ch = true; }
      else if (x.lv && (x.name !== i.name || x.phone !== (i.phone || '') || JSON.stringify(x.items.map(z => [z.name, z.price])) !== JSON.stringify(items.map(z => [z.name, z.price])))) { x.name = i.name; x.phone = i.phone || ''; x.mech = i.mech || ''; x.items = items; ch = true; }
    });
    if (ch) A.save();
  }
  function syncJobs(r) {
    let ch = false;
    (r.orders || []).forEach(o => {
      Object.keys(A.S.pd || {}).forEach(pid => {
        const pd = A.S.pd[pid]; if (!pd || !pd.labs) return;
        pd.labs.forEach(j => {
          if (j.ord !== o.id) return;
          const st = LOCAL[o.status] || j.status;
          if (j.status !== st || (o.status === 'entregado' && !j.recv)) { j.status = st; if (o.status === 'entregado' || o.status === 'confirmado') j.recv = j.recv || (o.delivered_at || '').slice(0, 10) || A.today(); ch = true; if (A.touchPd) A.touchPd(pid); }
        });
      });
    });
    if (ch) A.save();
  }
  function notify(r) {
    const seen = +ls.get('odontovoz.lvSeen', '0'), top = (r.events || []).reduce((m, e) => Math.max(m, e.id), 0), byId = {};
    (r.orders || []).forEach(o => { byId[o.id] = o; });
    if (seen > 0) {
      (r.events || []).filter(e => e.id > seen && e.role === 'lab' && (e.kind === 'estado' || e.kind === 'mensaje' || e.kind === 'archivo')).slice(-6).forEach(e => {
        const o = byId[e.ord] || {}, w = (o.kind || 'Trabajo') + (o.teeth ? ' · ' + o.teeth : '') + ' · ' + (o.lab_name || 'Laboratorio');
        const t = e.kind === 'estado' ? ST[e.status] + ': ' + w : e.kind === 'mensaje' ? 'Mensaje de ' + (o.lab_name || 'el laboratorio') : 'Archivo nuevo de ' + (o.lab_name || 'el laboratorio');
        A.nfAdd({ id: 'lv:' + e.id, k: 'lab', t, b: e.kind === 'mensaje' ? String(e.body || '').slice(0, 140) : '', act: 'lvOrder', args: { id: e.ord } });
        if (A.toast) A.toast(t);
      });
    }
    if (top > seen) ls.set('odontovoz.lvSeen', String(top));
    const known = JSON.parse(ls.get('odontovoz.lvLinks', 'null') || 'null');
    const act = (r.links || []).filter(k => k.status === 'activo').map(k => k.lab);
    if (known) (r.links || []).filter(k => k.status === 'activo' && known.indexOf(k.lab) < 0).forEach(k => A.nfAdd({ id: 'lvl:' + k.lab, k: 'lab', t: (k.info && k.info.name || 'Un laboratorio') + ' aceptó tu solicitud', b: 'Ya podés mandarle trabajos desde la ficha del paciente.', act: 'lvOrders', args: {} }));
    ls.set('odontovoz.lvLinks', JSON.stringify(act));
    const qk = JSON.parse(ls.get('odontovoz.lvQ', '[]') || '[]'), qn = qk.slice();
    (r.quotes || []).forEach(q => (q.answers || []).filter(a => a.status === 'respondida').forEach(a => { const id = q.id + ':' + a.lab; if (qn.indexOf(id) < 0) { qn.push(id); if (qk.length || ls.get('odontovoz.lvQinit', '')) A.nfAdd({ id: 'lvq:' + id, k: 'lab', t: (a.lab_name || 'Un laboratorio') + ' cotizó ' + (q.kind || 'el trabajo') + ': ' + (a.price ? money(a.price) : ''), b: a.days ? a.days + ' días' : '', act: 'lvOrders', args: { tab: 'cot' } }); } }));
    ls.set('odontovoz.lvQ', JSON.stringify(qn.slice(-200))); ls.set('odontovoz.lvQinit', '1');
  }
  async function sync(quiet) {
    if (!real() || busy) return D;
    busy = true;
    try {
      const r = await api('ov_lab_sync', { p_since: null });
      if (r && r.role === 'doc') {
        const before = D ? (D.events || []).length : -1; D = r;
        try { mirror(r); syncJobs(r); notify(r); } catch (e) { /* nada */ }
        if (S.tab === 'labos' && !S.modal && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) && A.render.labos) A.render.labos();
        const m = S.modal;
        if (m && /^lv(Orders|Order)$/.test(m.type) && !quiet && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.closest('.modal')) && before !== (r.events || []).length) A.renderModal();
      }
    } catch (e) { /* sin internet: queda lo último */ }
    busy = false; return D;
  }
  A.lvSync = sync;
  A.lvData = () => D;
  setTimeout(() => { if (real()) sync(true); }, 7000);
  setInterval(() => { if (real() && !document.hidden) sync(); }, 90000);

  const ordOf = id => ((D && D.orders) || []).filter(o => o.id === id)[0] || null;
  const evOf = id => ((D && D.events) || []).filter(e => e.ord === id);
  const flOf = id => ((D && D.files) || []).filter(f => f.ord === id);
  const rtOf = id => ((D && D.ratings) || []).filter(r => r.ord === id)[0] || null;
  const linked = () => ((D && D.links) || []).filter(k => k.status === 'activo' && k.info && k.info.works !== false && k.info.status === 'activo');
  const chip = st => '<span class="chip lv-st lv-' + st + '">' + esc(ST[st] || st) + '</span>';

  /* ---------- directorio por zona ---------- */
  const statLine = s => {
    if (!s) return '';
    if (s.nuevo) return 'Nuevo en OdontoVoz' + (s.docs ? ' · trabaja con ' + s.docs + ' odontólogo' + (s.docs === 1 ? '' : 's') : '');
    return ['Trabaja con ' + s.docs + ' odontólogo' + (s.docs === 1 ? '' : 's'), s.done + ' trabajos entregados', s.ontime != null ? s.ontime + ' % en fecha' : '', s.days != null ? 'tarda ' + s.days + ' días en promedio' : '', s.stars != null ? '★ ' + String(s.stars).replace('.', ',') + ' (' + s.votes + ')' : ''].filter(Boolean).join(' · ');
  };
  const card = (l, m) => {
    const bd = [l.featured ? '<span class="chip lv-pub">Publicidad</span>' : '', l.verified ? '<span class="chip ok">✓ Verificado</span>' : '', l.stats && l.stats.recommended ? '<span class="chip acc">Recomendado</span>' : '', l.stats && l.stats.nuevo ? '<span class="chip">Nuevo</span>' : ''].filter(Boolean).join('');
    const prices = (l.prices || []).length ? '<details class="lv-det"><summary>Lista de precios (' + l.prices.length + ')</summary><ul class="lv-pr">' + l.prices.map(x => '<li><span>' + esc(x.n) + '</span><b>' + (x.p ? money(+x.p) : 'Consultar') + '</b></li>').join('') + '</ul></details>' : '';
    let btn;
    if (l.link === 'activo') btn = '<button class="btn small primary" data-act="lvSend" data-lab="' + esc(l.id) + '">Enviar trabajo</button><span class="chip ok">Vinculado ✓</span>';
    else if (l.link === 'pendiente') btn = '<span class="chip">Solicitud enviada · esperando que te acepte</span>';
    else if (l.link === 'bloqueado') btn = '';
    else btn = '<button class="btn small primary" data-act="lvJoin" data-lab="' + esc(l.id) + '">Agregar a mis laboratorios</button>';
    return '<article class="lv-card' + (l.featured ? ' pub' : '') + '"><div class="lv-top"><b>' + esc(l.name) + '</b><span class="lv-bd">' + bd + '</span></div>' +
      '<div class="lv-meta">' + esc([l.city, l.mech ? 'Mecánico: ' + l.mech : '', l.addr].filter(Boolean).join(' · ')) + '</div>' +
      '<div class="lv-stats">' + esc(statLine(l.stats)) + '</div>' +
      ((l.specs || []).length ? '<div class="lv-chips">' + l.specs.map(s => '<span class="chip">' + esc(s) + '</span>').join('') + '</div>' : '') +
      '<div class="lv-meta">' + esc([l.delivery ? 'Retira y entrega' : '', l.lead_days ? 'Plazo habitual: ' + l.lead_days + ' días' : '', l.hours].filter(Boolean).join(' · ')) + '</div>' +
      (l.about ? '<p class="lv-about">' + esc(l.about) + '</p>' : '') + prices +
      '<div class="row-btns">' + btn + (l.wa || l.phone ? '<a class="btn small ghost" target="_blank" rel="noopener" href="https://wa.me/' + esc(String(l.wa || l.phone).replace(/\D/g, '')) + '">WhatsApp</a>' : '') + '</div></article>';
  };
  MF.lvDir = m => {
    const cs = m.cities || [];
    let b = '<p class="m-lead">Laboratorios que trabajan con OdontoVoz, por zona. Tocá <b>Agregar</b> y, cuando te acepten, les mandás los trabajos desde la ficha del paciente. Los números salen de los trabajos reales hechos por la aplicación.</p>' +
      '<div class="lv-cities"><button class="chip-ex' + (m.city ? '' : ' on') + '" data-act="lvCity" data-city="">Todas</button>' + cs.map(c => '<button class="chip-ex' + (N(m.city) === N(c.city) ? ' on' : '') + '" data-act="lvCity" data-city="' + esc(c.city) + '">' + esc(c.city) + ' · ' + c.n + '</button>').join('') + '</div>';
    if (m.busy) b += '<div class="empty">Buscando laboratorios…</div>';
    else if (m.err) b += '<div class="empty">' + esc(m.err) + '</div>';
    else b += (m.list || []).length ? '<div class="lv-list">' + m.list.map(l => card(l, m)).join('') + '</div>' : '<div class="empty">Todavía no hay laboratorios en esta zona. ¿Tenés uno de confianza? Invitalo con el botón de abajo y empiezan a trabajar juntos.</div>';
    return A.modalShell('Laboratorios por zona', b, '<button class="btn" data-act="lvInv">Invitar a mi laboratorio</button><button class="btn" data-act="lvOrders">Mis órdenes</button><button class="btn primary" data-act="closeModal">Listo</button>', true);
  };
  async function loadDir(m) {
    m.busy = true; A.renderModal();
    try { if (!m.cities || !m.cities.length) m.cities = (await api('ov_lab_cities')) || []; m.list = (await api('ov_lab_dir', { p_city: m.city || null })) || []; m.err = ''; }
    catch (e) { m.err = 'No se pudo traer la lista. Revisá tu conexión.'; }
    m.busy = false; if (S.modal === m) A.renderModal();
  }
  A.acts.lvDir = () => { if (!real()) { A.toast('Hace falta entrar con tu cuenta y tener internet.'); return; } S.modal = { type: 'lvDir', city: '', cities: [], list: [], busy: true }; A.renderModal(); loadDir(S.modal); };
  A.acts.lvCity = el => { const m = S.modal; m.city = el.getAttribute('data-city') || ''; loadDir(m); };
  A.acts.lvJoin = async el => {
    const m = (S.modal && S.modal.type === 'lvDir') ? S.modal : (A.lvTabState ? A.lvTabState() : S.modal), id = el.getAttribute('data-lab'), d = me();
    try {
      const r = await api('ov_lab_join', { p_lab: id, p_name: d.name, p_mat: d.mat, p_city: d.city, p_phone: d.phone });
      if (!r || !r.ok) { A.toast((r && r.msg) || 'No se pudo enviar la solicitud.'); return; }
      (m.list || []).forEach(l => { if (l.id === id) l.link = r.status; });
      A.toast('Solicitud enviada. Cuando el laboratorio la acepte te avisamos.'); redraw(); sync(true);
    } catch (e) { A.toast('No se pudo enviar la solicitud.'); }
  };

  /* invitar a «mi laboratorio de siempre» */
  A.acts.lvInv = () => { S.modal = { type: 'lvInv', hint: '', link: '', back: S.modal }; A.renderModal(); };
  MF.lvInv = m => A.modalShell('Invitar a mi laboratorio', '<p class="m-lead">Si ya trabajás con un laboratorio, mandale este link: se registra, queda vinculado con vos y empiezan a intercambiar órdenes digitales. El laboratorio paga su suscripción de OdontoLAB; para vos es sin cargo.</p>' +
    '<div class="field"><label for="lviHint">Nombre del laboratorio (para vos)</label><input id="lviHint" value="' + esc(m.hint) + '" placeholder="Ej.: Laboratorio Otto"></div>' +
    (m.link ? '<div class="ctr-code"><span>Link para el laboratorio</span><b style="font-size:.9rem;word-break:break-all">' + esc(m.link) + '</b></div><div class="row-btns"><button class="btn small primary" data-act="lvCopy" data-t="' + esc(m.link) + '">Copiar el link</button><a class="btn small" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Hola, soy ' + me().name + '. Te invito a trabajar juntos con órdenes digitales por OdontoVoz (es gratis para empezar): ' + m.link) + '">Mandar por WhatsApp</a></div>' : ''),
    '<button class="btn" data-act="lvBack">Volver</button>' + (m.link ? '' : '<button class="btn primary" data-act="lvInvGo">Crear el link</button>'));
  A.acts.lvInvGo = async () => {
    const m = S.modal, d = me(); m.hint = ($('#lviHint') || {}).value || '';
    try { const t = await api('ov_lab_inv_new', { p_hint: m.hint, p_name: d.name, p_mat: d.mat, p_city: d.city, p_phone: d.phone }); m.link = PUBLIC + 'lab/?i=' + encodeURIComponent(t); A.renderModal(); }
    catch (e) { A.toast('No se pudo crear el link.'); }
  };
  A.acts.lvCopy = el => { const t = el.getAttribute('data-t') || ''; try { navigator.clipboard.writeText(t); A.toast('Link copiado.'); } catch (e) { A.toast('No se pudo copiar.'); } };
  A.acts.lvBack = () => { S.modal = S.modal.back || null; A.renderModal(); };

  /* ---------- órdenes ---------- */
  const row = o => '<button class="lv-row" data-act="lvOrder" data-id="' + esc(o.id) + '"><span class="lv-n">#' + o.num + '</span><span class="lv-w"><b>' + esc(o.kind) + (o.teeth ? ' · ' + esc(o.teeth) : '') + '</b><small>' + esc([o.lab_name, o.who, o.due ? 'Pedido para el ' + dmy(o.due) : ''].filter(Boolean).join(' · ')) + '</small></span>' + chip(o.status) + '</button>';
  const quotesHTML = Q => Q.length ? '<div class="lv-list">' + Q.map(q => '<article class="lv-card"><div class="lv-top"><b>' + esc(q.kind) + (q.teeth ? ' · ' + esc(q.teeth) : '') + '</b><span class="chip">' + (q.status === 'abierta' ? 'Abierta' : 'Cerrada') + '</span></div><div class="lv-meta">' + esc([q.who, dmy(q.at)].filter(Boolean).join(' · ')) + '</div>' +
        (q.answers || []).map(a => '<div class="lv-ans"><span><b>' + esc(a.lab_name || 'Laboratorio') + '</b> · ' + (a.status === 'pendiente' ? 'todavía no respondió' : (a.price ? money(+a.price) : 'sin precio') + (a.days ? ' · ' + a.days + ' días' : '') + (a.note ? ' · ' + esc(a.note) : '')) + (a.status === 'elegida' ? ' · <b>elegida</b>' : '') + '</span>' +
          (q.status === 'abierta' && a.status === 'respondida' ? '<button class="btn small primary" data-act="lvPick" data-q="' + esc(q.id) + '" data-lab="' + esc(a.lab) + '">Elegir</button>' : '') + '</div>').join('') + '</article>').join('') + '</div>' : '<div class="empty">No pediste cotizaciones. En «Enviar trabajo» elegí «Pedir cotización a varios».</div>';
  MF.lvOrders = m => {
    const O = (D && D.orders) || [], tab = m.tab || 'curso';
    const curso = O.filter(o => LIVE.indexOf(o.status) >= 0), hechas = O.filter(o => LIVE.indexOf(o.status) < 0), Q = (D && D.quotes) || [];
    const tabs = [['curso', 'En curso', curso.length], ['hechas', 'Terminadas', hechas.length], ['cot', 'Cotizaciones', Q.filter(q => q.status === 'abierta').length]];
    let b = '<div class="lb2-tabs" role="tablist">' + tabs.map(t => '<button role="tab" class="lb2-t" data-act="lvTab" data-t="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + ' <b>' + t[2] + '</b></button>').join('') + '</div>';
    if (tab === 'cot') {
      b += quotesHTML(Q);
    } else {
      const L = tab === 'hechas' ? hechas : curso;
      b += L.length ? '<div class="lv-rows">' + L.map(row).join('') + '</div>' : '<div class="empty">' + (tab === 'hechas' ? 'Todavía no hay órdenes terminadas.' : 'No hay órdenes en curso. Mandá un trabajo desde la ficha del paciente (pestaña Laboratorio).') + '</div>';
    }
    return A.modalShell('Órdenes a laboratorios', b, '<button class="btn" data-act="lvDir">Buscar laboratorios</button><button class="btn primary" data-act="closeModal">Listo</button>', true);
  };
  A.acts.lvOrders = async (el) => { const t = el && el.getAttribute && el.getAttribute('data-tab'); S.modal = { type: 'lvOrders', tab: t || 'curso' }; A.renderModal(); await sync(true); if (S.modal && S.modal.type === 'lvOrders') A.renderModal(); };
  A.acts.lvTab = el => { S.modal.tab = el.getAttribute('data-t'); A.renderModal(); };

  MF.lvOrder = m => {
    const o = ordOf(m.id); if (!o) return A.modalShell('Orden', '<div class="empty">No se encontró la orden.</div>', '<button class="btn" data-act="lvBack">Volver</button>');
    const ev = evOf(o.id), fl = flOf(o.id), rt = rtOf(o.id), lbl = e => e.role === 'doc' ? 'Vos' : e.role === 'lab' ? (o.lab_name || 'Laboratorio') : 'Sistema';
    const facts = [['Laboratorio', o.lab_name], ['Paciente', [o.who, o.age ? o.age + ' años' : ''].filter(Boolean).join(' · ')], ['Piezas', o.teeth], ['Material', o.material], ['Color', o.shade], ['Para el día', o.due ? A.fmtDMY(o.due) : ''], ['Urgente', o.urgent ? 'Sí' : ''], ['Precio', o.price ? money(+o.price) : ''], ['Indicaciones', o.notes]].filter(x => x[1]);
    let b = '<div class="lv-top"><b>Orden #' + o.num + ' · ' + esc(o.kind) + '</b>' + chip(o.status) + '</div><dl class="lv-facts">' + facts.map(x => '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>').join('') + '</dl>';
    b += '<h3 class="lv-h">Archivos</h3>' + (fl.length ? '<div class="lv-files">' + fl.map(f => '<button class="btn small ghost" data-act="lvFileGet" data-path="' + esc(f.path) + '" data-name="' + esc(f.name || 'archivo') + '">⬇ ' + esc(f.name || 'archivo') + (f.size ? ' · ' + Math.max(1, Math.round(f.size / 1024)) + ' KB' : '') + '</button>').join('') + '</div>' : '<p class="hint">Todavía no hay archivos.</p>') +
      '<div class="row-btns"><label class="btn small">Adjuntar archivos<input type="file" id="lvFileMore" data-chg="lvFileMore" multiple hidden></label></div><div id="lvUp" class="hint"></div>';
    b += '<h3 class="lv-h">Historial y mensajes</h3><ol class="lv-tl">' + ev.map(e => '<li class="lv-ev ' + e.role + '"><small>' + esc((e.at || '').slice(0, 16).replace('T', ' ')) + ' · ' + esc(lbl(e)) + '</small><span>' + (e.kind === 'estado' ? '<b>' + esc(ST[e.status] || e.status) + '</b>' + (e.body && e.body !== 'Orden enviada' ? ' · ' + esc(e.body) : '') : e.kind === 'ajuste' ? '<b>Pediste un ajuste:</b> ' + esc(e.body || '') : e.kind === 'archivo' ? '📎 ' + esc(e.body || '') : e.kind === 'calificacion' ? '★ ' + esc(e.status) + (e.body ? ' · ' + esc(e.body) : '') : esc(e.body || '')) + '</span></li>').join('') + '</ol>';
    b += '<div class="field"><label for="lvMsg">Mensaje al laboratorio</label><textarea id="lvMsg" rows="2" placeholder="Ej.: el contacto con el 35 tiene que ser firme"></textarea></div><div class="row-btns"><button class="btn small primary" data-act="lvMsgGo" data-id="' + esc(o.id) + '">Enviar mensaje</button>' +
      (['enviado', 'recibido'].indexOf(o.status) >= 0 ? '<button class="btn small danger" data-act="lvSt" data-id="' + esc(o.id) + '" data-st="cancelado">Cancelar la orden</button>' : '') +
      (o.status === 'entregado' ? '<button class="btn small primary" data-act="lvSt" data-id="' + esc(o.id) + '" data-st="confirmado">Confirmar que lo recibí</button>' : '') +
      (['prueba', 'listo', 'entregado', 'confirmado'].indexOf(o.status) >= 0 ? '<button class="btn small" data-act="lvSt" data-id="' + esc(o.id) + '" data-st="ajuste">Pedir ajuste / rehacer</button>' : '') + '</div>';
    if (DONE.indexOf(o.status) >= 0 || rt) {
      b += '<h3 class="lv-h">Tu calificación</h3>' + (rt ? '<p class="hint">★ ' + rt.stars + (rt.comment ? ' · ' + esc(rt.comment) : '') + (rt.reply ? '<br>Respuesta del laboratorio: ' + esc(rt.reply) : '') + '</p>' :
        '<div class="lv-stars" role="radiogroup" aria-label="Calificación">' + [1, 2, 3, 4, 5].map(n => '<button class="chip-ex' + (m.stars === n ? ' on' : '') + '" data-act="lvStar" data-n="' + n + '">' + '★'.repeat(n) + '</button>').join('') + '</div><div class="field"><input id="lvRtC" placeholder="Comentario (opcional)"></div><button class="btn small primary" data-act="lvRate" data-id="' + esc(o.id) + '">Enviar calificación</button>');
    }
    return A.modalShell('Orden de laboratorio', b, '<button class="btn" data-act="lvBack">Volver</button>', true);
  };
  A.acts.lvOrder = async el => {
    const id = el.getAttribute('data-id'); if (!D) await sync(true);
    S.modal = { type: 'lvOrder', id, back: (S.modal && S.modal.type === 'lvOrders') ? S.modal : (S.tab === 'labos' ? null : { type: 'lvOrders', tab: 'curso' }) }; A.renderModal();
  };
  A.acts.lvStar = el => { S.modal.stars = +el.getAttribute('data-n'); A.renderModal(); };
  A.acts.lvMsgGo = async el => {
    const t = ($('#lvMsg') || {}).value || ''; if (!t.trim()) { A.toast('Escribí el mensaje.'); return; }
    try { await api('ov_lab_msg', { p_order: el.getAttribute('data-id'), p_body: t }); await sync(true); A.renderModal(); } catch (e) { A.toast('No se pudo enviar.'); }
  };
  A.acts.lvSt = async el => {
    const id = el.getAttribute('data-id'), st = el.getAttribute('data-st'), note = (($('#lvMsg') || {}).value || '').trim();
    if (st === 'ajuste' && !note) { A.toast('Escribí abajo el motivo del ajuste y volvé a tocar el botón.'); const t = $('#lvMsg'); if (t) t.focus(); return; }
    try { const r = await api('ov_lab_status', { p_order: id, p_status: st, p_note: note || null }); if (!r || !r.ok) { A.toast((r && r.msg) || 'No se pudo cambiar.'); return; } await sync(true); A.renderModal(); } catch (e) { A.toast('No se pudo cambiar.'); }
  };
  A.acts.lvRate = async el => {
    const m = S.modal; if (!m.stars) { A.toast('Elegí de 1 a 5 estrellas.'); return; }
    try { const r = await api('ov_lab_rate', { p_order: el.getAttribute('data-id'), p_stars: m.stars, p_comment: ($('#lvRtC') || {}).value || '' }); if (!r || !r.ok) { A.toast((r && r.msg) || 'No se pudo calificar.'); return; } A.toast('¡Gracias por tu calificación!'); await sync(true); A.renderModal(); } catch (e) { A.toast('No se pudo calificar.'); }
  };

  /* archivos: bajar y subir (bucket privado ov-lab, carpeta = id de la orden) */
  const sfetch = async (method, path, body, type) => { const tk = await CL.token(); return fetch(CL.conf().url + '/storage/v1/object/' + path, { method, headers: Object.assign({ apikey: CL.conf().key, Authorization: 'Bearer ' + tk }, type ? { 'Content-Type': type, 'x-upsert': 'true' } : {}), body }); };
  A.acts.lvFileGet = async el => {
    try {
      const r = await sfetch('GET', 'authenticated/ov-lab/' + el.getAttribute('data-path').split('/').map(encodeURIComponent).join('/')); if (!r.ok) throw new Error('x');
      const u = URL.createObjectURL(await r.blob()), a = document.createElement('a'); a.href = u; a.download = el.getAttribute('data-name') || 'archivo'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000);
    } catch (e) { A.toast('No se pudo bajar el archivo (puede haberse borrado a los 90 días).'); }
  };
  const safe = n => String(n || 'archivo').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80);
  async function upload(oid, files, say) {
    let ok = 0;
    for (let i = 0; i < files.length; i++) {
      const f = files[i]; if (f.size > 100 * 1048576) { A.toast('«' + f.name + '» pesa más de 100 MB: no se subió.'); continue; }
      if (say) say('Subiendo ' + (i + 1) + ' de ' + files.length + '…');
      const path = oid + '/' + Date.now() + '-' + safe(f.name);
      try { const r = await sfetch('POST', 'ov-lab/' + path, f, f.type || 'application/octet-stream'); if (!r.ok) throw new Error('x'); await api('ov_lab_file_add', { p_order: oid, p_path: path, p_name: f.name, p_size: f.size }); ok++; } catch (e) { A.toast('No se pudo subir «' + f.name + '».'); }
    }
    return ok;
  }
  A.chg.lvFileMore = async el => {
    const m = S.modal, files = [].slice.call(el.files || []); if (!files.length || !m || m.type !== 'lvOrder') return;
    const say = t => { const u = $('#lvUp'); if (u) u.textContent = t; };
    await upload(m.id, files, say); say(''); await sync(true); if (S.modal === m) A.renderModal();
  };

  /* ---------- enviar un trabajo ---------- */
  const readSend = () => { const m = S.modal; if (!m || m.type !== 'lvSend') return m; ['kind', 'teeth', 'material', 'shade', 'due', 'who', 'age', 'notes', 'price'].forEach(k => { const e = $('#lvs_' + k); if (e) m[k] = e.value; }); const u = $('#lvs_urgent'); if (u) m.urgent = u.checked; const l = $('#lvs_lab'); if (l) m.lab = l.value; m.cot = [].slice.call(document.querySelectorAll('.lvs-cot:checked')).map(x => x.value); return m; };
  MF.lvSend = m => {
    const L = linked(), lab = L.filter(k => k.lab === m.lab)[0] || null, items = (lab && lab.info.prices) || [];
    const p = A.PAT(m.pid) || {};
    let b = '<div class="hint">' + esc(p.name || '') + ' · <b>el laboratorio no ve tu historia clínica</b>: solo recibe lo que pongas acá (por defecto, iniciales y edad).</div>';
    if (!L.length) return A.modalShell('Enviar trabajo a un laboratorio', b + '<div class="empty">Todavía no tenés laboratorios vinculados en OdontoLAB. Buscá uno por zona o invitá al tuyo.</div>', '<button class="btn" data-act="closeModal">Cerrar</button><button class="btn" data-act="lvInv">Invitar a mi laboratorio</button><button class="btn primary" data-act="lvDir">Buscar por zona</button>');
    b += '<div class="row2"><label class="chk"><input type="radio" name="lvmode" data-chg="lvMode" value="uno"' + (m.mode === 'cot' ? '' : ' checked') + '> Enviar a un laboratorio</label><label class="chk"><input type="radio" name="lvmode" data-chg="lvMode" value="cot"' + (m.mode === 'cot' ? ' checked' : '') + '> Pedir cotización a varios</label></div>';
    if (m.mode === 'cot') b += '<div class="field"><label>Laboratorios (hasta 5)</label>' + L.map(k => '<label class="chk"><input type="checkbox" class="lvs-cot" value="' + esc(k.lab) + '"' + ((m.cot || []).indexOf(k.lab) >= 0 ? ' checked' : '') + '> ' + esc(k.info.name) + (k.info.city ? ' · ' + esc(k.info.city) : '') + '</label>').join('') + '</div>';
    else b += '<div class="field"><label for="lvs_lab">Laboratorio</label><select id="lvs_lab" data-chg="lvLab">' + L.map(k => '<option value="' + esc(k.lab) + '"' + (k.lab === m.lab ? ' selected' : '') + '>' + esc(k.info.name) + (k.info.city ? ' · ' + esc(k.info.city) : '') + '</option>').join('') + '</select></div>';
    b += '<div class="field"><label for="lvs_kind">Trabajo</label><input id="lvs_kind" list="lvsKinds" value="' + esc(m.kind || '') + '" data-chg="lvKind" placeholder="Ej.: Corona de zirconio"><datalist id="lvsKinds">' + items.map(x => '<option>' + esc(x.n) + '</option>').concat(COMUNES.map(x => '<option>' + esc(x) + '</option>')).join('') + '</datalist></div>';
    b += '<div class="row3"><div class="field"><label for="lvs_teeth">Piezas</label><input id="lvs_teeth" value="' + esc(m.teeth || '') + '" placeholder="Ej.: 36"></div><div class="field"><label for="lvs_material">Material</label><input id="lvs_material" value="' + esc(m.material || '') + '"></div><div class="field"><label for="lvs_shade">Color (VITA)</label><input id="lvs_shade" value="' + esc(m.shade || '') + '" placeholder="Ej.: A2"></div></div>';
    b += '<div class="row3"><div class="field"><label for="lvs_who">Paciente (como lo ve el lab)</label><input id="lvs_who" value="' + esc(m.who || '') + '"></div><div class="field"><label for="lvs_age">Edad</label><input id="lvs_age" inputmode="numeric" value="' + esc(m.age || '') + '"></div><div class="field"><label for="lvs_due">Lo necesito para</label><input type="date" id="lvs_due" value="' + esc(m.due || '') + '"></div></div>';
    if (m.mode !== 'cot') b += '<div class="row2"><div class="field"><label for="lvs_price">Precio acordado (opcional)</label><input id="lvs_price" inputmode="numeric" value="' + esc(m.price || '') + '"></div><label class="chk" style="align-self:end"><input type="checkbox" id="lvs_urgent"' + (m.urgent ? ' checked' : '') + '> Urgente</label></div>';
    b += '<div class="field"><label for="lvs_notes">Indicaciones para el laboratorio</label><textarea id="lvs_notes" rows="3" placeholder="Ej.: hombro cerámico vestibular, contacto firme con el 35">' + esc(m.notes || '') + '</textarea></div>';
    if (m.mode !== 'cot') b += '<div class="field"><label>Archivos (escáner, fotos, radiografías, PDF)</label><label class="btn small">Elegir archivos<input type="file" id="lvs_files" data-chg="lvPick" multiple hidden></label><div id="lvsFl" class="hint">' + (pend.length ? pend.map(f => esc(f.name)).join(', ') : 'Hasta 100 MB cada uno. Se borran 90 días después de entregado.') + '</div></div>';
    b += '<div id="lvsMsg" class="hint bad"></div>';
    return A.modalShell(m.mode === 'cot' ? 'Pedir cotización' : 'Enviar trabajo a un laboratorio', b, '<button class="btn" data-act="closeModal">Cancelar</button><button class="btn primary" data-act="lvSendGo">' + (m.mode === 'cot' ? 'Pedir cotización' : 'Enviar al laboratorio') + '</button>', true);
  };
  A.acts.lvSend = async el => {
    if (!real()) { A.toast('Hace falta entrar con tu cuenta y tener internet.'); return; }
    const pid = (el && el.getAttribute && el.getAttribute('data-pid')) || (S.modal && S.modal.pid) || (A.curPid && A.curPid()) || '';
    const lab = el && el.getAttribute && el.getAttribute('data-lab');
    if (!pid) { A.toast('Abrí primero la ficha del paciente (pestaña Laboratorio).'); return; }
    if (!D) await sync(true);
    const p = A.PAT(pid) || {}, L = linked(); pend = [];
    S.modal = { type: 'lvSend', pid, mode: 'uno', lab: lab || (L[0] && L[0].lab) || '', kind: '', teeth: '', material: '', shade: '', due: A.add ? A.add(A.today(), 7) : '', who: initials(p), age: ageOf(p.birth), notes: '', price: '', urgent: false, cot: [] };
    A.renderModal();
  };
  A.chg.lvMode = el => { const m = readSend(); m.mode = el.value; A.renderModal(); };
  A.chg.lvLab = () => { const m = readSend(); const k = linked().filter(x => x.lab === m.lab)[0]; const it = k && (k.info.prices || []).filter(x => N(x.n) === N(m.kind))[0]; if (it && it.p) m.price = String(it.p); A.renderModal(); };
  A.chg.lvKind = () => { const m = readSend(); const k = linked().filter(x => x.lab === m.lab)[0]; const it = k && (k.info.prices || []).filter(x => N(x.n) === N(m.kind))[0]; if (it && it.p && !m.price) { m.price = String(it.p); const e = $('#lvs_price'); if (e) e.value = m.price; } };
  A.chg.lvPick = el => { pend = pend.concat([].slice.call(el.files || [])); const e = $('#lvsFl'); if (e) e.textContent = pend.map(f => f.name).join(', '); };
  A.acts.lvSendGo = async () => {
    const m = readSend(), say = t => { const e = $('#lvsMsg'); if (e) e.textContent = t; };
    if (!(m.kind || '').trim()) { say('Poné qué trabajo es.'); return; }
    const p = A.PAT(m.pid) || {}, body = { kind: m.kind, teeth: m.teeth, material: m.material, shade: m.shade, due: m.due || null, who: m.who, age: m.age, notes: m.notes, urgent: !!m.urgent, price: m.price ? String(A.parseMoney ? A.parseMoney(m.price) : m.price) : null };
    try {
      if (m.mode === 'cot') {
        if (!(m.cot || []).length) { say('Elegí al menos un laboratorio.'); return; }
        const r = await api('ov_lab_quote_new', { p: body, p_labs: m.cot.slice(0, 5) });
        if (!r || !r.ok) { say((r && r.msg) || 'No se pudo pedir la cotización.'); return; }
        A.CFG.lvq = A.CFG.lvq || {}; A.CFG.lvq[r.id] = m.pid; A.save();
        A.toast('Cotización pedida a ' + r.n + ' laboratorio' + (r.n === 1 ? '' : 's') + '. Te avisamos cuando respondan.'); await sync(true); A.acts.lvOrders({ getAttribute: () => 'cot' }); return;
      }
      if (!m.lab) { say('Elegí el laboratorio.'); return; }
      say('Enviando…');
      const r = await api('ov_lab_order_new', Object.assign({ lab: m.lab }, body));
      if (!r || !r.ok) { say((r && r.msg) || 'No se pudo enviar.'); return; }
      const files = pend.slice(); pend = []; if (files.length) await upload(r.id, files, say);
      addJob(m.pid, m.lab, r.id, m);
      await sync(true); A.toast('Trabajo enviado (orden #' + r.num + ').');
      S.modal = { type: 'lvOrder', id: r.id, back: null }; A.renderModal();
    } catch (e) { say('No se pudo enviar. Revisá tu conexión.'); }
  };
  /* el trabajo también queda en la lista de laboratorio del paciente (costos, vencimientos, avisos de siempre) */
  function addJob(pid, labId, oid, m) {
    const pd = A.pd(pid), lb = labDir().filter(l => l.lid === labId)[0];
    pd.labs = pd.labs || [];
    pd.labs.push({ id: A.uid(), kind: /removible|completa|parcial|flexible/i.test(m.kind) ? 'Prótesis removible' : 'Prótesis fija', work: m.kind, teeth: m.teeth || '', material: m.material || '', shade: m.shade || '', stage: 'Impresión / escaneo', lab: (lb && lb.name) || '', status: 'enviado', sent: A.today(), due: m.due || '', recv: '', cost: m.price ? (A.parseMoney ? A.parseMoney(m.price) : +m.price) || '' : '', paid: false, notes: m.notes || '', ord: oid, lv: true });
    if (A.touchPd) A.touchPd(pid); A.save();
  }
  A.acts.lvPick = async el => {
    try {
      const q = el.getAttribute('data-q'), r = await api('ov_lab_quote_pick', { p_quote: q, p_lab: el.getAttribute('data-lab') });
      if (!r || !r.ok) { A.toast((r && r.msg) || 'No se pudo elegir.'); return; }
      const pid = (A.CFG.lvq || {})[q];
      if (pid && A.PAT(pid)) { const qq = ((D && D.quotes) || []).filter(x => x.id === q)[0] || {}; addJob(pid, el.getAttribute('data-lab'), r.id, { kind: qq.kind || 'Trabajo', teeth: qq.teeth, material: qq.material, shade: qq.shade, due: qq.due, notes: qq.notes, price: '' }); }
      A.toast('Listo: la orden #' + r.num + ' fue enviada.'); await sync(true); A.acts.lvOrders({ getAttribute: () => 'curso' });
    } catch (e) { A.toast('No se pudo elegir.'); }
  };

  /* ---------- se engancha en lo que ya existe ---------- */
  const prevAll = MF.labAll;
  if (prevAll) MF.labAll = function () {
    let h = prevAll.apply(this, arguments);
    if (!real()) return h;
    const n = ((D && D.orders) || []).filter(o => LIVE.indexOf(o.status) >= 0).length;
    return h.replace('<div class="lb2-btns">', '<div class="lb2-btns"><button class="btn small" data-act="lvDir">Buscar por zona</button><button class="btn small" data-act="lvOrders">OdontoLAB' + (n ? ' · ' + n : '') + '</button>');
  };
  const prevTab = A.render.labTab;
  A.render.labTab = function (pid) {
    let h = prevTab ? prevTab.apply(this, arguments) : '';
    if (!real()) return h;
    const jobs = ((A.pd(pid) || {}).labs || []).filter(j => j.ord), os = jobs.map(j => ordOf(j.ord)).filter(Boolean);
    const sec = '<section class="card lv-pat"><h2>OdontoLAB <span class="count">laboratorios conectados</span></h2><div class="row-btns" style="margin-bottom:8px"><button class="btn primary" data-act="lvSend" data-pid="' + pid + '">Enviar trabajo a un laboratorio</button><button class="btn" data-act="lvDir">Buscar por zona</button></div>' +
      (os.length ? '<div class="lv-rows">' + os.map(row).join('') + '</div>' : '<p class="hint">Mandá la orden con escáner, fotos y radiografías, y seguí cada etapa desde acá. El laboratorio no ve la historia clínica.</p>') + '</section>';
    return sec + h;
  };
  A.acts.lvQuick = () => A.acts.lvOrders({ getAttribute: () => 'curso' });

  A.lv = { api, real, linked, card, row, chip, ST, LIVE, DONE, N, dmy, money, sync, data: () => D, ordOf, quotesHTML, me, redraw, loadCities: async () => (await api('ov_lab_cities')) || [], loadDir: async c => (await api('ov_lab_dir', { p_city: c || null })) || [] };

  document.head.insertAdjacentHTML('beforeend', '<style id="ovApp182">' +
    '.lv-cities{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px}.lv-list{display:flex;flex-direction:column;gap:10px}' +
    '.lv-card{border:1px solid var(--line);border-radius:14px;padding:12px;background:var(--surface);display:flex;flex-direction:column;gap:6px}.lv-card.pub{border-color:var(--accent);background:var(--accent-soft)}' +
    '.lv-top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.lv-bd{display:flex;gap:4px;flex-wrap:wrap}.lv-meta{font-size:.85rem;color:var(--ink-2)}.lv-stats{font-size:.88rem;color:var(--ink)}' +
    '.lv-chips{display:flex;gap:4px;flex-wrap:wrap}.lv-about{margin:0;font-size:.9rem;color:var(--ink-2)}.lv-pub{background:var(--warn);color:var(--ink)}' +
    '.lv-pr{list-style:none;margin:6px 0 0;padding:0}.lv-pr li{display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid var(--line);font-size:.88rem}' +
    '.lv-rows{display:flex;flex-direction:column;gap:6px}.lv-row{display:flex;align-items:center;gap:10px;text-align:left;width:100%;border:1px solid var(--line);border-radius:12px;padding:10px;background:var(--surface);color:var(--ink);cursor:pointer;font:inherit}' +
    '.lv-n{font-weight:700;color:var(--accent)}.lv-w{flex:1;display:flex;flex-direction:column;min-width:0}.lv-w small{color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.lv-st.lv-listo,.lv-st.lv-entregado,.lv-st.lv-confirmado,.lv-st.lv-prueba{background:var(--accent-soft);color:var(--accent-ink)}.lv-st.lv-cancelado,.lv-st.lv-rechazado,.lv-st.lv-ajuste{background:var(--surface-2);color:var(--red)}' +
    '.lv-facts{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:8px 0}.lv-facts dt{color:var(--ink-2);font-size:.85rem}.lv-facts dd{margin:0}' +
    '.lv-h{margin:14px 0 6px;font-size:1rem}.lv-files{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}.lv-tl{list-style:none;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:6px}' +
    '.lv-ev{border-left:3px solid var(--line);padding:2px 0 2px 10px;display:flex;flex-direction:column}.lv-ev.lab{border-color:var(--accent)}.lv-ev small{color:var(--ink-2)}' +
    '.lv-ans{display:flex;justify-content:space-between;gap:8px;align-items:center;border-top:1px solid var(--line);padding-top:6px;font-size:.9rem}.lv-stars{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}' +
    '</style>');
})();
