/* Centro: semana, filtro por odontólogo y pedidos de mover / cambiar motivo / cancelar un turno de un vinculado.   Uso: node tests/ui/centro-acciones.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const calls = []; let pending = [];
  await pg.exposeFunction('__set', p => { pending = p; });
  await pg.exposeFunction('__srv', (fn, body) => {
    calls.push([fn, body]);
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list') { const day = body.p_from, days = {}; days[day] = [{ m: 'h1', i: 'ap1', t: 600, d: 30, n: 'Paciente Uno', w: 'Control', s: 'confirmado' }, { m: 'h1', i: 'OV-RQ1', t: 840, d: 30, n: 'Paciente Pedido', w: '', s: 'pedido' }]; return { ok: true, code: 'CT', name: 'Centro T', dentists: [{ m: 'h1', name: 'Dra Ana', room: '1' }, { m: 'h2', name: 'Dr Beto', room: '2' }], days }; }
    if (fn === 'ov_cag_acts_list') return [];
    if (fn === 'ov_center_diag') return [{ name: 'Dr Beto', room: '2', status: 'activo', es_centro: true, activa: true, turnero: true, dias_centro: 0, agenda: null }, { name: 'Dra Ana', room: '1', status: 'activo', es_centro: false, activa: true, turnero: true, dias_centro: 5, agenda: new Date().toISOString() }];
    if (fn === 'ov_cag_acts_pending') { const p = pending; pending = []; return p; }
    return null; });
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), t = () => document.body.innerText;
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p, opt) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body);
    A.refresh(); await w(300);
    A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro T', links: [] } }); A.isSolo = () => true;
    A.acts.cagOpen(); await w(800); A.acts.cagTab({ getAttribute: () => 'agenda' }); await w(400);
    o.chips = /Dra Ana/.test(q('.pro-filter').textContent) && /Dr Beto/.test(q('.pro-filter').textContent);
    q('[data-act="cagSel"][data-k="l:h2"]').click(); await w(100); o.filtro = !/Dra Ana\b[\s\S]*Dra Ana/.test(q('.cag-gw').innerText) && /Dr Beto/.test(q('.cag-gw').innerText) && !/Paciente Uno/.test(q('.cag-gw').innerText);
    q('[data-act="cagSel"][data-k=""]').click(); await w(100);
    q('[data-act="cagView"][data-v="semana"]').click(); await w(500); o.semana = !!q('.cag-gw') && q('.cag-gw').querySelectorAll('.gcol').length === 7;
    q('[data-act="cagView"][data-v="grilla"]').click(); await w(500);
    o.pedidoClick = !!q('[data-act="cagApptOpen"][data-i="OV-RQ1"]');
    q('[data-act="cagApptOpen"]').click(); await w(200); o.modal = /Paciente Uno/.test(t()) && !!q('#caW');
    q('#caW').value = 'Limpieza'; q('[data-act="cagApptAct"][data-a="motivo"]').click(); await w(400);
    o.cerro = !q('#caW');
    q('[data-act="cagApptOpen"]').click(); await w(200); q('#caD').value = A.add(A.today(), 1); q('#caT').value = '11:00'; q('[data-act="cagApptAct"][data-a="mover"]').click(); await w(400);
    q('[data-act="cagApptOpen"]').click(); await w(200); q('[data-act="cagApptAct"][data-a="cancelar"]').click(); await w(400);
    q('[data-act="cagApptOpen"]').click(); await w(200); q('[data-act="cagApptAct"][data-a="estado"][data-st="llego"]').click(); await w(400);
    /* 1.167: cambiar la duración al abrir el turno (y no pisar al siguiente) */
    A.acts.cagTab({ getAttribute: () => 'agenda' }); await w(400);
    q('[data-act="cagApptOpen"]').click(); await w(200); o.durSel = !!q('#caDu') && q('#caDu').value === '30';
    q('#caDu').value = '60'; q('[data-act="cagApptAct"][data-a="mover"]').click(); await w(400);
    q('[data-act="cagApptOpen"]').click(); await w(200); q('#caDu').value = '180'; q('#caT').value = '13:00'; q('[data-act="cagApptAct"][data-a="mover"]').click(); await w(300);
    o.pisa = /se pisa con el turno de las 14:00/.test(t()) && !!q('#caDu'); A.S.modal = null; A.renderModal();
    A.acts.cagTab({ getAttribute: () => 'odon' }); await w(200); A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro T', links: [] } }); A.render.ctrpan(); q('[data-act="cagDiag"]').click(); await w(400);
    o.diag = /Dr Beto/.test(t()) && /Centro en red. habilitado/.test(t()) && /Que cargue|Cargar mis horarios/.test(t()) && /Mandó su agenda/.test(t());
    /* lado del odontólogo vinculado */
    A.centroLink = () => ({ status: 'activo' }); A.centroOn = () => false;
    const pid = A.PATS[0].id, d = A.today(), d2 = A.add(d, 1), pro = A.PROS[0].id;
    A.day(d).push({ id: 'zzA', pid, pro, date: d, start: 600, dur: 30, what: 'Control', status: 'confirmado' });
    A.day(d).push({ id: 'zzC', pid, pro, date: d, start: 1000, dur: 30, what: 'X', status: 'confirmado' }); A.day(d).push({ id: 'zzD', pid, pro, date: d, start: 1100, dur: 30, what: 'Y', status: 'atendido' });
    A.day(d2).push({ id: 'zzB', pid, pro, date: d2, start: 780, dur: 30, what: 'Otro', status: 'confirmado' });
    await window.__set([{ id: 'a1', appt: 'zzA', act: 'motivo', data: { what: 'Limpieza' } }, { id: 'a2', appt: 'zzA', act: 'mover', data: { date: d2, start: '1200' } }, { id: 'a3', appt: 'zzA', act: 'mover', data: { date: d2, start: '780' } }, { id: 'a4', appt: 'zzB', act: 'cancelar', data: {} }, { id: 'a5', appt: 'nada', act: 'cancelar', data: {} }, { id: 'a6', appt: 'zzC', act: 'estado', data: { st: 'llego' } }, { id: 'a7', appt: 'zzD', act: 'estado', data: { st: 'llego' } }]);
    await A.cagClaimActs(); await w(300);
    const a = A.apptById('zzA'), bb = A.apptById('zzB');
    A.day(d).push({ id: 'zzE', pid, pro, date: d, start: 300, dur: 30, what: 'Largo', status: 'confirmado' });
    await window.__set([{ id: 'b1', appt: 'zzE', act: 'mover', data: { date: d, start: '300', what: 'du:90' } }]); await A.cagClaimActs(); await w(300);
    const e = A.apptById('zzE'); o.dura = e.dur === 90 && e.start === 300 && e.date === d;
    const cc = A.apptById('zzC'); o.llego = cc.status === 'llego' && /^\d\d:\d\d$/.test(cc.arr || '') && A.apptById('zzD').status === 'atendido'; o.aplica = a.what === 'Limpieza' && a.date === d2 && a.start === 1200 && bb.status === 'cancelado';
    return o; });
  const acts = calls.filter(c => c[0] === 'ov_cag_act').map(c => c[1].p_act + ':' + c[1].p_h), done = calls.filter(c => c[0] === 'ov_cag_act_done').map(c => c[1].p_id + ':' + c[1].p_status);
  const du = calls.filter(c => c[0] === 'ov_cag_act' && c[1].p_data && c[1].p_data.what === 'du:60');
  ok('al abrir un turno se puede cambiar la duración, y avisa si pisaría al siguiente', r.durSel && r.pisa && du.length === 1 && du[0][1].p_act === 'mover' && du[0][1].p_data.start === '600', JSON.stringify(du.map(c => c[1])) + JSON.stringify(r));
  ok('el odontólogo vinculado aplica la duración nueva', r.dura, JSON.stringify(r));
  ok('hay botones por odontólogo y filtran la grilla', r.chips && r.filtro, JSON.stringify(r));
  ok('la vista Semana muestra 7 días', r.semana, JSON.stringify(r));
  ok('tocar un turno de un vinculado abre las opciones', r.modal && r.cerro, JSON.stringify(r));
  ok('un turno recién dado (pedido) también se puede tocar para marcar que llegó', r.pedidoClick);
  ok('motivo, mover y cancelar mandan el pedido al odontólogo', acts.join() === 'motivo:h1,mover:h1,cancelar:h1,estado:h1,mover:h1' && calls.filter(c => c[0] === 'ov_cag_act')[3][1].p_data.st === 'llego', acts.join());
  ok('el odontólogo aplica el pedido, rechaza el que choca y el que no existe', r.aplica && done.join() === 'a1:aplicado,a2:aplicado,a3:rechazado,a4:aplicado,a5:rechazado,a6:aplicado,a7:rechazado,b1:aplicado' && r.llego, done.join() + JSON.stringify(r));
  ok('el revisor muestra qué le falta a cada odontólogo', r.diag, JSON.stringify(r));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
