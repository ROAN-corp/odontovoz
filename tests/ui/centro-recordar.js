/* Centro en red: recordatorios de turno por WhatsApp para la secretaría.   Uso: node tests/ui/centro-recordar.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  let put = null, srvTurnos = null; await pg.exposeFunction('__setTurnos', l => { srvTurnos = l; }); await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === 'ov_cag_put') { put = body; return 1; }
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list' && srvTurnos) { const d = body.p_from; return { ok: true, code: 'CT', name: 'Centro T', dentists: [{ m: 'hA', name: 'Dra Ana', room: '1' }], days: { [d]: srvTurnos.map(x => Object.assign({}, x)) } }; }
    if (fn === 'ov_cag_list') { const d = body.p_from; return { ok: true, code: 'CT', name: 'Centro T', dentists: [{ m: 'hA', name: 'Dra Ana', room: '1' }], days: { [d]: [
      { m: 'hA', i: 'a1', t: 600, d: 30, n: 'Paco Pérez', w: 'Control', s: 'confirmado', p: '299 4123456' }, { m: 'hA', i: 'a2', t: 660, d: 30, n: 'Sin Tel', w: '', s: 'pendiente', p: '' }, { m: 'hA', i: 'a3', t: 700, d: 30, n: 'Cancelada', w: '', s: 'cancelado', p: '2994111111' }] } }; }
    if (fn === 'ov_cag_acts_list') return [];
    return null; });
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s);
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {}; A.cloud.pulled = Date.now();      /* con la cuenta ya bajada, como en la app */
    A.cloud.api = (p, opt) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body);
    A.refresh(); await w(300); A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro T', links: [] } }); A.isSolo = () => true;
    A.acts.cagOpen(); await w(900);
    o.boton = !!q('[data-act="cagRem"]');
    let url = ''; A.waOpen = u => { url = u; };
    q('[data-act="cagRem"]').click(); await w(700);
    const t = (q('.do-list.wa') || document.body).innerText;
    o.lista = /Paco Pérez/.test(t) && /Sin Tel/.test(t) && !/Cancelada/.test(t); o.sinTel = /sin teléfono/.test(t); o.editar = !!q('.modal [data-act="waTplOpen"][data-k="rem"], #modalHost [data-act="waTplOpen"][data-k="rem"]');
    q('[data-act="cagRemGo"]').click(); await w(500);
    o.url = /wa\.me\/549299/.test(url) && /Paco/.test(decodeURIComponent(url)) && /Centro T/.test(decodeURIComponent(url));
    o.marcado = /Avisado ✓/.test(document.body.innerText);
    return o;
  });
  const pub = await pg.evaluate(async () => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)), pr = A.PROS[0]; A.centroLink = () => ({ status: 'activo' }); A.centroOn = () => false;
    const pt = A.addPatient({ first: 'Tel', last: 'Fono', dni: '30111999', phone: '299 4555555' }); const d = A.add(A.today(), 1); A.S.days[d] = [{ id: 'z1', pid: pt.id, pro: pr.id, start: 600, dur: 30, status: 'pendiente', what: 'Control' }]; await A.cagPublish(true); await w(200); return Object.keys(window.__x || {}); });
  /* 1.145: el botón verde en cada turno de la agenda del centro */
  const gr = await pg.evaluate(async () => {
    const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s);
    try { localStorage.removeItem('odontovoz.cagRem'); } catch (e) { /* nada */ }
    A.centroOn = () => true; A.centroLink = () => null; A.isSolo = () => false; A.CFG.ctrSoloAdm = false; A.S.modal = null; A.renderModal(); await w(300);
    const pr = A.PROS[0], d = A.today(), pt = A.addPatient({ first: 'Propio', last: 'Paciente', dni: '30111777', phone: '299 4666666' });
    A.S.days[d] = [{ id: 'own1', pid: pt.id, pro: pr.id, date: d, start: 600, dur: 30, status: 'pendiente', what: 'Control' }];
    await window.__setTurnos([
      { m: 'hA', i: 'a1', t: 600, d: 30, n: 'Paco Pérez', w: 'Control', s: 'pendiente', p: '299 4123456' }, { m: 'hA', i: 'a2', t: 660, d: 30, n: 'Sin Tel', w: '', s: 'pendiente', p: '' }, { m: 'hA', i: 'a3', t: 700, d: 30, n: 'Vino Ya', w: '', s: 'atendido', p: '299 4123456' },
      { m: 'hA', i: 'a4', t: 720, d: 15, n: 'Corto Uno', w: '', s: 'pendiente', p: '299 4123457' }, { m: 'hA', i: 'a5', t: 780, d: 30, n: 'Junto Uno', w: '', s: 'pendiente', p: '299 4123458' }, { m: 'hA', i: 'a6', t: 780, d: 30, n: 'Junto Dos', w: '', s: 'pendiente', p: '299 4123459' }]);
    A.acts.cagOpen(); await w(900); A.acts.cagView({ getAttribute: () => 'grilla' }); await w(700);
    const blk = n => [...document.querySelectorAll('.cag-gw .blk')].filter(x => x.textContent.indexOf(n) >= 0)[0], wb = n => blk(n) && blk(n).querySelector('.wab');
    const vis = el => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 10;
    o.todos = ['Paco Pérez', 'Sin Tel', 'Corto Uno', 'Junto Uno', 'Junto Dos', 'Propio Paciente'].every(n => vis(wb(n)));
    o.atendido = !!blk('Vino Ya') && !wb('Vino Ya'); o.gris = wb('Sin Tel').classList.contains('notel') && !wb('Paco Pérez').classList.contains('notel');
    const solapa = (x, y) => { const a = x.getBoundingClientRect(), b = y.getBoundingClientRect(); return !(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1); };
    o.noTapa = ['Paco Pérez', 'Corto Uno', 'Junto Uno'].every(n => { const g = blk(n).querySelector('.cag-grip'); return !g || !solapa(g, wb(n)); });
    let url = ''; A.waOpen = u => { url = u; };
    wb('Paco Pérez').click(); await w(700);
    o.manda = /wa\.me\/5492994123456/.test(url) && /Paco/.test(decodeURIComponent(url)) && /Dra Ana/.test(decodeURIComponent(url)) && /10:00/.test(decodeURIComponent(url));
    o.noAbreTurno = !A.S.modal; o.marcado = wb('Paco Pérez').classList.contains('sent') && !wb('Junto Uno').classList.contains('sent');
    url = ''; wb('Sin Tel').click(); await w(300); o.avisaSinTel = !url && /no tiene un celular/.test(document.body.innerText);
    wb('Propio Paciente').click(); await w(700); o.propio = /4666666/.test(url) && A.apptById('own1').rem === 'enviado' && !A.S.modal && wb('Propio Paciente').classList.contains('sent');
    blk('Junto Dos').click(); await w(400); const big = q('.modal .cag-wabig'); o.ventana = !!big && /299 4123459/.test(big.textContent);
    url = ''; if (big) big.click(); await w(600); o.desdeVentana = /5492994123459/.test(url) && !!A.S.modal; A.S.modal = null; A.renderModal(); await w(300);
    o.sinAviso = !/centro-agenda-tel/.test(document.body.innerText);
    await window.__setTurnos([{ m: 'hA', i: 'a1', t: 600, d: 30, n: 'Paco Pérez', w: '', s: 'pendiente' }, { m: 'hA', i: 'a2', t: 660, d: 30, n: 'Sin Tel', w: '', s: 'pendiente' }]); A.acts.cagReload(); await w(700); o.aviso = /centro-agenda-tel/.test(document.body.innerText);
    return o;
  });
  if (process.env.SHOTS) {
    await pg.evaluate(async () => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)), x = (i, t, d, n, p, st) => ({ m: 'hA', i, t, d, n, w: 'Control', s: st || 'pendiente', p });
      await window.__setTurnos([x('a1', 600, 30, 'Paco Pérez', '299 4123456'), x('a2', 660, 45, 'Sin Celular', ''), x('a4', 720, 15, 'Corto Uno', '299 4123457'), x('a5', 780, 30, 'Junto Uno', '299 4123458', 'confirmado'), x('a6', 780, 30, 'Junto Dos', '299 4123459')]); A.acts.cagReload(); await w(900); document.querySelectorAll('.toast,#toasts>*').forEach(e => e.remove()); document.querySelector('.cag-gw').scrollIntoView(); });
    await pg.screenshot({ path: path.join(process.env.SHOTS, 'cag-pc.png') });
    await pg.setViewportSize({ width: 390, height: 780 }); await pg.waitForTimeout(700); await pg.evaluate(() => { window.App.render.ctrpan(); document.querySelector('.cag-gw').scrollIntoView(); }); await pg.waitForTimeout(400);
    await pg.screenshot({ path: path.join(process.env.SHOTS, 'cag-celu.png') }); await pg.setViewportSize({ width: 1280, height: 900 });
  }
  const gok = Object.values(gr).every(Boolean);
  console.log((gok ? '  ok  ' : ' MAL  ') + 'WhatsApp en cada turno de la agenda del centro', JSON.stringify(gr));
  const row = put && put.p_days && Object.values(put.p_days).flat().filter(x => x.n === 'Tel Fono')[0];
  const good = gok && r.boton && r.editar && r.lista && r.sinTel && r.url && r.marcado && row && /4555555/.test(row.p) && !errs.length;
  console.log((good ? '  ok  ' : ' MAL  ') + 'recordatorios por WhatsApp del centro', JSON.stringify(r), JSON.stringify(row), errs.slice(0, 3).join(' | ')); await b.close(); process.exit(good ? 0 : 1);
})();
