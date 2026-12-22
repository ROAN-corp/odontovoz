/* 1.149: tótem del centro. Un turno dado por el centro fuera de horario va al consultorio del centro y sale para su sala de espera;
   los turnos sin consultorio anotado también. Datos inventados. Uso: node tests/ui/sala-centro.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), INDEX = process.env.INDEX || path.join(ROOT, 'index.html');
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + JSON.stringify(x === undefined ? '' : x))); };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [], sent = [];
  const pg = await (await b.newContext()).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  let claim = [];
  await pg.exposeFunction('__srv', (fn, body) => { if (fn === 'ov_booking_claim') { const r = claim; claim = []; return r; } if (fn === 'ov_sala_sync') { sent.push(body); return { ok: true, arrived: [], accs: [] }; } return null; });
  await pg.goto('file://' + INDEX); await pg.waitForTimeout(1800);
  const hoy = await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App;
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.sync = async () => {}; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.ownerId = 'u1'; A.cloud.member = null;
    A.cloud.lic = {}; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.api = (p, o) => window.__srv(p.split('/rpc/')[1] || '', o && o.body);
    A.centroLink = () => ({ status: 'activo', sala: true, room: '2' });
    A.CFG.locs = [{ id: 'mio', name: 'Mi consultorio', color: '#27a' }, { id: 'ctr', name: 'Centro', color: '#2a7' }]; A.CFG.centroLoc = 'ctr';
    A.PROS.forEach(p => { p.sched = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }; });      /* sin horarios del centro cargados */
    return A.today(); });
  claim = [{ id: 'r1', code: 'OV-TEST', created_at: new Date().toISOString(), data: { src: 'centro', date: hoy, start: 1200, dur: 30, type: 'otro', first: 'Uno', last: 'Inventado', dni: '30111222', phone: '2991234567' } }];
  const r = await pg.evaluate(async () => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); await A.tnClaim(); await w(500);
    const a = (A.day(A.today()) || []).find(x => x.code === 'OV-TEST');
    const p = A.addPatient({ first: 'Dos', last: 'Inventado', phone: '1155550002', dni: '30111333' });
    A.mutate([A.today()], () => { A.day(A.today()).push({ id: 'sinloc', pid: p.id, pro: A.PROS[0].id, date: A.today(), start: 1260, dur: 30, what: 'Control', status: 'pendiente' }); });
    await w(200); await A.salaSync(true); await w(300);
    return { loc: a && a.loc, id: a && a.id }; });
  ok(r.loc === 'ctr', 'turno dado por el centro fuera de horario: queda en el consultorio del centro', r);
  const last = sent.filter(x => x.p_dest === 'centro').pop(), ids = last ? last.p_list.map(x => x.k) : [];
  ok(ids.indexOf(r.id) >= 0 && ids.indexOf('sinloc') >= 0, 'y va a la sala del centro, igual que un turno sin consultorio anotado', { ids, dest: sent.map(x => x.p_dest) });
  ok(last && last.p_list.some(x => x.dni === '30111222'), 'con su documento, para que el tótem lo encuentre', last && last.p_list);
  ok(!errs.length, 'sin errores', errs.slice(0, 4));
  await b.close(); process.exit(bad ? 1 : 0);
})();
