/* Turnos online: ninguno se puede perder entre «pidió turno» y la agenda. Uso: node tests/ui/turnero-perdidos.js
   - solo lo toma un equipo que lo puede guardar (permiso de agenda y sincronizando)
   - si alguno quedó afuera, se avisa y se recupera */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (name, cond, extra) => { console.log((cond ? '  ok  ' : ' MAL  ') + name + (cond ? '' : ' ' + JSON.stringify(extra))); if (!cond) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) });
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 850 } })).newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(() => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, CL = A.cloud;
    A.DEMO = false; A.CFG.demo = false; CL.readonly = false; CL.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e15 }; CL.conf = () => ({ url: 'x', key: 'y' }); CL.lic = {};
    CL.sync = async () => {}; CL.pulled = Date.now(); CL.state = 'ok';
    const p0 = A.PROS[0]; A.PROS.push(Object.assign(JSON.parse(JSON.stringify(p0)), { id: 'pz9', name: 'Otra Odontóloga' }));
    A.isSolo = () => false; A.S.days = {};
    window.__rows = []; window.__now = []; window.__hist = [];
    CL.api = async (p, opt) => {
      const rows = window.__rows, m = (opt && opt.method) || 'GET';
      if (/rpc\/ov_booking_claim$/.test(p)) { const l = rows.filter(r => r.status === 'nuevo'); l.forEach(r => { r.status = 'cargado'; }); return JSON.parse(JSON.stringify(l)); }
      if (/\/ov_(records|history)\?/.test(p)) { const code = JSON.parse(decodeURIComponent(/v=cs\.([^&]+)/.exec(p)[1]))[0].code; return (/ov_records/.test(p) ? window.__now : window.__hist).indexOf(code) >= 0 ? [{ k: 'x' }] : []; }
      if (/\/ov_booking_req\?/.test(p)) {
        if (m === 'PATCH') { const ids = /id=(?:in\.\(([^)]*)\)|eq\.([^&]+))/.exec(p), set = (ids[1] || ids[2]).split(','); const l = rows.filter(r => set.indexOf(String(r.id)) >= 0 && (!/status=eq\.nuevo/.test(p) || r.status === 'nuevo')); l.forEach(r => Object.assign(r, opt.body)); return JSON.parse(JSON.stringify(l)); }
        const one = /status=eq\.(\w+)/.exec(p); return JSON.parse(JSON.stringify(rows.filter(r => (one ? r.status === one[1] : r.status === 'nuevo' || r.status === 'cargado'))));
      }
      return [];
    };
    let n = 0;
    window.__book = (o) => { n++; const d = Object.assign({ date: A.add(A.today(), 3), start: 600, dur: 30, pro: p0.id, type: 'control', first: 'Paciente' + n, last: 'Inventado', dni: String(30000000 + n), phone: '2995550' + (100 + n), cov: 'Particular' }, o || {});
      const r = { id: n, code: 'OV-T' + n, status: 'nuevo', created_at: new Date(Date.now() - 3 * 86400e3 + n * 1000).toISOString(), data: d }; window.__rows.push(r); return r.id; };
    window.__in = id => Object.values(A.S.days).some(l => l.some(a => a.code === 'OV-T' + id));
    window.__st = id => window.__rows.find(r => r.id === id).status;
    window.__reset = () => { window.__rows.length = 0; window.__now = []; window.__hist = []; A.S.days = {}; CL.member = null; CL.devOk = true; CL.state = 'ok'; };
  });
  const run = fn => pg.evaluate(fn);

  let r = await run(async () => { const A = window.App; __reset(); const id = __book(); await A.tnClaim(); return { in: __in(id), st: __st(id) }; });
  ok('el dueño toma el turno y queda en la agenda', r.in && r.st === 'cargado', r);

  r = await run(async () => { const A = window.App; __reset(); A.cloud.member = { role: 'profesional', pro: 'pz9', perms: {} };
    const ajeno = __book(), propio = __book({ pro: 'pz9', start: 660 }); await A.tnClaim(); return { ajeno: __st(ajeno), propio: __st(propio), propioIn: __in(propio) }; });
  ok('odontólogo del equipo: toma los suyos y no «se come» los de otro', r.ajeno === 'nuevo' && r.propio === 'cargado' && r.propioIn, r);

  r = await run(async () => { const A = window.App; __reset(); A.cloud.member = { role: 'recepcion', perms: { agedit: false } }; const id = __book(); await A.tnClaim(); return { st: __st(id), in: __in(id) }; });
  ok('sin permiso de agenda no toma nada: queda esperando', r.st === 'nuevo' && !r.in, r);

  r = await run(async () => { const A = window.App; __reset(); A.cloud.devOk = false; const id = __book(); await A.tnClaim(); return { st: __st(id) }; });
  ok('un equipo que no sincroniza no toma nada', r.st === 'nuevo', r);

  r = await run(async () => { const A = window.App; __reset(); A.cloud.member = { role: 'recepcion', perms: {} }; const id = __book(); await A.tnClaim(); return { in: __in(id) }; });
  ok('la secretaría con permiso sí lo toma', r.in, r);

  r = await run(async () => { const A = window.App; __reset(); const uno = __book({ date: 'mala' }), dos = __book({ start: 700 });
    const add = A.addPatient; let first = true; A.addPatient = function () { if (first) { first = false; throw new Error('falla de prueba'); } return add.apply(this, arguments); };
    __rows[0].data.date = A.add(A.today(), 3); await A.tnClaim(); A.addPatient = add; return { uno: __in(uno), dos: __in(dos) }; });
  ok('si uno falla, los demás entran igual', !r.uno && r.dos, r);

  /* ---------- recuperar los que ya quedaron afuera ---------- */
  r = await run(async () => { const A = window.App, w = ms => new Promise(x => setTimeout(x, ms)); __reset(); const d = A.add(A.today(), 3);
    const perdido = __book({ start: 600 }), movido = __book({ start: 630 }), aMano = __book({ start: 660 }), cancelado = __book({ start: 690 }), pisado = __book({ start: 720, first: 'Se', last: 'Superpuso' });
    __rows.forEach(x => { x.status = 'cargado'; }); __rows.find(x => x.id === cancelado).status = 'cancelado';
    /* el «movido» está en otro día; el «aMano» lo anotó la secretaría con la misma persona; a la hora del «pisado» hay otro paciente */
    const d2 = A.add(d, 1), pm = A.addPatient({ first: __rows[1].data.first, last: 'Inventado', dni: __rows[1].data.dni }), pa = A.addPatient({ first: __rows[2].data.first, last: 'Inventado', dni: __rows[2].data.dni }), po = A.addPatient({ first: 'Otro', last: 'Turno', dni: '29999999' });
    A.day(d2).push({ id: 'm1', code: __rows[1].code, onlineAt: __rows[1].created_at, pid: pm.id, pro: A.PROS[0].id, date: d2, start: 600, dur: 30, status: 'pendiente', online: true });
    A.day(d).push({ id: 'h1', pid: pa.id, pro: A.PROS[0].id, date: d, start: 900, dur: 30, status: 'pendiente' });
    A.day(d).push({ id: 'o1', pid: po.id, pro: A.PROS[0].id, date: d, start: 720, dur: 30, status: 'pendiente' });
    const list = await A.tnLostCheck(); await w(100);
    const pill = document.getElementById('tnLost'), o = { ids: list.map(x => x.id).sort(), pill: pill && !pill.hidden ? pill.textContent : '' };
    pill.click(); await w(400); o.modal = (document.querySelector('.modal') || document.body).innerText;
    window.__ids = { perdido, pisado };
    return Object.assign(o, { perdido, pisado, d, nombre: __rows[0].data.first }); });
  ok('avisa solo los que de verdad faltan', JSON.stringify(r.ids) === JSON.stringify([r.perdido, r.pisado].sort()), r.ids);
  ok('cartel a la vista y detalle con quién ocupa esa hora', /2 turnos online/.test(r.pill) && r.modal.indexOf(r.nombre + ' Inventado') >= 0 && /Otro Turno|Turno, Otro/.test(r.modal), { pill: r.pill, modal: (r.modal || '').slice(0, 400) });

  r = await run(async () => { const A = window.App, w = ms => new Promise(x => setTimeout(x, ms)), d = A.add(A.today(), 3);
    document.querySelector('[data-act="tnLostAll"]').click(); await w(900);
    const l = A.day(d), a = l.find(x => x.code === 'OV-T' + __ids.perdido), c = l.find(x => x.code === 'OV-T' + __ids.pisado), pill = document.getElementById('tnLost');
    return { a: !!a && a.start === 600 && !a.sobre, c: !!c && c.sobre === true, otro: l.some(x => x.id === 'o1'), pill: !!pill && !pill.hidden }; });
  ok('«Poner todos»: entran, y el que se pisa entra como sobreturno sin tocar al otro', r.a && r.c && r.otro && !r.pill, r);

  r = await run(async () => { const A = window.App, w = ms => new Promise(x => setTimeout(x, ms)); __reset(); const id = __book(); __rows[0].status = 'cargado';
    await A.tnLostCheck(); document.getElementById('tnLost').click(); await w(300); document.querySelector('[data-act="tnLostOk"]').click(); await w(300);
    const list = await A.tnLostCheck(); return { n: list.length, in: __in(id), synced: A.cloudExtraKeys().indexOf('tnok') >= 0 && Object.keys(A.cloudExtra('tnok').get() || {}).length }; });
  ok('«Ya está resuelto» no vuelve a avisar (y vale en todos los equipos)', r.n === 0 && !r.in && r.synced >= 1, r);

  r = await run(async () => { const A = window.App; __reset(); __book(); __rows[0].created_at = new Date().toISOString(); const nuevo = (await A.tnLostCheck()).length;
    __rows[0].created_at = new Date(Date.now() - 3 * 86400e3).toISOString(); return { nuevo, viejo: (await A.tnLostCheck()).length }; });
  ok('uno recién pedido no cuenta como perdido; uno sin anotar hace rato sí', r.nuevo === 0 && r.viejo === 1, r);
  r = await run(async () => { const A = window.App, w = ms => new Promise(x => setTimeout(x, ms)); __reset(); __book({ first: '<img src=x onerror="window.__xss=1">', phone: '<b>x</b>' }); __rows[0].status = 'cargado';
    await A.tnLostCheck(); document.getElementById('tnLost').click(); await w(500); return { xss: !!window.__xss, img: document.querySelectorAll('ul.tnl img').length }; });
  ok('lo que escribe el paciente no ejecuta nada', !r.xss && !r.img, r);
  /* ---------- 1.156.4: lo recién pedido que otro equipo tomó y no guardó se anota solo ---------- */
  const hace = min => `__rows[__rows.length - 1].created_at = new Date(Date.now() - ${min} * 60000).toISOString(); __rows[__rows.length - 1].status = 'cargado';`;
  r = await run(new Function('return (async () => { const A = window.App; __reset(); const id = __book(); ' + hace(20) + ' const list = await A.tnLostCheck(); await A.tnLostCheck(); const d = A.add(A.today(), 3); return { n: list.length, in: __in(id), veces: A.day(d).filter(a => a.code === "OV-T" + id).length, idt: (A.day(d)[0] || {}).id === "onl" + id }; })()'));
  ok('lo recién pedido que nunca se guardó entra solo, una sola vez', r.n === 0 && r.in && r.veces === 1 && r.idt, r);
  r = await run(new Function('return (async () => { const A = window.App; __reset(); const a = __book(); ' + hace(20) + ' __hist.push("OV-T" + a); const b = __book({ start: 660 }); ' + hace(20) + ' __now.push("OV-T" + b); const c = __book({ start: 690 }); ' + hace(1) + ' const l = await A.tnLostCheck(); return { ids: l.map(x => x.id).sort(), a, b, c, in: [__in(a), __in(b), __in(c)] }; })()'));
  ok('si estuvo y lo sacaron, o ya está en la nube, o es de hace un minuto: no se anota solo', JSON.stringify(r.ids) === JSON.stringify([r.a, r.b].sort()) && r.in.join() === 'false,false,false', r);
  r = await run(new Function('return (async () => { const A = window.App; __reset(); A.cloud.devOk = false; const id = __book(); ' + hace(20) + ' await A.tnLostCheck(); A.cloud.devOk = true; return { in: __in(id) }; })()'));
  ok('un equipo que no puede guardar no anota nada solo', !r.in, r);
  r = await run(async () => { const A = window.App; __reset(); const id = __book(); await A.tnClaim(); const d = A.add(A.today(), 3); A.tnAdd(__rows[0]); return { veces: A.day(d).filter(a => a.code === 'OV-T' + id).length }; });
  ok('el mismo pedido anotado dos veces queda una sola', r.veces === 1, r);
  if (process.env.SHOT) { await run(async () => { const A = window.App, w = ms => new Promise(x => setTimeout(x, ms)); A.closeModal(); __reset(); const d = A.add(A.today(), 3); __book({ first: 'Ana', last: 'Inventada' }); __book({ first: 'Juan', last: 'De Prueba', start: 690 }); __rows.forEach(x => { x.status = 'cargado'; });
      const p = A.addPatient({ first: 'Otro', last: 'Paciente', dni: '29999999' }); A.day(d).push({ id: 'o1', pid: p.id, pro: A.PROS[0].id, date: d, start: 600, dur: 30, status: 'pendiente' }); await A.tnLostCheck(); await w(300); });
    await pg.waitForTimeout(600); await pg.screenshot({ path: process.env.SHOT + '/perdidos-cartel.png' }); await pg.click('#tnLost'); await pg.waitForTimeout(700); await pg.screenshot({ path: process.env.SHOT + '/perdidos.png' }); }
  ok('sin errores de página', !errs.length, errs);
  await b.close(); process.exit(bad ? 1 : 0);
})();
