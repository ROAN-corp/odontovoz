/* Agenda del centro: lo que marca la secretaría se ve al instante, y lo que marca el odontólogo le llega solo.   Uso: node tests/ui/centro-ida-vuelta.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) });
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  let st = 'confirmado', listCalls = 0; const calls = [];
  await pg.exposeFunction('__st', v => { st = v; });
  await pg.exposeFunction('__srv', (fn, body) => {
    calls.push(fn);
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list') { listCalls++; const days = {}; days[body.p_from] = [{ m: 'h1', i: 'ap1', t: 600, d: 30, n: 'Paciente Uno', w: 'Control', s: st }]; return { ok: true, code: 'CT', name: 'Centro T', dentists: [{ m: 'h1', name: 'Dra Ana', room: '1' }], days }; }
    if (fn === 'ov_cag_acts_list') return [];
    return null; });
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s);
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p, opt) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body);
    A.refresh(); await w(300); A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro T', links: [] } }); A.isSolo = () => true;
    A.acts.cagOpen(); await w(800); A.acts.cagTab({ getAttribute: () => 'agenda' }); await w(400);
    q('[data-act="cagApptOpen"]').click(); await w(200); q('[data-act="cagApptAct"][data-a="estado"][data-st="llego"]').click(); await w(500);
    o.alInstante = /Llegó|Esperando/i.test(q('.cag-gw').innerText) || !!q('.cag-gw .st-llego');
    await window.__st('en-atencion'); await w(7500);
    o.sola = /atenci/i.test(q('.cag-gw').innerText) || !!q('.cag-gw .st-en-atencion');
    return o;
  });
  const good = r.alInstante && r.sola;
  console.log((good ? '  ok  ' : ' MAL  ') + 'ida y vuelta de la agenda del centro', JSON.stringify(r), 'listados:', listCalls); await b.close(); process.exit(good ? 0 : 1);
})();
