/* 1.159: aviso de suscripción que se cierra, lo escrito en el centro no se borra, la pantalla de atrás no se mueve, «Bienvenido» espera
   a los datos, reportes de la secretaría y turnero del centro por obra social. Todo con datos inventados y el servidor simulado.
   Uso: node tests/ui/arreglos-1159.js   (SHOT=carpeta para capturas) */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), SHOT = process.env.SHOT || '';
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + JSON.stringify(x === undefined ? '' : x))); };
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const dt = new Date(Date.now() + 3 * 864e5), DIA = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const open = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message));
    await ctx.route('**/*', r => {
      const u = r.request().url(); if (!u.startsWith('https://ov.test/app/')) return r.abort();
      const f = path.join(ROOT, u.slice('https://ov.test/app/'.length).split('?')[0] || 'index.html');
      return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' });
    });
    await pg.addInitScript(() => { try { localStorage.setItem('odontovoz.mode', 'real'); localStorage.setItem('odontovoz.intro', '1'); } catch (e) { /* nada */ } });
    await pg.goto('https://ov.test/app/index.html'); await pg.waitForTimeout(2500);
    return pg;
  };
  const pg = await open();

  /* «Bienvenido» con la cuenta abierta y sin datos todavía */
  let t = await pg.evaluate(async () => {
    const A = App, CL = A.cloud; if (CL.hideLogin) CL.hideLogin();
    CL.sync = async () => {}; CL.checkLicense = async () => {};                     /* sin servidor */
    CL.session = { user: { id: 'u1', email: 'a@b.c' } }; CL.pulled = 0; A.openSetup();
    return document.querySelector('#modalHost').innerText;
  });
  ok(/Bajando tus datos/.test(t) && !/Profesional independiente|Comenzar/.test(t), 'con la cuenta abierta no pide configurar antes de bajar los datos', t.slice(0, 200));
  t = await pg.evaluate(async () => { App.cloud.pulled = Date.now(); await new Promise(r => setTimeout(r, 900)); return document.querySelector('#modalHost').innerText; });
  ok(!/Bajando tus datos/.test(t) && t.length > 20, 'una cuenta nueva (nada en la nube) sí ve la configuración', t.slice(0, 120));

  /* lo escrito no se borra al redibujar */
  await pg.evaluate(() => {
    const A = App, CL = A.cloud; A.S.setup = { type: 'solo' }; A.CFG.fornSrc = 'manual'; A.S.tutorialSeen = true; A.S.modal = null; A.renderModal();
    CL.ownerId = 'u1'; CL.lic = { centro: true, owner: 'u1', phone: '2995550000', contact_phone: '2995550000' }; CL.pulled = Date.now();
    CL.api = async u => { const fn = u.split('/').pop(); if (fn === 'ov_center_me') return { center: { code: 'C1234567', links: [] }, link: null }; if (fn === 'ov_cag_who') return 'u1'; if (fn === 'ov_cag_list') return { ok: true, code: 'C1234567', name: 'Centro', dentists: [], days: {} }; return []; };
    return (async () => { const w = ms => new Promise(r => setTimeout(r, ms)); await A.centroLoad(); A.refresh(); A.acts.cagOpen(); await w(800); document.querySelector('[data-act="cagTab"][data-t="inicio"]').click(); await w(400); document.querySelector('[data-act="cagTab"][data-t="invit"]').click(); await w(600); })();
  });
  await pg.waitForSelector('#cagInv', { timeout: 6000 }).catch(() => {});
  ok(!!(await pg.$('#cagInv')), 'se ve el formulario de invitaciones');
  if (await pg.$('#cagInv')) {
    await pg.click('#cagInv'); await pg.keyboard.type('Ana Prueba, 5');
    const r = await pg.evaluate(() => { App.render.ctrpan(); App.refresh(); const i = document.querySelector('#cagInv'); return { v: i.value, f: document.activeElement === i, s: i.selectionStart }; });
    ok(r.v === 'Ana Prueba, 5' && r.f && r.s === 13, 'al actualizarse sola, lo escrito y el cursor quedan', r);
  }

  /* la pantalla de atrás no se mueve */
  const ov = await pg.evaluate(() => { App.S.modal = { type: 'appear' }; App.renderModal(); const a = getComputedStyle(document.body).overflow; App.S.modal = null; App.renderModal(); return [a, getComputedStyle(document.body).overflow]; });
  ok(ov[0] === 'hidden' && ov[1] !== 'hidden', 'con una ventana abierta el fondo queda quieto, y al cerrarla vuelve', ov);

  /* aviso de suscripción */
  const bar = () => pg.evaluate(() => { const x = document.querySelector('#licBar'); return x ? x.innerText.trim() : ''; });
  await pg.evaluate(() => { const A = App, CL = A.cloud; CL.lic = { plan: 'basico', status: 'activa', paid_until: A.add(A.today(), 3) }; CL.applyLic(); });
  ok(/vence en 3 días/.test(await bar()), 'avisa que está por vencer', await bar());
  await pg.click('#licBar .lic-x');
  await pg.evaluate(() => App.cloud.applyLic());
  ok((await bar()) === '', 'se cierra y no vuelve solo', await bar());
  await pg.evaluate(() => { const A = App, CL = A.cloud; CL.lic = { plan: 'basico', status: 'activa', paid_until: A.add(A.today(), -3) }; CL.applyLic(); });
  ok((await bar()) === 'Suscripción vencida', 'vencida y cerrada: queda una burbuja chica', await bar());
  await pg.click('#licBar .lic-bub');
  ok(/venció/.test(await bar()), 'tocando la burbuja vuelve el aviso', await bar());

  /* reportes: la cuenta de cada paciente */
  const rep = await pg.evaluate(() => {
    const rows = [
      { day: '2026-11-02', t: 540, n: 'Ana Ficticia', p: '2995550000', s: 'confirmado' }, { day: '2026-12-01', t: 540, n: 'Ana Ficticia', p: '2995550000', s: 'pendiente' },
      { day: '2026-12-01', t: 600, n: 'Beto Inventado', p: '2995550001', s: 'llego' }, { day: '2026-12-09', t: 600, n: 'Inventado Beto', p: '', s: 'pendiente' },
      { day: '2026-12-02', t: 600, n: 'Caro Sola', p: '', s: 'llego' }, { day: '2026-12-03', t: 600, n: 'No Vino', p: '', s: 'ausente' }];
    const pats = [{ dni: '1', first: 'Ana', last: 'Ficticia', phone: '2995550000', cov: 'OSDE' }, { dni: '2', first: 'Beto', last: 'Inventado', phone: '2995550001', cov: 'Particular' }];
    return App.crepCalc(rows, pats, '2026-12-01', '2026-12-31', '2026-12-20');
  });
  ok(rep.total === 3 && rep.firsts === 2 && rep.back === 1, 'cuenta pacientes, primera vez y quién siguió (el que no vino no suma)', rep);
  ok(rep.os.map(o => o.os + ':' + o.n).join(',') === 'OSDE:1,Particular:1,Sin dato:1', 'los agrupa por obra social', rep.os);
  await pg.evaluate(() => {
    const A = App, CL = A.cloud; CL.lic = { centro: true, owner: 'u1', contact_phone: '2995550000', plan: 'basico', status: 'activa', paid_until: A.add(A.today(), 30) }; CL.applyLic();
    const d = A.add(A.today(), -1);
    CL.api = async (u) => { const fn = u.split('/').pop(); if (fn === 'ov_center_me') return { center: { code: 'C1234567', links: [] }, link: null }; if (fn === 'ov_cag_covs') return [{ dni: '1', first: 'Ana', last: 'Ficticia', phone: '2995550000', cov: 'OSDE' }]; if (fn === 'ov_cag_list') return { ok: true, dentists: [], days: { [d]: [{ t: 540, i: 'a', n: 'Ana Ficticia', p: '2995550000', s: 'llego' }] } }; return []; };
    A.acts.cagOpen(); setTimeout(() => document.querySelector('[data-act="cagTab"][data-t="rep"]').click(), 700);
  });
  await pg.waitForTimeout(2500);
  t = await pg.evaluate(() => document.querySelector('#view-ctrpan').innerText);
  ok(/Reporte de pacientes/.test(t) && /OSDE/.test(t) && /Descargar para Excel/.test(t), 'la solapa Reportes se arma sola', t.slice(0, 400));
  if (SHOT) await pg.screenshot({ path: path.join(SHOT, 'reportes.png') });

  /* turnero del centro por obra social */
  const pt = await (await b.newContext({ viewport: { width: 420, height: 860 } })).newPage(); pt.on('pageerror', e => errs.push(e.message));
  await pt.route('**/*', r => {
    const u = r.request().url(); if (u.startsWith('file:')) return r.continue(); const m = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (!m) return r.abort();
    const fn = m[1], res = fn === 'ov_cbook_get' ? { ok: true, name: 'Centro', motives: [{ k: 'control', label: 'Control' }], dentists: [{ h: 'h1', name: 'Dra. Uno', motives: ['control'] }, { h: 'h2', name: 'Dr. Dos', motives: ['control'] }] }
      : fn === 'ov_cbook_os' ? { h1: ['OSDE', 'MEDIFE'], h2: ['OSDE'] } : fn === 'ov_cbook_slots' ? { ok: true, days: { [DIA]: [{ t: 600, d: 30, h: 'h1', pro: 'p' }, { t: 660, d: 30, h: 'h2', pro: 'p' }] } } : {};
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(res) });
  });
  const tx = () => pt.evaluate(() => document.querySelector('#app').innerText.replace(/\s+/g, ' '));
  const go = async os => { await pt.goto('file://' + path.join(ROOT, 'sitio', 'centro.html') + '?c=C1234567'); await pt.waitForSelector('[data-go="newMot"]'); await pt.click('[data-go="newMot"]'); await pt.click('[data-os="' + os + '"]'); await pt.click('[data-k="control"]'); if (await pt.$('[data-who=""]')) await pt.click('[data-who=""]'); await pt.click('[data-day="' + DIA + '"]'); return tx(); };
  await pt.goto('file://' + path.join(ROOT, 'sitio', 'centro.html') + '?c=C1234567'); await pt.waitForSelector('[data-go="newMot"]'); await pt.click('[data-go="newMot"]');
  t = await tx(); ok(/¿Tenés obra social\?/.test(t) && /MEDIFE/.test(t) && /particular/.test(t), 'al paciente nuevo le pregunta la obra social', t);
  t = await go('MEDIFE'); ok(/10:00/.test(t) && !/11:00/.test(t), 'con Medifé ve solo los horarios de quien la atiende', t);
  t = await go(''); ok(/10:00/.test(t) && /11:00/.test(t), 'particular ve todos', t);
  await pt.click('[data-t="600"]'); await pt.click('[data-s="0"]');
  ok(await pt.$eval('#fC', e => e.value) === 'Particular', 'la obra social queda puesta en sus datos');

  /* 1.160: ver la contraseña */
  const eye = await pg.evaluate(async () => { const d = document.createElement('div'); d.innerHTML = '<input type="password" id="pwT" value="abc">'; document.body.appendChild(d); await new Promise(r => setTimeout(r, 200)); const i = d.querySelector('input'), b = d.querySelector('.pw-eye'); if (!b) return []; b.click(); const a = i.type; b.click(); const z = i.type; d.remove(); return [a, z]; });
  ok(eye.join() === 'text,password', 'la contraseña se puede mostrar y volver a ocultar', eye);

  /* 1.160: el centro cambia el nombre de un odontólogo */
  await pg.evaluate(() => {
    const A = App, CL = A.cloud; window.__sent = []; A.S.modal = null; A.renderModal();
    CL.api = async (u, o) => { const fn = u.split('/').pop(); window.__sent.push([fn, o && o.body]); if (fn === 'ov_center_me') return { center: { code: 'C1234567', name: 'Centro', links: [{ member: 'm1', name: 'Dr/a.', room: '2', status: 'activo' }] }, link: null }; if (fn === 'ov_cag_who') return 'u1'; if (fn === 'ov_cag_list') return { ok: true, code: 'C1234567', name: 'Centro', dentists: [], days: {} }; return fn === 'ov_center_rename' || fn === 'ov_center_set' ? true : []; };
    A.acts.cagOpen();
  });
  await pg.waitForTimeout(800); await pg.click('[data-act="cagTab"][data-t="inicio"]'); await pg.waitForTimeout(400); await pg.click('[data-act="cagTab"][data-t="odon"]'); await pg.waitForTimeout(800);
  await pg.fill('#view-ctrpan #ctrNm1', 'Dra. Ana Prueba'); await pg.evaluate(() => App.render.ctrpan()); await pg.click('#view-ctrpan [data-act="ctrSet"][data-st="activo"]'); await pg.waitForTimeout(600);
  const sent = await pg.evaluate(() => window.__sent.filter(x => x[0] === 'ov_center_rename').map(x => x[1]));
  ok(sent.length === 1 && sent[0].p_member === 'm1' && sent[0].p_name === 'Dra. Ana Prueba', 'el centro guarda el nombre nuevo del odontólogo', sent);

  ok(!errs.length, 'sin errores de la página', errs.slice(0, 4));
  await b.close(); console.log(bad ? bad + ' MAL' : 'todo bien'); process.exit(bad ? 1 : 0);
})();
