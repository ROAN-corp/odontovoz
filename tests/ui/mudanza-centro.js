/* Mudanza al Centro en red: elegir de quién son los turnos, mandarlos a los odontólogos vinculados, conservar teléfono y
   obra social de quien solo estaba en la agenda, sin inventarle la edad, y recibirlos del lado del odontólogo sin duplicar.
   Uso: node tests/ui/mudanza-centro.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let n = 0, bad = 0; const ok = (t, c, x) => { n++; if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + (x || ''))); };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 420, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  /* servidor de mentira */
  const srv = { imports: [], queue: [], sqlOk: true };
  await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === 'ov_cag_list') return { ok: true, code: 'CT', name: 'C', dentists: [{ m: 'hA', name: 'Dra. Zamudio', room: '8' }, { m: 'hB', name: 'Dr. Ibarra', room: '9' }], days: {} };
    if (fn === 'ov_cag_import') { if (!srv.sqlOk) return { __err: 404 }; srv.imports.push(body); return { ok: true, n: body.p_list.length, dup: 0, bad: 0 }; }
    if (fn === 'ov_booking_claim') return srv.queue.splice(0, 200);
    return [];
  });
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(async () => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, w = ms => new Promise(r => setTimeout(r, ms));
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = { contact_phone: '2984000000' }; /* la lista del centro se pide igual aunque la licencia todavía no diga nada */
    A.cloud.api = async (p, o) => { if (p.indexOf('/rpc/') < 0) return []; const r = await window.__srv(p.split('/rpc/')[1], o && o.body); if (r && r.__err) { const e = new Error('could not find the function'); e.status = r.__err; throw e; } return r; };
    A.refresh(); await w(200); });
  const day = k => pg.evaluate(k => window.App.add(window.App.today(), k), k);
  const d1 = await day(3), d2 = await day(-3);
  const file = JSON.stringify({ app: 'odontovoz-mudanza', source: 'prueba',
    patients: [{ id: '1', apellido: 'Ortubia', nombre: 'Ana', dni: '30111222', telefono: '299 555-1111' }],
    appts: [
      { fecha: d1, hora: '10:00', profesional: 'Zamudio', paciente_id: '1', paciente: 'Ortubia, Ana', motivo: 'Control' },
      { fecha: d1, hora: '10:00', profesional: 'Zamudio', paciente_id: '1', paciente: 'Ortubia, Ana', motivo: 'Control' },
      { fecha: d1, hora: '11:00', profesional: 'Dr Ibarra', paciente: 'Melivilu, Beto', telefono: '299 555-2222', 'obra social': 'OSDE', motivo: 'Limpieza' },
      { fecha: d2, hora: '09:00', profesional: 'Dr Ibarra', paciente: 'Melivilu, Beto' },
      { fecha: d1, hora: '12:00', profesional: 'Consultorio 3', paciente: 'Huenchul, Carla', telefono: '299 555-3333', 'obra social': 'OSDE' },
    ], notes: [] });
  const open = async () => { await pg.evaluate(() => window.App.acts.importOpen()); await pg.waitForSelector('#impFile', { state: 'attached' }); await pg.setInputFiles('#impFile', { name: 'm.json', mimeType: 'application/json', buffer: Buffer.from(file) }); await pg.waitForSelector('.mu-who', { timeout: 8000 }); };
  await open();
  const rows = () => pg.$$eval('.mu-whorow', l => l.map(x => [x.querySelector('span').textContent.trim().replace(/\s+/g, ' '), x.querySelector('select').value]));
  const r0 = await rows();
  ok('propone a cada odontólogo del centro por su nombre y deja sin elegir el que no reconoce', JSON.stringify(r0.map(x => x[1]).sort()) === JSON.stringify(['', 'l:hA', 'l:hB']), JSON.stringify(r0));
  ok('no se ve desbordado en el celular', await pg.evaluate(() => { const m = document.querySelector('.mu-who'); return m.scrollWidth <= m.clientWidth + 1; }));
  const before = await pg.evaluate(() => window.App.PATS.length);
  await pg.click('[data-act="impGo"]'); await pg.waitForTimeout(400);
  ok('sin elegir de quién son, no carga nada y lo avisa', /Elegí de quién/.test(await pg.textContent('#impMsg')) && (await pg.evaluate(() => window.App.PATS.length)) === before);
  await pg.check('[data-chg="muPast"]'); await pg.waitForTimeout(300);
  const i3 = r0.findIndex(x => x[1] === '');
  srv.sqlOk = false; await pg.selectOption('.mu-whorow select >> nth=' + i3, 'x'); await pg.click('[data-act="impGo"]'); await pg.waitForTimeout(500);
  ok('sin el SQL nuevo no carga nada y lo dice', /mudanza-centro\.sql/.test(await pg.textContent('#impMsg')) && (await pg.evaluate(() => window.App.PATS.length)) === before, await pg.textContent('#impMsg'));
  srv.sqlOk = true; srv.imports = [];
  await pg.click('[data-act="impGo"]'); await pg.waitForTimeout(1200);
  const sent = srv.imports.filter(x => x.p_list.length), by = {}; sent.forEach(x => { by[x.p_h] = (by[x.p_h] || []).concat(x.p_list); });
  ok('manda a cada uno sus turnos futuros, sin repetidos ni pasados', (by.hA || []).length === 1 && (by.hB || []).length === 1, JSON.stringify(by));
  ok('con los datos del paciente', by.hA && by.hA[0].dni === '30111222' && by.hA[0].phone.replace(/\D/g, '') === '2995551111' && by.hB[0].phone.replace(/\D/g, '') === '2995552222' && /OSDE/.test(by.hB[0].cov) && by.hB[0].note === 'Limpieza', JSON.stringify(by));
  const txt = await pg.textContent('.mu-sent');
  ok('el resumen dice cuántos fueron a quién, los pasados y los que no se trajeron', /2 turnos mandados/.test(txt) && /Zamudio \(1\)/.test(txt) && /Ibarra \(1\)/.test(txt) && /pasado/.test(txt) && /1 turno no se trajo/.test(txt), txt);
  const p = await pg.evaluate(() => { const x = window.App.PATS.filter(q => q.last === 'Melivilu')[0]; return x && { phone: x.phone, cov: x.cov, age: x.age }; });
  ok('el que solo estaba en la agenda queda con celular y obra social, sin edad inventada', p && p.phone.replace(/\D/g, '') === '2995552222' && /OSDE/.test(p.cov) && !p.age, JSON.stringify(p));
  ok('no se cargan en la agenda de la cuenta que hace la mudanza', await pg.evaluate(d => window.App.day(d).filter(a => a.imp).length, d1) === 0);

  /* del lado del odontólogo: baja la tanda */
  const q = (i, data) => ({ id: 'r' + i, code: 'OV-' + i, created_at: new Date().toISOString(), data: Object.assign({ src: 'mudanza', type: 'otro', date: d1, dur: 30 }, data) });
  srv.queue = [q(1, { start: 600, first: 'Ana', last: 'Ortubia', dni: '30111222', note: 'Control' }), q(2, { start: 600, first: 'Ana', last: 'Ortubia', dni: '30111222' }),
    q(3, { start: 660, first: 'Nuevo', last: 'Paciente', phone: '2995559999', cov: 'IPROSS' })];
  await pg.evaluate(() => { window.App.centroLink = () => ({ status: 'activo' }); document.dispatchEvent(new Event('visibilitychange')); }); await pg.waitForTimeout(1500);
  const got = await pg.evaluate(d => { const A = window.App; return { a: A.day(d).filter(x => x.imp).map(x => [x.start, x.what, x.status, !!x.online]), p: A.PATS.filter(x => x.last === 'Ortubia').length, nw: A.PATS.filter(x => x.first === 'Nuevo').map(x => [x.phone, x.cov, x.age]) }; }, d1);
  ok('los turnos entran en su agenda, una sola vez y sin avisos de turno online', JSON.stringify(got.a.sort()) === JSON.stringify([[600, 'Control', 'pendiente', false], [660, 'Control', 'pendiente', false]]), JSON.stringify(got));
  ok('no duplica al paciente que ya tenía y crea al nuevo sin edad', got.p === 1 && got.nw.length === 1 && got.nw[0][0] === '2995559999' && got.nw[0][1] === 'IPROSS' && !got.nw[0][2], JSON.stringify(got));
  ok('sin errores de JavaScript', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' FALLAS (de ' + n + ')' : 'todo bien (' + n + ' controles)'); await b.close(); process.exit(bad ? 1 : 0);
})();
