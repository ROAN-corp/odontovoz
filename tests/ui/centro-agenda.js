/* Agenda del centro: ver todas las agendas, dar un turno, y publicar lo propio.   Uso: node tests/ui/centro-agenda.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const calls = []; await pg.exposeFunction('__srv', (fn, body) => {
    calls.push([fn, body]);
    const day = body && body.p_from;
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list') return { ok: true, code: 'CTEST', name: 'Centro T', dentists: [{ m: 'h1', name: 'Dra Ana', room: '1' }, { m: 'h2', name: 'Dr Beto', room: '2' }], days: { [day]: [{ m: 'h1', i: 'a', t: 600, d: 30, n: 'Paciente Uno', w: 'Control', s: 'confirmado' }, { m: 'h2', i: 'b', t: 660, d: 30, n: 'Paciente Dos', w: '', s: 'pedido' }] } };
    if (fn === 'ov_cbook_get') return { ok: true, motives: [{ k: 'control', label: 'Control' }] };
    if (fn === 'ov_cbook_slots') return { ok: true, days: { '2099-01-05': [{ t: 540, d: 30, h: 'h1', pro: 'pr1' }] } };
    if (fn === 'ov_cag_book') return { ok: true, code: 'OV-ABCD' };
    return null; });
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s);
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {}; A.cloud.pulled = Date.now();      /* con la cuenta ya bajada, como en la app */
    A.cloud.api = (p, opt) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body);
    A.refresh(); await w(300);
    A.acts.cagOpen(); await w(800); const t = () => document.body.innerText; A.acts.cagTab({ getAttribute: () => 'agenda' }); await w(300); o.vista = A.S.tab === 'ctrpan' && !q('#view-ctrpan').hidden;
    o.grid = /Dra Ana/.test(t()) && /Dr Beto/.test(t()) && /Paciente Uno/.test(t()) && /Paciente Dos/.test(t()) && /Pedido nuevo/.test(t());
    A.isSolo = () => false; A.acts.cagView({ getAttribute: () => 'grilla' }); await w(200); o.grilla = !!q('.cag-gw') && /Cuenta del centro/.test(t()); A.acts.cagView({ getAttribute: () => 'mes' }); await w(200); o.mes = !!q('.cgm-d') && !!q('.cgm-d.hoy'); A.acts.cagView({ getAttribute: () => 'lista' }); await w(200); A.render.ctrpan(); o.own = /De la cuenta del centro/.test(t()) && !!q('[data-act="cagNewOwn"]');
    A.centroInfo = () => ({ center: { code: 'CTEST', links: [{ member: 'm9', name: 'Dr Nuevo', room: '9', status: 'pendiente' }] } }); A.render.ctrpan(); document.querySelector('[data-act="cagTab"][data-t="inicio"]').click(); document.querySelector('[data-act="cagTab"][data-t="odon"]').click(); await w(200); o.odon = /Dr Nuevo/.test(t()) && /Aprobar/.test(t()); document.querySelector('[data-act="cagTab"][data-t="invit"]').click(); await w(200); o.odon = o.odon && /Crear invitaciones/.test(t());
    document.querySelector('[data-act="cagTab"][data-t="agenda"]').click(); await w(100);
    document.querySelector('[data-act="cagNew"][data-h]').click(); await w(300);
    const k = q('#cgK'); k.value = 'control'; A.chg.cagK(k); await w(300);  o.slots = /Dra Ana/.test(t()) && !!document.querySelector('[data-act="cagPick"]');
    document.querySelector('[data-act="cagPick"]').click(); await w(200);
    ['first', 'last', 'dni', 'phone'].forEach((id, i) => { q('#cg_' + id).value = ['Luz', 'Gómez', '30111222', '2984111111'][i]; });
    await A.acts.cagSave(); await w(400); o.done = !A.S.modal || A.S.modal.type === 'cag';
    /* el odontólogo vinculado publica sus turnos */
    A.centroLink = () => ({ status: 'activo' }); A.centroOn = () => false;
    A.isSolo = () => true; const pid = A.PATS[0].id, d = A.today();   /* cuenta de un odontólogo (los de centro con varios, en centro-dueno.js) */ A.day(d).push({ id: 'zz1', pid, pro: A.PROS[0].id, date: d, start: 600, dur: 30, what: 'Control', status: 'confirmado' });
    await A.cagPublish(true); await w(200);
    return o; });
  const put = calls.filter(c => c[0] === 'ov_cag_put')[0];
  ok('el odontólogo vinculado publica sus turnos sin cobros', put && JSON.stringify(put[1]).indexOf('zz1') > 0 && !/price|pay|cargo/i.test(JSON.stringify(put[1])), JSON.stringify(put));
  const req = calls.filter(c => c[0] === 'ov_cag_book')[0];
  ok('el centro es una pantalla entera con solapas Agenda y Odontólogos', r.vista && r.odon, JSON.stringify(r));
  ok('la agenda del centro también muestra a los profesionales de la propia cuenta', r.own, JSON.stringify(r));
  ok('la agenda del centro muestra a todos los odontólogos con sus turnos', r.grid, JSON.stringify(r));
  ok('se pueden ver los horarios libres y elegir uno', r.slots, JSON.stringify(r));
  ok('dar el turno manda el pedido al odontólogo elegido', req && req[1].p_h === 'h1' && req[1].p_req.dni === '30111222' && req[1].p_req.start === 540, JSON.stringify(req));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
