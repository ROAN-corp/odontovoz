/* OdontoLAB · aplicación: pantalla, rutas, acciones y arranque */
(function () {
  'use strict';
  const LB = window.LB, V = LB.V, esc = LB.esc, $ = LB.$, val = LB.val, money = LB.money, today = LB.today, field = LB.field;
  const root = document.getElementById('app');
  const acts = {}, chg = {}, ins = {};
  let busy = false;

  /* ---------- pantalla ---------- */
  function shell(content) {
    const B = LB.badges(), l = LB.lab() || {}, nav = LB.NAV.filter(n => LB.active() || n[0] === 'perfil');
    const side = '<aside id="side"><div class="brand"><img src="/img/icono.png" alt="">OdontoLAB</div><div class="lab-name">' + esc(l.name || '') + '</div><nav aria-label="Menú">' + nav.map(n => '<button class="it" data-go="sec" data-sec="' + n[0] + '"' + (V.sec === n[0] ? ' aria-current="page"' : '') + '>' + LB.ico(n[0]) + '<span>' + n[1] + '</span>' + (B[n[0]] && n[0] !== 'entregas' ? '<b class="n">' + B[n[0]] + '</b>' : '') + '</button>').join('') + '</nav><div class="foot"><button class="it" data-go="out">' + LB.ico('salir') + '<span>Salir</span></button><div>Conectado con OdontoVoz · <a href="/laboratorios/">Qué es OdontoLAB</a></div></div></aside>';
    const tabs = LB.active() ? LB.TAB : ['perfil'];
    const bar = '<nav id="tabbar" aria-label="Secciones">' + tabs.map(k => '<button data-go="sec" data-sec="' + k + '"' + (V.sec === k ? ' aria-current="page"' : '') + '>' + LB.ico(k) + '<span>' + (LB.NAV.filter(n => n[0] === k)[0] || [0, k])[1] + '</span>' + (B[k] ? '<i class="dot">' + B[k] + '</i>' : '') + '</button>').join('') + (LB.active() ? '<button data-go="more" aria-current="' + (LB.TAB.indexOf(V.sec) < 0 ? 'page' : 'false') + '">' + LB.ico('mas') + '<span>Más</span>' + (B.clientes + B.cotiz ? '<i class="dot">' + (B.clientes + B.cotiz) + '</i>' : '') + '</button>' : '') + '</nav>';
    return (LB.DEMO ? '<div class="demo-bar">Cuenta de muestra: los datos son de ejemplo y no se guardan</div>' : '') + '<div id="app-in" style="display:flex;width:100%">' + side + '<div id="col"><header id="top"><img class="logo" src="/img/icono.png" alt=""><h1>' + esc(V.id ? LB.title() : LB.title()) + '</h1><button class="btn small" data-go="refresh" aria-label="Actualizar">↻</button></header><main id="main">' + content + '</main></div></div>' + bar;
  }
  function loginView() {
    const reg = V.mode === 'up', rec = V.mode === 'rec';
    return '<div class="login"><div class="hero"><h1>OdontoLAB</h1><p>La aplicación para laboratorios dentales, conectada con los odontólogos de OdontoVoz.</p><ul class="feat"><li>Recibí órdenes con escáner, fotos y radiografías</li><li>Tablero de trabajos, entregas y técnicos</li><li>Stock de insumos con alertas</li><li>Cuentas corrientes y cobranzas</li><li>Estadísticas y reputación en el directorio</li></ul><div class="row"><a class="btn sun" href="?demo=1">Ver una cuenta de muestra</a><a class="btn" style="background:transparent;color:#fff;border-color:#fff" href="/laboratorios/">Conocer OdontoLAB</a></div></div>' +
      '<div class="card"><h2>' + (rec ? 'Recuperar contraseña' : reg ? 'Crear la cuenta del laboratorio' : 'Ingresar') + '</h2>' + field('em', 'Correo', '', { type: 'email' }) + (rec ? '' : field('pw', 'Contraseña' + (reg ? ' (mínimo 8 caracteres)' : ''), '', { type: 'password' })) + '<div id="lmsg" class="hint bad" style="margin-top:8px"></div><div class="row" style="margin-top:10px">' +
      (rec ? '<button class="btn primary" data-go="recGo">Enviar el enlace</button><button class="btn" data-go="modeIn">Volver</button>' : reg ? '<button class="btn primary" data-go="upGo">Crear cuenta</button><button class="btn" data-go="modeIn">Ya tengo cuenta</button>' : '<button class="btn primary" data-go="inGo">Ingresar</button><button class="btn" data-go="modeUp">Crear cuenta</button><button class="btn" data-go="modeRec">Olvidé la contraseña</button>') + '</div></div><p class="small-note" style="text-align:center">El laboratorio se suma con una suscripción de USD 15 por mes. <a href="/laboratorios/#precios">Ver precios</a></p></div>';
  }
  function onboard() {
    return '<div class="login" style="max-width:720px"><div class="hero"><h1>Armemos tu laboratorio</h1><p>Completá los datos: los odontólogos los ven en el directorio. Cuando termines, activamos tu plan (USD 15 por mes) y empezás a recibir órdenes.</p></div>' + (V.adm ? '<div class="card"><b>Sos administrador de OdontoVoz.</b><p class="hint">Entrá sin pagar: creá tu laboratorio de prueba (queda activo y sin cargo) o mirá la cuenta de muestra.</p><a class="btn small primary" href="?demo=1">Ver la cuenta de muestra</a></div>' : '') + LB.profileForm(true) + '<p class="row"><button class="btn small" data-go="out">Salir</button></p></div>';
  }
  function noPlanBanner() {
    const l = LB.lab() || {};
    return '<div class="banner warn"><b>' + (l.status === 'suspendido' ? 'Tu laboratorio está suspendido.' : 'Falta activar tu plan.') + '</b> ' + (l.status === 'suspendido' ? 'Escribinos para resolverlo.' : 'OdontoLAB cuesta USD 15 por mes. Apenas se acredita el pago lo activamos y se habilita todo: órdenes, trabajos, stock, cobranzas y estadísticas. Mientras tanto podés completar tu perfil o mirar la cuenta de muestra.') + '</div>';
  }
  function render(opts) {
    opts = opts || {}; const sy = window.scrollY;
    if (!LB.sess && !LB.DEMO) { root.innerHTML = loginView(); document.title = 'OdontoLAB · Ingresar'; return; }
    if (!LB.D || LB.D.role !== 'lab') { root.innerHTML = onboard(); document.title = 'OdontoLAB · Tu laboratorio'; return; }
    if (!LB.active() && V.sec !== 'perfil') V.sec = 'perfil';
    let body;
    try {
      if (V.id && V.sec === 'trabajos') body = LB.views.job(V.id); else if (V.id && V.sec === 'clientes') body = LB.views.client(decodeURIComponent(V.id)); else body = LB.views[V.sec]();
    } catch (e) { console.error(e); body = '<div class="empty">Algo salió mal al mostrar esta pantalla. Tocá «Actualizar».</div>'; }
    root.innerHTML = shell((LB.active() ? '' : noPlanBanner()) + body);
    const B = LB.badges(); document.title = (B.trabajos + B.clientes + B.cotiz ? '● ' : '') + 'OdontoLAB · ' + ((LB.lab() || {}).name || '');
    if (opts.keep) window.scrollTo(0, sy); else window.scrollTo(0, 0);
    if (V.sec === 'perfil' && $('#instBtn') && !LB.installEvt) $('#instBtn').textContent = 'Cómo instalar';
  }
  LB.render = render;
  const rerender = () => render({ keep: true });
  function modal(html) { closeModal(); const d = document.createElement('div'); d.className = 'modal-bg'; d.id = 'mbg'; d.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>'; d.addEventListener('click', e => { if (e.target === d) closeModal(); }); document.body.appendChild(d); const f = d.querySelector('input,select,textarea'); if (f && !/date|select/.test(f.type)) f.focus(); }
  function closeModal() { const d = $('#mbg'); if (d) d.remove(); }
  const mfoot = (save, extra) => '<div class="row" style="margin-top:14px"><button class="btn primary" data-go="' + save + '"' + (extra || '') + '>Guardar</button><button class="btn" data-go="close">Cancelar</button></div>';

  /* ---------- rutas ---------- */
  function route() {
    const h = location.hash.replace(/^#\/?/, '').split('/'), sec = h[0] || 'inicio';
    if (LB.NAV.some(n => n[0] === sec)) { V.sec = sec; V.id = h[1] ? decodeURIComponent(h[1]) : null; } else { V.sec = 'inicio'; V.id = null; }
    render();
  }
  function go(sec, id) { const hh = '#/' + sec + (id ? '/' + encodeURIComponent(id) : ''); if (location.hash === hh) route(); else location.hash = hh; }
  window.addEventListener('hashchange', () => { if (/access_token=/.test(location.hash)) return; route(); });

  /* ---------- clics, cambios y escritura ---------- */
  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-go]'); if (!b) return; const f = acts[b.getAttribute('data-go')]; if (!f) return;
    if (b.tagName === 'A') return;
    try { await f(b, ev); } catch (e) { LB.toast(e.message || 'Algo salió mal.'); }
  });
  document.addEventListener('change', async ev => { const b = ev.target.closest('[data-chg]'); if (!b) return; const f = chg[b.getAttribute('data-chg')]; if (f) { try { await f(b, ev); } catch (e) { LB.toast(e.message || 'Algo salió mal.'); } } });
  document.addEventListener('input', ev => { const b = ev.target.closest('[data-in]'); if (!b) return; const f = ins[b.getAttribute('data-in')]; if (!f) return; f(b); const id = b.id, pos = b.selectionStart; rerender(); const n = id ? document.getElementById(id) : document.querySelector('[data-in="' + b.getAttribute('data-in') + '"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* nada */ } } });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeModal(); if (ev.key === 'Enter' && ev.target.id === 'pw') { const g = V.mode === 'up' ? 'upGo' : 'inGo'; acts[g](); } });

  /* acceso */
  acts.modeIn = () => { V.mode = 'in'; render(); }; acts.modeUp = () => { V.mode = 'up'; render(); }; acts.modeRec = () => { V.mode = 'rec'; render(); };
  acts.inGo = async () => { const em = val('em').trim(), pw = val('pw'); if (!em || !pw) { $('#lmsg').textContent = 'Completá el correo y la contraseña.'; return; } try { const d = await LB.raw('/auth/v1/token?grant_type=password', { email: em, password: pw }); LB.save(LB.asSess(d)); await boot(); } catch (e) { $('#lmsg').textContent = e.message; } };
  acts.upGo = async () => { const em = val('em').trim(), pw = val('pw'); if (!em || pw.length < 8) { $('#lmsg').textContent = 'Poné un correo y una contraseña de al menos 8 caracteres.'; return; } try { const d = await LB.raw('/auth/v1/signup?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { email: em, password: pw }); if (d && d.access_token) { LB.save(LB.asSess(d)); await boot(); } else { $('#lmsg').className = 'hint'; $('#lmsg').textContent = 'Te mandamos un mail para confirmar la cuenta. Tocá el enlace y volvés acá.'; } } catch (e) { $('#lmsg').textContent = e.message; } };
  acts.recGo = async () => { const em = val('em').trim(); if (!em) { $('#lmsg').textContent = 'Poné tu correo.'; return; } try { await LB.raw('/auth/v1/recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { email: em }); $('#lmsg').className = 'hint'; $('#lmsg').textContent = 'Listo: te mandamos un mail con el enlace.'; } catch (e) { $('#lmsg').textContent = e.message; } };
  acts.out = () => { if (LB.DEMO) { location.href = '/lab/'; return; } LB.save(null); LB.D = null; clearInterval(timer); location.hash = ''; render(); };
  acts.refresh = async () => { await refreshAll(true); rerender(); LB.toast('Actualizado.'); };

  /* navegación */
  acts.sec = el => { closeMore(); go(el.getAttribute('data-sec')); };
  acts.more = () => { const B = LB.badges(); const d = document.createElement('div'); d.className = 'drawer'; d.id = 'more'; d.innerHTML = '<div class="sheet"><nav>' + LB.NAV.filter(n => LB.TAB.indexOf(n[0]) < 0).map(n => '<button class="it" data-go="sec" data-sec="' + n[0] + '"' + (V.sec === n[0] ? ' aria-current="page"' : '') + '>' + LB.ico(n[0]) + '<span>' + n[1] + '</span>' + (B[n[0]] ? '<b class="n">' + B[n[0]] + '</b>' : '') + '</button>').join('') + '<button class="it" data-go="out">' + LB.ico('salir') + '<span>Salir</span></button></nav></div>'; d.addEventListener('click', e => { if (e.target === d) closeMore(); }); document.body.appendChild(d); };
  const closeMore = () => { const d = $('#more'); if (d) d.remove(); };
  acts.close = () => closeModal();
  acts.job = el => go('trabajos', el.getAttribute('data-id'));
  acts.client = el => go('clientes', el.getAttribute('data-k'));
  acts.csub = el => { V.sub.cobros = el.getAttribute('data-s'); rerender(); };
  acts.ssub = el => { V.sub.stock = el.getAttribute('data-s'); rerender(); };
  acts.psub = el => { V.sub.perfil = el.getAttribute('data-s'); rerender(); };
  acts.day = el => { V.day = el.getAttribute('data-d') || null; rerender(); };
  acts.tarch = () => { V.f.arch = !V.f.arch; rerender(); };
  chg.fclient = el => { V.f.client = el.value; rerender(); }; chg.ftech = el => { V.f.tech = el.value; rerender(); }; chg.month = el => { V.month = el.value; rerender(); }; chg.stockcat = el => { V.stockCat = el.value; rerender(); };
  ins.fq = el => { V.f.q = el.value; }; ins.cq = el => { V.f.cq = el.value; }; ins.stockq = el => { V.stockQ = el.value; };

  /* ---------- trabajos ---------- */
  acts.adv = async el => { const j = LB.job(el.getAttribute('data-id')); if (!j) return; if (await LB.setStatus(j, el.getAttribute('data-st'))) { LB.toast('Listo: ' + (LB.ST[el.getAttribute('data-st')] || '')); rerender(); } };
  acts.st = async el => { const j = LB.job(el.getAttribute('data-id')), st = el.getAttribute('data-st'); if (!j) return; if ((st === 'cancelado' || st === 'rechazado') && !confirm('¿Seguro?')) return; const note = ($('#jm') || {}).value; if (await LB.setStatus(j, st, j.src === 'ov' ? (note || '').trim() : null)) { LB.toast('Estado actualizado.'); rerender(); } };
  acts.link = async el => { const r = await LB.rpc('ov_lab_link_set', { p_doc: el.getAttribute('data-doc'), p_status: el.getAttribute('data-st') }); if (!r || !r.ok) LB.toast((r && r.msg) || 'No se pudo.'); await LB.sync(true); rerender(); };
  acts.msg = async el => { const t = val('jm').trim(); if (!t) return LB.toast('Escribí el mensaje.'); await LB.rpc('ov_lab_msg', { p_order: el.getAttribute('data-id'), p_body: t }); await LB.sync(true); rerender(); LB.toast('Mensaje enviado.'); };
  acts.reply = async el => { await LB.rpc('ov_lab_reply', { p_order: el.getAttribute('data-id'), p_reply: val('jr') }); await LB.sync(true); LB.toast('Guardado.'); };
  acts.quote = async el => { const q = el.getAttribute('data-q'), g = c => (document.querySelector('.' + c + '[data-q="' + q + '"]') || {}).value || ''; const price = LB.num(g('qp')); if (!price) return LB.toast('Poné el precio.'); await LB.rpc('ov_lab_quote_answer', { p_quote: q, p_price: price, p_days: parseInt(g('qd'), 10) || null, p_note: g('qn') }); LB.toast('Respuesta enviada.'); await LB.sync(true); rerender(); };
  acts.file = el => LB.download(el.getAttribute('data-path'), el.getAttribute('data-name'));
  chg.jfiles = async el => { const f = [].slice.call(el.files || []); if (!f.length) return; await LB.upload(el.getAttribute('data-id'), f, t => { const s = $('#jfs'); if (s) s.textContent = t; }); await LB.sync(true); rerender(); };
  chg.jtech = el => { const j = LB.job(V.id); if (j) { LB.setJob(j, { tech: el.value }); LB.toast('Técnico asignado.'); } };
  chg.jdue = el => { const j = LB.job(V.id); if (j) { LB.setJob(j, { due: el.value }); LB.toast('Fecha guardada.'); } };
  acts.jprice = el => { const j = LB.job(el.getAttribute('data-id')); if (j) { LB.setJob(j, { price: LB.num(val('jp')) }); rerender(); LB.toast('Precio guardado.'); } };
  acts.jnote = el => { const j = LB.job(el.getAttribute('data-id')); if (j) { LB.setJob(j, { inote: val('jn') }); LB.toast('Nota guardada.'); } };
  acts.matadd = el => { const j = LB.job(el.getAttribute('data-id')), q = LB.num(val('mq')); if (!j) return; if (!(q > 0)) return LB.toast('Poné la cantidad.'); if (LB.useMat(j, val('mi'), q)) { rerender(); LB.toast('Descontado del stock.'); } };
  acts.matdel = el => { const j = LB.job(el.getAttribute('data-id')); if (j) { LB.dropMat(j, el.getAttribute('data-m')); rerender(); LB.toast('Devuelto al stock.'); } };
  acts.pjob = el => { const j = LB.job(el.getAttribute('data-id')), l = LB.lab() || {}; if (!j) return; LB.print('Ficha ' + j.num, '<h1>' + esc(l.name || '') + '</h1><small>' + esc([l.addr, l.phone].filter(Boolean).join(' · ')) + '</small><div class="box"><div class="big">' + esc(j.num) + ' · ' + esc(j.kind) + '</div><p>Cliente: <b>' + esc(j.cname) + '</b><br>Paciente: ' + esc(j.who || '—') + '<br>Piezas: ' + esc(j.teeth || '—') + ' · Material: ' + esc(j.material || '—') + ' · Color: ' + esc(j.shade || '—') + '<br>Entrega: <b>' + (j.due ? LB.dmyy(j.due) : '—') + '</b>' + (j.urgent ? ' · <b>URGENTE</b>' : '') + '<br>Técnico: ' + esc(LB.techName(j.tech) || '—') + '</p><p>' + esc(j.notes || '') + '</p></div>'); };
  acts.pent = () => { const t = today(), live = LB.jobs().filter(j => LB.LIVE.indexOf(j.status) >= 0 && (V.day ? j.due === V.day : j.due && j.due <= LB.add(t, 7))).sort((a, b) => (a.due || '').localeCompare(b.due || '')); LB.print('Entregas', '<h1>Hoja de entregas</h1><small>' + esc((LB.lab() || {}).name || '') + ' · impresa el ' + LB.dmyy(t) + '</small><table><tr><th>Fecha</th><th>Trabajo</th><th>Cliente</th><th>Estado</th><th>Técnico</th></tr>' + live.map(j => '<tr><td>' + LB.dmy(j.due) + '</td><td>' + esc(j.num + ' ' + j.kind + ' ' + j.teeth) + '</td><td>' + esc(j.cname) + '</td><td>' + esc(LB.ST[j.status]) + '</td><td>' + esc(LB.techName(j.tech)) + '</td></tr>').join('') + '</table>'); };

  /* nuevo trabajo propio */
  acts.njob = el => {
    const own = LB.data.clients, cid = el && el.getAttribute && el.getAttribute('data-cid'), P = (LB.lab() || {}).prices || [];
    modal('<h2>Nuevo trabajo</h2><p class="hint">Para clientes que no usan OdontoVoz. Las órdenes de los odontólogos llegan solas.</p><datalist id="kinds">' + P.map(x => '<option value="' + esc(x.n) + '">').join('') + '</datalist>' +
      field('nj_c', 'Cliente', cid || '', { type: 'select', options: [['', '— Cliente nuevo —']].concat(own.map(c => [c.id, c.name])) }) + '<div class="grid2">' + field('nj_cn', 'Nombre del cliente nuevo', '') + field('nj_cp', 'Teléfono del cliente nuevo', '', { mode: 'tel' }) + '</div>' +
      field('nj_kind', 'Trabajo', '', { list: 'kinds', chg: 'njkind', ph: 'Ej.: Corona de zirconio' }) + '<div class="grid3">' + field('nj_teeth', 'Piezas', '') + field('nj_mat', 'Material', '') + field('nj_shade', 'Color', '') + '</div><div class="grid3">' + field('nj_who', 'Paciente', '') + field('nj_due', 'Entrega', LB.add(today(), (LB.lab() || {}).lead_days || 5), { type: 'date' }) + field('nj_price', 'Precio', '', { mode: 'numeric' }) + '</div>' +
      field('nj_tech', 'Técnico', '', { type: 'select', options: [['', 'Sin asignar']].concat(LB.data.techs.map(t => [t.id, t.name])) }) + '<label class="chk"><input type="checkbox" id="nj_urg"> Urgente</label>' + field('nj_notes', 'Indicaciones', '', { type: 'textarea' }) + '<div id="mmsg" class="hint bad"></div>' + mfoot('njobGo'));
  };
  chg.njkind = el => { const P = (LB.lab() || {}).prices || [], x = P.filter(p => p.n === el.value)[0]; if (x && x.p && !val('nj_price')) $('#nj_price').value = x.p; };
  acts.njobGo = () => {
    const kind = val('nj_kind').trim(); if (!kind) { $('#mmsg').textContent = 'Poné qué trabajo es.'; return; }
    let cid = val('nj_c'); if (!cid) { const n = val('nj_cn').trim(); if (!n) { $('#mmsg').textContent = 'Elegí un cliente o poné el nombre del nuevo.'; return; } cid = LB.uid(); LB.data.clients.push({ id: cid, name: n, phone: val('nj_cp').trim() }); LB.put('clients'); }
    const j = { id: LB.uid(), num: LB.nextNum(), cid, kind, teeth: val('nj_teeth'), material: val('nj_mat'), shade: val('nj_shade'), who: val('nj_who'), due: val('nj_due'), urgent: $('#nj_urg').checked, status: 'recibido', price: LB.num(val('nj_price')), notes: val('nj_notes'), created: today(), tech: val('nj_tech'), mats: [], inote: '' };
    LB.data.jobs.push(j); LB.put('jobs'); closeModal(); LB.toast('Trabajo creado.'); go('trabajos', j.id);
  };

  /* clientes propios */
  acts.nclient = () => modal('<h2>Cliente propio</h2>' + field('cl_n', 'Nombre', '', { ph: 'Dr./Dra. o consultorio' }) + '<div class="grid2">' + field('cl_p', 'Teléfono / WhatsApp', '', { mode: 'tel' }) + field('cl_c', 'Ciudad', '') + '</div>' + field('cl_a', 'Dirección', '') + field('cl_no', 'Notas (horarios de retiro, descuentos…)', '', { type: 'textarea' }) + '<div id="mmsg" class="hint bad"></div>' + mfoot('nclientGo'));
  acts.nclientGo = () => { const n = val('cl_n').trim(); if (!n) { $('#mmsg').textContent = 'Poné el nombre.'; return; } const id = val('cl_id') || LB.uid(), c = LB.data.clients.filter(x => x.id === id)[0] || (LB.data.clients.push({ id }), LB.data.clients[LB.data.clients.length - 1]); Object.assign(c, { name: n, phone: val('cl_p').trim(), city: val('cl_c').trim(), addr: val('cl_a').trim(), notes: val('cl_no').trim() }); LB.put('clients'); closeModal(); rerender(); LB.toast('Guardado.'); };
  acts.eclient = el => { const c = LB.client(el.getAttribute('data-k')); if (!c) return; modal('<h2>Editar cliente</h2><input type="hidden" id="cl_id" value="' + esc(c.id) + '">' + field('cl_n', 'Nombre', c.name) + '<div class="grid2">' + field('cl_p', 'Teléfono / WhatsApp', c.phone, { mode: 'tel' }) + field('cl_c', 'Ciudad', c.city) + '</div>' + field('cl_a', 'Dirección', c.addr) + field('cl_no', 'Notas', c.notes, { type: 'textarea' }) + '<div id="mmsg" class="hint bad"></div>' + mfoot('nclientGo') + '<p><button class="btn small danger" data-go="delclient" data-id="' + esc(c.id) + '">Borrar cliente</button></p>'); };
  acts.delclient = el => { const id = el.getAttribute('data-id'); if (LB.data.jobs.some(j => j.cid === id)) return LB.toast('Tiene trabajos cargados: no se puede borrar.'); if (!confirm('¿Borrar este cliente?')) return; LB.data.clients = LB.data.clients.filter(c => c.id !== id); LB.put('clients'); closeModal(); go('clientes'); };

  /* cobros y gastos */
  acts.npay = el => { const k = el && el.getAttribute && el.getAttribute('data-k') || ''; const cl = LB.clients(); modal('<h2>Registrar cobro</h2>' + field('pa_c', 'Cliente', k, { type: 'select', options: [['', 'Elegí un cliente']].concat(cl.map(c => [c.key, c.name + (LB.balance(c.key) > 0 ? ' (debe ' + money(LB.balance(c.key)) + ')' : '')])) }) + '<div class="grid2">' + field('pa_m', 'Monto', '', { mode: 'numeric' }) + field('pa_d', 'Fecha', today(), { type: 'date' }) + '</div>' + field('pa_t', 'Medio de pago', 'Transferencia', { type: 'select', options: ['Efectivo', 'Transferencia', 'Mercado Pago', 'Cheque', 'Otro'].map(x => [x, x]) }) + field('pa_n', 'Nota', '') + '<div id="mmsg" class="hint bad"></div>' + mfoot('npayGo')); if (k) { const b = LB.balance(k); if (b > 0) $('#pa_m').value = Math.round(b); } };
  acts.npayGo = () => { const c = val('pa_c'), m = LB.num(val('pa_m')); if (!c) { $('#mmsg').textContent = 'Elegí el cliente.'; return; } if (!(m > 0)) { $('#mmsg').textContent = 'Poné el monto.'; return; } LB.data.pays.push({ id: LB.uid(), client: c, amt: m, date: val('pa_d') || today(), med: val('pa_t'), note: val('pa_n').trim() }); LB.put('pays'); closeModal(); rerender(); LB.toast('Cobro registrado.'); };
  acts.paydel = el => { if (!confirm('¿Borrar este cobro?')) return; LB.data.pays = LB.data.pays.filter(p => p.id !== el.getAttribute('data-id')); LB.put('pays'); rerender(); };
  acts.nexp = () => modal('<h2>Registrar gasto</h2>' + field('ex_c', 'Concepto', '', { ph: 'Ej.: Alquiler, luz, compra de insumos' }) + '<div class="grid2">' + field('ex_m', 'Monto', '', { mode: 'numeric' }) + field('ex_d', 'Fecha', today(), { type: 'date' }) + '</div>' + field('ex_r', 'Rubro', 'Insumos', { type: 'select', options: ['Insumos', 'Alquiler', 'Servicios', 'Sueldos', 'Impuestos', 'Mantenimiento', 'Otros'].map(x => [x, x]) }) + '<div id="mmsg" class="hint bad"></div>' + mfoot('nexpGo'));
  acts.nexpGo = () => { const c = val('ex_c').trim(), m = LB.num(val('ex_m')); if (!c || !(m > 0)) { $('#mmsg').textContent = 'Poné el concepto y el monto.'; return; } LB.data.exps.push({ id: LB.uid(), concept: c, cat: val('ex_r'), amt: m, date: val('ex_d') || today() }); LB.put('exps'); closeModal(); rerender(); LB.toast('Gasto registrado.'); };
  acts.expdel = el => { if (!confirm('¿Borrar este gasto?')) return; LB.data.exps = LB.data.exps.filter(p => p.id !== el.getAttribute('data-id')); LB.put('exps'); rerender(); };
  acts.pacc = el => { const k = el.getAttribute('data-k'), c = LB.client(k), l = LB.lab() || {}; if (!c) return; const ch = LB.charges(k), pays = LB.data.pays.filter(p => p.client === k); const mov = ch.map(j => ({ d: j.deliv || j.due || '', t: j.num + ' ' + j.kind + ' ' + j.teeth, c: j.price, p: 0 })).concat(pays.map(p => ({ d: p.date, t: 'Cobro ' + p.med, c: 0, p: +p.amt }))).sort((a, b) => a.d.localeCompare(b.d)); let run = 0; LB.print('Cuenta de ' + c.name, '<h1>' + esc(l.name || '') + '</h1><small>' + esc([l.addr, l.phone].filter(Boolean).join(' · ')) + '</small><h2>Estado de cuenta · ' + esc(c.name) + '</h2><table><tr><th>Fecha</th><th>Detalle</th><th class="r">Cargo</th><th class="r">Pago</th><th class="r">Saldo</th></tr>' + mov.map(m => { run += m.c - m.p; return '<tr><td>' + LB.dmy(m.d) + '</td><td>' + esc(m.t) + '</td><td class="r">' + (m.c ? money(m.c) : '') + '</td><td class="r">' + (m.p ? money(m.p) : '') + '</td><td class="r">' + money(run) + '</td></tr>'; }).join('') + '</table><p class="big">Saldo: ' + money(run) + '</p><small>Emitido el ' + LB.dmyy(today()) + '</small>'); };

  /* stock */
  const itemForm = it => { it = it || {}; return field('it_n', 'Nombre', it.name, { ph: 'Ej.: Disco de zirconio A2' }) + '<div class="grid2">' + field('it_c', 'Categoría', it.cat || 'Otros', { type: 'select', options: LB.CATS.map(x => [x, x]) }) + field('it_u', 'Unidad', it.unit || 'u', { ph: 'u, g, kg, ml' }) + '</div><div class="grid3">' + field('it_q', 'Cantidad actual', it.qty == null ? '' : it.qty, { mode: 'decimal' }) + field('it_min', 'Mínimo (alerta)', it.min == null ? '' : it.min, { mode: 'decimal' }) + field('it_cost', 'Costo por unidad', it.cost || '', { mode: 'numeric' }) + '</div><div id="mmsg" class="hint bad"></div>'; };
  acts.nitem = () => modal('<h2>Nuevo insumo</h2>' + itemForm() + mfoot('nitemGo'));
  acts.eitem = el => { const it = LB.data.stock.filter(s => s.id === el.getAttribute('data-id'))[0]; if (!it) return; modal('<h2>Editar insumo</h2><input type="hidden" id="it_id" value="' + it.id + '">' + itemForm(it) + mfoot('nitemGo') + '<p><button class="btn small danger" data-go="delitem" data-id="' + it.id + '">Borrar insumo</button></p>'); };
  acts.nitemGo = () => { const n = val('it_n').trim(); if (!n) { $('#mmsg').textContent = 'Poné el nombre.'; return; } const id = val('it_id'); let it = LB.data.stock.filter(s => s.id === id)[0]; if (!it) { it = { id: LB.uid() }; LB.data.stock.push(it); } Object.assign(it, { name: n, cat: val('it_c'), unit: val('it_u').trim() || 'u', qty: LB.num(val('it_q')), min: LB.num(val('it_min')), cost: LB.num(val('it_cost')) }); LB.put('stock'); closeModal(); rerender(); LB.toast('Guardado.'); };
  acts.delitem = el => { if (!confirm('¿Borrar este insumo?')) return; LB.data.stock = LB.data.stock.filter(s => s.id !== el.getAttribute('data-id')); LB.put('stock'); closeModal(); rerender(); };
  acts.sadj = el => { const it = LB.data.stock.filter(s => s.id === el.getAttribute('data-id'))[0], d = +el.getAttribute('data-d'); if (!it) return; it.qty = Math.max(0, Math.round(((+it.qty || 0) + d) * 1000) / 1000); LB.data.moves.unshift({ id: LB.uid(), item: it.id, name: it.name, kind: d > 0 ? 'entrada' : 'salida', qty: Math.abs(d), date: today(), note: 'Ajuste rápido' }); LB.data.moves = LB.data.moves.slice(0, 600); LB.put('stock'); LB.put('moves'); rerender(); };
  acts.smove = el => { const it = LB.data.stock.filter(s => s.id === el.getAttribute('data-id'))[0]; if (!it) return; modal('<h2>' + esc(it.name) + '</h2><p class="hint">Hay ' + it.qty + ' ' + esc(it.unit || '') + '.</p><input type="hidden" id="mv_id" value="' + it.id + '">' + field('mv_k', 'Qué pasó', 'entrada', { type: 'select', options: [['entrada', 'Compré / entró'], ['salida', 'Usé / salió'], ['ajuste', 'Ajustar a una cantidad exacta']] }) + '<div class="grid2">' + field('mv_q', 'Cantidad', '', { mode: 'decimal' }) + field('mv_c', 'Costo por unidad (si compraste)', '', { mode: 'numeric' }) + '</div>' + field('mv_n', 'Nota', '') + '<div id="mmsg" class="hint bad"></div>' + mfoot('smoveGo')); };
  acts.smoveGo = () => { const it = LB.data.stock.filter(s => s.id === val('mv_id'))[0], k = val('mv_k'), q = LB.num(val('mv_q')); if (!it) return; if (!(q >= 0) || (k !== 'ajuste' && !(q > 0))) { $('#mmsg').textContent = 'Poné la cantidad.'; return; } it.qty = k === 'entrada' ? (+it.qty || 0) + q : k === 'salida' ? Math.max(0, (+it.qty || 0) - q) : q; it.qty = Math.round(it.qty * 1000) / 1000; const c = LB.num(val('mv_c')); if (k === 'entrada' && c > 0) it.cost = c; LB.data.moves.unshift({ id: LB.uid(), item: it.id, name: it.name, kind: k, qty: q, date: today(), note: val('mv_n') }); LB.data.moves = LB.data.moves.slice(0, 600); LB.put('stock'); LB.put('moves'); closeModal(); rerender(); LB.toast('Movimiento registrado.'); };
  acts.preset = () => { LB.PRESET.forEach(p => LB.data.stock.push({ id: LB.uid(), name: p[0], cat: p[1], unit: p[2], qty: 0, min: 0, cost: 0 })); LB.put('stock'); rerender(); LB.toast('Cargamos ' + LB.PRESET.length + ' insumos: completá cantidades y mínimos.'); };
  acts.pbuy = () => { const low = LB.data.stock.filter(s => (+s.min || 0) > 0 && (+s.qty || 0) <= (+s.min || 0)); LB.print('Pedido de insumos', '<h1>Pedido de insumos</h1><small>' + esc((LB.lab() || {}).name || '') + ' · ' + LB.dmyy(today()) + '</small><table><tr><th>Insumo</th><th class="r">Tengo</th><th class="r">Pedir</th></tr>' + low.map(s => '<tr><td>' + esc(s.name) + '</td><td class="r">' + s.qty + ' ' + esc(s.unit || '') + '</td><td class="r"><b>' + Math.max(1, Math.ceil(s.min * 2 - s.qty)) + ' ' + esc(s.unit || '') + '</b></td></tr>').join('') + '</table>'); };

  /* precios (lista del laboratorio, también visible en el directorio) */
  LB.profileBody = patch => { const l = LB.lab() || {}; return Object.assign({ name: l.name, mech: l.mech, city: l.city, zones: l.zones || [], phone: l.phone, wa: l.wa, addr: l.addr, hours: l.hours, lead_days: l.lead_days, delivery: !!l.delivery, specs: l.specs || [], about: l.about, prices: l.prices || [], cuit: l.cuit, hab: l.hab }, patch || {}); };
  const savePrices = async P => { const r = await LB.rpc('ov_lab_save', { p: LB.profileBody({ prices: P.map(x => ({ n: x.n, p: x.p ? String(x.p) : '' })) }) }); if (!r || !r.ok) { LB.toast((r && r.msg) || 'No se pudo guardar.'); return false; } if (LB.DEMO) LB.lab().prices = P; else await LB.sync(true); return true; };
  acts.padd = () => modal('<h2>Agregar trabajo a la lista</h2>' + field('pr_n', 'Trabajo', '') + field('pr_p', 'Precio (vacío = «consultar»)', '', { mode: 'numeric' }) + mfoot('paddGo'));
  acts.paddGo = async () => { const n = val('pr_n').trim(); if (!n) return; const P = ((LB.lab() || {}).prices || []).concat([{ n, p: LB.num(val('pr_p')) || '' }]); if (await savePrices(P)) { closeModal(); rerender(); } };
  acts.pedit = el => { const i = +el.getAttribute('data-i'), x = ((LB.lab() || {}).prices || [])[i]; if (!x) return; modal('<h2>Editar precio</h2><input type="hidden" id="pr_i" value="' + i + '">' + field('pr_n', 'Trabajo', x.n) + field('pr_p', 'Precio', x.p || '', { mode: 'numeric' }) + mfoot('peditGo')); };
  acts.peditGo = async () => { const P = ((LB.lab() || {}).prices || []).map(x => Object.assign({}, x)), i = +val('pr_i'); P[i] = { n: val('pr_n').trim() || P[i].n, p: LB.num(val('pr_p')) || '' }; if (await savePrices(P)) { closeModal(); rerender(); } };
  acts.pdel = async el => { if (!confirm('¿Quitar de la lista?')) return; const P = ((LB.lab() || {}).prices || []).filter((x, i) => i !== +el.getAttribute('data-i')); if (await savePrices(P)) rerender(); };
  acts.pup = () => modal('<h2>Aumentar todos los precios</h2><p class="hint">Sube (o baja, con número negativo) todos los precios de la lista.</p>' + field('pr_pc', 'Porcentaje', '', { mode: 'decimal', ph: 'Ej.: 10' }) + mfoot('pupGo'));
  acts.pupGo = async () => { const pc = LB.num(val('pr_pc')); if (!pc) return; const P = ((LB.lab() || {}).prices || []).map(x => ({ n: x.n, p: x.p ? Math.round(x.p * (1 + pc / 100) / 100) * 100 : '' })); if (await savePrices(P)) { closeModal(); rerender(); LB.toast('Precios actualizados.'); } };
  acts.pprint = () => { const l = LB.lab() || {}; LB.print('Lista de precios', '<h1>' + esc(l.name || '') + '</h1><small>' + esc([l.addr, l.phone, l.hours].filter(Boolean).join(' · ')) + '</small><h2>Lista de precios · ' + LB.dmyy(today()) + '</h2><table>' + (l.prices || []).map(x => '<tr><td>' + esc(x.n) + '</td><td class="r"><b>' + (x.p ? money(x.p) : 'Consultar') + '</b></td></tr>').join('') + '</table>'); };

  /* equipo */
  acts.ntech = () => modal('<h2>Técnico</h2>' + field('te_n', 'Nombre', '') + field('te_r', 'Rol / especialidad', '', { ph: 'Ej.: Cerámica y color' }) + '<div id="mmsg" class="hint bad"></div>' + mfoot('ntechGo'));
  acts.etech = el => { const t = LB.data.techs.filter(x => x.id === el.getAttribute('data-id'))[0]; if (!t) return; modal('<h2>Editar técnico</h2><input type="hidden" id="te_id" value="' + t.id + '">' + field('te_n', 'Nombre', t.name) + field('te_r', 'Rol / especialidad', t.role) + '<div id="mmsg" class="hint bad"></div>' + mfoot('ntechGo') + '<p><button class="btn small danger" data-go="deltech" data-id="' + t.id + '">Quitar del equipo</button></p>'); };
  acts.ntechGo = () => { const n = val('te_n').trim(); if (!n) { $('#mmsg').textContent = 'Poné el nombre.'; return; } let t = LB.data.techs.filter(x => x.id === val('te_id'))[0]; if (!t) { t = { id: LB.uid() }; LB.data.techs.push(t); } t.name = n; t.role = val('te_r').trim(); LB.put('techs'); closeModal(); rerender(); };
  acts.deltech = el => { if (!confirm('¿Quitar a este técnico? Sus trabajos quedan sin asignar.')) return; const id = el.getAttribute('data-id'); LB.data.techs = LB.data.techs.filter(t => t.id !== id); LB.put('techs'); LB.data.jobs.forEach(j => { if (j.tech === id) j.tech = ''; }); LB.put('jobs'); Object.keys(LB.data.meta).forEach(k => { if (LB.data.meta[k].tech === id) LB.data.meta[k].tech = ''; }); LB.put('meta'); closeModal(); rerender(); };

  /* perfil */
  acts.profSave = async () => {
    const g = id => val(id), body = { name: g('p_name').trim(), mech: g('p_mech'), city: g('p_city'), zones: g('p_zones').split(',').map(s => s.trim()).filter(Boolean), phone: g('p_phone'), wa: g('p_wa').replace(/\D/g, ''), addr: g('p_addr'), hours: g('p_hours'), lead_days: g('p_lead').replace(/\D/g, '') || null, delivery: $('#p_deliv').checked, specs: [].slice.call(document.querySelectorAll('.sp:checked')).map(x => x.value), about: g('p_about'), prices: ((LB.lab() || {}).prices || []).map(x => ({ n: x.n, p: x.p ? String(x.p) : '' })), cuit: g('p_cuit'), hab: g('p_hab') };
    if (!body.name) { $('#pmsg').textContent = 'Poné el nombre del laboratorio.'; return; } if (!body.city) { $('#pmsg').textContent = 'Poné la ciudad: así te encuentran por zona.'; return; }
    try { const r = await LB.rpc('ov_lab_save', { p: body }); if (!r || !r.ok) { $('#pmsg').textContent = (r && r.msg) || 'No se pudo guardar.'; return; } LB.toast('Guardado.'); if (LB.DEMO) Object.assign(LB.lab(), body); await claimInv(); await boot(); }
    catch (e) { $('#pmsg').textContent = e.message; }
  };
  async function claimInv() { const t = LB.ls.get('ovlab.inv'); if (!t || LB.DEMO) return; try { const r = await LB.rpc('ov_lab_claim', { p_token: t }); if (r && r.ok) { LB.toast('Quedaste vinculado con ' + (r.doc || 'el odontólogo') + '.'); LB.ls.set('ovlab.inv', null); } else if (r && r.msg) { LB.toast(r.msg); if (/ya se us|no existe/i.test(r.msg)) LB.ls.set('ovlab.inv', null); } } catch (e) { /* se reintenta */ } }
  acts.notif = async () => { try { const p = await Notification.requestPermission(); LB.toast(p === 'granted' ? 'Avisos activados.' : 'No se activaron los avisos.'); } catch (e) { LB.toast('Tu navegador no permite avisos.'); } };
  acts.install = async () => { if (LB.installEvt) { LB.installEvt.prompt(); try { await LB.installEvt.userChoice; } catch (e) { /* nada */ } LB.installEvt = null; return; } LB.toast('En iPhone: Safari › Compartir › Agregar a pantalla de inicio. En Android o PC: menú del navegador › Instalar aplicación.'); };

  /* ---------- sincronización y avisos ---------- */
  let timer = null, seenEv = 0, seenOrd = null;
  function watch() {
    const evs = (LB.D && LB.D.events) || [], top = evs.reduce((m, e) => Math.max(m, +e.id || 0), 0), ids = LB.orders().map(o => o.id);
    if (seenOrd) { const nuevas = ids.filter(i => seenOrd.indexOf(i) < 0).length, nov = evs.filter(e => +e.id > seenEv && e.role === 'doc' && e.kind !== 'estado').length; if (nuevas) { LB.toast(nuevas + ' orden' + (nuevas === 1 ? '' : 'es') + ' nueva' + (nuevas === 1 ? '' : 's')); LB.notify('OdontoLAB', nuevas + ' orden(es) nueva(s)'); } else if (nov) { LB.toast(nov + ' novedad' + (nov === 1 ? '' : 'es') + ' de los odontólogos'); LB.notify('OdontoLAB', nov + ' novedad(es) de los odontólogos'); } }
    seenOrd = ids; seenEv = top;
  }
  async function refreshAll(force) { if (busy) return; busy = true; try { await LB.sync(!force); if (!LB.hasDirty() && !LB.DEMO) await LB.loadData(); watch(); } finally { busy = false; } }
  async function boot() {
    clearInterval(timer);
    if (!LB.sess && !LB.DEMO) { render(); return; }
    root.innerHTML = '<p class="hint" style="padding:24px">Cargando…</p>';
    await LB.sync(true); await LB.loadData();
    if (LB.D && LB.D.role === 'lab') await claimInv(); else if (!LB.DEMO && V.adm == null) { try { const a = await LB.raw('/rest/v1/ov_admins?select=user_id&user_id=eq.' + LB.sess.user.id, null, await LB.token(), 'GET'); V.adm = !!(a && a.length); } catch (e) { V.adm = false; } }
    watch(); route();
    timer = setInterval(async () => { if (document.hidden) return; const a = document.activeElement; await refreshAll(false); if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return; if ($('#mbg')) return; if (LB.D && LB.D.role === 'lab') rerender(); }, 30000);
  }

  /* ---------- arranque ---------- */
  const q = new URLSearchParams(location.search); if (q.get('i')) { LB.ls.set('ovlab.inv', String(q.get('i')).toUpperCase().replace(/[^A-Z0-9]/g, '')); history.replaceState(null, '', location.pathname + location.hash); }
  try { LB.sess = JSON.parse(LB.ls.get('ovlab.sess') || 'null'); } catch (e) { LB.sess = null; }
  LB.fromHash();
  if (LB.DEMO) LB.sess = { access_token: 'demo', refresh_token: 'demo', expires_at: Date.now() + 864e7, user: { id: 'demo', email: 'muestra@odontolab' } };
  if ('serviceWorker' in navigator && !LB.DEMO) navigator.serviceWorker.register('/lab/sw.js', { scope: '/lab/' }).catch(() => {});
  LB.onInstall = () => { const b = $('#instBtn'); if (b) b.textContent = 'Instalar en este equipo'; };
  boot();
})();

/* botón «Mostrar» en las contraseñas */
(function () {
  /* cada campo de contraseña o PIN suma su botón «Mostrar», también los que aparecen después */
  const add = i => {
    if (i.dataset.pweye) return; i.dataset.pweye = '1';
    i.setAttribute('autocapitalize', 'off'); i.setAttribute('autocorrect', 'off'); i.spellcheck = false;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pw-eye'; b.textContent = '👁 Mostrar'; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('mousedown', e => e.preventDefault());                 /* no cierra el teclado */
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const see = i.type === 'password'; i.type = see ? 'text' : 'password'; b.textContent = see ? '🙈 Ocultar' : '👁 Mostrar'; b.setAttribute('aria-pressed', String(see)); });
    i.insertAdjacentElement('afterend', b);
  };
  let due = false;
  const scan = () => { due = false; document.querySelectorAll('input[type=password]:not([data-pweye])').forEach(add); };
  new MutationObserver(() => { if (!due) { due = true; requestAnimationFrame(scan); } }).observe(document.body, { childList: true, subtree: true });
  scan();
  const css = document.createElement('style');
  css.textContent = '.pw-eye{display:block;margin:4px 0 0 auto;padding:6px 10px;border:0;background:none;color:inherit;opacity:.8;font:inherit;font-size:13px;cursor:pointer}';
  document.head.appendChild(css);
})();
