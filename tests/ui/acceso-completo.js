/* 1.149: «Acceso completo» con un tilde para la secretaría, y que el cambio se vea sin cerrar la app.
   Datos inventados. Uso: node tests/ui/acceso-completo.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), INDEX = process.env.INDEX || path.join(ROOT, 'index.html');
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + JSON.stringify(x === undefined ? '' : x))); };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [], calls = [];
  const pg = await (await b.newContext({ viewport: { width: 1300, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  const member = { member: 'm1', name: 'Sofi Prueba', username: 'sofi', sub: true, role: 'recepcion', socio: false, active: true, perms: { ctr: false } };
  await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === 'ov_team') return { ok: true, members: [member], invites: [], code: 'ABC' };
    if (fn === 'ov_member_perms') { calls.push(['perms', body.p_perms]); member.perms = body.p_perms; return { ok: true, perms: body.p_perms }; }
    if (fn === 'ov_member_set') { calls.push(['set', body.p_role]); member.role = body.p_role; return { ok: true }; }
    return null; });
  await pg.goto('file://' + INDEX); await pg.waitForTimeout(1800);
  await pg.evaluate(async () => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App;
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.ownerId = 'u1'; A.cloud.member = null;
    A.cloud.sync = async () => {}; A.cloud.lic = {}; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.api = (p, o) => window.__srv(p.split('/rpc/')[1] || '', o && o.body); A.refresh(); });

  /* ---------- 1) el dueño lo tilda ---------- */
  const box = () => pg.evaluate(() => { const x = document.querySelector('.tm-row [data-chg="tmFull"]'); return x ? { on: x.checked, txt: x.closest('label').innerText } : null; });
  await pg.evaluate(() => window.App.acts.teamOpen()); await pg.waitForTimeout(600);
  let c = await box();
  ok(c && !c.on && /Acceso completo/.test(c.txt), 'en la lista de usuarios, la secretaría tiene el tilde «Acceso completo» (destildado)', c);
  if (process.env.SHOT) { await pg.evaluate(() => document.querySelector('.tm-full').scrollIntoView({ block: 'center' })); await pg.screenshot({ path: process.env.SHOT + '-equipo.png' }); }
  await pg.click('.tm-row [data-chg="tmFull"]'); await pg.waitForTimeout(700);
  c = await box();
  ok(JSON.stringify(calls) === JSON.stringify([['perms', {}], ['set', 'admin']]) && c && c.on, 'al tildar queda como Administración y sin permisos destildados de antes', calls);
  calls.length = 0; await pg.click('.tm-row [data-chg="tmFull"]'); await pg.waitForTimeout(700);
  ok(JSON.stringify(calls) === JSON.stringify([['set', 'recepcion']]), 'al destildar vuelve a Secretaría', calls);

  /* ---------- 2) en la computadora de la secretaria, con la app abierta ---------- */
  const tabs = () => pg.evaluate(() => [...document.querySelectorAll('#view-ficha [data-act="fichaTab"]')].map(x => x.getAttribute('data-tab')));
  await pg.evaluate(async () => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.acts.closeModal(); await w(300);
    const p = A.addPatient({ first: 'Paciente', last: 'Inventado', phone: '1155550001' });
    A.cloud.ownerId = 'due'; A.cloud.member = { role: 'recepcion', name: 'Sofi Prueba', perms: {} }; A.refresh(); await w(200); A.openFicha(p.id, 'datos'); await w(600); });
  let t = await tabs();
  ok(t.length && t.indexOf('odon') < 0, 'como Secretaría no ve el odontograma', t);
  await pg.evaluate(async () => { const A = window.App; document.activeElement && document.activeElement.blur(); A.cloud.member = { role: 'admin', name: 'Sofi Prueba', perms: {} }; A.onMember(A.cloud.member); await new Promise(r => setTimeout(r, 700)); });
  t = await tabs();
  ok(t.indexOf('odon') >= 0 && t.indexOf('img') >= 0 && t.indexOf('perio') >= 0, 'al darle acceso completo, la ficha muestra todo sin cerrar la app', t);
  ok(!errs.length, 'sin errores', errs.slice(0, 4));
  await b.close(); process.exit(bad ? 1 : 0);
})();
