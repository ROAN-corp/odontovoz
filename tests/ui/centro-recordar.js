/* Centro en red: recordatorios de turno por WhatsApp para la secretaría.   Uso: node tests/ui/centro-recordar.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  let put = null; await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === 'ov_cag_put') { put = body; return 1; }
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list') { const d = body.p_from; return { ok: true, code: 'CT', name: 'Centro T', dentists: [{ m: 'hA', name: 'Dra Ana', room: '1' }], days: { [d]: [
      { m: 'hA', i: 'a1', t: 600, d: 30, n: 'Paco Pérez', w: 'Control', s: 'confirmado', p: '299 4123456' }, { m: 'hA', i: 'a2', t: 660, d: 30, n: 'Sin Tel', w: '', s: 'pendiente', p: '' }, { m: 'hA', i: 'a3', t: 700, d: 30, n: 'Cancelada', w: '', s: 'cancelado', p: '2994111111' }] } }; }
    if (fn === 'ov_cag_acts_list') return [];
    return null; });
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s);
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p, opt) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body);
    A.refresh(); await w(300); A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro T', links: [] } }); A.isSolo = () => true;
    A.acts.cagOpen(); await w(900);
    o.boton = !!q('[data-act="cagRem"]');
    let url = ''; A.waOpen = u => { url = u; };
    q('[data-act="cagRem"]').click(); await w(700);
    const t = (q('.do-list.wa') || document.body).innerText;
    o.lista = /Paco Pérez/.test(t) && /Sin Tel/.test(t) && !/Cancelada/.test(t); o.sinTel = /sin teléfono/.test(t);
    q('[data-act="cagRemGo"]').click(); await w(500);
    o.url = /wa\.me\/549299/.test(url) && /Paco/.test(decodeURIComponent(url)) && /Centro T/.test(decodeURIComponent(url));
    o.marcado = /Avisado ✓/.test(document.body.innerText);
    return o;
  });
  const pub = await pg.evaluate(async () => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)), pr = A.PROS[0]; A.centroLink = () => ({ status: 'activo' }); A.centroOn = () => false;
    const pt = A.addPatient({ first: 'Tel', last: 'Fono', dni: '30111999', phone: '299 4555555' }); const d = A.add(A.today(), 1); A.S.days[d] = [{ id: 'z1', pid: pt.id, pro: pr.id, start: 600, dur: 30, status: 'pendiente', what: 'Control' }]; await A.cagPublish(true); await w(200); return Object.keys(window.__x || {}); });
  const row = put && put.p_days && Object.values(put.p_days).flat().filter(x => x.n === 'Tel Fono')[0];
  const good = r.boton && r.lista && r.sinTel && r.url && r.marcado && row && /4555555/.test(row.p) && !errs.length;
  console.log((good ? '  ok  ' : ' MAL  ') + 'recordatorios por WhatsApp del centro', JSON.stringify(r), JSON.stringify(row), errs.slice(0, 3).join(' | ')); await b.close(); process.exit(good ? 0 : 1);
})();
