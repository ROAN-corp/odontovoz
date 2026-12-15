/* Centro en red: los pacientes del centro llegan de entrada a cada odontólogo vinculado.   Uso: node tests/ui/centro-todos.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const dir = []; for (let i = 0; i < 1200; i++) dir.push({ dni: String(20000000 + i), first: 'Nom' + i, last: 'Ape' + i, phone: '2984' + (100000 + i), cov: 'OSDE', age: 40 });
  let calls = 0;
  await pg.exposeFunction('__srv', (fn, body) => { if (fn === 'ov_cpat_list') { calls++; return dir.filter(x => x.dni > (body.p_after || '')).slice(0, body.p_limit); } return null; });
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms));
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p, opt) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body);
    A.centroLink = () => ({ status: 'activo', room: '2' }); A.centroActive = () => true; A.centroInfo = () => ({ link: { name: 'Centro' } });
    const antes = A.PATS.length; const n = await A.ctrSyncAll(true); o.n = n; o.suma = A.PATS.length - antes;
    const p = A.PATS.filter(x => x.dni === '20000005')[0]; o.dato = !!p && p.first === 'Nom5' && !!p.ctrAuto && !!A.PAT(p.id);
    o.otra = await A.ctrSyncAll(true); o.sinDup = A.PATS.filter(x => x.dni === '20000005').length === 1;
    const _t = []; const _c = window.confirm; window.confirm = () => { _t.push('confirm'); return true; }; const _toast = A.toast; A.toast = m => { _t.push(m); }; A.acts.ctrHideMe({ getAttribute: () => p.id }); o.t = _t; A.toast = _toast; o.dbg = [p.id, ((A.S.pd[p.id] || {}).notes || []).length, Object.keys(A.S.days || {}).filter(d => (A.S.days[d] || []).some(a => a && a.pid === p.id)).length]; o.saca = !A.PAT(p.id) && A.CFG.ctrHide['20000005'] === 1;
    o.noVuelve = (await A.ctrSyncAll(true)) === 0 && !A.PATS.some(x => x.dni === '20000005');
    const q = A.PATS.filter(x => x.dni === '20000006')[0]; A.touchPd(q.id); o.ctr = !!(A.S.pd[q.id] && A.S.pd[q.id].ctr);
    return o;
  });
  ok('llegan los 1200 pacientes en tandas', r.n === 1200 && r.suma === 1200 && calls >= 3, JSON.stringify(r)); ok('con sus datos', r.dato); ok('no se duplican', r.otra === 0 && r.sinDup);
  ok('se saca de la lista uno y no vuelve', r.saca && r.noVuelve, JSON.stringify(r)); ok('al tocarlo pasa a ser del centro', r.ctr); ok('sin errores', !errs.length, errs.join('|'));
  let bad = 0; R.forEach(x => { console.log(x[1] ? '  ok  ' : ' MAL  ', x[0], x[1] ? '' : ' → ' + x[2]); if (!x[1]) bad++; }); console.log(bad ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); await b.close(); process.exit(bad ? 1 : 0);
})();
