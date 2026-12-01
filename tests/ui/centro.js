/* Prueba del vínculo con un centro odontológico (cuentas propias de los odontólogos + la cuenta del centro).
   El servidor se simula; la lógica real está en tests/sql/probar.sh.   Uso: node tests/ui/centro.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const srv = { me: { center: null, link: null }, calls: [], rpc(fn, b) { this.calls.push(fn + ' ' + JSON.stringify(b || {})); if (fn === 'ov_center_me') return this.me; if (fn === 'ov_center_join') { if (String(b.p_code).toUpperCase() !== 'C7K2M9QX') return { ok: false, msg: 'Ese código no existe o el centro no está habilitado.' }; this.me = { center: null, link: { center: 'c1', name: 'Centro de prueba', room: b.p_room, status: 'pendiente' } }; return { ok: true }; } if (fn === 'ov_center_leave') { this.me = { center: null, link: null }; return null; } if (fn === 'ov_center_set') return true; return null; } };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html') + '?centro=c7k2m9qx'); await pg.waitForTimeout(1800);
  await pg.exposeFunction('__srv', (fn, body) => srv.rpc(fn, body));
  const t = () => pg.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; A.DEMO = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.ownerId = 'u1'; A.cloud.lic = {}; A.cloud.api = (p, op) => window.__srv(p.split('/rpc/')[1], op && op.body); A.afterRefresh(); });
  await pg.waitForTimeout(300);
  ok('una cuenta común no ve «Centro odontológico» en el menú', !(await pg.$('#drCentro')));
  await pg.waitForTimeout(2500); await pg.waitForTimeout(1600);
  let s = await t(); ok('el link de invitación abre «Unirme» con el código puesto', /Unite al centro/.test(s) && (await pg.inputValue('#ctrCode')) === 'C7K2M9QX', s.slice(0, 160));
  await pg.fill('#ctrCode', 'MALCODIGO'); await pg.fill('#ctrRoom', '5'); await pg.click('[data-act="ctrJoin"]'); await pg.waitForTimeout(400); s = await t();
  ok('con un código equivocado avisa y no se une', /no existe/.test(s));
  await pg.fill('#ctrCode', 'c7k2m9qx'); await pg.click('[data-act="ctrJoin"]'); await pg.waitForTimeout(500); s = await t();
  ok('con el código bueno queda esperando aprobación, con su consultorio', /Esperando aprobación/.test(s) && /Centro de prueba/.test(s) && /\b5\b/.test(s), s.slice(0, 220));
  ok('le aclara que su agenda, caja, stock e historias siguen siendo suyos', /solo tuyos/.test(s));
  await pg.evaluate(() => window.App.afterRefresh()); ok('después de unirse aparece «Centro odontológico» en el menú', !!(await pg.$('#drCentro')));
  await pg.evaluate(() => window.App.acts.ctrOpen()); await pg.waitForTimeout(500);
  await pg.click('[data-act="ctrLeave"]'); await pg.waitForTimeout(400); ok('puede salir del centro', srv.calls.some(c => /ov_center_leave/.test(c)));
  /* cuenta del centro */
  srv.me = { center: { code: 'C7K2M9QX', name: 'Centro de prueba', links: [{ member: 'm1', name: 'Dra. Pérez', email: 'perez@ejemplo.test', room: '5', status: 'pendiente' }, { member: 'm2', name: 'Dr. Ruiz', email: 'ruiz@ejemplo.test', room: '7', status: 'activo' }] }, link: null };
  await pg.evaluate(async () => { const A = window.App; A.cloud.lic = { centro: true }; await A.centroLoad(); A.acts.ctrOpen(); }); await pg.waitForTimeout(600); s = await t();
  ok('el centro ve su código, el link para invitar y sus odontólogos', /C7K2M9QX/.test(s) && /Copiar el link para invitar/.test(s) && /Dra\. Pérez/.test(s) && /Dr\. Ruiz/.test(s) && /Esperando aprobación/.test(s) && /Aprobado/.test(s));
  await pg.fill('#ctrRm1', '6'); await pg.click('[data-act="ctrSet"][data-m="m1"][data-st="activo"]'); await pg.waitForTimeout(400);
  ok('el centro aprueba a un odontólogo con su consultorio', srv.calls.some(c => /ov_center_set/.test(c) && /"p_member":"m1"/.test(c) && /"p_status":"activo"/.test(c) && /"p_room":"6"/.test(c)));
  await pg.click('[data-act="ctrSet"][data-m="m2"][data-st="baja"]'); await pg.waitForTimeout(300);
  ok('el centro puede quitar a un odontólogo', srv.calls.some(c => /ov_center_set/.test(c) && /"p_member":"m2"/.test(c) && /"p_status":"baja"/.test(c)));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? '\nFALLÓ' : '\ntodo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
