/* Centro en red: alta, corrección y baja de pacientes por la administración, y sala de espera.   Uso: node tests/ui/centro-pac.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const db = []; const T = new Date(); const day = T.getFullYear() + '-' + String(T.getMonth() + 1).padStart(2, '0') + '-' + String(T.getDate()).padStart(2, '0');
  await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list') return { ok: true, code: 'CT', name: 'Centro T', dentists: [{ m: 'h1', name: 'Dra Ana', room: '1' }], days: { [day]: [{ m: 'h1', i: 'a', t: 600, d: 30, n: 'Paciente Uno', w: 'Control', s: 'llego', a: '09:50' }] } };
    if (fn === 'ov_cpat_put') { (body.p_list || []).forEach(x => { const i = db.findIndex(y => y.dni === x.dni); if (i >= 0) Object.assign(db[i], x); else db.push(Object.assign({}, x)); }); return body.p_list.length; }
    if (fn === 'ov_cpat_search') return db.filter(x => (x.first + ' ' + x.last + x.dni).toLowerCase().indexOf(String(body.p_q).toLowerCase()) >= 0);
    if (fn === 'ov_cpat_del') { const i = db.findIndex(y => y.dni === body.p_dni); if (i >= 0) db.splice(i, 1); return i >= 0; }
    return null; });
  const r = await pg.evaluate(async (day) => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), t = () => document.body.innerText;
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p, opt) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body);
    A.refresh(); await w(300);
    A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro T', links: [] } }); A.centroActive = () => true;
    A.today = () => day; A.nowMin = () => 10 * 60 + 5;
    A.acts.cagOpen(); await w(800); A.acts.cagTab({ getAttribute: () => 'agenda' }); await w(400);
    o.sala = /Sala de espera/.test(t()) && /Paciente Uno/.test(t()) && /15 min/.test(t());
    A.acts.cagTab({ getAttribute: () => 'pac' }); await w(300);
    o.admin = /Administrar pacientes del centro/.test(t()) && !!q('[data-act="cpAdm"]');
    q('[data-act="cpAdm"]').click(); await w(200);
    q('#cp_first').value = 'Ana'; q('#cp_last').value = 'Gómez'; q('#cp_dni').value = '30111222'; q('#cp_phone').value = '2984123456'; A.acts.cpSave(); await w(500);
    o.alta = /Gómez/.test(t()) && !S_modal();
    function S_modal() { return A.S.modal; }
    q('[data-act="cpAdm"][data-i="0"]').click(); await w(200); q('#cp_cov').value = 'OSDE'; A.acts.cpSave(); await w(500);
    o.edit = /OSDE/.test(t());
    q('[data-act="cpBaja"]').click(); await w(500);
    o.baja = !/Gómez/.test(q('#cpRes').innerText);
    return o;
  }, day);
  ok('sala de espera con quién llegó y cuánto espera', r.sala, JSON.stringify(r)); ok('administración de pacientes visible', r.admin);
  ok('alta de paciente', r.alta); ok('corrección', r.edit); ok('baja', r.baja); ok('sin errores de pantalla', !errs.length, errs.join('|'));
  let bad = 0; R.forEach(x => { console.log(x[1] ? '  ok  ' : ' MAL  ', x[0], x[1] ? '' : ' → ' + x[2]); if (!x[1]) bad++; }); console.log(bad ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); await b.close(); process.exit(bad ? 1 : 0);
})();
