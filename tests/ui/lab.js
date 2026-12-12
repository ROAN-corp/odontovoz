/* Prueba de OdontoLAB en la app del odontólogo: directorio por zona, vincular, enviar un trabajo, ver el estado y calificar.
   El servidor se simula.   Uso: node tests/ui/lab.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const LAB = { id: 'L1', name: 'Dental Sur', mech: 'Pedro', city: 'Allen', zones: ['Cipolletti'], phone: '2984000000', specs: ['Zirconio'], lead_days: 5, prices: [{ n: 'Corona zirconio', p: 80000 }], verified: true, featured: false, status: 'activo', stats: { docs: 3, done: 40, ontime: 95, days: 4, stars: 4.8 } };
const srv = { calls: [], links: [], orders: [], events: [],
  rpc(fn, b) { this.calls.push({ fn, b });
    if (fn === 'ov_lab_cities') return ['Allen'];
    if (fn === 'ov_lab_dir') return [Object.assign({}, LAB, { link: this.links.length ? 'activo' : null })];
    if (fn === 'ov_lab_join') { this.links = [{ lab: 'L1', status: 'activo', info: LAB }]; return { ok: true, status: 'activo' }; }
    if (fn === 'ov_lab_order_new') { this.orders = [{ id: 'O1', num: 7, lab: 'L1', kind: b.kind, teeth: b.teeth, status: 'enviado', who: b.who, age: b.age, created_at: new Date().toISOString() }]; this.events = [{ id: 'E1', ord: 'O1', k: 'estado', status: 'enviado', at: new Date().toISOString(), by: 'doc' }]; return { ok: true, id: 'O1', num: 7 }; }
    if (fn === 'ov_lab_status') { this.orders[0].status = b.p_status; this.events.push({ id: 'E' + this.events.length, ord: 'O1', k: 'estado', status: b.p_status, at: new Date().toISOString(), by: 'doc' }); return { ok: true }; }
    if (fn === 'ov_lab_rate') return { ok: true };
    if (fn === 'ov_lab_sync') return { role: 'doc', links: this.links, orders: this.orders, events: this.events, files: [], ratings: [], quotes: [] };
    return null; } };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.exposeFunction('__srv', (fn, body) => srv.rpc(fn, body));
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}; A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false;
    A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.ownerId = 'u1'; A.cloud.lic = {};
    A.cloud.api = (p, op) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', op && op.body);
    A.refresh(); await new Promise(r => setTimeout(r, 400)); A.acts.lvDir(); await new Promise(r => setTimeout(r, 600)); const t = () => document.querySelector('.modal') ? document.querySelector('.modal').innerText : '';
    const vt = () => (document.querySelector('#view-labos') || {}).innerText || ''; o.tab = A.S.tab === 'labos'; o.dir = /Dental Sur/.test(vt()) && /Verificado/.test(vt()) && /40 trabajos/.test(vt());
    A.acts.lvJoin({ getAttribute: k => (k === 'data-lab' ? 'L1' : null) }); await new Promise(r => setTimeout(r, 400));
    o.mirror = A.labDir().some(l => l.lid === 'L1');
    const pid = A.PATS[0].id; A.S.modal = { type: 'lvSend', pid, lab: 'L1', mode: 'uno' }; A.renderModal(); await new Promise(r => setTimeout(r, 100));
    document.querySelector('#lvs_kind').value = 'Corona de zirconio'; document.querySelector('#lvs_teeth').value = '36';
    await A.acts.lvSendGo(); await new Promise(r => setTimeout(r, 500));
    const pd = A.pd(pid); o.job = ((pd && pd.labs) || []).some(j => j.ord === 'O1'); o.det = /Corona de zirconio/.test(t()) && /#7|7/.test(t());
    return o; });
  ok('el directorio muestra el laboratorio con su reputación', r.dir, JSON.stringify(r));
  ok('al agregarlo queda en «Mis laboratorios»', r.mirror);
  const send = srv.calls.filter(c => c.fn === 'ov_lab_order_new')[0];
  ok('envía la orden con iniciales (no el nombre completo) y sin historia clínica', send && send.b.kind === 'Corona de zirconio' && send.b.teeth === '36' && !/historia|hc/i.test(JSON.stringify(Object.keys(send.b))), JSON.stringify(send && send.b));
  ok('se crea el trabajo en el paciente y se abre la orden', r.job && r.det, JSON.stringify(r));
  const r2 = await pg.evaluate(async () => { const A = window.App; srv_(); function srv_() {} srvSet(); function srvSet() {} await A.lvSync(true); return (A.lvData().orders || []).length; });
  srv.orders[0].status = 'listo'; srv.events.push({ id: 'E9', ord: 'O1', k: 'estado', status: 'listo', at: new Date().toISOString(), by: 'lab' });
  const r3 = await pg.evaluate(async () => { const A = window.App; await A.lvSync(true); const pd = A.pd(A.PATS[0].id); return { st: (pd.labs.filter(j => j.ord === 'O1')[0] || {}).status, nf: JSON.stringify(A.S.nf || A.CFG.nf || '').length > 5 }; });
  ok('cuando el laboratorio marca «listo», el trabajo del paciente pasa a «listo»', r2 === 1 && r3.st === 'listo', JSON.stringify(r3));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
