/* Centro en red: la administración edita los datos del centro.   Uso: node tests/ui/centro-perfil.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 390, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  let saved = null, name = 'Centro viejo', prof = { phone: '111' };
  await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list') return { ok: true, code: 'CT', name, dentists: [], days: {} };
    if (fn === 'ov_center_profile_get') return { name, profile: prof };
    if (fn === 'ov_center_profile_set') { saved = body; name = body.p_name; prof = body.p_profile; return true; }
    return null; });
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), t = () => document.body.innerText;
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p, opt) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body);
    A.refresh(); await w(300); A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro viejo', links: [] } });
    A.acts.cagOpen(); await w(600);
    if (!q('[data-act="cagTab"][data-t="perfil"]')) { q('[data-act="cagTab"][data-t="inicio"]').click(); await w(300); }   /* está dentro de «Configuración» */
    o.tab = !!q('[data-act="cagTab"][data-t="perfil"]');
    (q('[data-act="cagTab"][data-t="perfil"]') || (q('[data-act="cagTab"][data-t="inicio"]').click(), q('[data-act="cagTab"][data-t="perfil"]'))).click(); await w(500);
    o.form = !!q('#cpfName') && q('#cpfName').value === 'Centro viejo' && q('#cpf_phone').value === '111' && !!q('input[data-chg="ctrPerfilLogo"]');
    q('#cpfName').value = 'Sensa'; q('#cpf_phone').value = '299 4123456'; q('#cpf_address').value = 'San Martín 100'; q('#cpf_welcome').value = 'Hola'; q('#cpf_color').value = '#aa3322';
    q('[data-act="ctrPerfilSave"]').click(); await w(500);
    return o;
  });
  ok('hay solapa «Datos del centro» con el formulario y el logo', r.tab && r.form, JSON.stringify(r));
  ok('guarda nombre, teléfono, dirección, bienvenida y color', saved && saved.p_name === 'Sensa' && saved.p_profile.phone === '299 4123456' && saved.p_profile.address === 'San Martín 100' && saved.p_profile.welcome === 'Hola' && saved.p_profile.color === '#aa3322', JSON.stringify(saved));
  ok('sin errores', !errs.length, errs.join('|'));
  let bad = 0; R.forEach(x => { console.log(x[1] ? '  ok  ' : ' MAL  ', x[0], x[1] ? '' : ' → ' + x[2]); if (!x[1]) bad++; }); console.log(bad ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); await b.close(); process.exit(bad ? 1 : 0);
})();
