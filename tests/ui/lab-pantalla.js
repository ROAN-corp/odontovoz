/* Pantalla «Laboratorios» de la app del odontólogo: resumen, trabajos, laboratorios propios (anexos), buscar en OdontoLAB.
   El servidor se simula.   Uso: node tests/ui/lab-pantalla.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const LAB = { id: 'L1', name: 'Dental Sur', mech: 'Pedro', city: 'Allen', phone: '2984000000', specs: ['Zirconio'], lead_days: 5, prices: [{ n: 'Corona zirconio', p: 80000 }], verified: true, stats: { docs: 12, done: 40, ontime: 95, days: 4, stars: 4.8, votes: 20 } };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.exposeFunction('__srv', (fn) => fn === 'ov_lab_cities' ? ['Allen'] : fn === 'ov_lab_dir' ? [LAB] : fn === 'ov_lab_sync' ? { role: 'doc', links: [], orders: [], events: [], files: [], ratings: [], quotes: [] } : null);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), vt = () => document.querySelector('#view-labos').innerText;
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest');
    A.refresh(); await w(500); A.acts.labAllOpen(); await w(500); o.tab = A.S.tab === 'labos' && !document.querySelector('#view-labos').hidden; o.res = /Para mirar hoy/.test(vt()) && /Mis laboratorios/.test(vt());
    document.querySelector('[data-act="lbpTab"][data-t="mis"]').click(); await w(100);
    A.acts.lbpNew(); await w(100); document.querySelector('#lbp_name').value = 'Lab Otto'; document.querySelector('#lbp_phone').value = '2984111111'; A.acts.lbpSave(); await w(100);
    o.anexo = A.labDir().some(l => l.name === 'Lab Otto') && /Lab Otto/.test(vt()) && /Propio/.test(vt());
    const pid = A.PATS[0].id; A.acts.labNew({ getAttribute: () => pid }, null, { lab: 'Lab Otto', work: 'Placa de descarga' }); A.acts.labSave(); await w(150);
    document.querySelector('[data-act="lbpTab"][data-t="trabajos"]').click(); await w(100); o.job = /Placa de descarga/.test(vt());
    document.querySelector('[data-act="lbpTab"][data-t="mis"]').click(); await w(100); o.cnt = /1\s*\n?\s*en curso/.test(vt());
    document.querySelector('[data-act="lbpTab"][data-t="buscar"]').click(); await w(600); o.dir = /Dental Sur/.test(vt()) && /Verificado/.test(vt()) && /Agregar a mis laboratorios/.test(vt());
    document.querySelector('#lbpDQ').value = 'xyz'; A.ins.lbpDQ(document.querySelector('#lbpDQ')); await w(100); o.filtro = !/Dental Sur/.test(vt());
    return o; });
  ok('«Laboratorios» abre una pantalla propia (no una ventana)', r.tab && r.res, JSON.stringify(r));
  ok('se puede cargar un laboratorio propio (anexo)', r.anexo, JSON.stringify(r));
  ok('los trabajos de un laboratorio propio se listan y se cuentan', r.job && r.cnt, JSON.stringify(r));
  ok('la búsqueda muestra los laboratorios de OdontoLAB y filtra', r.dir && r.filtro, JSON.stringify(r));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
